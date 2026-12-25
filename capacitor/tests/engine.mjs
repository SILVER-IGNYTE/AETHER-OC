import assert from "node:assert/strict";
import { parse, sanitize, summon } from "../src/imagine.ts";
assert.deepEqual(
  parse(
    "gravity 0.25x, speed 3x, sunset and snowy meadows, blue sky, triple jump",
  ),
  {
    gravity: 0.25,
    speed: 3,
    hour: 18,
    biome: "Snow",
    sky: "#3777ff",
    jumps: 3,
  },
);
assert.equal(parse("set time to 12:00").timeScale, undefined);
assert.equal(parse("time speed 0.3x").speed, undefined);
assert.equal(parse("half gravity").gravity, 0.5);
assert.equal(parse("Spawn 2 rivals").count, 2);
assert.equal(parse("I want to fly and blink").blink, true);
assert.equal(parse("zero gravity").gravity, 0);
assert.equal(parse("Starfall over a snowy meadow").hour, 22);
assert.equal(parse("Crimson eclipse and a purple sky").sky, "#9f64ee");
assert.equal(parse("thunderstorm").weather, "Thunderstorm");
assert.equal(parse("low gravity, slow motion").timeScale, 0.3);
assert.equal(parse("a ".repeat(3050) + "snow").biome, "Snow");
assert.deepEqual(
  sanitize({
    injection: "code",
    gravity: 999,
    sky: "invalid",
    spawn: "invalid",
    count: -49,
    weather: "Clear",
    rig: { scale: -2, parts: [null], legs: 45 },
  }),
  {
    gravity: 8,
    count: 1,
    weather: "Clear",
    rig: { scale: 0.08, parts: [], legs: 12 },
  },
);
const fox = await summon(
  "Kiri, a tiny gliding nine-tailed fox. Triple jump, blink. Spells: Bolt, Nova, Shield, Whirl, Rain, Heal",
  [],
);
assert.equal(fox.tails, 9);
assert.equal(fox.legs, 4);
assert.equal(fox.jumps, 3);
assert.equal(fox.blink, true);
assert.deepEqual(
  fox.spells.map((s) => s.kind),
  [0, 1, 2, 3, 4, 5],
);
for (const [text, plan] of [
  ["Eastern dragon", "serpent"],
  ["Western dragon", "dragon"],
  ["six-winged seraph", "humanoid"],
  ["hovering geometric construct", "construct"],
])
  assert.equal((await summon(text, [])).plan, plan);
const keymap = await summon(
  "Ena, a wind knight. Swipe left to blink. Swipe up to cast spell 4.",
  [],
);
assert.deepEqual(keymap.bindings, { left: "blink", up: "spell4" });
assert.equal(keymap.blink, true);

import { buildRuntime, cycle, wave } from "../src/runtime.ts";
assert.throws(() =>
  buildRuntime({ builder: "window.fetch('https://example.invalid')" }),
);
assert.throws(() => buildRuntime({ builder: "while(true) {}" }));
assert.throws(() => buildRuntime({ builder: "repeat(100,i=>{echo()})" }));
assert.throws(() => wave("sin(a); discard;"));
assert.throws(() => cycle("wind(1/0)", 2));
assert.equal(cycle("gravity(2*t);clock(t*24)", 4).frames[120].hour, 12);
assert.match(wave("cos(3*a + t)"), /cos/);

import { synthesize } from "../src/synthesis.ts";
const suit = await synthesize(
  "Summon a massive mech that I can ride/control. Make sure it can shoot and fly",
  [],
  false,
);
assert.equal(suit.ride, true);
assert.equal(suit.actor.plan, "mech");
assert.ok(suit.actor.fly && suit.actor.scale >= 4);
assert.equal(suit.actor.hud.camera, "cockpit");
const neural = await synthesize("Shimmer", [], false, {
  intent: "sunset",
  score: 0.6,
  labels: [],
  blueprint: {
    action: "play",
    plan: "dragon",
    wings: 4,
    fly: true,
    element: "ice",
  },
});
assert.equal(neural.actor.wings, 4);
assert.equal(neural.actor.plan, "dragon");
console.log("Offline scene compiler, parser, shaders and rig checks passed");
