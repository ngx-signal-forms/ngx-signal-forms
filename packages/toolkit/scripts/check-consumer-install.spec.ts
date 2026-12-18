import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  ENTRY_POINT_IMPORTS,
  INTERNAL_CORE_SPECIFIER,
  readOptionalPeerSpecs,
  readPublicExports,
} from './check-consumer-install.mjs';

// Configuration tests for the consumer-install guard (#842). The script itself
// scaffolds a fresh Angular app, installs the tarball, and runs `ng build` +
// Vitest, so running it here would duplicate CI. These specs verify the script
// exports stay in sync with the package entry points, peers, Nx target, and CI
// workflows.

const toolkitDir = resolve(import.meta.dirname, '..');
const workspaceRoot = resolve(toolkitDir, '../..');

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

// Derive published entry points from ng-package.json files so adding a new
// entry point automatically fails until check-consumer-install.mjs covers it.
const publishedSecondaryEntries = readdirSync(toolkitDir, {
  withFileTypes: true,
})
  .filter(
    (entry) =>
      entry.isDirectory() &&
      entry.name !== 'core' &&
      existsSync(resolve(toolkitDir, entry.name, 'ng-package.json')),
  )
  .map((entry) => `@ngx-signal-forms/toolkit/${entry.name}`)
  .toSorted();

const expectedEntryPoints = [
  '@ngx-signal-forms/toolkit',
  ...publishedSecondaryEntries,
];

function extractWorkflowJobBlock(workflowYaml: string, jobName: string) {
  const startMarker = `\n  ${jobName}:`;
  const startIndex = workflowYaml.indexOf(startMarker);
  if (startIndex === -1) return '';
  const rest = workflowYaml.slice(startIndex + startMarker.length);
  const nextJobMatch = /\n {2}[a-z0-9-]+:/u.exec(rest);
  return nextJobMatch ? rest.slice(0, nextJobMatch.index) : rest;
}

describe('check-consumer-install.mjs', () => {
  it('covers every published entry point and excludes /core', () => {
    const specifiers = ENTRY_POINT_IMPORTS.map((entry) => entry.specifier);
    expect(specifiers.toSorted()).toEqual(expectedEntryPoints.toSorted());
    expect(specifiers).not.toContain(INTERNAL_CORE_SPECIFIER);
  });

  it('reads every published entry point and its exports from the API reports', () => {
    const publicExports = readPublicExports(
      resolve(toolkitDir, 'api-reports'),
      ts,
    );
    expect([...publicExports.keys()].toSorted()).toEqual(
      expectedEntryPoints.toSorted(),
    );
    const root = publicExports.get('@ngx-signal-forms/toolkit');
    expect(root?.values).toContain('createUniqueId');
    expect(root?.values).toContain('NgxSignalFormToolkit');
    expect(root?.types).toContain('NgxSignalFormsConfig');
    expect(root?.values).not.toContain('NgxSignalFormsConfig');
    const testing = publicExports.get('@ngx-signal-forms/toolkit/testing');
    expect(testing?.values).toContain('WCAG_22_AA_TAGS');
    expect(testing?.types).toContain('A11yCheckOptions');
  });

  it('derives optional peer dependencies from packages/toolkit/package.json', () => {
    const specs = readOptionalPeerSpecs(resolve(toolkitDir, 'package.json'));
    expect(specs.some((spec) => spec.startsWith('axe-core@'))).toBe(true);
    expect(specs.some((spec) => spec.startsWith('vest@'))).toBe(true);
  });
});

describe('toolkit:check-consumer-install Nx target', () => {
  it('is defined in project.json and depends on build', () => {
    const target = projectJson.targets['check-consumer-install'];
    expect(target).toBeDefined();
    expect(target?.dependsOn).toContain('build');
    expect(target?.options?.command).toContain('check-consumer-install.mjs');
  });
});

describe('CI wiring', () => {
  it('ci.yml defines toolkit-consumer-install gated on packages/toolkit/', () => {
    const jobBlock = extractWorkflowJobBlock(
      ciWorkflow,
      'toolkit-consumer-install',
    );
    expect(jobBlock).toContain('toolkit:check-consumer-install');
    expect(jobBlock).toContain('packages/toolkit/');
  });

  it('ci.yml includes toolkit-consumer-install in ci-success needs', () => {
    const ciSuccessBlock = extractWorkflowJobBlock(ciWorkflow, 'ci-success');
    expect(ciSuccessBlock).toContain('toolkit-consumer-install');
  });

  it('publish.yml runs consumer-install before publish and publish-dry-run', () => {
    const consumerJob = extractWorkflowJobBlock(
      publishWorkflow,
      'consumer-install',
    );
    const publishJob = extractWorkflowJobBlock(publishWorkflow, 'publish');
    const dryRunJob = extractWorkflowJobBlock(
      publishWorkflow,
      'publish-dry-run',
    );
    expect(consumerJob).toContain('check-consumer-install.mjs');
    expect(publishJob).toContain('consumer-install');
    expect(dryRunJob).toContain('consumer-install');
  });
});
