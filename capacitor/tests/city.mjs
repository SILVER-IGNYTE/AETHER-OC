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
  await page.goto("http://127.0.0.1/play#inspect");
  await page.evaluate(() => document.fonts.ready);
  const shot = async (name) => {
    await page.screenshot({ path: "scratch/" + name + ".png" });
    console.log(name);
  };
  await shot("title");
  await page.locator(".primary").tap();
  await page.getByText(/Neon City · Clear/).waitFor();
  await page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
  });
  await shot("city");
  const imagine = async (text) => {
    await page.locator(".hud .imagine").tap();
    await page.locator("textarea").fill(text);
    await page.locator(".solid").tap();
    await page.locator(".modal").waitFor({ state: "detached" });
  };
  const state = () =>
    page.evaluate(() => {
      const g = window.sandbox,
        p = g.player,
        l = g.land;
      return {
        plan: p.oc.plan,
        profile: p.oc.profile.length,
        side: p.oc.sideProfile?.length,
        limbs: p.body.limbs.length,
        wings: p.body.wings.length,
        tails: p.body.chains.length,
        meshes: p.body.getObjectsByProperty("isMesh", true).length,
        actors: g.actors.map((a) => [a.oc.plan, a.oc.palette[0], a.oc.scale]),
        builds: l.builds.map((b) => b.kind),
        gravity: g.world.gravity,
        speed: p.oc.speed,
        power: g.power,
        ox: l.ox,
        oz: l.oz,
        flat: l.height(0, -185) === l.height(31, -221),
        gl: g.pipe.renderer.getContext().getError(),
      };
    });
  await imagine("switch to aerial dogfight controls");
  await page.locator(".dogfight-hud .bank-controls").waitFor();
  await shot("flight");
  await imagine("give me a hoverboard and time-slow");
  await page.locator(".mount-hud").waitFor();
  assert.equal(await page.evaluate(() => window.sandbox.world.timeScale), 0.3);
  await page.locator(".ride").tap();
  await imagine("make everything zero-gravity");
  await page.locator(".zero-hud").waitFor();
  assert.equal((await state()).gravity, 0);
  await imagine("reset");
  const gates = await page.evaluate(() => {
    const l = window.sandbox.land;
    return [0, 1, 2, 3].map((i) => {
      const a = (i * Math.PI) / 2;
      const test = (x) =>
        l.collide(
          {
            x: Math.sin(a) * 132 + x * Math.cos(a),
            y: 0,
            z: Math.cos(a) * 132 - x * Math.sin(a),
          },
          0.3,
        );
      return !test(0) && test(19);
    });
  });
  assert.ok(gates.every(Boolean));
  await imagine("Go to north gate, speed 6x");
  await shot("gate");
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.sandbox.player.z < -134, null, {
    timeout: 90000,
  });
  await page.keyboard.up("w");
  console.log("Walked through north gate");
  await imagine("Go to plains, 0.25x gravity, speed 3x, spell power 2x, noon");
  await page.getByText(/Meadow · Clear/).waitFor();
  await shot("plains");
  let result = await state();
  console.log(result);
  assert.ok(
    result.flat &&
      result.oz === -192 &&
      result.gravity === 0.25 &&
      result.speed === 3 &&
      result.power === 2,
  );
  await imagine("Build a floating shrine island");
  await shot("shrine");
  await imagine("Create a crystal forest");
  await imagine("Spawn a rideable hover-bike");
  await page.locator(".ride").tap();
  await page.getByText("Dismount").waitFor();
  await page.locator(".ride").tap();
  await imagine("Go to city, summon a giant crimson dragon");
  await shot("dragon");
  result = await state();
  console.log(result);
  assert.deepEqual(result.builds, ["shrine", "crystals", "bike"]);
  assert.equal(result.actors[0][0], "dragon");
  assert.ok(result.actors[0][2] >= 3);
  await imagine("reset");
  await page.getByRole("button", { name: "AI OC Summon" }).tap();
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
    .fill(
      "Akari, a winged fox with four legs, three tails, blink, energy shards and a fire beam",
    );
  await page.getByText("Summon & Play").tap();
  await page.locator(".profile").filter({ hasText: "Akari" }).waitFor();
  await shot("akari");
  result = await state();
  console.log(result);
  assert.ok(
    result.plan === "beast" &&
      result.profile === 16 &&
      result.side === 16 &&
      result.wings === 2 &&
      result.limbs === 4 &&
      result.tails >= 21 &&
      result.meshes > 20 &&
      result.gl === 0,
  );
  assert.ok(
    await page.evaluate(() =>
      window.sandbox.player.body.chains.every((c) => c.bone.isBone),
    ),
  );
  await page.locator(".flight-hud").waitFor();
  await page.locator(".spells button").first().tap();
  const effects = await page.evaluate(() => {
    const g = window.sandbox;
    const records = [];
    for (let i = 0; i < 6; i++) {
      if (i) g.cast(i);
      const states = new Set([g.combat.stage]);
      for (let n = 0; n < 340 && g.combat.stage !== "idle"; n++) {
        g.simulate(1 / 60);
        if (!states.has(g.combat.stage)) g.pipe.draw(g.world, g.t);
        states.add(g.combat.stage);
      }
      records.push([...states]);
    }
    return {
      records,
      companion: g.actors.some((a) => a.role === "companion"),
      atlas: g.pipe.maps.map((a) => a.image.width),
      metrics: g.player.body.metrics,
      gl: g.pipe.renderer.getContext().getError(),
    };
  });
  console.log(effects);
  assert.equal(effects.gl, 0);
  assert.ok(effects.companion && effects.metrics.radius > 0);
  assert.deepEqual(effects.atlas, [2048, 2048, 2048, 2048, 2048, 2048]);
  for (const phases of effects.records)
    assert.deepEqual(phases, ["wind-up", "active", "impact", "idle"]);
  await imagine("reset");
  await page.getByRole("button", { name: "AI OC Summon" }).tap();
  await page
    .locator("textarea")
    .fill("Atlas, a colossal mech with four arms, two legs and a laser");
  await page.getByText("Summon & Play").tap();
  await page.locator(".mech-hud .aim-switch").waitFor();
  assert.equal((await state()).limbs, 6);
  await shot("mech");
  assert.ok(
    await page.evaluate(() => window.sandbox.player.body.metrics.height > 10),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
