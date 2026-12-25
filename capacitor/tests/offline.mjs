import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("scratch", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 840, height: 480 },
  hasTouch: true,
  offline: true,
});
const errors = [];
page.on("request", (r) => {
  if (r.resourceType() !== "document" && /^https?:/.test(r.url()))
    errors.push(r.url());
});
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error") {
    console.error(m.text());
    errors.push(m.text());
  }
});
try {
  await page.route("http://127.0.0.1/play", (r) =>
    r.fulfill({ path: "AETHER-OC.html", contentType: "text/html" }),
  );
  await page.goto("http://127.0.0.1/play");
  await page.getByRole("button", { name: "Enter World" }).tap();
  await page.getByText(/Neon City · Clear/).waitFor();
  await page.getByRole("button", { name: "Settings" }).tap();
  await page.locator("input[type=checkbox]").check();
  await page.getByText("Save settings").tap();
  await page.getByText(/FPS/).waitFor();
  await page.keyboard.down("w");
  await page.waitForFunction(() =>
    /,-?\s*-\d+/.test(document.querySelector(".hud-left>small").textContent),
  );
  await page.keyboard.up("w");
  console.log("Movement OK");
  const imagine = async (text) => {
    await page.locator(".hud .imagine").tap();
    await page.locator("textarea").fill(text);
    await page.locator(".solid").tap();
    await page.locator(".modal").waitFor({ state: "detached" });
  };
  await imagine("Give me teleport blink and dash 6x. Thunderstorm, sky gray");
  await page.getByText(/Thunderstorm/).waitFor();
  for (let i = 0; i < 2; i++) {
    await page.locator(".dash").tap();
    if (i === 0)
      await page.waitForFunction(
        () =>
          document
            .querySelector(".hud-left>small")
            .textContent.match(/-\d+/)?.[0] < -50,
      );
    if (i === 0)
      await page.evaluate(async () => {
        for (let i = 0; i < 13; i++) await new Promise(requestAnimationFrame);
      });
  }
  await page.waitForFunction(
    () =>
      document.querySelector(".hud-left>small").textContent.match(/-\d+/)?.[0] <
      -100,
  );
  console.log("Origin crossing OK");
  await imagine("reset, crimson eclipse, spawn 2 rivals");
  await page.getByText(/Crimson Eclipse/).waitFor();
  await page.locator(".boss").waitFor();
  await page.locator(".slash").tap();
  await imagine("dismiss, zero gravity");
  await page.getByText(/Zero Gravity/).waitFor();
  await page.locator(".fly").tap();
  await page.getByText("Land", { exact: true }).waitFor();
  await page.getByLabel("Descend").tap();
  await page.screenshot({ path: "scratch/offline.png" });
  const code = await page.evaluate(() =>
    document.querySelector("canvas").getContext("webgl2").getError(),
  );
  assert.equal(code, 0);
  assert.deepEqual(errors, []);
  console.log("Standalone offline, weather, controls, WebGL checks passed.");
} finally {
  await browser.close();
}
