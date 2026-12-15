import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const version = process.env.RELEASE_VERSION ?? "0.1.15";
const chrome = process.env.CHROME_PATH ?? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const windowSize = process.env.CAPTURE_WINDOW_SIZE ?? "1440,1000";
const remainingQuantity = process.env.CAPTURE_REMAINING_QUANTITY ?? "120";
const html = resolve(root, "release-assets", `semi-finished-steel-charge-calculator-v${version}.html`);
const profile = await mkdtemp(resolve(tmpdir(), "sojae-release-capture-"));
const chromeProcess = spawn(chrome, [
  "--headless=new",
  "--disable-gpu",
  "--remote-debugging-address=127.0.0.1",
  "--remote-debugging-port=9222",
  "--remote-allow-origins=*",
  `--user-data-dir=${profile}`,
  `--window-size=${windowSize}`,
  "about:blank",
], { stdio: "ignore" });

const sleep = (milliseconds) => new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));

async function fetchEndpoint() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      return await (await fetch("http://127.0.0.1:9222/json/new?about:blank", { method: "PUT" })).json();
    } catch {
      await sleep(200);
    }
  }
  throw new Error("Chrome DevTools endpoint did not start.");
}

async function connect(endpoint) {
  const socket = new WebSocket(endpoint.webSocketDebuggerUrl);
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener("open", resolveOpen, { once: true });
    socket.addEventListener("error", rejectOpen, { once: true });
  });

  let sequence = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (!message.id || !pending.has(message.id)) return;
    const { resolveCommand, rejectCommand } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) rejectCommand(new Error(message.error.message));
    else resolveCommand(message.result);
  });

  return {
    async command(method, params = {}) {
      const id = ++sequence;
      socket.send(JSON.stringify({ id, method, params }));
      return new Promise((resolveCommand, rejectCommand) => pending.set(id, { resolveCommand, rejectCommand }));
    },
    close() {
      socket.close();
    },
  };
}

function stateFor(languageMode) {
  return {
    pitchSeconds: "88",
    checkMinutes: "0",
    remainingQuantity,
    targetHour: 18,
    targetMinute: 25,
    alarmOn: false,
    alarmThreshold: "100",
    languageMode,
    acknowledgedAlarmCycle: null,
    settingsStorageVersion: 1,
  };
}

try {
  const client = await connect(await fetchEndpoint());
  const evaluate = async (expression) => (await client.command("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })).result.value;
  const capture = async (file) => {
    const { data } = await client.command("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    await writeFile(file, Buffer.from(data, "base64"));
  };
  const setStateAndReload = async (state) => {
    await evaluate(`localStorage.setItem("sojae-calc-v1", ${JSON.stringify(JSON.stringify(state))}); location.reload();`);
    await sleep(3_000);
  };

  await client.command("Page.enable");
  await client.command("Runtime.enable");
  await client.command("Page.navigate", { url: pathToFileURL(html).href });
  await sleep(1_500);

  const languageOptions = JSON.parse(await evaluate("JSON.stringify(Array.from(document.querySelectorAll('.language-selector option')).map((option) => option.value))"));
  if (JSON.stringify(languageOptions) !== JSON.stringify(["auto", "ko", "en", "zh", "id", "hi"])) {
    throw new Error("Language selector options did not match the supported language list.");
  }

  const legacyState = stateFor("ko");
  delete legacyState.settingsStorageVersion;
  await setStateAndReload(legacyState);
  const migratedRemainingQuantity = await evaluate("document.querySelector('#remaining').value");
  if (migratedRemainingQuantity !== "") throw new Error("Legacy remaining quantity was not cleared.");

  await setStateAndReload(stateFor("ko"));
  await capture(resolve(root, "docs", "images", "dashboard-ko.png"));
  await setStateAndReload(stateFor("en"));
  await capture(resolve(root, "docs", "images", "dashboard-en.png"));

  const localizedScreens = [
    ["zh", "坯料余量计算器", "dashboard-zh.png"],
    ["id", "Kalkulator Material", "dashboard-id.png"],
    ["hi", "स्टील चार्ज शेष कैलकुलेटर", "dashboard-hi.png"],
  ];
  const renderedLanguages = {};
  for (const [languageMode, expectedTitle, fileName] of localizedScreens) {
    await setStateAndReload(stateFor(languageMode));
    const rendered = JSON.parse(await evaluate(`JSON.stringify({ language: document.documentElement.lang, title: document.querySelector('.app-header h1')?.textContent, noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth })`));
    const result = rendered;
    if (result.language !== languageMode || result.title !== expectedTitle || !result.noHorizontalOverflow) {
      throw new Error(`Localized ${languageMode} UI did not render as expected.`);
    }
    renderedLanguages[languageMode] = result;
    await capture(resolve(root, "docs", "images", fileName));
  }

  const target = new Date(Date.now() + 5 * 60 * 1_000);
  const alertState = {
    ...stateFor("ko"),
    alarmOn: true,
    alarmThreshold: "100",
    pitchSeconds: "60",
    targetHour: target.getHours(),
    targetMinute: target.getMinutes(),
  };
  await setStateAndReload(alertState);
  const firstTitle = await evaluate("document.title");
  await sleep(900);
  const secondTitle = await evaluate("document.title");
  const hasBrowserPermissionRequest = await evaluate("document.documentElement.innerHTML.includes('Notification.requestPermission')");
  const hasAppShell = await evaluate("Boolean(document.querySelector('.app-shell'))");
  console.log(JSON.stringify({ migratedRemainingQuantity, languageOptions, renderedLanguages, firstTitle, secondTitle, hasAppShell, hasBrowserPermissionRequest }));
  client.close();
} finally {
  chromeProcess.kill();
  await sleep(1_000);
  try {
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
  } catch {
    console.warn(`Temporary Chrome profile remains: ${profile}`);
  }
}
