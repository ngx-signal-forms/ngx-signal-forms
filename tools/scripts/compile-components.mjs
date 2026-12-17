import { spawnSync } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);

/**
 * Compiles Angular components against the built toolkit in
 * `dist/packages/toolkit`, with strict types and strict templates. Run
 * `pnpm nx build toolkit` first.
 *
 * @param {Record<string, string>} files source text by file name
 * @param {(outDir: string) => Promise<void>} [use] works with the compiled
 *   files, before the folder is removed. It runs only when they compile.
 * @returns {Promise<{ ok: boolean, output: string }>}
 */
export async function compileComponents(files, use) {
  // Inside the repository, so that Angular resolves from `node_modules`.
  await mkdir(join(root, 'tmp'), { recursive: true });
  const scratch = await mkdtemp(join(root, 'tmp/compile-components-'));
  try {
    const toolkit = join(root, 'dist/packages/toolkit');
    await readFile(join(toolkit, 'package.json'));
    await mkdir(join(scratch, 'node_modules/@ngx-signal-forms'), {
      recursive: true,
    });
    await symlink(
      toolkit,
      join(scratch, 'node_modules/@ngx-signal-forms/toolkit'),
      'dir',
    );
    await writeFile(join(scratch, 'package.json'), '{"type":"module"}\n');
    for (const [name, source] of Object.entries(files))
      await writeFile(join(scratch, name), source);
    await writeFile(
      join(scratch, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ES2022',
          moduleResolution: 'bundler',
          strict: true,
          skipLibCheck: true,
          experimentalDecorators: true,
          outDir: './out',
          types: [],
        },
        angularCompilerOptions: {
          strictTemplates: true,
          compilationMode: 'full',
        },
        files: Object.keys(files).map((name) => `./${name}`),
      }),
    );
    const compiler = dirname(
      require.resolve('@angular/compiler-cli/package.json'),
    );
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [join(compiler, 'bundles/src/bin/ngc.js'), '-p', 'tsconfig.json'],
      { cwd: scratch, encoding: 'utf8' },
    );
    const ok = status === 0;
    if (ok) await use?.(join(scratch, 'out'));
    return { ok, output: `${stdout}${stderr}` };
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
