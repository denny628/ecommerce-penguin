import { readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function collectTests(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectTests(path);
    return entry.name.endsWith(".test.mjs") ? [path] : [];
  });
}

const result = spawnSync(process.execPath, ["--test", ...collectTests("app")], {
  stdio: "inherit",
});

process.exit(result.status ?? 1);
