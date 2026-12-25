import {
  parse,
  sanitize,
  summon,
  elements,
  type Rewrite,
  type OC,
} from "./imagine.ts";
import type { Prediction } from "./brain";
import type { Entry } from "./cache";
const hints: Record<string, string> = {
  pilot: "ride a mech",
  dogfight: "dogfight controls",
  board: "hoverboard",
  dragon: "summon dragon",
  beast: "summon a wolf",
  construct: "summon construct",
  humanoid: "human",
  shrine: "floating shrine",
  crystals: "crystal forest",
  storm: "thunderstorm",
  zero: "zero gravity",
  freeze: "slow motion",
  sunset: "sunset",
  caster: "caster",
  boss: "spawn boss",
};
export async function synthesize(
  text: string,
  images: string[],
  studio: boolean,
  prediction?: Prediction,
) {
  const bp = prediction?.blueprint || {};
  const t = text.toLowerCase();
  const item: Partial<Entry> = {};
  const semantic =
    prediction && prediction.score > 0.28 ? hints[prediction.intent] || "" : "";
  const semantics = parse(semantic);
  const explicit = parse(text);
  const patch: Rewrite & { hud?: OC["hud"] } = {
    ...(!studio && !Object.keys(explicit).length ? semantics : {}),
    ...sanitize(bp),
    ...explicit,
  };
  const visual = prediction?.labels.join(" ").toLowerCase() || "";
  const subject = /mech|robot|exosuit|gundam|walker/.test(t);
  const ride =
    !studio &&
    (bp.action === "pilot" ||
      (subject && /ride|pilot|drive|control|board|mount/.test(t)) ||
      (semantic === "ride a mech" && !Object.keys(explicit).length));
  const caster =
    /wizard|witch|sorcer|caster|mage\b|radial/.test(t) ||
    bp.layout === "radial" ||
    semantic === "caster";
  const visionPlan = /wolf|dog|fox|cat|terrier|horse|lion|hound/.test(visual)
    ? "beast"
    : /lizard|dragon|iguana/.test(visual)
      ? "dragon"
      : /robot|tank|tractor/.test(visual)
        ? "mech"
        : undefined;
  const plan = subject
    ? "mech"
    : /dragon|serpent|fox|wolf|beast|humanoid|knight|construct|seraph/.test(t)
      ? undefined
      : bp.plan ||
        visionPlan ||
        (
          {
            beast: "beast",
            dragon: "dragon",
            construct: "construct",
            humanoid: "humanoid",
          } as any
        )[semantic ? prediction!.intent : ""];
  if (["board", "bike", "crystals", "shrine"].includes(bp.action))
    patch.build = bp.action;
  if (["boss", "rival", "companion"].includes(bp.action))
    patch.spawn = bp.action;
  if (
    !studio &&
    !ride &&
    !patch.spawn &&
    /spawn|summon|create/.test(t) &&
    !patch.build &&
    (subject || plan || /creature|spirit|golem|animal|monster|demon/.test(t))
  )
    patch.spawn = "companion";
  if (caster)
    patch.hud = { arrangement: "radial", layout: "classic", camera: "orbit" };
  if (/puls|cycl|oscillat/.test(t) && /gravity/.test(t))
    patch.cycle = {
      duration: 10,
      frames: Array.from({ length: 240 }, (_, i) => ({
        gravity: 1 + Math.sin((i * Math.PI) / 120),
      })),
    };
  const freeform =
    !studio &&
    !Object.keys(patch).length &&
    !images.some(Boolean) &&
    !ride &&
    bp.action !== "play";
  const needs =
    studio ||
    ride ||
    bp.action === "play" ||
    images.some(Boolean) ||
    patch.rig ||
    subject ||
    (patch.spawn && plan) ||
    freeform;
  if (needs) {
    const extra: Partial<OC> = { ...sanitize(bp, true), ...patch.rig };
    if (plan && !patch.rig) extra.plan = plan;
    if (ride) {
      extra.plan = plan || "mech";
      extra.fly = !!(patch.fly || bp.fly || /fly|jet|thruster|flight/.test(t));
      extra.scale = /massive|giant|huge/.test(t) ? 4 : extra.scale || 1.8;
    }
    if (freeform) {
      const seed = Array.from(text).reduce(
        (n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0,
        1,
      );
      const color = "#" + (seed & 0xffffff).toString(16).padStart(6, "0");
      patch.spawn = "companion";
      extra.plan ??= "construct";
      extra.palette ??= ["#192245", color, "#effbff", "#ffd586"];
      extra.wings ??= (seed % 3) * 2;
      extra.name ??= text.slice(0, 24);
    }
    const actor = await summon(text, images, extra);
    if (actor.plan === "mech") {
      actor.hud = {
        layout: "mech",
        camera: ride ? "cockpit" : "chase",
        arrangement: "grid",
      };
      actor.element = bp.element || "lightning";
      actor.bindings = { up: "fly", right: "spell1", ...actor.bindings };
      actor.rideable = ride;
      actor.spells[0].name = "Ion Cannon";
    } else if (caster)
      actor.hud = { ...patch.hud, layout: actor.fly ? "flight" : "classic" };
    else if (actor.plan === "dragon" && actor.fly)
      actor.hud = { layout: "dogfight", camera: "chase" };
    if (Array.isArray(bp.abilities) && bp.abilities.length === 6)
      actor.spells.forEach((s, i) => {
        if (typeof bp.abilities[i] === "string")
          s.name = bp.abilities[i].slice(0, 32);
      });
    if (actor.plan === "mech" || bp.element)
      actor.spells.forEach(
        (s) => (s.color = elements[actor.element] || s.color),
      );
    item.actor = actor;
    if (ride) {
      delete patch.spawn;
      delete patch.fly;
      item.ride = true;
    }
    delete patch.rig;
  }
  if (!studio) item.patch = patch;
  return item;
}
