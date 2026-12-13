#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) {
    console.error(`Deployment stopped: ${command} ${args.join(" ")}`);
    process.exit(result.status ?? 1);
  }
}

if (!existsSync(path.join(root, ".env"))) {
  console.error("Deployment stopped: .env is missing.");
  process.exit(1);
}

console.log("1/4 Backup and migration precheck");
run("npx", ["prisma", "migrate", "status"]);
run("npx", ["prisma", "migrate", "deploy"]);

console.log("2/4 Build");
run("npm", ["run", "build"]);

console.log("3/4 Reload PM2");
run("npx", ["pm2", "reload", "ecosystem.config.cjs", "--update-env"]);

console.log("4/4 Verify health");
for (let attempt = 1; attempt <= 20; attempt++) {
  const check = spawnSync("curl", ["-fsS", "http://127.0.0.1:3000/api/health"], { encoding: "utf8", shell: false });
  if (check.status === 0) {
    console.log(check.stdout.trim());
    process.exit(0);
  }
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
}
console.error("Deployment health verification failed.");
process.exit(1);
