import { build } from "vite";
import react from "@vitejs/plugin-react";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const web = fileURLToPath(new URL("../", import.meta.url));
const outDir = resolve(web, "dist/client/pc");
await build({
  configFile: false, root: resolve(web, "pc"), base: "./", publicDir: false,
  plugins: [react()], build: { outDir, emptyOutDir: true }
});

const index = await readFile(resolve(outDir, "index.html"), "utf8");
const version = index.match(/<meta name="version" content="(v\d+\.\d+\.\d+-pc)"/)?.[1];
const style = index.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
const script = index.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/);
if (!version || !style || !script) throw Error("Missing PC version, CSS or script");
const css = await readFile(resolve(outDir, style[1]), "utf8");
const js = await readFile(resolve(outDir, script[1]), "utf8");
const html = index.replaceAll("'self'", "'unsafe-inline'")
  .replace(style[0], () => `<style>\n${css}\n</style>`)
  .replace(script[0], () => `<script type="module">\n${js.replace(/<\/script/gi,"<\\/script")}\n</script>`);
const dir = resolve(web, "../release-assets");
await mkdir(dir, { recursive: true });
const suffix = process.argv.includes("--candidate") ? "-candidate" : "";
await writeFile(resolve(dir, `semi-finished-steel-charge-calculator-${version}${suffix}.html`), html);
