import assert from "node:assert/strict";
import { parse, compile, initial, sanitize, summon } from "../src/imagine.ts";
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
const original = globalThis.fetch;
try {
  for (const provider of ["Gemini", "OpenAI"]) {
    for (const oc of [true, false]) {
      const obj = oc
        ? {
            plan: "construct",
            name: "Lumi",
            hover: true,
            legs: 0,
            parts: [
              {
                shape: "gem",
                pos: [1, 1, 1],
                size: [1, 2, 1],
                color: "#abcdef",
              },
            ],
          }
        : { gravity: 1.75, biome: "Snow", spawn: "boss" };
      globalThis.fetch = async (url, init) => {
        const body = JSON.parse(init.body);
        assert.ok(!url.includes("TEST-KEY"));
        assert.equal(init.redirect, "error");
        if (provider === "Gemini") {
          assert.equal(init.headers["x-goog-api-key"], "TEST-KEY");
          assert.equal(body.contents[0].parts[1].inlineData.data, "QUJD");
          return Response.json({
            candidates: [
              { content: { parts: [{ text: JSON.stringify(obj) }] } },
            ],
          });
        }
        assert.equal(init.headers.Authorization, "Bearer TEST-KEY");
        assert.equal(
          body.messages[0].content[1].image_url.url,
          "data:image/png;base64,QUJD",
        );
        return Response.json({
          choices: [{ message: { content: JSON.stringify(obj) } }],
        });
      };
      assert.deepEqual(
        await compile(
          { ...initial, provider, key: "TEST-KEY" },
          "test",
          ["data:image/png;base64,QUJD"],
          oc,
          new AbortController().signal,
        ),
        obj,
      );
    }
  }
} finally {
  globalThis.fetch = original;
}
console.log(
  "Parser, character generation, validation and mocked provider checks passed.",
);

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
let callCount = 0;
try {
  globalThis.fetch = async (url, init) => {
    callCount++;
    const payload = JSON.parse(init.body);
    assert.equal(payload.messages[0].content.length, 5);
    return Response.json({
      choices: [
        {
          message: {
            content:
              callCount === 1
                ? '{"bad":'
                : JSON.stringify({
                    worldScript: "gravity(2*t);wind(0.5+t);clock(t*24)",
                    hud: {
                      camera: "orbit",
                      layout: "flight",
                      bindings: { left: "spell2" },
                    },
                  }),
          },
        },
      ],
    });
  };
  const patch = await compile(
    { ...initial, provider: "OpenAI", key: "dummy" },
    "Tilt the heavens",
    Array(4).fill("data:image/png;base64,QUJD"),
    false,
    new AbortController().signal,
    true,
  );
  assert.equal(callCount, 2);
  assert.equal(patch.cycle.frames[120].gravity, 1);
  assert.equal(patch.hud.camera, "orbit");
  assert.equal(patch.bindings.left, "spell2");
} finally {
  globalThis.fetch = original;
}
console.log(
  "Isolated builder, shader, world cycle and OpenAI repair tests passed.",
);
