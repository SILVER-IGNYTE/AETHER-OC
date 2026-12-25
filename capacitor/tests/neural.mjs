import { chromium } from "playwright";
import { existsSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 840, height: 480 },
    hasTouch: true,
  });
  page.on("console", (m) => console.log(m.type(), m.text().slice(0, 230)));
  page.on("pageerror", (e) => console.error(e.message));
  let cached = false;
  const files = [];
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "127.0.0.1")
      return r.fulfill({ path: "AETHER-OC.html", contentType: "text/html" });
    console.log("request", u.pathname);
    files.push(u.pathname);
    if (cached) return r.abort();
    const path =
      u.hostname === "huggingface.co"
        ? "scratch/hf" + u.pathname.replace("/resolve/main/", "/")
        : "node_modules/onnxruntime-web/dist/" + u.pathname.split("/").pop();
    if (!existsSync(path)) return r.fulfill({ status: 404 });
    return r.fulfill({
      path,
      headers: { "Access-Control-Allow-Origin": "*" },
      contentType: path.endsWith(".mjs")
        ? "application/javascript"
        : path.endsWith(".wasm")
          ? "application/wasm"
          : path.endsWith(".json")
            ? "application/json"
            : "application/octet-stream",
    });
  });
  await page.goto("http://127.0.0.1/play#inspect");
  const settings = () =>
    page.getByRole("button", { name: "Settings", exact: true }).first().tap();
  const wait = async () => {
    await page.waitForFunction(
      () =>
        /WASM|unavailable/.test(
          document.querySelector(".brain")?.textContent || "",
        ),
      null,
      { timeout: 90000 },
    );
    console.log(await page.locator(".brain").innerText());
    assert.match(await page.locator(".brain").innerText(), /WASM/);
  };
  await settings();
  await page.getByText(/Compact CPU download/).tap();
  await wait();
  cached = true;
  files.length = 0;
  await page.reload();
  await settings();
  await wait();
  await page.getByText("Save settings").tap();
  await page.getByRole("button", { name: "AI OC Summon", exact: true }).tap();
  for (let i = 0; i < 4; i++) {
    await page
      .locator("input[type=file]")
      .nth(i)
      .setInputFiles("public/title.webp");
    await page.locator(".slots img").nth(i).waitFor();
  }
  await page
    .locator("textarea")
    .fill("Kairo, a silver knight with wings and a sword");
  await page.getByText("Summon & Play").tap();
  await page.waitForFunction(() => window.sandbox, null, { timeout: 90000 });
  console.log(
    "Inferred",
    await page.evaluate(() => window.sandbox.player.oc.name),
  );
  const entry = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("aether-runtime-v3");
        req.onsuccess = () => {
          const q = req.result
            .transaction("bundles")
            .objectStore("bundles")
            .getAll();
          q.onsuccess = () => resolve(q.result[0]);
        };
      }),
  );
  assert.match(entry.source, /WASM/);
  assert.equal(entry.views, 4);
  await page.locator(".hud .imagine").tap();
  await page
    .locator("textarea")
    .fill("Let me skate and drift on a floating skateboard");
  await page.locator(".solid").tap();
  await page.locator(".mount-hud").waitFor({ timeout: 60000 });
  console.log("Offline MiniLM paraphrase to hoverboard passed");
  assert.deepEqual(files, []);
} finally {
  await browser.close();
}
