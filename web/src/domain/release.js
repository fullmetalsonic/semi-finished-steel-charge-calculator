export async function checkRelease(current, request = fetch, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await request("https://api.github.com/repos/fullmetalsonic/semi-finished-steel-charge-calculator/releases/latest",
      { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) return null;
    const data = await response.json();
    if (data.draft !== false || data.prerelease !== false || typeof data.tag_name !== "string" ||
        !/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(data.tag_name)) return null;
    const latest = data.tag_name.replace(/^v/, "");
    const local = current.split(".").map(Number);
    const difference = latest.split(".").map((n,i) => Number(n) - local[i]).find(n => n !== 0);
    return { latest, newer: difference > 0 };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
