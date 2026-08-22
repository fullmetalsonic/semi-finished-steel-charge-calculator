import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const client = resolve(root, "web", "dist", "client");
const releaseDirectory = resolve(root, "release-assets");
const desktopPackage = JSON.parse(await readFile(resolve(root, "desktop", "package.json"), "utf8"));
const releaseVersion = process.env.RELEASE_VERSION ?? desktopPackage.version;
if (!/^\d+\.\d+\.\d+$/.test(releaseVersion)) {
  throw new Error("RELEASE_VERSION must use the major.minor.patch format.");
}
const output = resolve(releaseDirectory, `semi-finished-steel-charge-calculator-v${releaseVersion}.html`);
const index = await readFile(resolve(client, "index.html"), "utf8");

const stylesheetTag = index.match(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
const scriptTag = index.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/);
if (!stylesheetTag || !scriptTag) throw new Error("Expected one CSS and one JavaScript bundle in the web build.");

const css = await readFile(resolve(client, stylesheetTag[1].replace(/^\.\//, "")), "utf8");
const javascript = await readFile(resolve(client, scriptTag[1].replace(/^\.\//, "")), "utf8");
let standalone = index
  .replace(stylesheetTag[0], () => `<style>\n${css}\n</style>`)
  .replace(scriptTag[0], () => `<script type="module">\n${javascript.replace(/<\/script/gi, "<\\/script")}\n</script>`);

await mkdir(releaseDirectory, { recursive: true });
await writeFile(output, standalone, "utf8");
console.log(`Standalone HTML created: ${output}`);
