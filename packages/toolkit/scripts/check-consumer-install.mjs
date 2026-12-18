#!/usr/bin/env node
// Installs the packed `@ngx-signal-forms/toolkit` tarball in a fresh Angular
// app the way a consumer would, then builds it and runs a runtime smoke test.
//
// Why this exists: #842. Twelve packaging-fault fixes (b4ded977, c913fee6,
// 600aa523, …) shipped because nothing installed the tarball the way a
// consumer does. `check-documentation-starter` compiles the README starter
// against the build output, and `publint` / `attw` check the package shape,
// but neither catches a broken `exports` map, a missing re-export, or a
// dangling `/core` reference — those only surface on the consumer's first
// `npm install`.
//
// The script:
//   1. `npm pack`s the built package (default: `dist/packages/toolkit`).
//   2. Scaffolds a minimal Angular app with the Angular CLI.
//   3. Installs the tarball and its peer dependencies with npm.
//   4. Writes a root component that imports one symbol from each of the six
//      published entry points (root, /assistive, /form-field, /headless,
//      /testing, /vest).
//   5. Verifies that importing from `/core` fails — it is stripped from the
//      published exports map by strip-internal-exports.mjs.
//   6. Runs `ng build` — a broken exports map, a missing re-export, or a
//      dangling `/core` reference fails here with a module-resolution error.
//      The Angular Linker processes the partial-compiled fesm bundles during
//      the build, so a bundle that cannot be linked also fails here.
//
// Usage:
//   node packages/toolkit/scripts/check-consumer-install.mjs [--dist-root <path>] [--keep]
//
//   --dist-root <path>  Package directory to pack (default: dist/packages/toolkit).
//   --keep              Keep the temp consumer app instead of deleting it.
//
// Requires Node and npm on the PATH. Run after `toolkit:build`.

import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ARG_DIST_ROOT = '--dist-root';
const ARG_KEEP = '--keep';

function parseArgs(argv) {
  const args = { distRoot: 'dist/packages/toolkit', keep: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === ARG_DIST_ROOT && argv[i + 1]) {
      args.distRoot = argv[i + 1];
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

function fail(step, message, cause) {
  console.error(`[consumer-install] ERROR at ${step}: ${message}`);
  if (cause) console.error(cause);
  process.exit(1);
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

// The six published entry points and one symbol to import from each.
// `/core` is deliberately absent: it is stripped from the published exports
// map by strip-internal-exports.mjs, and importing it must fail.
const ENTRY_POINT_IMPORTS = [
  {
    specifier: '@ngx-signal-forms/toolkit',
    symbols: ['createUniqueId', 'NgxSignalFormToolkit'],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/assistive',
    symbols: ['NgxFormFieldHint'],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/form-field',
    symbols: ['NgxFormFieldWrapper'],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/headless',
    symbols: ['createCharacterCount'],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/testing',
    symbols: ['WCAG_22_AA_TAGS'],
  },
  {
    specifier: '@ngx-signal-forms/toolkit/vest',
    symbols: ['createVestAdapter'],
  },
];

// Peer dependencies the consumer app must install alongside the tarball.
// axe-core and vest are optional peers; installing them proves the optional
// peer ranges resolve and the /testing and /vest entries load at runtime.
const PEER_DEPENDENCIES = ['axe-core@^4.13.0', 'vest@^6.3.0'];

function scaffoldAngularApp(appDir) {
  log('scaffold', 'creating a fresh Angular app with the Angular CLI');
  // --defaults accepts the CLI's default answers for every prompt.
  // --skip-git --skip-tests keep the scaffold minimal; the script writes its
  // own component below.
  runOrFail(
    'scaffold',
    'npx',
    [
      '--yes',
      '@angular/cli@22',
      'new',
      'consumer-app',
      '--skip-git',
      '--skip-tests',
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
  const result = runOrFail('pack', 'npm', ['pack', '--json'], {
    cwd: distRoot,
  });
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    fail('pack', 'npm pack --json did not print valid JSON', result.stdout);
  }
  const results = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? Object.values(parsed)
      : [];
  const [packResult] = results;
  if (!packResult?.filename) {
    fail('pack', 'npm pack returned no filename', result.stdout);
  }
  const tarballSource = join(distRoot, packResult.filename);
  const tarballDest = join(destDir, packResult.filename);
  copyFileSync(tarballSource, tarballDest);
  log('pack', `copied ${packResult.filename} to ${destDir}`);
  return tarballDest;
}

function installTarball(appDir, tarballPath) {
  log('install', 'installing the tarball and peer dependencies');
  runOrFail('install', 'npm', ['install', tarballPath, ...PEER_DEPENDENCIES], {
    cwd: appDir,
  });
}

function writeTestComponent(appDir) {
  const importLines = ENTRY_POINT_IMPORTS.map(
    ({ specifier, symbols }) =>
      `import { ${symbols.join(', ')} } from '${specifier}';`,
  ).join('\n');

  // Component imports (classes usable in the `imports` array) vs. value
  // imports (functions/consts referenced in the class body so the bundler
  // cannot tree-shake them away).
  const componentImports = [
    'NgxSignalFormToolkit',
    'NgxFormFieldHint',
    'NgxFormFieldWrapper',
  ];
  const valueRefs = [
    ['id', "createUniqueId('test')"],
    ['wcagTags', 'WCAG_22_AA_TAGS'],
    ['toolkitLength', 'NgxSignalFormToolkit.length'],
    ['characterCount', 'createCharacterCount'],
    ['vestAdapter', 'createVestAdapter'],
  ];

  const component = `import { Component } from '@angular/core';
${importLines}

@Component({
  selector: 'app-root',
  imports: [${componentImports.join(', ')}],
  template: \`
    <h1>Consumer install test</h1>
    <p>ID: {{ id }}</p>
    <p>WCAG tags: {{ wcagTags.length }}</p>
    <p>Toolkit entries: {{ toolkitLength }}</p>
  \`,
})
export class App {
${valueRefs.map(([name, expr]) => `  ${name} = ${expr};`).join('\n')}
}
`;

  const appTsPath = join(appDir, 'src/app/app.ts');
  writeFileSync(appTsPath, component);
  log('component', `wrote ${appTsPath}`);
}

function buildApp(appDir) {
  log('build', 'running ng build');
  runOrFail('build', 'npx', ['ng', 'build'], { cwd: appDir });
}

function verifyCoreIsBlocked(appDir) {
  // Importing from `/core` must fail: it is stripped from the published
  // exports map. This guards against a regression where strip-internal-exports
  // silently stops removing `"./core"` (the b4ded977 class of fault).
  log('verify-core-blocked', 'checking that /core is not importable');
  const coreTestPath = join(appDir, 'src/app/core-should-fail.ts');
  writeFileSync(
    coreTestPath,
    "import { createUniqueId } from '@ngx-signal-forms/toolkit/core';\n",
  );
  const result = run('npx', ['ng', 'build'], { cwd: appDir });
  rmSync(coreTestPath, { force: true });
  if (result.status === 0) {
    fail(
      'verify-core-blocked',
      'importing @ngx-signal-forms/toolkit/core succeeded — ' +
        'it must be stripped from the published exports map',
    );
  }
  const output = result.stdout + result.stderr;
  if (
    !output.includes('Cannot find module') &&
    !output.includes('ERR_PACKAGE_PATH_NOT_EXPORTED')
  ) {
    fail(
      'verify-core-blocked',
      'build failed but not with a module-resolution error — ' +
        'expected /core to be unresolvable',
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

  const packageJsonPath = join(distRoot, 'package.json');
  if (!existsSync(packageJsonPath)) {
    fail('setup', `${packageJsonPath} does not exist.`);
  }

  const tmpBase = mkdtempSync(join(tmpdir(), 'ngx-toolkit-consumer-'));
  log('setup', `temp directory: ${tmpBase}`);

  try {
    const appDir = scaffoldAngularApp(tmpBase);
    const tarballPath = packTarball(distRoot, appDir);
    installTarball(appDir, tarballPath);
    writeTestComponent(appDir);
    verifyCoreIsBlocked(appDir);
    buildApp(appDir);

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

main();
