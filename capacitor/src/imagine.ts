import {
  contract,
  buildRuntime,
  hud,
  programs,
  cycle,
  type Script,
  type Runtime,
  type HUD,
} from "./runtime.ts";
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export const weathers = [
  "Clear",
  "Starfall",
  "Thunderstorm",
  "Crimson Eclipse",
  "Zero Gravity",
] as const;
export const biomes = [
  "Meadow",
  "Snow",
  "Desert",
  "Sakura",
  "Volcanic",
  "Forest",
  "Ocean",
] as const;
export const plans = [
  "humanoid",
  "beast",
  "dragon",
  "serpent",
  "construct",
  "mech",
] as const;
type Plan = (typeof plans)[number];
export const elements: Record<string, string> = {
  wind: "#5fffe7",
  ice: "#96e4ff",
  fire: "#ff6432",
  water: "#2e9fff",
  lightning: "#c580ff",
  light: "#ffdb70",
  shadow: "#9456ff",
  earth: "#ff983b",
  nature: "#76fa88",
  cosmic: "#ff68cb",
};
const colors: Record<string, string> = {
  ...elements,
  red: "#ed374d",
  crimson: "#ad1541",
  orange: "#ff8433",
  yellow: "#ffe34f",
  gold: "#f5c159",
  golden: "#ffce74",
  green: "#41bf74",
  emerald: "#1fce9c",
  teal: "#18a99f",
  cyan: "#40eeff",
  turquoise: "#42edde",
  blue: "#3777ff",
  navy: "#15285e",
  indigo: "#523cbe",
  pink: "#ff97cd",
  rose: "#e24380",
  magenta: "#fd47e0",
  purple: "#9f64ee",
  violet: "#8752ff",
  lavender: "#b69dfd",
  black: "#17172d",
  white: "#fcfaff",
  silver: "#dde5ff",
  gray: "#888e9c",
  grey: "#979bad",
  brown: "#965337",
};
const colorPattern = "(#[a-f0-9]{6}|" + Object.keys(colors).join("|") + ")";
function tint(t: string, target: string) {
  const match =
    t.match(
      new RegExp(
        "\\b(?:" +
          target +
          ")\\b(?:\\s+(?:color|is|to|be|into|a|bright|dark|glowing|deep|of))*\\s*[:=]?\\s*" +
          colorPattern +
          "\\b",
      ),
    ) || t.match(new RegExp(colorPattern + "[- ]+(?:" + target + ")\\b"));
  return match ? colors[match[1]] || match[1] : undefined;
}
export type Moves = {
  fly: boolean;
  hover: boolean;
  blink: boolean;
  wall: boolean;
  jumps: number;
  speed: number;
  dash: number;
};
export const layouts = [
  "classic",
  "flight",
  "dogfight",
  "mech",
  "mount",
  "zero",
] as const;
export type Layout = (typeof layouts)[number];
export type Spell = {
  icon?: string;
  name: string;
  kind: number;
  color: string;
};
export type OC = Moves & {
  runtime?: Runtime;
  hud?: HUD;
  programs?: Script[];
  bindings?: Record<string, string>;
  id: string;
  name: string;
  plan: Plan;
  scale: number;
  wings: number;
  tails: number;
  legs: number;
  arms: number;
  horns: boolean;
  ears: boolean;
  blade: boolean;
  hair: number;
  palette: string[];
  width: number;
  depth: number;
  profile: number[];
  sideProfile?: number[];
  bands?: string[];
  element: string;
  spells: Spell[];
  description: string;
  image?: string;
  parts: Part[];
};
type Part = {
  shape: "orb" | "spike" | "box" | "gem";
  pos: number[];
  size: number[];
  color: string;
};
export const moves: Moves = {
  fly: false,
  hover: false,
  blink: false,
  wall: false,
  jumps: 2,
  speed: 1,
  dash: 1,
};
export const defaults = {
  weather: weathers[0] as (typeof weathers)[number],
  biome: biomes[0] as (typeof biomes)[number],
  gravity: 1,
  timeScale: 1,
  hour: 19,
  sky: "",
  sun: "",
  hazard: "",
  terrain: 0,
  aura: "",
  wind: 1,
};
export type World = typeof defaults;
export type Rewrite = Partial<
  World &
    Moves & {
      cycle: ReturnType<typeof cycle>;
      programs: Script[];
      layout: Layout;
      bindings: Record<string, string>;
      spawn: string;
      build: "board" | "bike" | "shrine" | "crystals";
      destination: "north" | "east" | "south" | "west" | "plains" | "city";
      power: number;
      recharge: number;
      count: number;
      reset: boolean;
      dismiss: boolean;
      spells: Spell[];
      element: string;
      rig: Partial<OC>;
      heal: boolean;
    }
>;
function numberWords(t: string) {
  return t.replace(
    /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
    (m) =>
      String(
        "zero one two three four five six seven eight nine ten eleven twelve"
          .split(" ")
          .indexOf(m),
      ),
  );
}
function multiplier(t: string, what: string) {
  const n = "(\\d*\\.?\\d+)\\s*(%|x|×|times)?";
  const m =
    t.match(
      new RegExp(
        "(?:" +
          what +
          ")\\b(?:\\s+(?:multiplier|factor|to|by|of|is|at|set|be))*\\s*[:=]?\\s*" +
          n,
      ),
    ) || t.match(new RegExp(n + "\\s*(?:" + what + ")\\b"));
  if (m) return +m[1] / (m[2] === "%" ? 100 : 1);
}
function movement(t: string) {
  const a: Partial<Moves> = {};
  for (const [key, pattern] of Object.entries({
    fly: "fly|flight|flying|soar",
    blink: "blink|teleport(?:ation)?",
    hover: "hover(?:ing)?|levitate",
    wall: "wall[ -]?run(?:ning)?",
  })) {
    if (new RegExp("\\b(?:" + pattern + ")\\b").test(t))
      Object.assign(a, {
        [key]: !new RegExp(
          "(?:no|disable|remove|without) (?:" + pattern + ")",
        ).test(t),
      });
  }
  const jumps =
    multiplier(t, "jumps?|jump count") ??
    (/infinite jump|unlimited jump/.test(t)
      ? 99
      : /triple.jump/.test(t)
        ? 3
        : /double.jump|multi.jump/.test(t)
          ? 2
          : /single.jump/.test(t)
            ? 1
            : undefined);
  const speed =
    multiplier(
      t.replace(/(?:time|game) speed/g, "dilation"),
      "(?:movement |run )?speed",
    ) ??
    (/hyper.speed|hyperspeed|supersonic|light speed/.test(t)
      ? 6
      : /super fast|super speed|high.speed|very fast/.test(t)
        ? 3
        : /fast|sprint|double speed/.test(t)
          ? 2
          : /slow speed|slow walk/.test(t)
            ? 0.45
            : /normal speed/.test(t)
              ? 1
              : undefined);
  const dash = multiplier(t, "dash") ?? (/dash/.test(t) ? 2 : undefined);
  return {
    ...a,
    ...(jumps !== undefined && { jumps }),
    ...(speed !== undefined && { speed }),
    ...(dash !== undefined && { dash }),
  };
}
function elementOf(t: string) {
  return (
    t.match(
      /\b(wind|fire|earth|water|ice|lightning|nature|light|shadow|cosmic)\b/,
    )?.[1] ||
    (/flame|inferno|pyro/.test(t)
      ? "fire"
      : /frost|glacier/.test(t)
        ? "ice"
        : /electr|thunderbolt/.test(t)
          ? "lightning"
          : undefined)
  );
}
const spellKinds = [
  "Channel Beam",
  "Warp Strike",
  "Aegis",
  "Domain",
  "Orbital Barrage",
  "Summon",
];
export function spells(t: string, el: string) {
  const named = t
    .match(/(?:spells?|abilities|skills)\s*[:=]\s*([^.;\n]+)/i)?.[1]
    .split(/,|\|| and /i);
  const kinds = /mech|robot/i.test(t)
    ? [
        "Rail Beam",
        "Vector Blink",
        "Deflector Ward",
        "Stasis Field",
        "Missile Barrage",
        "Drone Summon",
      ]
    : /dragon|wyrm/i.test(t)
      ? [
          "Breath Beam",
          "Talon Strike",
          "Scale Ward",
          "Tempest Domain",
          "Fang Barrage",
          "Wyrm Summon",
        ]
      : /fox|wolf|beast/i.test(t)
        ? [
            "Spirit Beam",
            "Phase Strike",
            "Spirit Ward",
            "Moon Domain",
            "Fang Shards",
            "Wolf Summon",
          ]
        : [...spellKinds];
  if (/beam|laser/i.test(t)) kinds[0] = "Beam";
  if (/shards?|crystal/i.test(t)) kinds[4] = "Shards";
  return kinds.map((suffix, i) => {
    const name =
      named?.[i]?.trim() || el[0].toUpperCase() + el.slice(1) + " " + suffix;
    const j = [
      /bolt|arrow|lance|beam|shot/,
      /warp|strike|blink|nova|blast|wave|burst/,
      /aegis|ward|shield|barrier|guard/,
      /domain|field|vortex|tornado|cyclone|whirl/,
      /orbital|barrage|meteor|rain|comet|shard/,
      /summon|drone|heal|bloom|mend|cure/,
    ].findIndex((r) => r.test(name.toLowerCase()));
    return {
      name: name.slice(0, 30),
      kind: j < 0 ? i : j,
      color: elements[elementOf(name.toLowerCase()) || el] || elements.wind,
    };
  });
}
export function parse(text: string): Rewrite {
  const t = numberWords(text.toLowerCase().replaceAll("–", "-"));
  const p: Rewrite = movement(t.replace(/hover[ -]?bike/g, "bike"));
  if (/dogfight|aerial combat|jet controls/.test(t)) {
    p.layout = "dogfight";
    p.fly = true;
  } else if (/sniper|mech controls|aim mode/.test(t)) p.layout = "mech";
  else if (/flight controls|speedster|aerial controls/.test(t)) {
    p.layout = "flight";
    p.fly = true;
  } else if (/classic controls|normal controls|ground controls/.test(t))
    p.layout = "classic";
  if (/hover[ -]?board/.test(t)) {
    p.build = "board";
    p.layout = "mount";
    delete p.hover;
  }
  for (const m of t.matchAll(
    /(?:swipe|flick) (left|right|up|down) (?:(?:to|for|cast|use) )*(blink|dash|jump|fly|flight|spell\s*[1-6])/g,
  )) {
    (p.bindings ??= {})[m[1]] = m[2].replace(/\s/g, "");
  }
  if (/hover[ -]?bike|motorbike|motorcycle/.test(t)) p.build = "bike";
  if (/shrine|floating island|sky island/.test(t)) p.build = "shrine";
  if (/crystal(?:line)? (forest|grove)|forest of crystals/.test(t))
    p.build = "crystals";
  const dest = t.match(
    /(?:travel|warp|go|take me|teleport|fly) (?:to )?(?:the )?(north|south|east|west|plains|city)\b/,
  );
  if (dest) {
    p.destination = dest[1] as Rewrite["destination"];
    if (!t.includes("blink")) delete p.blink;
  }
  const power = multiplier(t, "spell power|damage"),
    recharge = multiplier(t, "cooldowns?|recharge");
  if (power !== undefined) p.power = power;
  if (recharge !== undefined) p.recharge = recharge;
  if (/reset|restore defaults|start over/.test(t)) p.reset = true;
  if (
    /dismiss|clear (?:all )?(?:enemies|npcs|companions)|remove (?:all )?(?:boss|rival)/.test(
      t,
    )
  )
    p.dismiss = true;
  else {
    const spawn =
      t.match(/\b(boss|companions?|rivals?|allies|ally|friends?)\b/) ||
      t.match(
        /\b(boss|titan|companions?|friends?|all(?:y|ies)|rivals?|enem(?:y|ies)|monsters?|npcs?|dragons?)\b/,
      );
    if (spawn) {
      p.spawn = /boss|titan/.test(spawn[0])
        ? "boss"
        : /friend|compan|all|npc/.test(spawn[0])
          ? "companion"
          : "rival";
      p.count = +(
        t.match(
          /(\d+) (?:\w+ ){0,2}(?:boss|compan|rival|enem|npc|monster|dragon)/,
        )?.[1] || 1
      );
    }
  }
  if (/heal me|restore health/.test(t)) p.heal = true;
  const weather = [
    /clear|sunny|no rain/,
    /star ?fall|shooting stars|meteor shower/,
    /thunder|storm|rain(?:ing)?\b/,
    /eclipse|blood moon/,
    /(?:0|no|zero)[ -]?gravity|weightless/,
  ];
  const biome = [
    /meadow|grass|plains|lush/,
    /snow|frozen|tundra|winter/,
    /sand|desert|dune/,
    /sakura|cherry|blossom/,
    /volcan|lava|magma/,
    /forest|jungle|woods/,
    /ocean|flood|sea level/,
  ];
  weather.forEach((r, i) => {
    if (r.test(t)) p.weather = weathers[i];
  });
  biome.forEach((r, i) => {
    if (r.test(t) && !(p.build === "crystals" && i === 5)) p.biome = biomes[i];
  });
  if (p.weather === "Starfall") p.hour = 22;
  for (const [h, r] of [
    [0, /midnight/],
    [22, /\bnight|moonlight/],
    [7, /dawn|sunrise/],
    [9, /morning/],
    [12, /noon|midday|daytime/],
    [15, /afternoon/],
    [18, /dusk|sunset|evening/],
  ] as const)
    if (r.test(t)) p.hour = h;
  const time = t.match(
    /(?:hour|time|at)\s*(?:to|is|:)?\s*(\d{1,2}):(\d{2})\s*(am|pm)?\b|\b(\d{1,2})\s*(am|pm)\b/,
  );
  if (time)
    p.hour =
      (+(time[1] || time[4]) % (time[3] || time[5] ? 12 : 24)) +
      +(time[2] || 0) / 60 +
      ((time[3] || time[5]) === "pm" ? 12 : 0);
  const g =
    multiplier(t, "gravity") ??
    (/half gravity/.test(t)
      ? 0.5
      : /moon gravity|low gravity|light gravity/.test(t)
        ? 0.4
        : /heavy gravity|double gravity/.test(t)
          ? 2
          : /normal gravity/.test(t)
            ? 1
            : undefined);
  if (g !== undefined) p.gravity = g;
  if (p.weather === "Zero Gravity") p.gravity = 0;
  const dilation =
    multiplier(t, "time dilation|time scale|time speed|game speed") ??
    (/time.slow|slow.mo|slow time|slow down time/.test(t)
      ? 0.3
      : /normal time/.test(t)
        ? 1
        : undefined);
  if (dilation !== undefined) p.timeScale = dilation;
  if (/flat/.test(t)) p.terrain = 0;
  if (/hills|mountain|rugged/.test(t)) p.terrain = /mountain/.test(t) ? 4 : 2;
  if (/calm wind|no wind|windy|strong wind/.test(t))
    p.wind = /calm|no wind/.test(t) ? 0 : 3;
  for (const k of ["sky", "sun", "aura"] as const) {
    const v = tint(t, k);
    if (v) p[k] = v;
  }
  if (/spikes?|fire pits?|lava pools?|minefield|hazards?/.test(t))
    p.hazard = /no hazard|remove hazard|clear hazard/.test(t)
      ? ""
      : /spike/.test(t)
        ? "spikes"
        : "fire";
  const el = elementOf(t);
  if (
    p.spawn &&
    /fox|wolf|seraph|dragon|serpent|construct|beast|knight|titan/.test(t)
  ) {
    const rig = traits(t, 1, [], 0);
    if (p.spawn === "boss") rig.scale = Math.max(rig.scale, 2.6);
    const hue = t.match(new RegExp(colorPattern))?.[1];
    p.rig = {
      ...rig,
      name: rig.plan[0].toUpperCase() + rig.plan.slice(1),
      ...(hue
        ? { palette: [colors[hue] || hue, "#ff7843", "#ffc586", "#ffd560"] }
        : {}),
    };
  }
  if (
    el &&
    (/aura|element|magic|power|spell|abilit/.test(t) || !Object.keys(p).length)
  ) {
    p.element = el;
    p.aura ??= elements[el];
  }
  if (
    p.element ||
    /beam|shards?|laser/i.test(text) ||
    /spells?\s*[:=]|abilities\s*[:=]/i.test(text)
  )
    p.spells = spells(text, el || "wind");
  return p;
}
// Whitelist the entire protocol. A model response can only change data, never execute code.
const limits: Record<string, [number, number]> = {
  power: [0.1, 30],
  recharge: [0, 10],
  gravity: [0, 8],
  speed: [0.1, 10],
  timeScale: [0.05, 4],
  hour: [0, 23.99],
  terrain: [0, 5],
  wind: [0, 4],
  jumps: [1, 99],
  dash: [0.25, 6],
  count: [1, 8],
  scale: [0.08, 24],
  legs: [0, 12],
  arms: [0, 10],
  tails: [0, 12],
  wings: [0, 12],
  width: [0.35, 3],
  depth: [0.35, 3],
  hair: [0, 2],
};
export const isColor = (s: unknown): s is string =>
  typeof s === "string" && /^#[0-9a-f]{6}$/i.test(s);
export function sanitize(raw: any, oc = false) {
  const out: any = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, [l, h]] of Object.entries(limits))
    if (
      Number.isFinite(raw[k]) &&
      (oc ||
        ![
          "scale",
          "legs",
          "arms",
          "tails",
          "wings",
          "width",
          "depth",
          "hair",
        ].includes(k))
    )
      out[k] = clamp(raw[k], l, h);
  for (const k of [
    "fly",
    "hover",
    "blink",
    "wall",
    ...(oc ? ["blade", "horns", "ears"] : ["reset", "dismiss", "heal"]),
  ])
    if (typeof raw[k] === "boolean") out[k] = raw[k];
  for (const [k, values] of Object.entries({
    weather: weathers,
    biome: biomes,
    element: Object.keys(elements),
    plan: plans,
    layout: layouts,
    build: ["board", "bike", "shrine", "crystals"],
    destination: ["city", "north", "south", "east", "west", "plains"],
    spawn: ["boss", "rival", "companion"],
    hazard: ["", "fire", "spikes"],
  }))
    if ((values as readonly string[]).includes(raw[k])) out[k] = raw[k];
  for (const k of ["sky", "sun", "aura"])
    if (isColor(raw[k]) || raw[k] === "") out[k] = raw[k];
  if (
    Array.isArray(raw.spells) &&
    raw.spells.length === 6 &&
    raw.spells.every(
      (s: any) =>
        s &&
        typeof s.name === "string" &&
        isColor(s.color) &&
        Number.isInteger(s.kind) &&
        s.kind >= 0 &&
        s.kind < 6,
    )
  )
    out.spells = raw.spells.map((s: Spell) => ({
      name: s.name.slice(0, 30),
      color: s.color,
      kind: s.kind,
    }));
  if (raw.bindings && typeof raw.bindings === "object")
    out.bindings = Object.fromEntries(
      Object.entries(raw.bindings).filter(
        ([k, v]) =>
          /^(up|down|left|right)$/.test(k) &&
          typeof v === "string" &&
          /^(blink|dash|jump|fly|flight|spell[1-6])$/.test(v),
      ),
    );
  if (oc) {
    if (typeof raw.name === "string" && raw.name.trim())
      out.name = raw.name.trim().slice(0, 32);
    if (
      Array.isArray(raw.palette) &&
      raw.palette.length >= 4 &&
      raw.palette.every(isColor)
    )
      out.palette = raw.palette.slice(0, 4);
    if (Array.isArray(raw.parts))
      out.parts = raw.parts
        .slice(0, 32)
        .filter(
          (v: any) =>
            v &&
            ["orb", "spike", "box", "gem"].includes(v.shape) &&
            isColor(v.color) &&
            [v.pos, v.size].every(
              (a) =>
                Array.isArray(a) &&
                a.length === 3 &&
                a.every((n) => Number.isFinite(n) && Math.abs(n) < 8),
            ) &&
            v.size.every((n: number) => n > 0),
        );
  } else if (raw.rig) out.rig = sanitize(raw.rig, true);
  return out;
}
export type Settings = {
  provider: "Local" | "Gemini" | "OpenAI";
  key: string;
  url: string;
  model: string;
};
export const initial: Settings = {
  provider: "Local",
  key: "",
  url: "https://api.openai.com/v1/chat/completions",
  model: "",
};
export async function compile(
  s: Settings,
  text: string,
  images: string[],
  oc: boolean,
  signal: AbortSignal,
  strict = false,
  repair = "",
): Promise<any> {
  const gem = s.provider === "Gemini";
  const rig =
    "OC object: name, optional bindings mapping swipe directions up/down/left/right to jump, dash, blink, fly, spell1 through spell6, plan (humanoid|beast|dragon|serpent|construct|mech), scale (1 = 2m), wings, tails, legs, arms (counts), horns, ears, blade (bool), hair (length 0..2), width, depth (multipliers), palette [body,accent,hair,metal] in #rrggbb, parts array (up to 32 extra details, each {shape:orb|box|spike|gem,pos:[x,y,z],size:[x,y,z],color:#rrggbb}, y up, center at hips 1m high, forward -z, sizes full dimensions).";
  const instruction =
    "Return only a JSON object describing " +
    (oc
      ? rig
      : "changes requested in this game world. Omit unchanged fields. Fields: " +
        JSON.stringify(defaults) +
        " weather options " +
        weathers +
        "; biome options " +
        biomes +
        "; optional layout (classic|flight|dogfight|mech|zero), bindings, build (board|bike|shrine|crystals), destination (city|north|south|east|west|plains), power and recharge (spell damage and cooldown multipliers), reset, heal, dismiss (boolean), spawn (boss|companion|rival), count, hazard (spikes|fire), sky,sun,aura colors #rrggbb, optional rig for new actor or player: " +
        rig) +
    " Also supports movement " +
    JSON.stringify(moves) +
    " and element (" +
    Object.keys(elements) +
    "), spells (exactly 6 objects {name,color:#rrggbb,kind:0 channel beam/1 warp strike/2 shield/3 domain/4 orbital barrage/5 summon or heal}). References: " +
    images
      .map((v, i) => (v ? ["front", "side", "back", "detail"][i] : ""))
      .filter(Boolean)
      .join(",") +
    contract +
    repair +
    ". Request: " +
    text;
  const data = images.filter(Boolean);
  const url = gem
    ? "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(s.model || "gemini-3.8-flash") +
      ":generateContent"
    : s.url;
  if (new URL(url).protocol !== "https:")
    throw Error("Enter an HTTPS chat completions URL.");
  const body = gem
    ? {
        contents: [
          {
            parts: [
              { text: instruction },
              ...data.map((v) => ({
                inlineData: { mimeType: "image/png", data: v.split(",")[1] },
              })),
            ],
          },
        ],
        generationConfig: { responseMimeType: "application/json" },
      }
    : {
        model: s.model || "gpt-4o-mini",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: instruction },
              ...data.map((url) => ({ type: "image_url", image_url: { url } })),
            ],
          },
        ],
        response_format: { type: "json_object" },
      };
  const send = (address: string) =>
    fetch(address, {
      method: "POST",
      signal,
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(gem
          ? { "x-goog-api-key": s.key }
          : { Authorization: "Bearer " + s.key }),
      },
      body: JSON.stringify(body),
    });
  let result = await send(url);
  if (
    gem &&
    (!s.model || s.model === "gemini-3.8-flash") &&
    [404, 429, 500, 502, 503, 504].includes(result.status)
  )
    result = await send(
      url.replace("gemini-3.8-flash", "gemini-3.5-flash-lite"),
    );
  if (!result.ok)
    throw Error(
      "Provider returned " + result.status + ". Check key, quota and model.",
    );
  const j = await result.json();
  try {
    const source = gem
      ? j.candidates[0].content.parts
          .filter((p: any) => !p.thought)
          .map((p: any) => p.text)
          .join("")
      : j.choices[0].message.content;
    if (typeof source !== "string" || source.length > 96000)
      throw Error("Incomplete bundle");
    const raw = JSON.parse(source.trim().replace(/^```(?:json)?|```$/gi, ""));
    if (!oc && raw.runtime && !raw.rig) raw.rig = { runtime: raw.runtime };
    const answer = sanitize(raw, oc),
      model = oc ? raw : raw.rig;
    if (strict && !oc && raw.spawn && !model)
      throw Error("Include rig.runtime for spawned entities");
    if (!oc && raw.worldScript) {
      const c = cycle(raw.worldScript, raw.cycleSeconds);
      answer.cycle = {
        duration: c.duration,
        frames: c.frames.map((frame) => sanitize(frame)),
      };
    }
    if (!oc && raw.programs) answer.programs = programs(raw.programs);
    if (strict && raw.spells && !raw.programs && !model)
      throw Error("Use programs with all 6 hooks for spell changes");
    if (model?.runtime || (strict && model)) {
      const runtime = buildRuntime(model.runtime);
      const target = oc ? answer : answer.rig;
      target.runtime = runtime;
      target.hud = runtime.hud;
      target.bindings = { ...target.bindings, ...runtime.hud.bindings };
      target.spells = runtime.spells.map(({ name, color, icon }, kind) => ({
        name,
        color,
        icon,
        kind,
      }));
      if (runtime.rideable && !oc) delete answer.spawn;
    }
    if (raw.hud) {
      answer.hud = hud(raw.hud);
      answer.bindings = { ...answer.bindings, ...answer.hud.bindings };
      if (answer.hud.layout) answer.layout = answer.hud.layout;
    }
    if (!Object.keys(answer).length)
      throw Error("Empty scene. Build the requested object in rig.runtime.");
    return answer;
  } catch (e) {
    if (!repair && !signal.aborted)
      return compile(
        s,
        text,
        images,
        oc,
        signal,
        strict,
        " Regenerate complete JSON to fix this error: " +
          String(e).slice(0, 140),
      );
    throw Error(
      "Generation failed after one repair. " + String(e).slice(0, 160),
    );
  }
}

export async function readImage(file: File, max = 768) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
  } finally {
    URL.revokeObjectURL(url);
  }
  const c = document.createElement("canvas");
  const factor = Math.min(1, max / Math.max(img.width, img.height));
  c.width = Math.max(1, img.width * factor);
  c.height = Math.max(1, img.height * factor);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}
async function measure(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, 96, 96);
  const d = ctx.getImageData(0, 0, 96, 96).data;
  const hist = new Map<number, number>(),
    shades: string[] = [],
    rows: number[] = [],
    runs: number[] = [];
  for (let y = 0; y < 96; y++) {
    const strip = new Map<number, number>();
    let l = 96,
      r = -1,
      run = 0,
      last = -2;
    for (let x = 0; x < 96; x++) {
      const i = (y * 96 + x) * 4;
      if (
        d[i + 3] < 65 ||
        (d[3] > 200 &&
          Math.abs(d[i] - d[0]) +
            Math.abs(d[i + 1] - d[1]) +
            Math.abs(d[i + 2] - d[2]) <
            50)
      )
        continue;
      if (x - last > 1) run++;
      last = x;
      l = Math.min(x, l);
      r = x;
      const key =
        ((d[i] & 224) + 16) * 65536 +
        ((d[i + 1] & 224) + 16) * 256 +
        (d[i + 2] & 224) +
        16;
      strip.set(key, (strip.get(key) || 0) + 1);
      hist.set(key, (hist.get(key) || 0) + 1);
    }
    if (r >= l) {
      shades.push(
        "#" +
          [...strip]
            .sort((a, b) => b[1] - a[1])[0][0]
            .toString(16)
            .padStart(6, "0"),
      );
      rows.push(r - l + 1);
      runs.push(run);
    }
  }
  if (!rows.length) return;
  const max = Math.max(...rows);
  const palette = [...hist.entries()]
    .sort((a, b) => b[1] - a[1])
    .map((v) => "#" + v[0].toString(16).padStart(6, "0"));
  const profile = Array.from(
    { length: 16 },
    (_, i) => rows[Math.floor((rows.length * (i + 0.5)) / 16)] / max,
  );
  return {
    aspect: ((max / rows.length) * img.width) / img.height,
    profile,
    palette,
    bands: profile.map(
      (_, i) => shades[Math.floor(((i + 0.5) * shades.length) / 16)],
    ),
    crown: runs[Math.floor(0.1 * runs.length)],
    feet: runs[Math.floor(runs.length * 0.88)],
  };
}
function traits(t: string, aspect: number, profile: number[], feet: number) {
  const count = (key: string, d: number) =>
    +(t.match(new RegExp("(\\d+)[ -]" + key))?.[1] ?? d);
  const plan: Plan = /mecha?\b|robot|android\b/.test(t)
    ? "mech"
    : /construct|geometric|orb\b|cube|golem|crystal familiar/.test(t)
      ? "construct"
      : /eastern dragon|serpent|snake|wyrm/.test(t)
        ? "serpent"
        : /dragon|wyvern|drake/.test(t)
          ? "dragon"
          : /humanoid|seraph|angel|warrior|human|knight|mage|girl|boy/.test(t)
            ? "humanoid"
            : /fox|wolf|beast|dog|cat|tiger|lion|quadrup|kitsune|horse|familiar/.test(
                  t,
                )
              ? "beast"
              : aspect > 1.85
                ? "serpent"
                : aspect > 1.04 && (feet >= 2 || aspect > 1.4)
                  ? "beast"
                  : aspect > 0.82 && feet < 2
                    ? "construct"
                    : "humanoid";
  const human = plan === "humanoid" || plan === "mech",
    geo = plan === "construct",
    snake = plan === "serpent",
    dragon = plan === "dragon";
  const wings = count(
    "wing",
    /wingless|no wings/.test(t)
      ? 0
      : /seraph/.test(t)
        ? 6
        : dragon ||
            /wing|angel/.test(t) ||
            (profile.length && profile[4] > 0.9 && profile[9] < 0.5)
          ? 2
          : 0,
  );
  const scale =
    multiplier(t, "size|scale") ??
    (t.match(/(\d+(?:\.\d+)?)\s*(?:m|meters?) tall/)
      ? parseFloat(t.match(/(\d+(?:\.\d+)?)\s*(?:m|meters?) tall/)![1]) / 2
      : /tiny|miniature/.test(t)
        ? 0.25
        : /small|familiar/.test(t)
          ? 0.55
          : /titan|colossal/.test(t)
            ? 9
            : /giant|huge/.test(t)
              ? 4
              : dragon || snake
                ? 1.7
                : 1);
  return {
    plan,
    wings,
    scale,
    tails: count(
      "tail",
      /multi.tail/.test(t)
        ? 5
        : /tail|fox|wolf/.test(t) || (!geo && !human)
          ? 1
          : 0,
    ),
    arms: count("arm", human ? 2 : 0),
    legs: count("leg", human ? 2 : geo || snake ? 0 : 4),
    ears: /fox|wolf|cat|kitsune|ear/.test(t) || plan === "beast",
    horns: dragon || snake || /horn/.test(t),
    hair: /bald/.test(t)
      ? 0
      : /long hair|flowing|long .*hair/.test(t)
        ? 1.2
        : /short hair/.test(t)
          ? 0.18
          : profile.length
            ? profile[5]
            : 0.45,
    blade: /blade|sword|katana|knight/.test(t),
    fly: !!wings || snake,
    hover: geo || snake,
    speed: plan === "beast" ? 1.55 : 1,
  };
}
export async function summon(
  text: string,
  images: string[],
  extra: Partial<OC> = {},
): Promise<OC> {
  const views = await Promise.all(
    images.map((s) => (s ? measure(s) : undefined)),
  );
  const front = views[0] || views.find(Boolean);
  const profile =
      front?.profile.map(
        (r, i) => 0.72 * r + 0.28 * (views[2]?.profile[i] ?? r),
      ) || [],
    aspect = front?.aspect || 0.43;
  const t = numberWords(text.toLowerCase());
  const tr = traits(
    (extra.plan || "") + " " + t.split(/spells?:/)[0],
    aspect,
    profile,
    front?.feet || 0,
  );
  if (front) {
    if (front.crown === 2 && profile[0] < 0.76 && !/no horns|no ears/.test(t))
      tr.ears = true;
    const back = views[2]?.profile;
    if (
      back &&
      back[4] > 0.89 &&
      back[10] < 0.52 &&
      !tr.wings &&
      !/wingless|no wings/.test(t)
    ) {
      tr.wings = 2;
      tr.fly = true;
    }
    if (views[3] && views[3].aspect < 0.23 && !/unarmed/.test(t))
      tr.blade = true;
    if (front.feet >= 4 && front.feet <= 8 && !/leg|humanoid/.test(t))
      tr.legs = front.feet;
  }
  const controls: Record<string, string> = {};
  for (const m of t.matchAll(
    /(?:swipe|flick)\s+(up|down|left|right)\s+(?:(?:to|for|casts?|use|activates?|triggers?)\s+|[:=]\s*)*(blink|dash|jump|fly|flight|spell\s*[1-6])/g,
  )) {
    controls[m[1]] = m[2].replace(/\s/g, "");
    if (m[2] === "fly" || m[2] === "flight") tr.fly = true;
  }
  const el = extra.element || elementOf(t) || "wind";
  const named =
    t.match(new RegExp(colorPattern, "g"))?.map((k) => colors[k] || k) || [];
  const swatches = [
    ...new Set([
      ...named,
      ...views.flatMap((v) => v?.palette.slice(0, 1) || []),
      ...views.flatMap((v) => v?.palette.slice(1, 4) || []),
    ]),
  ];
  const palette = [
    tint(t, "armor|body|fur|coat|dress") ||
      named[0] ||
      front?.bands[6] ||
      swatches[0] ||
      "#253967",
    tint(t, "cape|accent|wings") ||
      named[1] ||
      views[2]?.bands[6] ||
      swatches[1] ||
      elements[el],
    tint(t, "hair|mane") || front?.bands[1] || swatches[2] || "#ebedff",
    views[3]?.palette[0] || swatches[3] || "#ffcc69",
  ];
  const name =
    text.match(
      /(?:^|\n|named |called |name:\s*)([\p{L}][\p{L}'-]{1,24})(?:,|:|\s+is\b|$)/iu,
    )?.[1] ||
    {
      humanoid: "Lyra",
      beast: "Kiri",
      dragon: "Vesper",
      serpent: "Shen",
      construct: "Halo",
      mech: "Vector",
    }[tr.plan];
  const id = crypto.randomUUID?.() || String(Date.now());
  return {
    id,
    name,
    bindings: controls,
    profile,
    sideProfile: views[1]?.profile,
    bands: front?.bands,
    parts: [],
    description: text,
    image: images.find(Boolean),
    element: el,
    palette,
    spells: spells((extra.plan || tr.plan) + " " + text, el),
    width: front
      ? clamp(aspect / (tr.plan === "humanoid" ? 0.5 : 1.2), 0.64, 1.65)
      : 1,
    depth: views[1] ? clamp(views[1].aspect / 0.52, 0.6, 1.55) : 1,
    ...moves,
    ...tr,
    ...sanitize({ ...tr, ...movement(t), ...extra }, true),
    ...(extra.runtime
      ? {
          runtime: extra.runtime,
          spells: extra.spells,
          hud: extra.hud,
          bindings: { ...controls, ...extra.bindings },
        }
      : {}),
  };
}
export const starter: OC = {
  id: "default",
  name: "Aeris",
  plan: "humanoid",
  description: "Knight of the sky islands",
  palette: ["#202f61", "#3561cf", "#ecf2ff", "#ffd26f"],
  profile: [],
  width: 1,
  depth: 1,
  parts: [],
  scale: 1,
  wings: 0,
  tails: 0,
  arms: 2,
  legs: 2,
  horns: false,
  ears: false,
  blade: true,
  hair: 1.1,
  element: "wind",
  spells: spells("", "wind"),
  ...moves,
  fly: true,
  wall: true,
};
export function roster(item?: OC | string): Promise<OC[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("aether-oc", 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("actors", { keyPath: "id" });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction("actors", "readwrite"),
        s = tx.objectStore("actors");
      if (typeof item === "string") s.delete(item);
      else if (item) s.put(item);
      const list = s.getAll();
      tx.oncomplete = () => {
        db.close();
        resolve(list.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
