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
});
page.setDefaultTimeout(90000);
const errors = [],
  requests = [];
page.on("pageerror", (e) => {
  console.error(e);
  errors.push(e.message);
});
page.on("console", (m) => {
  if (m.type() === "error" && !m.text().includes("404")) {
    console.log(m.text());
    errors.push(m.text());
  }
});
try {
  await page.route("**/*", (r) => {
    if (r.request().url().startsWith("http://127.0.0.1/"))
      return r.fulfill({ path: "AETHER-OC.html", contentType: "text/html" });
    requests.push(r.request().url());
    return r.abort();
  });
  const tap = (name) =>
    page.getByRole("button", { name, exact: true }).first().tap();
  await page.goto("http://127.0.0.1/play#inspect");
  await page.getByLabel("Blade overlooking the outer gates").waitFor();
  await page.screenshot({ path: "scratch/Blade.png" });
  await tap("Settings");
  assert.doesNotMatch(
    await page.locator("body").innerText(),
    /api key|gemini|openai|No matching rule/i,
  );
  assert.equal(await page.locator("input[type=password]").count(), 0);
  await page.getByText("Download Offline AI Brain").waitFor();
  await tap("Save settings");
  await tap("Enter World");
  await page.locator(".profile").filter({ hasText: "Blade" }).waitFor();
  await page.locator(".blade-avatar").waitFor();
  await page.screenshot({ path: "scratch/play.png" });
  assert.ok(
    await page.evaluate(() => {
      const g = window.sandbox;
      return (
        g.player.body.getObjectByName("Eclipse katana")?.isBone &&
        g.pipe.u.eyeMap.value.image.width === 1024
      );
    }),
  );
  await page.evaluate(() => {
    const g = window.sandbox;
    g.yaw = Math.PI;
    g.zoom = 0.45;
    g.pitch = 0.08;
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "scratch/front.png" });
  await page.evaluate(() => {
    const g = window.sandbox;
    g.yaw = 0;
    g.zoom = 1;
  });
  console.log("Blade OK");
  const mech =
    "Summon a massive mech that I can ride/control. Make sure it can shoot and fly";
  await page.locator(".hud .imagine").tap();
  await page.locator("textarea").fill(mech);
  await page.locator(".solid").tap();
  await page
    .locator(".mech-hud[data-view=cockpit] .spells[data-shape=grid]")
    .waitFor();

  assert.ok(
    await page.evaluate(() => {
      const g = window.sandbox;
      return (
        g.pilot &&
        g.player.oc.fly &&
        g.player.body.limbs.length === 4 &&
        g.player.oc.scale >= 4
      );
    }),
  );
  await page.getByLabel("Throttle").waitFor();
  await tap("Fire cannons");
  await tap("Fly");
  await page.screenshot({ path: "scratch/piloting.png" });
  console.log("Pilot OK");
  await tap("Dismount");
  await tap("Pilot");
  await tap("Dismount");
  await tap("AI OC Summon");

  const refs = await page.evaluate(() =>
    [0, 1, 2, 3].map((i) => {
      const c = document.createElement("canvas");
      c.width = 180;
      c.height = 200;
      const ctx = c.getContext("2d");
      ctx.fillStyle = ["#9d4522", "#322144", "#7bcfef", "#ffca38"][i];
      ctx.beginPath();
      ctx.ellipse(90, 100, 75 - i * 14, 45 + i * 5, 0, 0, 7);
      ctx.fill();
      for (let j = 0; j < 4; j++) ctx.fillRect(25 + j * 37, 120, 13, 62);
      return c.toDataURL().split(",")[1];
    }),
  );
  for (let i = 0; i < 4; i++) {
    await page
      .locator("input[type=file]")
      .nth(i)
      .setInputFiles({
        name: "view.png",
        mimeType: "image/png",
        buffer: Buffer.from(refs[i], "base64"),
      });
    await page.locator(".slots img").nth(i).waitFor();
  }
  await page
    .locator("textarea")
    .fill("Quill, a winged fox with three tails and caster radial spells");
  await tap("Summon & Play");
  await page.locator(".flight-hud .spells[data-shape=radial]").waitFor();
  assert.ok(
    await page.evaluate(() => {
      const g = window.sandbox,
        b = g.player.body;
      return (
        b.limbs.length === 4 &&
        b.wings.length === 2 &&
        b.chains.length >= 21 &&
        g.player.oc.profile.length === 16 &&
        g.pipe.renderer.getContext().getError() === 0
      );
    }),
  );
  await page.reload();
  await tap("Enter World");
  await page.locator(".hud .imagine").tap();
  await page.locator(".replays summary").tap();
  await page.locator(".replays button").first().tap();
  await page.locator(".mech-hud").waitFor();
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log("Offline image synthesis, cockpit and cache passed");
} finally {
  await browser.close();
}
