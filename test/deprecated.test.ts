import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

import { build, render, TARGET, valueExports } from '../scripts/generate-deprecated.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// Beside the real module, so its `./generated/index.js` import resolves; it exists only in memory.
const FIXTURE = fileURLToPath(new URL('../src/deprecated.fixture.ts', import.meta.url));

/** Type-checks a module at FIXTURE under the repository's own compiler options. */
function check(source: string): { program: ts.Program; errors: string[] } {
  const config = ts.readConfigFile(`${ROOT}tsconfig.json`, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, ROOT);
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists } = host;

  host.fileExists = (name) => name === FIXTURE || fileExists.call(host, name);
  host.getSourceFile = (name, language, ...rest) =>
    name === FIXTURE
      ? ts.createSourceFile(name, source, language)
      : getSourceFile.call(host, name, language, ...rest);

  const program = ts.createProgram({ rootNames: [FIXTURE], options, host });
  const errors = ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));

  return { program, errors };
}

test('the committed module is what the table produces', async () => {
  assert.equal(await readFile(TARGET, 'utf8'), await build());
});

test('an old name stays a deprecated alias of the new one', async () => {
  const index = await readFile(new URL('../src/generated/index.ts', import.meta.url), 'utf8');
  const module = render({ OldLocation: 'Location', OldUsers: 'Users' }, valueExports(index));

  const { program, errors } = check(`${module}
export const location: Location = {} as OldLocation;
export const old: OldLocation = {} as Location;
export const users: typeof Users = OldUsers;
export const instance: OldUsers = {} as Users;
`);

  assert.deepEqual(errors, []);

  const checker = program.getTypeChecker();
  const exported = checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(FIXTURE)!)!);

  for (const name of ['OldLocation', 'OldUsers']) {
    const declarations = exported.find((symbol) => symbol.name === name)?.declarations ?? [];

    assert.equal(declarations.length, name === 'OldUsers' ? 2 : 1, name);

    for (const declaration of declarations) {
      assert.ok(ts.getJSDocDeprecatedTag(declaration), `${name} is marked deprecated`);
    }
  }
});
