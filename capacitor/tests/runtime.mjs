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
const rig = (rideable) => ({
  name: rideable ? "Obsidian" : "Quill",
  scale: rideable ? 4 : 1,
  plan: rideable ? "mech" : "beast",
  fly: true,
  runtime: {
    rideable,
    hud: {
      layout: rideable ? "mech" : "flight",
      camera: rideable ? "cockpit" : "chase",
      arrangement: rideable ? "grid" : "radial",
      bindings: { up: "spell4" },
    },
    builder:
      `paint(0,0,360,240,202);
mesh('root','rock','#213457',0,.32,0,.94,1,1,0,0,0,.8);
mesh('root','gem','#ee5533',0,.36,.47,.31,.4,.2,0,0,0,2);
mesh('root','orb','#4079a0',0,.98,0,.6,.56,.71,0,0,0,1);
repeat(2,i=>{bone('leg'+i,'root',i*.56-.28,0,0,'leg');mesh('leg'+i,'rod','#616bad',0,-.5,0,.32,1,.38,0,0,0,.6);});
bone('fin','root',0,.71,.32,'spring');mesh('fin','spike','#ffbf66',0,.38,0,.14,.8,.17,.6,0,0,.4);` +
      (rideable
        ? ""
        : "bone('tail','root',0,.15,.43,'spring');mesh('tail','rod','#93dfee',0,0,.6,.2,1.2,.2,1.57,0,0,.3);"),
    spells: ["Pierce", "Haste", "Veil", "Mirror", "Cure", "Call"].map(
      (name, i) => ({
        name,
        wave: "sin(a*" + (i + 2) + "+t*7)",
        icon: name[0],
        color: "#ff8d62",
        charge: 0.15,
        duration: 0.55,
        cooldown: 1,
        onCharge: "tone(300,600,.2);",
        onCast: [
          "strike(2,7,15);",
          "push(3,2);",
          "shield(2);",
          "echo();",
          "heal(10);",
          "summon();",
        ][i],
        onTick: "vfx(t*4,1,6," + (i + 2) + ",1,1);",
        onHit: "heal(3);",
      }),
    ),
  },
});
try {
  await page.route("**/*", (r) => {
    const url = r.request().url();
    if (url.startsWith("http://127.0.0.1/"))
      return r.fulfill({ path: "AETHER-OC.html", contentType: "text/html" });
    if (!url.startsWith("https://generativelanguage.googleapis.com/"))
      return r.abort();
    const parts = r.request().postDataJSON().contents[0].parts;
    requests.push([url, parts.length]);
    if (requests.length === 1) return r.fulfill({ status: 404, json: {} });
    const payload = parts.length === 5 ? rig(false) : { rig: rig(true) };
    if (requests.length === 2)
      payload.rig.runtime.builder = "fetch('https://invalid.test');";
    return r.fulfill({
      json: {
        candidates: [
          { content: { parts: [{ text: JSON.stringify(payload) }] } },
        ],
      },
    });
  });
  const home = "http://127.0.0.1/play#inspect";
  await page.goto(home);
  await page.screenshot({ path: "scratch/runtime-title.png" });
  const tap = async (name) =>
    page.getByRole("button", { name, exact: true }).first().tap();
  await tap("Settings");
  await tap("Gemini");
  await page.getByPlaceholder("Paste your key").fill("TEST-KEY");
  await tap("Save settings");
  await tap("Enter World");
  const mech = "Make me a giant mech that I can ride and control";
  await page.locator(".hud .imagine").tap();
  await page.locator("textarea").fill(mech);
  await page.locator(".solid").tap();
  await page
    .locator(".mech-hud[data-view=cockpit] .spells[data-shape=grid]")
    .waitFor();
  assert.equal(requests.length, 3);
  assert.match(requests[0][0], /3.8-flash/);
  assert.match(requests[1][0], /3.5-flash-lite/);
  assert.ok(
    await page.evaluate(
      () =>
        window.sandbox.pilot && window.sandbox.player.body.limbs.length === 2,
    ),
  );
  console.log("Repair and cockpit OK");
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
  await page.locator("textarea").fill("Quill, a winged beast");
  await tap("Summon & Play");
  await page.locator(".flight-hud .spells[data-shape=radial]").waitFor();
  assert.equal(requests[3][1], 5);
  await page.screenshot({ path: "scratch/runtime-beast.png" });
  const stats = await page.evaluate(() => {
    const g = window.sandbox,
      p = g.player;
    g.spawn(p.oc, "rival");
    Object.assign(g.actors.at(-1), { x: p.x, z: p.z - 2, timer: 60 });
    p.hp = 70;
    const records = [];
    for (let i = 0; i < 6; i++) {
      g.cast(i);
      for (let j = 0; j < 100; j++) {
        g.simulate(1 / 60);
        if (j === 18) g.pipe.draw(g.world, g.t);
      }
      g.pipe.draw(g.world, g.t);
      records.push([g.combat.stage, p.hp, g.combat.frame]);
    }
    return {
      records,
      chains: p.body.chains.length,
      binding: p.oc.bindings.up,
      gl: g.pipe.renderer.getContext().getError(),
    };
  });
  console.log(stats);
  assert.equal(stats.gl, 0);
  assert.equal(stats.records[0][1], 73);
  assert.equal(stats.binding, "spell4");
  assert.equal(stats.chains, 2);
  assert.ok(
    stats.records.every(([phase, hp, n]) => phase === "idle" && n === 7),
  );
  await page.reload();
  await tap("Enter World");
  await page.locator(".hud .imagine").tap();
  await page.locator(".replays summary").tap();
  await tap(mech);
  await page.locator(".mech-hud").waitFor();
  assert.equal(requests.length, 4);
  assert.deepEqual(errors, []);
  console.log("Runtime and offline replay OK");
} finally {
  await browser.close();
}
