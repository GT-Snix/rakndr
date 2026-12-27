// Builds the extension for each browser.
//   node scripts/build.mjs            -> dist/chrome, dist/firefox, and a zip of each
//   node scripts/build.mjs chrome     -> only one browser
// No dependencies: plain Node 20+ and the system `zip` command.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { bundle } from "./bundle.mjs";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const dist = join(root, "dist");

const base = JSON.parse(readFileSync(join(src, "manifest.base.json"), "utf8"));

// The only real difference between the browsers is how the background runs.
const targets = {
  chrome: (m) => ({
    ...m,
    background: { service_worker: "background/main.js", type: "module" },
  }),
  firefox: (m) => ({
    ...m,
    background: { scripts: ["background/main.js"], type: "module" },
    browser_specific_settings: {
      gecko: {
        id: "rakndr@gt-snix",
        strict_min_version: "140.0",
        data_collection_permissions: { required: ["none"] },
        // Signed builds from GitHub Releases check this file for new versions.
        update_url: "https://raw.githubusercontent.com/GT-Snix/rakndr/main/updates.json",
      },
      gecko_android: {
        strict_min_version: "142.0",
      },
    },
  }),
};

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(targets);

for (const name of names) {
  const make = targets[name];
  if (!make) throw new Error(`unknown target "${name}", use: ${Object.keys(targets).join(", ")}`);

  const out = join(dist, name);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(src, out, {
    recursive: true,
    filter: (p) => !p.endsWith("manifest.base.json") && !p.endsWith(".DS_Store"),
  });
  writeFileSync(join(out, "content", "dragon.js"), bundle(join(src, "content", "dragon.js")));
  writeFileSync(join(out, "manifest.json"), JSON.stringify(make(base), null, 2) + "\n");

  const zip = join(dist, `rakndr-${name}-${base.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync("zip", ["-qr", zip, "."], { cwd: out });
  console.log(`built ${name}: dist/${name}  (${zip.slice(root.length + 1)})`);
}
