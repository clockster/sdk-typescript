// Compares the declarations with those of a release and fails where code written against that
// release stops compiling: `node scripts/check-compat.ts v1.0.0`. The report is Markdown on stdout.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process, { argv, stderr, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const OPTIONS: ts.CompilerOptions = {
  strict: true,
  noEmit: true,
  skipLibCheck: true,
  target: ts.ScriptTarget.ES2023,
  module: ts.ModuleKind.NodeNext,
  moduleResolution: ts.ModuleResolutionKind.NodeNext,
  lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
  types: [],
};

// A method's parameters compare both ways even under strictFunctionTypes; Fn makes it a plain
// function, whose parameters compare one way.
const HELPERS = [
  'type Fn<T> = T extends (...args: infer A) => infer R ? (...args: A) => R : never;',
  'type Widen<T> = T extends string ? string : T extends number ? number : T extends boolean ? boolean : T;',
];

// Both versions name a type by its file, whole or cut short; the report names the type alone.
const IMPORTED = /import\("[^)]*?(?:\)\.|\.\.\.)/g;

type Role = 'sent' | 'read';

interface Side {
  dist: string;
  entries: Map<string, string>;
}

interface Report {
  breaks: Set<string>;
  added: string[];
  changed: Set<string>;
}

function run(command: string, args: string[], cwd: string): void {
  try {
    execFileSync(command, args, { cwd, stdio: 'pipe' });
  } catch (error) {
    const { stdout: out, stderr: err } = error as { stdout?: Buffer; stderr?: Buffer };

    stderr.write(`${out ?? ''}${err ?? ''}`);
    throw error;
  }
}

/** The package's entry points as its `exports` map names them, each with its declarations. */
function side(dir: string): Side {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as {
    exports: Record<string, string | { types?: string }>;
  };
  const entries = new Map<string, string>();

  for (const [path, target] of Object.entries(manifest.exports)) {
    if (typeof target === 'object' && target.types) {
      entries.set(path, join(dir, target.types));
    }
  }

  return { dist: join(dir, 'dist'), entries };
}

function compare(old: Side, now: Side, probe: string): Report {
  const report: Report = { breaks: new Set(), added: [], changed: new Set() };
  const program = ts.createProgram([...old.entries.values(), ...now.entries.values()], OPTIONS);
  const checker = program.getTypeChecker();
  const lines = [...HELPERS];
  const labels = new Map<number, string>();
  const altered = new Map<number, string>();
  const roles = new Map<ts.Symbol, Set<Role>>();
  const marked = { sent: new Set<ts.Type>(), read: new Set<ts.Type>() };
  const walked = new Map<ts.Type, Set<ts.Type>>();

  const resolve = (symbol: ts.Symbol): ts.Symbol =>
    symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

  const within = (dist: string) => (symbol: ts.Symbol): boolean =>
    (symbol.declarations ?? []).some((node) => node.getSourceFile().fileName.startsWith(dist));

  const ours = within(old.dist);

  const visible = (symbol: ts.Symbol): boolean => {
    const node = symbol.declarations?.[0];
    const hidden = ts.ModifierFlags.Private | ts.ModifierFlags.Protected;

    return !symbol.name.startsWith('#') && !(node && ts.getCombinedModifierFlags(node) & hidden);
  };

  const exportsOf = (file: string): Map<string, ts.Symbol> => {
    const source = program.getSourceFile(file);
    const module = source && checker.getSymbolAtLocation(source);

    if (!module) {
      throw new Error(`${file} is not a module.`);
    }

    const symbols = checker.getExportsOfModule(module);

    return new Map(symbols.map((symbol) => [symbol.name, resolve(symbol)]));
  };

  // `target` is what the release's code holds, `source` what it is given now.
  const check = (label: string, target: string, source: string): void => {
    labels.set(lines.length, label);
    lines.push(`{ const _: ${target} = null as unknown as ${source}; }`);
  };

  // The reverse of a check: failing it breaks nothing, but the declaration is no longer the same.
  const differs = (label: string, target: string, source: string): void => {
    altered.set(lines.length, label);
    lines.push(`{ const _: ${source} = null as unknown as ${target}; }`);
  };

  // Which exported types the release's code sends and which it reads, by where they appear.
  const mark = (type: ts.Type, role: Role, depth = 0): void => {
    if (depth > 12 || marked[role].has(type)) {
      return;
    }

    marked[role].add(type);

    for (const symbol of [type.aliasSymbol, type.getSymbol()]) {
      if (symbol) {
        roles.get(symbol)?.add(role);
      }
    }

    const object = type.flags & ts.TypeFlags.Object ? (type as ts.ObjectType) : undefined;
    const reference = object && object.objectFlags & ts.ObjectFlags.Reference;
    const inner = [
      ...(type.aliasTypeArguments ?? []),
      ...(type.isUnionOrIntersection() ? type.types : []),
      ...(reference ? checker.getTypeArguments(type as ts.TypeReference) : []),
      ...type.getProperties().filter(ours).map((property) => checker.getTypeOfSymbol(property)),
    ];

    for (const next of inner) {
      mark(next, role, depth + 1);
    }
  };

  // An object literal may name only the keys its type has, so every key the release took must stay.
  const keys = (was: ts.Type, is: ts.Type, path: string, depth = 0): void => {
    const from = checker.getNonNullableType(was);
    const to = checker.getNonNullableType(is);
    const seen = walked.get(from) ?? new Set<ts.Type>();

    if (depth > 10 || seen.has(to)) {
      return;
    }

    walked.set(from, seen.add(to));

    if (checker.isArrayType(from) && checker.isArrayType(to)) {
      const [element] = checker.getTypeArguments(from as ts.TypeReference);
      const [counterpart] = checker.getTypeArguments(to as ts.TypeReference);

      if (element && counterpart) {
        keys(element, counterpart, `${path}[]`, depth + 1);
      }

      return;
    }

    if (from.isUnion() || from.getCallSignatures().length > 0) {
      return;
    }

    for (const property of from.getProperties().filter(ours)) {
      const counterpart = to.getProperty(property.name);

      if (!counterpart) {
        report.breaks.add(`\`${path}.${property.name}\` is no longer accepted`);
        continue;
      }

      const next = `${path}.${property.name}`;

      keys(checker.getTypeOfSymbol(property), checker.getTypeOfSymbol(counterpart), next, depth + 1);
    }
  };

  const signatures = (
    label: string,
    was: readonly ts.Signature[],
    is: readonly ts.Signature[],
  ): void => {
    was.forEach((signature, index) => {
      const counterpart = is[index] ?? is[0];

      mark(signature.getReturnType(), 'read');

      signature.getParameters().forEach((parameter, position) => {
        const type = checker.getTypeOfSymbol(parameter);
        const now = counterpart?.getParameters()[position];

        mark(type, 'sent');

        if (now) {
          keys(type, checker.getTypeOfSymbol(now), `${label}(${parameter.name})`);
        }
      });
    });
  };

  // hey-api's methods take `ThrowOnError extends boolean`, and each answer depends on it.
  const method = (label: string, was: ts.Type, is: ts.Type, o: string, n: string): void => {
    const calls = was.getCallSignatures();
    const parameters = calls[0]?.typeParameters ?? [];
    const flags = parameters.length > 0 && parameters.every((parameter) => {
      const constraint = parameter.getConstraint();

      return constraint !== undefined && checker.typeToString(constraint) === 'boolean';
    });
    const variants = flags
      ? ['false', 'true'].map((flag) => `<${parameters.map(() => flag).join(', ')}>`)
      : [''];

    signatures(label, calls, is.getCallSignatures());

    for (const variant of variants) {
      check(`${label}${variant}()`, `Fn<typeof ${o}${variant}>`, `Fn<typeof ${n}${variant}>`);
      differs(`${label}${variant}()`, `Fn<typeof ${o}${variant}>`, `Fn<typeof ${n}${variant}>`);
    }
  };

  const isNamespace = (type: ts.Type): boolean => {
    const symbol = type.getSymbol();

    return symbol !== undefined && (symbol.flags & ts.SymbolFlags.Class) !== 0 && ours(symbol);
  };

  const members = (label: string, was: ts.Type, is: ts.Type, o: string, n: string): void => {
    for (const member of was.getProperties().filter(visible)) {
      const path = `${label}.${member.name}`;
      const counterpart = is.getProperty(member.name);

      if (!counterpart || !visible(counterpart)) {
        report.breaks.add(`\`${path}\` was removed`);
        continue;
      }

      const type = checker.getTypeOfSymbol(member);
      const now = checker.getTypeOfSymbol(counterpart);

      if (member.flags & ts.SymbolFlags.Method) {
        method(path, type, now, `${o}.${member.name}`, `${n}.${member.name}`);
      } else if (isNamespace(type)) {
        members(path, type, now, `${o}.${member.name}`, `${n}.${member.name}`);
      } else {
        mark(type, 'read');
        check(path, `typeof ${o}.${member.name}`, `typeof ${n}.${member.name}`);
        differs(path, `typeof ${o}.${member.name}`, `typeof ${n}.${member.name}`);
      }
    }

    for (const member of is.getProperties().filter(visible)) {
      if (!was.getProperty(member.name)) {
        report.added.push(`\`${label}.${member.name}\``);
      }
    }
  };

  const literals = (type: ts.Type): Set<string> =>
    new Set(
      (type.isUnion() ? type.types : [type])
        .filter((member) => member.isStringLiteral() || member.isNumberLiteral())
        .map((member) => JSON.stringify((member as ts.LiteralType).value)),
    );

  const fresh = within(now.dist);

  const named = (type: ts.Type): boolean =>
    type.aliasSymbol !== undefined || (type.isClassOrInterface() && fresh(type.symbol));

  // Keys and values a type gained, which no assignment sees. A named type is walked under its name.
  const grown = (was: ts.Type, is: ts.Type, path: string, depth = 0): void => {
    const from = checker.getNonNullableType(was);
    const to = checker.getNonNullableType(is);

    if (depth > 10) {
      return;
    }

    if (checker.isArrayType(from) && checker.isArrayType(to)) {
      const [element] = checker.getTypeArguments(from as ts.TypeReference);
      const [counterpart] = checker.getTypeArguments(to as ts.TypeReference);

      if (element && counterpart && !named(counterpart)) {
        grown(element, counterpart, `${path}[]`, depth + 1);
      }

      return;
    }

    if (to.isUnion()) {
      const had = literals(from);

      for (const literal of literals(to)) {
        if (!had.has(literal)) {
          report.added.push(`\`${path}\` value ${literal}`);
        }
      }

      return;
    }

    if (to.getCallSignatures().length > 0) {
      return;
    }

    for (const property of to.getProperties().filter(fresh)) {
      const counterpart = from.getProperty(property.name);
      const type = checker.getTypeOfSymbol(property);

      if (!counterpart) {
        report.added.push(`\`${path}.${property.name}\``);
      } else if (!named(checker.getNonNullableType(type))) {
        grown(checker.getTypeOfSymbol(counterpart), type, `${path}.${property.name}`, depth + 1);
      }
    }
  };

  const arity = (symbol: ts.Symbol): string => {
    const node = symbol.declarations?.[0];
    const generic = node && (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node));
    const count = generic ? (node.typeParameters?.length ?? 0) : 0;

    return count > 0 ? `<${Array(count).fill('any').join(', ')}>` : '';
  };

  const pairs = [...old.entries].flatMap(([path, file]) => {
    const target = now.entries.get(path);

    if (!target) {
      report.breaks.add(`entry point \`${path}\` was removed`);
      return [];
    }

    return [{ path, file, target, was: exportsOf(file), is: exportsOf(target) }];
  });

  // Registered before any walk, so a type is credited wherever it is first met.
  for (const { was } of pairs) {
    for (const symbol of was.values()) {
      if (!(symbol.flags & ts.SymbolFlags.Value)) {
        roles.set(symbol, new Set());
      }
    }
  }

  const types: Array<() => void> = [];
  let entry = 0;

  for (const { path, file, target, was, is } of pairs) {
    const O = `O${entry}`;
    const N = `N${entry++}`;

    lines.push(
      `import type * as ${O} from ${JSON.stringify(file)};`,
      `import type * as ${N} from ${JSON.stringify(target)};`,
    );

    // A class reached as a property of another is compared there, as callers reach it.
    const reached = new Set<ts.Symbol>();

    for (const symbol of was.values()) {
      if (symbol.flags & ts.SymbolFlags.Class) {
        for (const member of checker.getDeclaredTypeOfSymbol(symbol).getProperties()) {
          const type = checker.getTypeOfSymbol(member);

          if (visible(member) && isNamespace(type)) {
            reached.add(type.getSymbol()!);
          }
        }
      }
    }

    for (const [name, symbol] of was) {
      const counterpart = is.get(name);
      const label = `${path === '.' ? '' : `${path.slice(2)}:`}${name}`;

      if (!counterpart) {
        report.breaks.add(`\`${label}\` was removed`);
        continue;
      }

      const value = (symbol.flags & ts.SymbolFlags.Value) !== 0;
      const type = (symbol.flags & ts.SymbolFlags.Type) !== 0;
      const lost =
        (value && !(counterpart.flags & ts.SymbolFlags.Value)) ||
        (type && !(counterpart.flags & ts.SymbolFlags.Type));

      if (lost) {
        report.breaks.add(`\`${label}\` is no longer a ${value ? 'value' : 'type'}`);
        continue;
      }

      if (symbol.flags & ts.SymbolFlags.Class) {
        const instance = `o${entry}_${name}`;
        const fresh = `n${entry}_${name}`;

        lines.push(
          `declare const ${instance}: InstanceType<typeof ${O}.${name}>;`,
          `declare const ${fresh}: InstanceType<typeof ${N}.${name}>;`,
        );
        signatures(
          `new ${label}`,
          checker.getTypeOfSymbol(symbol).getConstructSignatures(),
          checker.getTypeOfSymbol(counterpart).getConstructSignatures(),
        );
        check(
          `new ${label}()`,
          `ConstructorParameters<typeof ${N}.${name}>`,
          `ConstructorParameters<typeof ${O}.${name}>`,
        );
        differs(
          `new ${label}()`,
          `ConstructorParameters<typeof ${N}.${name}>`,
          `ConstructorParameters<typeof ${O}.${name}>`,
        );

        if (!reached.has(symbol)) {
          const was = checker.getDeclaredTypeOfSymbol(symbol);

          members(label, was, checker.getDeclaredTypeOfSymbol(counterpart), instance, fresh);
        }
      } else if (symbol.flags & ts.SymbolFlags.Function) {
        signatures(
          label,
          checker.getTypeOfSymbol(symbol).getCallSignatures(),
          checker.getTypeOfSymbol(counterpart).getCallSignatures(),
        );
        check(`${label}()`, `typeof ${O}.${name}`, `typeof ${N}.${name}`);
        differs(`${label}()`, `typeof ${O}.${name}`, `typeof ${N}.${name}`);
      } else if (symbol.flags & ts.SymbolFlags.Variable) {
        // By its kind rather than its value, or every release would break VERSION.
        mark(checker.getTypeOfSymbol(symbol), 'read');
        check(label, `Widen<typeof ${O}.${name}>`, `Widen<typeof ${N}.${name}>`);
        differs(label, `Widen<typeof ${O}.${name}>`, `Widen<typeof ${N}.${name}>`);
      } else if (type) {
        types.push(() => {
          const args = arity(symbol);
          const role = roles.get(symbol)!;
          const declared = checker.getDeclaredTypeOfSymbol(symbol);
          const kept = literals(checker.getDeclaredTypeOfSymbol(counterpart));

          // An open set such as WebhooksEvent takes any string, so only this sees a value go.
          for (const literal of literals(declared)) {
            if (!kept.has(literal)) {
              report.breaks.add(`\`${label}\` no longer has ${literal}`);
            }
          }

          // Named but reached from nothing: read, as an answer's part is.
          const read = role.size === 0 || role.has('read');

          if (read) {
            check(label, `${O}.${name}${args}`, `${N}.${name}${args}`);
          }

          if (role.has('sent')) {
            check(`${label} (sent)`, `${N}.${name}${args}`, `${O}.${name}${args}`);
            keys(declared, checker.getDeclaredTypeOfSymbol(counterpart), label);
          } else {
            differs(label, `${O}.${name}${args}`, `${N}.${name}${args}`);
          }

          if (!read) {
            differs(`${label} (sent)`, `${N}.${name}${args}`, `${O}.${name}${args}`);
          }

          grown(declared, checker.getDeclaredTypeOfSymbol(counterpart), label);
        });
      }
    }

    for (const name of is.keys()) {
      if (!was.has(name)) {
        report.added.push(`\`${path === '.' ? '' : `${path.slice(2)}:`}${name}\``);
      }
    }
  }

  for (const [path] of now.entries) {
    if (!old.entries.has(path)) {
      report.added.push(`entry point \`${path}\``);
    }
  }

  // Roles are known once every value has been walked.
  for (const compareType of types) {
    compareType();
  }

  writeFileSync(probe, lines.join('\n'));

  const compiled = ts.createProgram({ rootNames: [probe], options: OPTIONS, oldProgram: program });
  const source = compiled.getSourceFile(probe)!;

  for (const diagnostic of ts.getPreEmitDiagnostics(compiled, source)) {
    const line = source.getLineAndCharacterOfPosition(diagnostic.start ?? 0).line;
    const label = labels.get(line);
    const change = altered.get(line);
    const message = ts
      .flattenDiagnosticMessageText(diagnostic.messageText, '\n')
      .replace(IMPORTED, '')
      .split('\n')
      .map((part) => part.trim());

    if (!label && !change) {
      throw new Error(`The comparison does not compile: ${message.join(' ')}`);
    }

    // The label says what; the last line of the chain says which part.
    (label ? report.breaks : report.changed).add(`\`${label ?? change}\`: ${message.at(-1)}`);
  }

  return report;
}

function render(tag: string, report: Report): string {
  const list = (items: Iterable<string>): string => [...items].map((item) => `- ${item}`).join('\n');
  const breaks = report.breaks.size === 0 ? 'No breaking change.' : list(report.breaks);
  const added = report.added.length === 0 ? '' : `\n\nAdded:\n\n${list(report.added)}`;
  // Structural types change with every type they hold, so a change is listed only when nothing
  // added explains it.
  const changed =
    report.added.length > 0 || report.changed.size === 0 ? '' : `\n\nChanged:\n\n${list(report.changed)}`;

  return `### API against ${tag}\n\n${breaks}${added}${changed}\n`;
}

const tag = argv[2];

if (!tag) {
  stderr.write('Usage: node scripts/check-compat.ts <tag>\n');
  process.exit(2);
}

// The real path: declarations are matched to a version by where the compiler found them.
const scratch = realpathSync(mkdtempSync(join(tmpdir(), 'compat-')));
const base = join(scratch, 'base');

try {
  run('git', ['worktree', 'add', '--detach', base, tag], ROOT);
  run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], base);
  run(join(base, 'node_modules/.bin/tsc'), ['--project', 'tsconfig.build.json'], base);
  run(join(ROOT, 'node_modules/.bin/tsc'), ['--project', 'tsconfig.build.json'], ROOT);

  const report = compare(side(base), side(ROOT), join(scratch, 'probe.mts'));

  stdout.write(render(tag, report));
  process.exitCode = report.breaks.size === 0 ? 0 : 1;
} catch (error) {
  // Kept apart from a break, which a raised major lets through.
  stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 2;
} finally {
  // Pruned rather than removed, which also clears up after a tag that never checked out.
  rmSync(scratch, { recursive: true, force: true });
  run('git', ['worktree', 'prune'], ROOT);
}
