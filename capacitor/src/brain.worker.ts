import { pipeline, env, RawImage } from "@huggingface/transformers";
import {
  CreateMLCEngine,
  prebuiltAppConfig,
  type MLCEngine,
} from "@mlc-ai/web-llm";
const qwen = "Qwen3.5-2B-q4f16_1-MLC";
const actions = [
  ["pilot", "pilot a giant armored robot mech suit with guns and thrusters"],
  ["dogfight", "fly through the sky like a jet fighter pilot dogfight"],
  ["board", "skate and drift on a floating hoverboard"],
  ["dragon", "summon an enormous mythical fire breathing winged dragon"],
  ["beast", "a quadruped wolf fox lion cat or animal familiar"],
  ["construct", "a levitating geometric construct floating crystal orb"],
  ["humanoid", "anime human swordsman warrior knight hero girl boy"],
  ["shrine", "create an ancient floating temple island"],
  ["crystals", "grow a forest of glowing crystals"],
  ["storm", "lightning rain storm dark weather"],
  ["zero", "weightlessness float in outer space without gravity"],
  ["freeze", "slow time around me"],
  ["sunset", "sun goes down dusk orange sky"],
  ["caster", "mage wizard sorcerer with magic spells"],
  ["boss", "spawn a powerful monster enemy to fight"],
];
const choice = (values: string[]) => ({ type: "string", enum: values });
const schema = JSON.stringify({
  type: "object",
  additionalProperties: false,
  properties: {
    action: choice([
      "world",
      "pilot",
      "play",
      "boss",
      "companion",
      "rival",
      "board",
      "shrine",
      "crystals",
      "bike",
    ]),
    plan: choice([
      "humanoid",
      "beast",
      "dragon",
      "serpent",
      "construct",
      "mech",
    ]),
    element: choice([
      "crimson",
      "wind",
      "ice",
      "fire",
      "water",
      "lightning",
      "light",
      "shadow",
      "earth",
      "nature",
      "cosmic",
    ]),
    layout: choice(["classic", "flight", "mech", "dogfight", "zero", "radial"]),
    weather: choice([
      "Clear",
      "Starfall",
      "Thunderstorm",
      "Crimson Eclipse",
      "Zero Gravity",
    ]),
    biome: choice([
      "Meadow",
      "Snow",
      "Desert",
      "Sakura",
      "Volcanic",
      "Forest",
      "Ocean",
    ]),
    ...Object.fromEntries(
      [
        "gravity",
        "timeScale",
        "speed",
        "scale",
        "hour",
        "arms",
        "legs",
        "wings",
        "tails",
        "jumps",
        "power",
        "dash",
        "hair",
      ].map((k) => [k, { type: "number" }]),
    ),
    ...Object.fromEntries(
      ["hover", "horns", "ears", "blade", "fly", "wall", "blink"].map((k) => [
        k,
        { type: "boolean" },
      ]),
    ),
    name: { type: "string" },
    sky: { type: "string" },
    palette: {
      type: "array",
      items: { type: "string" },
      minItems: 4,
      maxItems: 4,
    },
    abilities: {
      type: "array",
      items: { type: "string" },
      minItems: 6,
      maxItems: 6,
    },
  },
  required: ["action"],
});
env.allowLocalModels = false;
env.useBrowserCache = true;
env.useWasmCache = true;
env.backends.onnx.wasm!.numThreads = 1;
let encoder: any,
  vision: any,
  llm: MLCEngine | undefined,
  vectors: number[][] = [],
  backend = "wasm";
const progress = (fraction: number, label: string) =>
  postMessage({ fraction, label });
const loadPipe = pipeline as any;
async function models(device: string) {
  const options = (offset: number, label: string) => ({
    device,
    dtype: "q8",
    progress_callback: (p: any) => {
      if (p.status === "progress" && Number.isFinite(p.progress))
        progress(offset + 0.002 * p.progress, label);
    },
  });
  progress(0.01, "Loading MiniLM");
  encoder = await loadPipe(
    "feature-extraction",
    "Xenova/all-MiniLM-L6-v2",
    options(0.02, "MiniLM"),
  );
  vectors = (
    await encoder(
      actions.map((a) => a[1]),
      { pooling: "mean", normalize: true },
    )
  ).tolist();
  progress(0.23, "Loading ResNet");
  vision = await loadPipe(
    "image-classification",
    "Xenova/resnet-18",
    options(0.24, "ResNet"),
  );
  backend = device;
}
async function load(restore: boolean, compact: boolean) {
  // On restart a missing cache must never silently trigger a large download.
  const nativeFetch = self.fetch.bind(self);
  if (restore) self.fetch = async () => new Response(null, { status: 404 });
  // ResNet is image-only. The generic pipeline still probes for a tokenizer on every load.
  env.fetch = (url, init) =>
    String(url).endsWith("resnet-18/resolve/main/tokenizer_config.json")
      ? Promise.resolve(new Response(null, { status: 404 }))
      : self.fetch(url, init);
  try {
    const gpu = await (navigator as any).gpu
      ?.requestAdapter()
      .catch(() => null);
    if (gpu && !compact) {
      try {
        await models("webgpu");
      } catch {
        await encoder?.dispose();
        await models("wasm");
      }
    } else await models("wasm");
    if (gpu?.features.has("shader-f16") && !compact) {
      progress(0.46, "Loading Qwen 3.5 · 2B");
      try {
        llm = await CreateMLCEngine(qwen, {
          appConfig: { ...prebuiltAppConfig, cacheBackend: "cache" },
          initProgressCallback: (p) =>
            progress(0.46 + 0.53 * p.progress, "Qwen 3.5 · 2B"),
        });
      } catch {
        llm = undefined;
      }
    }
    postMessage({
      ready: true,
      label:
        (llm ? "Qwen + ResNet" : "MiniLM + ResNet") +
        " · " +
        backend.toUpperCase(),
      compact: compact || (!llm && backend === "wasm"),
    });
  } finally {
    self.fetch = nativeFetch;
  }
}
async function infer(text: string, images: string[], studio: boolean) {
  const labels: string[] = [];
  for (const uri of images.slice(0, 4))
    if (uri) {
      const img = await RawImage.fromBlob(await (await fetch(uri)).blob());
      const top = await vision(img, { top_k: 3 });
      labels.push(top.map((p: any) => p.label.split(",")[0]).join(", "));
    }
  const query = text + " " + labels.join(" ");
  const [v] = (
    await encoder(query.slice(0, 1500), { pooling: "mean", normalize: true })
  ).tolist();
  const ranks = vectors
    .map((a, i) => ({
      intent: actions[i][0],
      score: a.reduce((s, x, j) => s + x * v[j], 0),
    }))
    .sort((a, b) => b.score - a.score);
  let blueprint;
  if (llm)
    try {
      const result = await llm.chat.completions.create({
        messages: [
          {
            role: "system",
            content:
              "Generate a game blueprint. Use only requested fields. action play equips a new actor, pilot controls a rideable actor. For world changes omit character properties. Scale 1 is 2 meters, colors #rrggbb. abilities are six short unique names in beam, blink, shield, gravity, barrage, summon order.",
          },
          {
            role: "user",
            content:
              (studio ? "Create playable OC: " : "Imagine: ") +
              text.slice(0, 2100) +
              " Visual labels: " +
              labels.join("; "),
          },
        ],
        response_format: { type: "json_object", schema },
        extra_body: { enable_thinking: false },
        temperature: 0.15,
        max_tokens: 450,
      });
      blueprint = JSON.parse(result.choices[0].message.content || "{}");
    } catch {
      /* Preserve neural semantic ranking when the larger model cannot decode. */
    }
  return { labels, ...ranks[0], blueprint };
}
self.onmessage = async ({ data }) => {
  try {
    if (data.load) await load(data.restore, data.compact);
    else
      postMessage({
        id: data.id,
        result: await infer(data.text, data.images, data.studio),
      });
  } catch (e) {
    postMessage({ id: data.id, failure: String(e).slice(0, 180) });
  }
};
