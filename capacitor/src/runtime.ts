import { parse } from "acorn";

// Compile capability-only JS into bounded command buffers. No eval or dynamic property access.
export const contract = `
For EVERY new actor (including rideable objects) add a runtime object inside the OC (Inside rig for Imagine, at root for OC). Shape:
{rideable:boolean,hud:{layout:"classic"|"flight"|"mech"|"dogfight"|"zero",camera:"cockpit"|"chase"|"orbit",arrangement:"arc"|"grid"|"radial",bindings:{up:"spell1",left:"blink"}},builder:string,spells:[6 objects {name,color:"#rrggbb",icon:"one symbol",wave:"sin(a*5+t*7)",charge,duration,cooldown,onCharge,onCast,onTick,onHit}]}
All script strings are JS statements using ONLY the calls below. Numeric literals, quoted strings, + - * /, sin(x),cos(x), variable t (0..1), and repeat(6,i=>{ ... }) with index i. No other syntax. No imports, return, THREE or globals.
builder creates an ENTIRE detailed articulated model in local meters around existing 'root' hip at world y=1, -z forward, one batch per joint. Use bone('id','parent',x,y,z,'leg'|'arm'|'wing'|'spring'|'spin'|'fixed'); mesh('id','orb'|'box'|'spike'|'gem'|'rod'|'leaf'|'rock'|'ring','#rrggbb',x,y,z,width,height,depth,rx,ry,rz,gloss); paint(x,y,w,h,gray0to255); paint edits 1024 relief atlas. rotations radians, gloss 0..1 or 2 neon. At least 2 moving bones and 5 meshes, max 40 bones 160 meshes. Layer details, eyes, hair, armor, spring chains. Example bone('L','root',-.2,0,0,'leg');mesh('L','rod','#7766dd',0,-.5,0,.3,1,.3,0,0,0,.6);
Write six distinct ability programs. Each wave is a custom GLSL scalar expression using +,-,*,sin,cos, numbers, a (angle), h (particle seed) and t (life 0..1). Times in seconds. All four hooks required, onTick executes at 12Hz, onHit on contact. Available calls: vfx(forwardOffset,radius,spin,lobes,lift,travel); tone(startHz,endHz,seconds); push(forward,up); strike(forwardOffset,radius,damage); heal(amount); shield(seconds); summon(); echo(); Coordinates relative to caster. Design unique parametric shader shapes, motions, effects and timings. Example onTick:"vfx(t*12,1,8,5,2,-4);strike(t*12,2,6);". For world changes without a new actor omit rig. For changing spells alone use root programs (same six script objects as runtime.spells). For changing world laws over time include a worldScript string e.g. "gravity(1+sin(t*6.28));wind(t*4);clock(t*24);" t cycles from 0 to 1 over cycleSeconds (2 to 300). Other worldScript APIs: timeScale(number),terrain(number). For HUD-only changes supply hud at root. For riding use rig.runtime.rideable=true and omit spawn.`;

type Cmd = [string, ...number[]];
export type Script = {
  wave: string;
  name: string;
  color: string;
  icon: string;
  charge: number;
  duration: number;
  cooldown: number;
  onCharge: Cmd[];
  onCast: Cmd[];
  onTick: Cmd[][];
  onHit: Cmd[];
};
export type HUD = {
  layout?: "classic" | "flight" | "mech" | "dogfight" | "zero";
  camera?: string;
  arrangement?: string;
  bindings?: Record<string, string>;
};
export type Runtime = {
  rideable: boolean;
  hud: HUD;
  builder: any[][];
  spells: Script[];
};
const fail = (msg: string): never => {
  throw Error(msg);
};
export function hud(raw: any): HUD {
  const h: HUD = {};
  if (["classic", "flight", "mech", "dogfight", "zero"].includes(raw?.layout))
    h.layout = raw.layout;
  if (["cockpit", "chase", "orbit"].includes(raw?.camera))
    h.camera = raw.camera;
  if (["grid", "arc", "radial"].includes(raw?.arrangement))
    h.arrangement = raw.arrangement;
  if (raw?.bindings)
    h.bindings = Object.fromEntries(
      Object.entries(raw.bindings as Record<string, string>).filter(
        ([k, v]) =>
          /^(up|down|left|right)$/.test(k) &&
          typeof v === "string" &&
          /^(jump|dash|blink|fly|flight|spell[1-6])$/.test(v),
      ),
    );
  return h;
}
function script(source: string, builder = false, world = false) {
  if (typeof source !== "string" || source.length > (builder ? 24000 : 640))
    fail("Invalid script length");
  const ast = parse(source, { ecmaVersion: 2020 });
  return (t: number) => {
    let budget = builder ? 6000 : 240;
    const out: any[][] = [];
    function value(n: any, i: number): any {
      if (--budget < 0) fail("Operation limit");
      if (
        n.type === "Literal" &&
        (typeof n.value === "number" ||
          (typeof n.value === "string" && n.value.length < 48))
      )
        return n.value;
      if (n.type === "Identifier" && ["t", "i"].includes(n.name))
        return n.name === "t" ? t : i;
      if (n.type === "UnaryExpression" && n.operator === "-")
        return -value(n.argument, i);
      if (n.type === "BinaryExpression") {
        const a = value(n.left, i),
          b = value(n.right, i);
        if (n.operator === "+") return a + b;
        if (n.operator === "-") return a - b;
        if (n.operator === "*") return a * b;
        if (n.operator === "/") return a / b;
      }
      if (n.type === "CallExpression" && ["cos", "sin"].includes(n.callee.name))
        return (n.callee.name === "cos" ? Math.cos : Math.sin)(
          value(n.arguments[0], i),
        );
      fail("Use only numbers, strings, arithmetic, i, t, sin and cos");
    }
    function block(body: any[], i = 0) {
      for (const stmt of body) {
        if (--budget < 0) fail("Script limit");
        const c = stmt.expression,
          key = c?.callee?.name;
        if (c?.type !== "CallExpression" || c.callee.type !== "Identifier")
          fail("Only direct API calls allowed");
        if (key === "repeat") {
          const [n, f] = c.arguments,
            count = value(n, i);
          if (
            !Number.isInteger(count) ||
            count < 1 ||
            count > 32 ||
            f.type !== "ArrowFunctionExpression" ||
            f.params[0]?.name !== "i" ||
            f.body.type !== "BlockStatement"
          )
            fail("Use repeat(4,i=>{...})");
          for (let j = 0; j < count; j++) block(f.body.body, j);
          continue;
        }
        const args = c.arguments.map((a: any) => value(a, i));
        const sizes: Record<string, number> = world
          ? { gravity: 1, wind: 1, clock: 1, timeScale: 1, terrain: 1 }
          : builder
            ? { bone: 6, mesh: 13, paint: 5 }
            : {
                tone: 3,
                vfx: 6,
                strike: 3,
                push: 2,
                shield: 1,
                heal: 1,
                summon: 0,
                echo: 0,
              };
        if (!Object.hasOwn(sizes, key) || args.length !== sizes[key])
          fail("Check call and argument count: " + key);
        if (
          args.some((a: any, j: number) =>
            (key === "bone" && (j < 2 || j === 5)) || (key === "mesh" && j < 3)
              ? typeof a !== "string" || a.length > 48
              : !Number.isFinite(a) || Math.abs(a) > 10000,
          )
        )
          fail("Invalid arguments: " + key);
        out.push([key, ...args]);
        if (out.length > (builder ? 208 : 10)) fail("Too many calls");
      }
    }
    block(ast.body);
    if (!out.length) fail("Empty script");
    return out;
  };
}
// Lower only bounded scalar expressions into the particle vertex shader.
export function wave(source: string) {
  const ast = parse(source, { ecmaVersion: 2020 });
  let left = 32;
  function emit(n: any): string {
    if (--left < 0) fail("Wave is too complex");
    if (n.type === "Identifier" && ["a", "t", "h"].includes(n.name))
      return n.name;
    if (
      n.type === "Literal" &&
      typeof n.value === "number" &&
      Math.abs(n.value) <= 64
    )
      return n.value.toFixed(5);
    if (n.type === "BinaryExpression" && ["+", "-", "*"].includes(n.operator))
      return "(" + emit(n.left) + " " + n.operator + " " + emit(n.right) + ")";
    if (n.type === "UnaryExpression" && n.operator === "-")
      return "(- " + emit(n.argument) + ")";
    if (
      n.type === "CallExpression" &&
      ["sin", "cos"].includes(n.callee.name) &&
      n.arguments.length === 1
    )
      return n.callee.name + "(" + emit(n.arguments[0]) + ")";
    return fail("Invalid particle wave");
  }
  if (ast.body.length !== 1 || ast.body[0].type !== "ExpressionStatement")
    return fail("Supply one wave expression");
  return emit(ast.body[0].expression);
}
export function buildRuntime(raw: any): Runtime {
  const builder = script(raw?.builder, true)(0);
  const ids = new Set(["root"]);
  let meshes = 0,
    moving = 0;
  for (const [key, id, parent, ...v] of builder) {
    if (key === "bone") {
      if (
        !ids.has(parent) ||
        ids.has(id) ||
        ids.size > 40 ||
        v.slice(0, 3).some((n) => Math.abs(n) > 6) ||
        !["leg", "arm", "wing", "spring", "fixed", "spin"].includes(v[3])
      )
        fail("Invalid bone " + id);
      ids.add(id);
      if (v[3] !== "fixed") moving++;
    } else if (key === "mesh") {
      if (
        !ids.has(id) ||
        !["orb", "box", "gem", "rod", "rock", "leaf", "ring", "spike"].includes(
          parent,
        ) ||
        !/^#[\da-f]{6}$/i.test(v[0]) ||
        v.slice(1, 7).some((n) => Math.abs(n) > 12) ||
        v.slice(4, 7).some((n) => n <= 0)
      )
        fail("Invalid mesh " + id);
      meshes++;
    }
  }
  if (moving < 2 || meshes < 5 || meshes > 160)
    fail("Need 2 moving bones and 5 to 160 meshes");
  return {
    builder,
    spells: programs(raw.spells),
    hud: hud(raw.hud),
    rideable: raw.rideable === true,
  };
}
export function cycle(source: string, seconds: number) {
  const fn = script(source, false, true);
  return {
    duration: Number.isFinite(seconds)
      ? Math.max(2, Math.min(300, seconds))
      : 20,
    frames: Array.from({ length: 240 }, (_, i) =>
      Object.fromEntries(
        fn(i / 240).map(([key, v]) => [key === "clock" ? "hour" : key, v]),
      ),
    ),
  };
}
export function programs(input: any): Script[] {
  const raw = { spells: input };
  if (!Array.isArray(raw.spells) || raw.spells.length !== 6)
    fail("Need 6 spells");
  const spells = raw.spells.map((s: any) => {
    if (
      typeof s.name !== "string" ||
      !s.name.trim() ||
      typeof s.color !== "string" ||
      !/^#[a-f0-9]{6}$/i.test(s.color)
    )
      fail("Spell name or color");
    const time = (n: number, max: number) =>
      Number.isFinite(n) ? Math.max(0.1, Math.min(max, n)) : 1;
    const duration = time(s.duration, 5),
      tick = script(s.onTick),
      steps = Math.ceil(duration * 12);
    const formula =
      typeof s.wave === "string" && s.wave.length <= 180
        ? s.wave
        : "sin(a*4+t*6)";
    wave(formula);
    return {
      wave: formula,
      name: s.name.slice(0, 30),
      color: s.color,
      icon: Array.from(String(s.icon || s.name))[0],
      charge: time(s.charge, 2),
      duration,
      cooldown: time(s.cooldown, 30),
      onCharge: script(s.onCharge)(0),
      onCast: script(s.onCast)(0),
      onTick: Array.from({ length: steps }, (_, i) =>
        tick(i / Math.max(1, steps - 1)),
      ),
      onHit: script(s.onHit)(1),
    };
  });
  if (
    new Set(
      spells.map((s: Script) =>
        JSON.stringify([s.onCast, s.onTick], (key, v) =>
          typeof v === "number" ? "#" : v,
        ),
      ),
    ).size < 2 ||
    new Set(spells.map((s: Script) => JSON.stringify([s.onCast, s.onTick])))
      .size < 6
  )
    fail("Vary spell behavior");
  return spells;
}
