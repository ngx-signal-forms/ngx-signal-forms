#!/usr/bin/env node
// Installs the packed `@ngx-signal-forms/toolkit` tarball in a fresh Angular
// app the way a consumer would, then runs `ng build`, a Vitest spec rendering
// a wrapped field, a Vitest spec importing every export in the API reports,
// and a negative check proving `/core` cannot be imported.
//
// Why this exists: #842. Packaging faults (b4ded977, c913fee6, 600aa523)
// surface on a consumer's first `npm install`, where workspace tsconfig paths
// do not apply.
//
// Usage:
//   node packages/toolkit/scripts/check-consumer-install.mjs [--dist-root <path>] [--api-reports <path>] [--keep]
//
//   --dist-root <path>  Package directory to pack (default: dist/packages/toolkit).
//   --api-reports <path> Committed API reports listing every public export
//                        (default: packages/toolkit/api-reports).
//   --keep              Keep the temp consumer app instead of deleting it.
//
// Requires Node and npm on the PATH. Run after `toolkit:build`.

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ARG_DIST_ROOT = '--dist-root';
const ARG_KEEP = '--keep';
const ARG_API_REPORTS = '--api-reports';

// The six published entry points, co-locating each specifier with its imported
// symbols, scope ('app' for production bundle, 'test' for Vitest spec), Angular
// component imports, and runtime value references. `/core` is absent:
// strip-internal-exports.mjs removes it from the published exports map.
export const ENTRY_POINT_IMPORTS = [
  {
    specifier: '@ngx-signal-forms/toolkit',
    scope: 'app',
    symbols: ['createUniqueId', 'NgxSignalFormToolkit'],
    componentImports: ['NgxSignalFormToolkit'],
    valueRefs: [
      { name: 'id', expr: "createUniqueId('test')" },
      { name: 'toolkitLength', expr: 'NgxSignalFormToolkit.length' },
    ],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/assistive',
    scope: 'app',
    symbols: ['NgxFormFieldHint'],
    componentImports: ['NgxFormFieldHint'],
    valueRefs: [],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/form-field',
    scope: 'app',
    symbols: ['NgxFormFieldWrapper'],
    componentImports: ['NgxFormFieldWrapper'],
    valueRefs: [],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/headless',
    scope: 'app',
    symbols: ['createCharacterCount'],
    componentImports: [],
    valueRefs: [{ name: 'characterCount', expr: 'createCharacterCount' }],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/testing',
    scope: 'test',
    symbols: ['WCAG_22_AA_TAGS'],
    componentImports: [],
    valueRefs: [],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/vest',
    scope: 'app',
    symbols: ['createVestAdapter'],
    componentImports: [],
    valueRefs: [{ name: 'vestAdapter', expr: 'createVestAdapter' }],
  },
];

export const INTERNAL_CORE_SPECIFIER = '@ngx-signal-forms/toolkit/core';

const DEFAULT_API_REPORTS_DIR = resolve(import.meta.dirname, '../api-reports');

/**
 * Lists the exported names of each published entry point from the committed
 * API reports (`check-published-package.mjs` keeps them in sync with the
 * build). The consumer spec imports every name, so a removed re-export fails
 * the job even when no hand-picked symbol covers it.
 *
 * @param {string} apiReportsDir
 * @param {typeof import('typescript')} ts
 * @returns {Map<string, { values: string[], types: string[] }>}
 */
export function readPublicExports(apiReportsDir, ts) {
  const exportsBySpecifier = new Map();
  for (const fileName of readdirSync(apiReportsDir).toSorted((a, b) =>
    a.localeCompare(b),
  )) {
    if (!fileName.endsWith('.d.ts') || fileName.endsWith('.internal.d.ts')) {
      continue;
    }
    const entryName = fileName.slice(0, -'.d.ts'.length);
    const specifier =
      entryName === 'index'
        ? '@ngx-signal-forms/toolkit'
        : `@ngx-signal-forms/toolkit/${entryName}`;
    const source = ts.createSourceFile(
      fileName,
      readFileSync(join(apiReportsDir, fileName), 'utf8'),
      ts.ScriptTarget.Latest,
    );
    const values = new Set();
    const types = new Set();
    for (const statement of source.statements) {
      if (
        ts.isExportDeclaration(statement) &&
        !statement.moduleSpecifier &&
        statement.exportClause &&
        ts.isNamedExports(statement.exportClause)
      ) {
        for (const element of statement.exportClause.elements) {
          const target =
            statement.isTypeOnly || element.isTypeOnly ? types : values;
          target.add(element.name.text);
        }
        continue;
      }
      const isExported = ts
        .getModifiers(statement)
        ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (!isExported) continue;
      if (
        ts.isInterfaceDeclaration(statement) ||
        ts.isTypeAliasDeclaration(statement)
      ) {
        types.add(statement.name.text);
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          values.add(declaration.name.getText(source));
        }
      } else if (statement.name) {
        values.add(statement.name.text);
      }
    }
    exportsBySpecifier.set(specifier, {
      values: [...values].toSorted((a, b) => a.localeCompare(b)),
      types: [...types].toSorted((a, b) => a.localeCompare(b)),
    });
  }
  return exportsBySpecifier;
}

/**
 * Reads optional peer dependency specs (`<name>@<range>`) from package.json
 * so peer version ranges stay defined in a single place.
 */
export function readOptionalPeerSpecs(packageJsonPath) {
  const pkg = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
  const peers = pkg.peerDependencies ?? {};
  const meta = pkg.peerDependenciesMeta ?? {};
  return Object.entries(peers)
    .filter(([name]) => meta[name]?.optional === true)
    .map(([name, range]) => `${name}@${range}`);
}

function parseArgs(argv) {
  const args = {
    distRoot: 'dist/packages/toolkit',
    apiReportsDir: DEFAULT_API_REPORTS_DIR,
    keep: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === ARG_DIST_ROOT && argv[i + 1]) {
      args.distRoot = argv[i + 1];
      i++;
    } else if (argv[i] === ARG_API_REPORTS && argv[i + 1]) {
      args.apiReportsDir = argv[i + 1];
      i++;
    } else if (argv[i] === ARG_KEEP) {
      args.keep = true;
    }
  }
  return args;
}

function log(step, message) {
  console.log(`[consumer-install] ${step}: ${message}`);
}

/**
 * Error thrown by `fail()`. Carries the step name so the entry point can
 * distinguish expected verification failures from unexpected crashes.
 * Throwing (rather than `process.exit(1)`) lets `main()`'s `finally` clean up
 * the temporary consumer app before the process exits with a nonzero status.
 */
class ConsumerInstallError extends Error {
  constructor(step, message) {
    super(`[consumer-install] ERROR at ${step}: ${message}`);
    this.name = 'ConsumerInstallError';
    this.step = step;
  }
}

function fail(step, message, cause) {
  if (cause) console.error(cause);
  throw new ConsumerInstallError(step, message);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function runOrFail(step, command, args, options = {}) {
  log(step, `${command} ${args.join(' ')}`);
  const result = run(command, args, options);
  if (result.status !== 0) {
    fail(
      step,
      `command exited ${result.status}`,
      result.stdout + result.stderr,
    );
  }
  return result;
}

function scaffoldAngularApp(appDir) {
  log('scaffold', 'creating a fresh Angular app with the Angular CLI');
  runOrFail(
    'scaffold',
    'npx',
    [
      '--yes',
      '@angular/cli@22',
      'new',
      'consumer-app',
      '--skip-git',
      '--style=css',
      '--routing=false',
      '--ssr=false',
      '--defaults',
      '--package-manager=npm',
    ],
    { cwd: appDir },
  );
  return join(appDir, 'consumer-app');
}

function packTarball(distRoot, destDir) {
  log('pack', `npm pack in ${distRoot}`);
  const result = runOrFail(
    'pack',
    'npm',
    ['pack', '--json', '--pack-destination', destDir],
    { cwd: distRoot },
  );
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    fail('pack', 'npm pack --json did not print valid JSON', result.stdout);
  }
  // npm 11 prints a JSON array; npm 12 prints an object keyed by package.
  const results = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? Object.values(parsed)
      : [];
  const [packResult] = results;
  if (!packResult?.filename) {
    fail('pack', 'npm pack returned no filename', result.stdout);
  }
  const tarballPath = join(destDir, packResult.filename);
  log('pack', `packed ${packResult.filename} into ${destDir}`);
  return tarballPath;
}

function installTarball(appDir, tarballPath, optionalPeers) {
  log('install', 'installing the tarball and optional peer dependencies');
  runOrFail('install', 'npm', ['install', tarballPath, ...optionalPeers], {
    cwd: appDir,
  });
}

function renderAppComponentSource() {
  const appEntries = ENTRY_POINT_IMPORTS.filter(
    (entry) => entry.scope === 'app',
  );
  const importLines = appEntries
    .map(
      ({ specifier, symbols }) =>
        `import { ${symbols.join(', ')} } from '${specifier}';`,
    )
    .join('\n');

  const componentImports = [
    'FormField',
    ...appEntries.flatMap((entry) => entry.componentImports),
  ];

  const valueRefs = appEntries.flatMap((entry) => entry.valueRefs);

  return `import { Component, signal } from '@angular/core';
import { form, FormField, required } from '@angular/forms/signals';
${importLines}

@Component({
  selector: 'app-root',
  imports: [${componentImports.join(', ')}],
  template: \`
    <h1>Consumer install test</h1>
    <form [formRoot]="consumerForm" ngxSignalForm>
      <ngx-form-field-wrapper [formField]="consumerForm.email">
        <label for="email">Email</label>
        <input id="email" type="email" [formField]="consumerForm.email" />
        <ngx-form-field-hint>We never share your email.</ngx-form-field-hint>
      </ngx-form-field-wrapper>
    </form>
    <p>ID: {{ id }}</p>
    <p>Toolkit entries: {{ toolkitLength }}</p>
  \`,
})
export class App {
  readonly model = signal({ email: '' });
  readonly consumerForm = form(this.model, (path) => {
    required(path.email, { message: 'Email is required' });
  });
${valueRefs.map(({ name, expr }) => `  ${name} = ${expr};`).join('\n')}
}
`;
}

function writeTestComponent(appDir) {
  const appTsPath = join(appDir, 'src/app/app.ts');
  const source = renderAppComponentSource();
  writeFileSync(appTsPath, source);
  log('component', `wrote ${appTsPath}`);
  return { appTsPath, source };
}

function writeWrappedFieldSpec(appDir) {
  const testEntries = ENTRY_POINT_IMPORTS.filter(
    (entry) => entry.scope === 'test',
  );
  const testImportLines = testEntries
    .map(
      ({ specifier, symbols }) =>
        `import { ${symbols.join(', ')} } from '${specifier}';`,
    )
    .join('\n');
  const specPath = join(appDir, 'src/app/app.spec.ts');
  const spec = `import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
${testImportLines}
import { App } from './app';

describe('App', () => {
  it('renders a wrapped signal form field and loads /testing helpers', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('ngx-form-field-wrapper')).not.toBeNull();
    expect(element.querySelector('label[for="email"]')?.textContent).toContain(
      'Email',
    );
    expect(element.querySelector('input#email')).not.toBeNull();
    expect(element.querySelector('ngx-form-field-hint')?.textContent).toContain(
      'We never share your email.',
    );
    expect(WCAG_22_AA_TAGS.length).toBeGreaterThan(0);
  });
});
`;
  writeFileSync(specPath, spec);
  log('spec', `wrote ${specPath}`);
}

function writePublicApiSpec(appDir, apiReportsDir) {
  // Parse the reports with the consumer app's own TypeScript, so the publish
  // job needs no workspace install.
  const ts = createRequire(join(appDir, 'package.json'))('typescript');
  const publicExports = readPublicExports(apiReportsDir, ts);
  const lines = ["import { describe, expect, it } from 'vitest';"];
  const valueGroups = [];
  [...publicExports].forEach(([specifier, { values, types }], index) => {
    if (types.length > 0) {
      lines.push(`import type { ${types.join(', ')} } from '${specifier}';`);
    }
    if (values.length > 0) {
      const aliased = values.map((name) => `${name} as e${index}_${name}`);
      lines.push(`import { ${aliased.join(', ')} } from '${specifier}';`);
      valueGroups.push({ specifier, index, values });
    }
  });
  // TypeScript resolves the `import type` names even though nothing uses them,
  // so a type missing from the published `.d.ts` fails compilation.
  const typeNames = [...publicExports.values()].flatMap(({ types }) => types);
  lines.push('', "describe('published API', () => {");
  for (const { specifier, index, values } of valueGroups) {
    lines.push(
      `  it('${specifier} exports every value in the API report', () => {`,
      `    const exported: Record<string, unknown> = { ${values
        .map((name) => `${name}: e${index}_${name}`)
        .join(', ')} };`,
      '    for (const [name, value] of Object.entries(exported)) {',
      '      expect(value, name).toBeDefined();',
      '    }',
      '  });',
    );
  }
  lines.push('});', '');
  const specPath = join(appDir, 'src/app/public-api.spec.ts');
  writeFileSync(specPath, lines.join('\n'));
  const valueCount = valueGroups.reduce((n, g) => n + g.values.length, 0);
  log(
    'spec',
    `wrote ${specPath} (${valueCount} values, ${typeNames.length} types from ${publicExports.size} entry points)`,
  );
}

function buildApp(appDir) {
  log('build', 'running ng build');
  runOrFail('build', 'npx', ['ng', 'build'], { cwd: appDir });
}

function testApp(appDir) {
  log('test', 'running Vitest spec via ng test');
  runOrFail('test', 'npx', ['ng', 'test', '--watch=false'], { cwd: appDir });
}

function verifyCoreIsBlocked(appDir, appTsPath, originalAppSource) {
  // Importing `/core` directly from the app root exercises both TypeScript and
  // bundler resolution against the published exports map. Runs after the clean
  // build so an unrelated error cannot mask a leaked `./core` export.
  log('verify-core-blocked', 'checking that /core is not importable');
  const brokenSource =
    `import { createUniqueId as leakedCoreId } from '${INTERNAL_CORE_SPECIFIER}';\n` +
    originalAppSource.replace(
      'export class App {',
      'export class App {\n  readonly leakedCore = leakedCoreId;',
    );

  let result;
  try {
    writeFileSync(appTsPath, brokenSource);
    result = run('npx', ['ng', 'build'], { cwd: appDir });
  } finally {
    writeFileSync(appTsPath, originalAppSource);
  }

  if (result.status === 0) {
    fail(
      'verify-core-blocked',
      `importing ${INTERNAL_CORE_SPECIFIER} succeeded — ` +
        'it must be stripped from the published exports map',
    );
  }
  const output = result.stdout + result.stderr;
  const mentionsCore = output.includes(INTERNAL_CORE_SPECIFIER);
  const isResolutionError =
    output.includes('Cannot find module') ||
    output.includes('ERR_PACKAGE_PATH_NOT_EXPORTED') ||
    output.includes('Could not resolve');
  if (!mentionsCore || !isResolutionError) {
    fail(
      'verify-core-blocked',
      `build failed, but not with a module-resolution error for ${INTERNAL_CORE_SPECIFIER}`,
      output,
    );
  }
  log('verify-core-blocked', '/core is correctly blocked');
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const distRoot = resolve(args.distRoot);

  if (!existsSync(distRoot)) {
    fail(
      'setup',
      `${distRoot} does not exist. Run 'pnpm exec nx build toolkit' first.`,
    );
  }

  const apiReportsDir = resolve(args.apiReportsDir);
  if (!existsSync(apiReportsDir)) {
    fail('setup', `${apiReportsDir} does not exist.`);
  }

  const packageJsonPath = join(distRoot, 'package.json');
  if (!existsSync(packageJsonPath)) {
    fail('setup', `${packageJsonPath} does not exist.`);
  }

  const optionalPeers = readOptionalPeerSpecs(packageJsonPath);
  const tmpBase = mkdtempSync(join(tmpdir(), 'ngx-toolkit-consumer-'));
  log('setup', `temp directory: ${tmpBase}`);

  try {
    const appDir = scaffoldAngularApp(tmpBase);
    const tarballPath = packTarball(distRoot, appDir);
    installTarball(appDir, tarballPath, optionalPeers);
    const { appTsPath, source } = writeTestComponent(appDir);
    writeWrappedFieldSpec(appDir);
    writePublicApiSpec(appDir, apiReportsDir);
    buildApp(appDir);
    testApp(appDir);
    verifyCoreIsBlocked(appDir, appTsPath, source);

    log('done', 'consumer install verification passed');
    if (args.keep) {
      log('done', `consumer app kept at ${appDir}`);
    }
  } finally {
    if (!args.keep) {
      rmSync(tmpBase, { recursive: true, force: true });
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main();
  } catch (error) {
    if (error instanceof ConsumerInstallError) {
      console.error(error.message);
      process.exitCode = 1;
    } else {
      throw error;
    }
  }
}
