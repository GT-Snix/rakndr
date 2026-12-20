// Joins a module and everything it imports into one plain script, because
// browsers won't load content scripts as modules.
//
// It's deliberately small and only knows the style used in this project:
// one-line `import { a, b } from "./file.js";` and `export` in front of a
// declaration. All files share one scope, so top-level names must be unique
// (if two clash, the result fails to parse and the build stops).
import { readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { Script } from "node:vm";

const IMPORT = /^import \{[^}\n]*\} from "(\.[^"\n]+)";\n/gm;

export function bundle(entry) {
  const done = new Set(), parts = [];
  const add = (file) => {
    if (done.has(file)) return;
    done.add(file);
    const code = readFileSync(file, "utf8");
    for (const [, path] of code.matchAll(IMPORT)) add(resolve(dirname(file), path));
    const plain = code.replace(IMPORT, "").replace(/^export (?=const|let|function|async|class)/gm, "");
    if (/^(import|export)\b/m.test(plain)) throw new Error(`${file}: import or export style the bundler doesn't know`);
    parts.push(`// ${relative(resolve(dirname(entry), ".."), file)}\n${plain}`);
  };
  add(resolve(entry));
  const script = `(() => {\n"use strict";\n${parts.join("\n")}})();\n`;
  new Script(script, { filename: entry }); // throws on a syntax error
  return script;
}
