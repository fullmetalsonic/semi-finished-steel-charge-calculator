import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";
const command = isWindows ? (process.env.ComSpec ?? "cmd.exe") : "npm";
const args = isWindows ? ["/d", "/s", "/c", "npm run build"] : ["run", "build"];
const child = spawn(command, args, {
  cwd: resolve(root, "web"),
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 1));
