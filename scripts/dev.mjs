import { spawn } from "node:child_process";

const children = [
    spawn(process.execPath, ["server/index.mjs"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "development" } }),
    spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], { stdio: "inherit", env: process.env }),
];
let shuttingDown = false;

function stop(code = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
    setTimeout(() => process.exit(code), 250).unref();
}

for (const child of children) child.once("exit", (code) => stop(code ?? 1));
process.once("SIGINT", () => stop(0));
process.once("SIGTERM", () => stop(0));
