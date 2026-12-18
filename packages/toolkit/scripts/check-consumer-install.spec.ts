import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Configuration tests for the consumer-install guard (#842). The script
// itself is an integration test — it scaffolds a fresh Angular app, installs
// the packed tarball, and runs `ng build` — so running it here would duplicate
// the CI job. These specs assert the wiring around it: the script defines all
// six published entry points, the Nx target exists, and both CI workflows
// invoke it. A regression in any of these silently disables the guard.

const toolkitDir = resolve(import.meta.dirname, '..');
const workspaceRoot = resolve(toolkitDir, '../..');

const scriptPath = resolve(toolkitDir, 'scripts/check-consumer-install.mjs');
const scriptSource = readFileSync(scriptPath, 'utf8');

const projectJson = JSON.parse(
  readFileSync(resolve(toolkitDir, 'project.json'), 'utf8'),
) as {
  targets: Record<
    string,
    { dependsOn?: string[]; options?: { command?: string } } | undefined
  >;
};

const ciWorkflow = readFileSync(
  resolve(workspaceRoot, '.github/workflows/ci.yml'),
  'utf8',
);
const publishWorkflow = readFileSync(
  resolve(workspaceRoot, '.github/workflows/publish.yml'),
  'utf8',
);

// The six published entry points. `/core` is deliberately absent: it is
// stripped from the published exports map by strip-internal-exports.mjs.
const PUBLISHED_ENTRY_POINTS = [
  '@ngx-signal-forms/toolkit',
  '@ngx-signal-forms/toolkit/assistive',
  '@ngx-signal-forms/toolkit/form-field',
  '@ngx-signal-forms/toolkit/headless',
  '@ngx-signal-forms/toolkit/testing',
  '@ngx-signal-forms/toolkit/vest',
];

describe('check-consumer-install.mjs', () => {
  it('exists', () => {
    expect(existsSync(scriptPath)).toBe(true);
  });

  it.each(PUBLISHED_ENTRY_POINTS)(
    'imports from the %s entry point',
    (specifier) => {
      expect(scriptSource).toContain(`'${specifier}'`);
    },
  );

  it('does not import from the internal /core entry point', () => {
    // The script writes a file that imports from /core to verify the import
    // FAILS, but it must never add /core to the list of entry points whose
    // imports are expected to succeed.
    const entryPointBlock = scriptSource.slice(
      scriptSource.indexOf('ENTRY_POINT_IMPORTS'),
      scriptSource.indexOf('PEER_DEPENDENCIES'),
    );
    expect(entryPointBlock).not.toContain('/core');
  });

  it('installs the optional peer dependencies axe-core and vest', () => {
    expect(scriptSource).toContain('axe-core');
    expect(scriptSource).toContain('vest');
  });

  it('verifies that /core is not importable', () => {
    expect(scriptSource).toContain('verifyCoreIsBlocked');
    expect(scriptSource).toContain('@ngx-signal-forms/toolkit/core');
  });
});

describe('toolkit:check-consumer-install Nx target', () => {
  it('is defined in project.json', () => {
    expect(projectJson.targets['check-consumer-install']).toBeDefined();
  });

  it('depends on the build target', () => {
    const target = projectJson.targets['check-consumer-install'];
    expect(target?.dependsOn).toContain('build');
  });

  it('runs the check-consumer-install.mjs script', () => {
    const target = projectJson.targets['check-consumer-install'];
    expect(target?.options?.command).toContain('check-consumer-install.mjs');
  });
});

describe('CI wiring', () => {
  it('ci.yml defines a toolkit-consumer-install job', () => {
    expect(ciWorkflow).toContain('toolkit-consumer-install:');
  });

  it('ci.yml runs the check-consumer-install target', () => {
    expect(ciWorkflow).toContain('toolkit:check-consumer-install');
  });

  it('ci.yml gates the job on packages/toolkit/ changes for pull requests', () => {
    expect(ciWorkflow).toContain('packages/toolkit/');
  });

  it('ci.yml includes the job in ci-success needs', () => {
    const ciSuccessMatch = ciWorkflow.slice(ciWorkflow.indexOf('ci-success:'));
    expect(ciSuccessMatch).toContain('toolkit-consumer-install');
  });

  it('publish.yml runs the check-consumer-install target', () => {
    expect(publishWorkflow).toContain('toolkit:check-consumer-install');
  });
});
