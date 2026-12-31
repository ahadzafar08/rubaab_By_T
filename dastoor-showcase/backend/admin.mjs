import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createBackend } from "./store.mjs";

const databasePath = resolve(dirname(fileURLToPath(import.meta.url)), "..", "data", "dastoor.sqlite");
let backend;
let prompt;
try {
    let username = process.env.DASTOOR_ADMIN_USERNAME;
    let password = process.env.DASTOOR_ADMIN_PASSWORD;
    delete process.env.DASTOOR_ADMIN_PASSWORD;
    if (!username || !password) {
        if (!process.stdin.isTTY) throw new Error("Use an interactive terminal or privately supply DASTOOR_ADMIN_USERNAME and DASTOOR_ADMIN_PASSWORD.");
        let muted = false;
        const output = new Writable({ write(chunk, encoding, callback) { if (!muted) process.stdout.write(chunk, encoding); callback(); } });
        prompt = createInterface({ input: process.stdin, output, terminal: true });
        username = await prompt.question("Approved administrator username: ");
        process.stdout.write("Password (12+ characters, hidden): ");
        muted = true;
        password = await prompt.question("");
        muted = false;
        process.stdout.write("\nConfirm password (hidden): ");
        muted = true;
        const confirmation = await prompt.question("");
        muted = false;
        process.stdout.write("\n");
        if (password !== confirmation) throw new Error("Passwords do not match.");
    }
    backend = createBackend({ databasePath });
    await backend.provisionAdmin(username, password);
    password = undefined;
    console.log("Administrator provisioned. Existing sign-ins for this account are revoked.");
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    prompt?.close();
    backend?.close();
}