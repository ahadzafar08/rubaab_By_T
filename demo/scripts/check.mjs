

//--- scripts/check.mjs
import { execFileSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
async function check(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
        const file = join(directory, entry.name);
        if (entry.isDirectory()) await check(file);
        else if (/\.(js|mjs)$/.test(entry.name)) execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
    }
}
await check(root);
console.log("All demo JavaScript files passed syntax checking.");
