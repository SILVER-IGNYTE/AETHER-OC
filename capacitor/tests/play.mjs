import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("scratch", { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/chromium",
  headless: true,
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1366, height: 768 },
  hasTouch: true,
});
const errors = [];
page.on("console", (m) => {
  if (["warning", "error"].includes(m.type())) console.log(m.text());
  if (m.type() === "error") errors.push(m.text());
});
page.on("pageerror", (m) => {
  console.error(m);
  errors.push(m.message);
});
const shot = async (name) => {
  await page.screenshot({
    path: "scratch/" + name + ".png",
    animations: "disabled",
  });
  console.log(name);
};
const click = async (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
try {
  await page.goto(process.env.GAME_URL || "http://127.0.0.1:4173/", {
    waitUntil: "networkidle",
  });
  await page.evaluate(() => document.fonts.ready);
  await shot("title");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("portrait");
  await page.setViewportSize({ width: 1120, height: 700 });
  await page.locator(".primary").tap();
  await page.locator(".weather").filter({ hasText: "Clear" }).waitFor();
  await page.waitForTimeout(1300);
  await shot("world");
  console.log(
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      return {
        error: gl.getError(),
        w: gl.drawingBufferWidth,
        h: gl.drawingBufferHeight,
      };
    }),
  );
  await click("Imagine");
  await page
    .locator("textarea")
    .fill(
      "Starfall over a snowy meadow, gravity 0.35x, grant me blink and summon a boss",
    );
  await shot("imagine");
  await page.locator(".solid").click();
  await page.getByText(/Neon City · Starfall/).waitFor();
  await page.locator(".boss").waitFor();
  await page.keyboard.press("1");
  await shot("snow");
  await click("AI OC Summon");
  await page
    .locator("textarea")
    .fill(
      "Kiri, a small white nine-tailed fox with 2 wings, fire, blink, triple jump. Spells: Ember Bolt, Flame Nova, Shield, Vortex, Meteor, Heal",
    );
  for (let slot = 0; slot < 4; slot++) {
    await page
      .locator("input[type=file]")
      .nth(slot)
      .setInputFiles("android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png");
    await page.locator(".slots img").nth(slot).waitFor();
  }
  assert.equal(await page.locator(".slots img").count(), 4);
  await shot("studio");
  await click("Summon & Play");
  await page.locator(".profile").filter({ hasText: "Kiri" }).waitFor();
  await shot("fox");
  await click("OC Roster");
  await page.getByRole("button", { name: "companion" }).last().click();
  await click("Photo mode");
  await shot("photo");
  await click("Exit photo mode");
  await page.reload({ waitUntil: "networkidle" });
  await click("AI OC Summon");
  await page.getByText("Roster (1)").click();
  await page.getByText("Kiri").waitFor();
  await shot("roster");
  assert.deepEqual(errors, []);
  console.log("Browser checks passed.");
} finally {
  await browser.close();
}
