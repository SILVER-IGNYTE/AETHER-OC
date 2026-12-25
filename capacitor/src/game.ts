import { wave } from "./runtime";
import { Combat } from "./combat";
import type { Layout } from "./imagine";
import * as T from "three";
import { Pipeline, particles, rgb } from "./shaders";
import { remove } from "./geometry";
import { Rig } from "./rig";
import { Landscape } from "./world";
import {
  clamp,
  defaults,
  starter,
  elements,
  spells,
  sanitize,
  type OC,
  type Rewrite,
  type World,
} from "./imagine";

type Role = "player" | "companion" | "rival" | "boss";
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const stride = (v: number) => clamp(Math.sqrt(v), 0.48, 3);
class Actor {
  x = 0;
  z = 0;
  y = 0;
  yaw = 0;
  hp = 100;
  max = 100;
  vy = 0;
  strike = 0;
  shield = 0;
  hurt = 0;
  timer = 0;
  air = false;
  jumps = 0;
  body: Rig;
  shadow = new T.Mesh(
    new T.CircleGeometry(1, 22),
    new T.MeshBasicMaterial({
      color: 0x123052,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
  );
  constructor(
    public oc: OC,
    public role: Role,
    public pipe: Pipeline,
  ) {
    this.body = new Rig(oc, pipe.toon);
    this.shadow.rotation.x = -Math.PI / 2;
    pipe.scene.add(this.body, this.shadow);
    if (role === "boss") this.hp = this.max = 350;
  }
  update(land: Landscape, t: number, dt: number, run: number) {
    const floor = land.surface(this.x, this.y, this.z);
    this.strike = Math.max(0, this.strike - dt * 2.9);
    this.hurt = Math.max(0, this.hurt - dt);
    this.timer -= dt;
    this.shield -= dt;
    this.body.position.set(
      this.x - land.ox,
      this.y + this.body.metrics.clearance,
      this.z - land.oz,
    );
    this.body.rotation.y = this.yaw;
    this.body.visible =
      this.hurt < 0.22 || Math.floor(this.hurt * 15) % 2 === 0;
    this.body.animate(
      t,
      dt,
      run,
      this.air || this.y - floor > 0.5,
      Math.sin(this.strike * Math.PI),
    );
    this.shadow.position.set(this.x - land.ox, floor + 0.064, this.z - land.oz);
    const dir = this.pipe.u.sunDir.value,
      length = this.oc.scale * (1.5 - dir.y);
    this.shadow.scale.set(this.body.metrics.radius, length, 1);
    this.shadow.rotation.order = "YXZ";
    this.shadow.rotation.y = Math.atan2(dir.x, dir.z);
    this.shadow.position.x -= length * 0.5 * dir.x;
    this.shadow.position.z -= length * 0.5 * dir.z;
    this.shadow.material.opacity = 0.31 / (1 + Math.max(0, this.y - floor));
  }
  dispose() {
    this.body.release();
    remove(this.body);
    remove(this.shadow);
    this.shadow.material.dispose();
  }
}
type Effect = {
  points: ReturnType<typeof particles>;
  age: number;
  duration: number;
  x: number;
  y: number;
  z: number;
};
export type Status = {
  layout: Layout;
  altitude: number;
  velocity: number;
  aiming: boolean;
  stage: string;
  slot: number;
  bike: string;
  hp: number;
  hour: string;
  weather: string;
  biome: string;
  target: string;
  enemy: number;
  fly: boolean;
  cool: number[];
  shield: boolean;
  fps: number;
  x: number;
  z: number;
};
export class Game {
  pipe: Pipeline;
  cycle?: Rewrite["cycle"];
  cycleTime = 0;
  world: World = { ...defaults };
  land: Landscape;
  base = starter;
  player: Actor;
  actors: Actor[] = [];
  effects: Effect[] = [];
  weather = particles(1500, true);
  aura = particles(176, true);
  keys = new Set<string>();
  stick = [0, 0];
  yaw = 0;
  pitch = -0.072;
  zoom = 1;
  t = 0;
  last = 0;
  frame = 0;
  paused = false;
  photo = false;
  lift = 0;
  fps = 60;
  combat: Combat;
  throttle = 0;
  drifting = false;
  glide = new T.Vector2();
  chase = false;
  pilot?: OC;
  manual?: Layout;
  aiming = false;
  roll = 0;
  bank = 0;
  velocity = 0;
  boosting = false;
  boostTime = 0;
  get layout(): Layout {
    const o = this.player.oc;
    if (!this.world.gravity) return "zero";
    if (this.land.mounted) return "mount";
    if (this.manual && this.manual !== "mount") return this.manual;
    if (o.hud?.layout) return o.hud.layout;
    if (o.plan === "mech") return "mech";
    if (o.plan === "dragon" || o.plan === "serpent") return "dogfight";
    if (o.speed >= 2 || o.fly || o.hover || o.blink) return "flight";
    return "classic";
  }
  beginBoost() {
    if (this.dash > 0) return;
    this.boostTime = 0;
    this.boosting = true;
  }
  endBoost() {
    if (!this.boosting) return;
    this.boosting = false;
    if (this.boostTime < 0.19) {
      this.burst();
      return;
    }
    this.fx(this.player, 1, elements[this.player.oc.element], 0.54);
    this.sound(1);
    this.dash = 0.68;
    this.damage(
      (a) => distance(a, this.player) < 5 * this.player.body.metrics.stride,
      29,
    );
  }
  power = 1;
  recharge = 1;
  audio?: AudioContext;
  sound(kind: number, pitch?: number, end?: number, seconds = 0.28) {
    if (!window.AudioContext) return;
    const ctx = (this.audio ??= new AudioContext());
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime,
      osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    osc.type = kind === 5 ? "sine" : "sawtooth";
    osc.frequency.setValueAtTime(
      pitch ?? [1500, 340, 610, 140, 740, 180, 910, 490][kind],
      t,
    );
    osc.frequency.exponentialRampToValueAtTime(
      end ?? (kind === 5 ? 1200 : 48),
      t + seconds,
    );
    filter.frequency.setValueAtTime(2300, t);
    filter.frequency.exponentialRampToValueAtTime(210, t + 0.33);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.075, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds + 0.06);
    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(t + seconds + 0.07);
  }
  ride() {
    if (this.pilot) {
      const suit = this.player.oc,
        pilot = this.pilot;
      this.pilot = undefined;
      this.manual = undefined;
      this.aiming = false;
      this.equip(pilot, false);
      this.spawn(suit, "companion");
      const parked = this.actors.at(-1)!;
      parked.x = this.player.x + Math.cos(this.yaw) * 6;
      parked.z = this.player.z - Math.sin(this.yaw) * 6;
      return;
    }
    const suit = this.actors.find(
      (a) =>
        a.role === "companion" &&
        (a.oc.rideable || a.oc.runtime?.rideable) &&
        distance(a, this.player) < 9,
    );
    if (suit) {
      this.actors.splice(this.actors.indexOf(suit), 1);
      suit.dispose();
      this.board(suit.oc);
      return;
    }

    const l = this.land,
      p = this.player;
    if (l.mounted) {
      this.manual = undefined;
      l.mounted = undefined;
      return;
    }
    const bike = l.bike(p.x, p.z, p.y);
    if (bike) {
      l.mounted = bike;
      p.x = bike.x;
      p.z = bike.z;
      p.y = bike.y;
      p.air = false;
      this.sound(7);
    }
  }
  aim(range: number) {
    const p = this.player,
      l = this.land;
    let x = p.x,
      z = p.z,
      y = p.y;
    for (let r = 0.5; r <= range; r += 0.5) {
      const v = {
        x: p.x - Math.sin(this.yaw) * r,
        z: p.z - Math.cos(this.yaw) * r,
        y: p.y + Math.max(0, -this.pitch * r),
      };
      if (l.collide(v, 0.55)) break;
      x = v.x;
      z = v.z;
      y = Math.max(l.surface(x, v.y, z), v.y);
    }
    return { x, y, z };
  }
  dash = 0;
  blinkBurst = false;
  cool = [0, 0, 0, 0, 0, 0];
  frames = 0;
  period = 0;
  lastUI = 0;
  cameraY = 0;
  constructor(
    canvas: HTMLCanvasElement,
    public notify: (s: string) => void,
    public status: (v: Status) => void,
    public change: (o: OC) => void,
    oc = starter,
  ) {
    this.pipe = new Pipeline(canvas);
    this.pipe.scene.add(this.weather, this.aura);
    this.land = new Landscape(this.pipe, this.world);
    this.land.update(0, 0);
    this.combat = new Combat(this);
    this.base = oc;
    this.player = new Actor(oc, "player", this.pipe);
    this.player.y = this.cameraY = this.land.ground(0, 0);
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.key);
    window.addEventListener("keyup", this.release);
    window.addEventListener("blur", this.clear);
    if (location.hash === "#inspect") Object.assign(window, { sandbox: this });
    this.frame = requestAnimationFrame(this.loop);
  }
  resize = () => this.pipe.resize();
  clear = () => {
    this.keys.clear();
    this.stick = [0, 0];
    this.lift = 0;
    this.boosting = false;
    this.drifting = false;
    this.throttle = 0;
    this.glide.set(0, 0);
    this.bank = 0;
    this.combat.held = false;
  };
  key = (e: KeyboardEvent) => {
    if (this.paused || this.photo || e.ctrlKey || e.metaKey) return;
    this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === "Space") {
      e.preventDefault();
      this.jump();
    }
    if (e.code === "ShiftLeft" || e.code === "KeyQ") this.burst();
    if (e.code === "KeyR") this.ride();
    if (e.code === "KeyF") this.flight();
    if (e.code === "KeyE") this.cast(6);
    if (/^Digit[1-6]$/.test(e.code)) this.cast(+e.code.slice(-1) - 1);
  };
  release = (e: KeyboardEvent) => this.keys.delete(e.code);
  board(oc: OC) {
    this.pilot ??= this.player.oc;
    this.land.mounted = undefined;
    this.manual = oc.hud?.layout || "mech";
    this.equip(oc, false);
    this.notify("Piloting " + oc.name);
  }
  equip(oc: OC, permanent = true) {
    this.chase = false;
    this.throttle = 0;
    if (permanent) {
      this.pilot = undefined;
      this.base = oc;
      this.manual = undefined;
      this.land.mounted = undefined;
      this.aiming = false;
    }
    this.combat.clear();
    const p = this.player;
    const replacement = new Actor(oc, "player", this.pipe);
    p.dispose();
    this.player = Object.assign(replacement, {
      x: p.x,
      z: p.z,
      y: p.y,
      yaw: p.yaw,
      air: !permanent && p.air && (oc.fly || oc.hover),
      hp: p.hp,
    });
    this.cool.fill(0);
    this.change(oc);
  }
  spawn(oc: OC, role: Role) {
    if (this.actors.length >= 10) this.actors.shift()!.dispose();
    const npc = new Actor(oc, role, this.pipe);
    const a = this.yaw + (this.actors.length % 4) * 0.67,
      r = role === "companion" ? 3 : 8;
    npc.x = this.player.x - r * Math.sin(a);
    npc.z = this.player.z - r * Math.cos(a);
    if (role !== "companion")
      Object.assign(npc, this.aim(Math.max(8, oc.scale * 4)));
    if (this.actors.some((v) => distance(v, npc) < 0.3))
      npc.x += Math.sin(a - this.yaw) * 3 + 1;
    npc.y = Math.max(npc.y, this.land.ground(npc.x, npc.z));
    this.land.collide(npc, 0.55);
    this.actors.push(npc);
  }
  rewrite(data: Rewrite, reference?: OC) {
    const d: Rewrite = sanitize(data);
    if (
      data.cycle ||
      d.reset ||
      ["wind", "timeScale", "gravity", "hour", "terrain"].some((k) =>
        Object.hasOwn(d, k),
      )
    ) {
      this.cycle = data.cycle;
      this.cycleTime = 0;
    }
    if (d.reset) {
      Object.assign(this.world, defaults);
      this.land.destroyed.clear();
      this.land.clearBuilds();
      this.power = this.recharge = 1;
      this.equip(this.base);
      this.player.hp = 100;
      this.dash = 0;
      this.player.x = this.player.z = this.yaw = 0;
      this.pitch = -0.072;
      this.zoom = 1;
      this.player.y = this.cameraY = this.land.ground(0, 0);
    }
    if (d.layout && d.layout !== "mount") {
      this.land.mounted = undefined;
      this.manual = d.layout;
      this.aiming = d.layout === "mech";
    }
    if (d.destination) this.combat.clear();
    if (d.dismiss || d.reset) {
      this.actors.forEach((a) => a.dispose());
      this.actors = [];
    }
    if (d.heal) this.player.hp = 100;
    if (
      this.world.weather === "Zero Gravity" &&
      d.weather &&
      d.weather !== "Zero Gravity" &&
      d.gravity === undefined
    )
      this.world.gravity = 1;
    if (d.weather === "Zero Gravity") d.gravity = 0;
    if (d.gravity && this.world.weather === "Zero Gravity" && !d.weather)
      this.world.weather = "Clear";
    for (const k of Object.keys(defaults) as (keyof World)[])
      if (d[k] !== undefined) Object.assign(this.world, { [k]: d[k] });
    if (d.reset || d.biome || d.terrain !== undefined || d.hazard !== undefined)
      this.land.refresh();
    this.power = d.power ?? this.power;
    this.recharge = d.recharge ?? this.recharge;
    if (d.destination) {
      const [x, z, yaw] = {
        north: [0, -117, 0],
        south: [0, 117, Math.PI],
        west: [-117, 0, Math.PI / 2],
        east: [117, 0, -Math.PI / 2],
        city: [0, 0, 0],
        plains: [0, -195, 0],
      }[d.destination];
      Object.assign(this.player, {
        x,
        z,
        y: this.land.ground(x, z),
        vy: 0,
        yaw,
      });
      this.yaw = yaw;
      this.pitch = 0.04;
      this.cameraY = this.player.y;
    }
    if (d.build) {
      const target = this.aim(
        d.build === "bike" || d.build === "board" ? 3.5 : 10,
      );
      this.land.create(d.build, target.x, target.y, target.z);
      if (d.build === "board") {
        this.land.mounted = this.land.builds.at(-1);
        this.player.air = false;
      }
      this.fx(target, 1, "#55ddff", 0.65);
    }
    if (d.spawn) {
      const boss = d.spawn === "boss";
      const template = reference || {
        ...starter,
        id: "npc",
        name: boss ? "Ruin Warden" : d.spawn === "companion" ? "Sol" : "Nyx",
        plan: boss ? ("dragon" as const) : ("humanoid" as const),
        wings: boss ? 2 : 0,
        tails: boss ? 1 : 0,
        legs: boss ? 4 : 2,
        arms: boss ? 0 : 2,
        scale: boss ? 2.6 : 1,
        palette: [
          "#45274f",
          d.spawn === "companion" ? "#48ebcb" : "#ff445e",
          "#ffc8b0",
          "#ffcf66",
        ],
      };
      for (let i = 0; i < (d.count || 1); i++)
        this.spawn({ ...template, ...d.rig }, d.spawn as Role);
    }
    const patch: Partial<OC> = {};
    const hud = (data as Partial<OC>).hud;
    if (hud) patch.hud = hud;
    for (const k of [
      "fly",
      "hover",
      "wall",
      "blink",
      "speed",
      "dash",
      "jumps",
      "element",
      "spells",
    ] as const)
      if (d[k] !== undefined) Object.assign(patch, { [k]: d[k] });
    if (d.bindings)
      patch.bindings = { ...this.player.oc.bindings, ...d.bindings };
    if (d.element && !d.spells) patch.spells = spells("", d.element);
    if (d.rig && !d.spawn) Object.assign(patch, d.rig);
    if (reference && !d.spawn) Object.assign(patch, reference);
    if (
      patch.spells &&
      !reference &&
      (this.player.oc.runtime || this.player.oc.programs)
    ) {
      delete patch.spells;
    }
    if (reference && !d.spawn) {
      patch.programs = undefined;
      patch.runtime = reference.runtime;
      patch.hud = reference.hud;
      this.manual = reference.hud?.layout || d.layout;
    }
    if (data.programs) {
      patch.programs = data.programs;
      patch.spells = data.programs.map(({ name, icon, color }, kind) => ({
        name,
        icon,
        color,
        kind,
      }));
    }
    if (Object.keys(patch).length)
      this.equip({ ...this.player.oc, ...patch }, false);
    if (d.layout === "dogfight") {
      this.player.air = true;
      this.player.y = Math.max(
        this.player.y,
        this.land.ground(this.player.x, this.player.z) + 3,
      );
      this.pitch = 0;
    }
    if (d.layout === "classic") this.player.air = false;
    if (d.element || (d.rig && !d.spawn))
      this.fx(this.player, 5, this.world.aura || "#ffdf81", 0.45, 0.7);
    this.notify(
      Object.entries(d)
        .filter(([k]) => k !== "count" && k !== "rig")
        .map(([k, v]) =>
          typeof v === "string"
            ? v || k + " off"
            : typeof v === "number"
              ? k + " " + v
              : k + (v === false ? " off" : ""),
        )
        .slice(0, 7)
        .join(" · ") || "Form updated",
    );
  }
  jump() {
    const p = this.player;
    if (p.air || this.world.gravity === 0) {
      p.vy = 5;
      return;
    }
    if (p.jumps < p.oc.jumps) {
      p.vy = 7.5 * p.body.metrics.stride;
      p.jumps++;
    }
  }
  flight() {
    if (
      !this.player.oc.fly &&
      !this.player.oc.hover &&
      this.world.gravity !== 0
    )
      return;
    const p = this.player;
    p.air = !p.air;
    p.vy = 0;
    if (p.air) p.y += 0.8;
    this.notify(
      p.air ? "Flight   ·   Hold jump to rise, ↓ to descend" : "Landing",
    );
  }
  slash(dx: number, dy: number) {
    const old = this.yaw;
    if (Math.hypot(dx, dy) > 22) {
      const direction =
        Math.abs(dx) > Math.abs(dy)
          ? dx < 0
            ? "left"
            : "right"
          : dy < 0
            ? "up"
            : "down";
      const action = this.player.oc.bindings?.[direction];
      if (action) {
        if (action === "jump") return this.jump();
        if (action === "blink" || action === "dash")
          return this.burst(action === "blink");
        if (action === "fly" || action === "flight") return this.flight();
        if (action.startsWith("spell")) return this.cast(+action.slice(-1) - 1);
      }
      this.yaw += Math.atan2(-dx, -dy);
    }
    this.cast(6);
    this.yaw = old;
  }
  burst(blink = this.player.oc.blink) {
    if (this.dash > 0) return;
    const p = this.player;
    this.sound(7);
    this.dash = 0.68;
    this.blinkBurst = blink;
    this.fx(p, 1, elements[p.oc.element], 0.3);
    if (blink) {
      p.x -= Math.sin(this.yaw) * 10 * p.oc.dash;
      p.z -= Math.cos(this.yaw) * 10 * p.oc.dash;
      this.fx(p, 5, "#e2beff", 0.55);
    }
  }
  fx(
    a: { x: number; y: number; z: number; yaw?: number },
    kind: number,
    color: string,
    duration: number,
    scale = 1,
    curve?: number[],
    formula?: string,
  ) {
    let f = this.effects.find((e) => e.age >= e.duration);
    if (!f && this.effects.length < 16) {
      const points = particles(540);
      this.pipe.scene.add(points);
      f = { points, age: 1, duration: 0, x: 0, y: 0, z: 0 };
      this.effects.push(f);
    }
    if (!f) return;
    const obj = f.points,
      u = obj.material.uniforms;
    Object.assign(f, { age: 0, duration, x: a.x, y: a.y, z: a.z });
    obj.rotation.y = a.yaw || 0;
    obj.visible = true;
    obj.scale.setScalar(scale);
    if (curve) {
      u.curve.value.fromArray(curve);
      if (formula && obj.material.userData.wave !== formula) {
        const shader = (obj.material.userData.base ??=
          obj.material.vertexShader);
        obj.material.vertexShader = shader.replace(
          "cos(a*curve.y)",
          "clamp(" + wave(formula) + ",-1.,1.)",
        );
        obj.material.userData.wave = formula;
        obj.material.needsUpdate = true;
      }
    }
    u.kind.value = kind;
    u.tone.value.copy(rgb(color));
    u.size.value = scale * 0.7;
  }
  hit(a: Actor, damage: number) {
    if (a.shield > 0 || a.hurt > 0.24) return;
    a.hp -= damage;
    a.hurt = 0.36;
    if (a.hp <= 0) {
      this.fx(a, 1, "#ffa8ad", 0.57);
      if (a === this.player) {
        this.notify("Revived in Neon City");
        a.hp = 100;
        a.shield = 5;
        a.x = a.z = 0;
        a.y = this.land.ground(0, 0);
        a.vy = 0;
      } else this.notify(a.oc.name + " defeated");
    }
  }
  cast(i: number) {
    if (i < 6) {
      this.combat.start(i);
      return;
    }
    const p = this.player;
    if (p.strike > 0.32) return;
    this.sound(6);
    p.yaw = this.yaw;
    p.strike = 1;
    this.fx(p, 6, "#e4fcff", 0.34, p.body.metrics.stride);
    this.damage(
      (a) =>
        distance(a, p) < 3.6 * p.body.metrics.stride &&
        Math.abs(p.y - a.y) < p.body.metrics.height * 2,
      23,
      true,
    );
  }
  damage(
    reach: (a: { x: number; y: number; z: number }) => boolean,
    value: number,
    melee = false,
  ) {
    const p = this.player;
    let contact = false;
    for (const a of this.actors)
      if (a.role !== "companion" && reach(a)) {
        contact = true;
        this.hit(a, value * this.power);
      }
    this.land.props = this.land.props.filter((o) => {
      if (!reach(o)) return true;
      contact = true;
      o.hp -= melee ? 1 : 2;
      if (o.hp <= 0) {
        this.fx(o, 5, "#ffe290", 0.6);
        this.land.destroyed.add(o.key);
        remove(o.mesh);
        if (o.type === "crystal") p.hp = Math.min(100, p.hp + 8);
        return false;
      }
      if (o.type === "crystal")
        o.vel.set(-Math.sin(p.yaw) * 6, 4, -Math.cos(p.yaw) * 6);
      return true;
    });
    return contact;
  }
  simulate(dt: number) {
    const p = this.player,
      w = this.world,
      l = this.land,
      keys = this.keys;
    if (this.cycle) {
      this.cycleTime =
        (this.cycleTime + dt / Math.max(0.02, w.timeScale)) %
        this.cycle.duration;
      Object.assign(
        w,
        this.cycle.frames[
          Math.floor((this.cycleTime * 240) / this.cycle.duration)
        ],
      );
    }
    this.t += dt;
    try {
      this.combat.update(dt);
    } catch (e) {
      if (!p.oc.runtime) throw e;
      this.combat.clear();
      this.notify("Cast interrupted · Controls restored");
    }
    const aerial = this.layout === "dogfight" && p.air;
    this.roll += (this.bank * 0.7 - this.roll) * Math.min(1, dt * 7);
    if (aerial) this.yaw -= this.roll * dt * 1.55;
    if (this.boosting) {
      this.boostTime += dt;
      if (this.boostTime > 3) this.endBoost();
    }
    const streak = this.boosting && this.boostTime > 0.18;
    w.hour = (w.hour + dt * 0.014) % 24;
    this.dash -= dt;
    this.cool = this.cool.map((v) => Math.max(0, v - dt));
    const ix =
        this.stick[0] + Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      iz =
        this.stick[1] -
        (this.layout === "mech" ? this.throttle : 0) +
        Number(keys.has("KeyS")) -
        Number(keys.has("KeyW"));
    const len = Math.hypot(ix, iz),
      run = clamp(len, 0, 1);
    const sx = Math.sin(this.yaw),
      cz = Math.cos(this.yaw);
    const speed =
      (dt * p.oc.speed * (l.mounted ? 23 : 6.45) * p.body.metrics.stride) /
      Math.max(1, len);
    const boost = streak
      ? dt * (this.layout === "mech" ? 17 : 37) * Math.sqrt(p.oc.dash)
      : this.dash > 0.52 && !this.blinkBurst
        ? dt * 35 * p.oc.dash
        : 0;
    let dx = (ix * cz + iz * sx) * speed - boost * sx,
      dz = (iz * cz - ix * sx) * speed - boost * cz;
    if (l.mounted && this.drifting) {
      this.glide.lerp(new T.Vector2(dx / dt, dz / dt), 1 - Math.exp(-1.6 * dt));
      dx = this.glide.x * dt;
      dz = this.glide.y * dt;
      this.roll += dt * 5 * (ix * 0.62 - this.roll);
    } else this.glide.set(dx / dt, dz / dt);
    this.velocity = Math.hypot(dx, dz) / dt;
    p.x += dx;
    p.z += dz;
    if (len > 0.02 && p.strike <= 0) {
      const a = Math.atan2(-dx, -dz) - p.yaw;
      p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 17);
    }
    if (Math.abs(p.x - l.ox) > 96 || Math.abs(p.z - l.oz) > 96)
      l.rebase(Math.round(p.x / 96) * 96, Math.round(p.z / 96) * 96);
    l.update(p.x, p.z);
    let wall =
      l.collide(p, p.body.metrics.radius, p.body.metrics.height) &&
      p.oc.wall &&
      !!run;
    if (boost > 0 && this.t % 0.04 < dt)
      this.fx(p, 12, elements[p.oc.element], 0.36);

    for (const o of l.props) {
      const dist = distance(o, p);
      if (
        dist < o.r + p.body.metrics.radius &&
        Math.abs(p.y - o.y) < (o.type === "wall" ? 5 : 1.65)
      ) {
        if (o.type === "hazard") {
          if (p.hurt <= 0) this.hit(p, 12);
        } else if (o.type === "wall") {
          const overlap = o.r + p.body.metrics.radius - dist;
          p.x += (overlap * (p.x - o.x)) / (dist || 1);
          p.z += (overlap * (p.z - o.z)) / (dist || 1);
          wall = p.oc.wall && !!run;
        } else {
          o.vel.x += dx * 8;
          o.vel.z += dz * 8;
        }
      }
      if (
        o.type === "crystal" &&
        (o.vel.lengthSq() > 0.001 ||
          !w.gravity ||
          o.y > l.ground(o.x, o.z) + 0.01)
      ) {
        o.x += o.vel.x * dt;
        o.z += o.vel.z * dt;
        o.vel.y -= dt * 17 * w.gravity;
        const floor = l.ground(o.x, o.z);
        o.y = w.gravity
          ? o.y + dt * o.vel.y
          : floor + 1.5 + Math.sin(this.t + o.x);
        if (o.y <= floor) {
          o.y = floor;
          o.vel.y = Math.abs(o.vel.y) > 0.7 ? o.vel.y * -0.34 : 0;
        }
        o.vel.x *= Math.exp(-dt * 2);
        o.vel.z *= Math.exp(-dt * 2);
        o.mesh.position.set(o.x - l.ox, o.y, o.z - l.oz);
      }
    }
    const floor =
      l.surface(p.x, p.y, p.z) +
      (p.oc.hover
        ? p.body.metrics.hover * (1 + 0.14 * Math.sin(this.t * 2))
        : 0);
    if (p.air || !w.gravity) {
      const lift =
        this.lift + Number(keys.has("Space")) - Number(keys.has("KeyC"));
      p.vy =
        lift * 6 * p.body.metrics.stride -
        (aerial ? Math.sin(this.pitch) * this.velocity : 0);
    } else if (wall) p.vy = 5.3;
    else p.vy -= 20 * dt * w.gravity;
    p.y += dt * p.vy;
    if ((p.y <= floor + 0.024 && p.vy <= 0) || p.y < floor) {
      p.y = floor;
      p.vy = 0;
      p.jumps = 0;
    }
    if (w.biome === "Volcanic" && floor < 0 && p.hurt <= 0) this.hit(p, 9);
    p.update(l, this.t, dt, l.mounted ? 0 : run);
    p.body.rotation.z = this.roll;
    this.combat.pose();
    if (l.mounted) {
      const bike = l.mounted;
      bike.x = p.x;
      bike.z = p.z;
      bike.y = p.y;
      bike.rotation.y = p.yaw;
      p.body.position.y += 0.37 + Math.sin(this.t * 2.3) * 0.1;
      for (const limb of p.body.limbs) {
        limb.bone.rotation.x =
          bike.kind === "board"
            ? limb.arm
              ? 0.22
              : 0.55
            : limb.arm
              ? 1
              : 1.23;
        limb.knee.rotation.x =
          bike.kind === "board" ? -0.52 : limb.arm ? 0.42 : -1.48;
      }
    }
    for (const a of l.builds) {
      const r = distance(a, p);
      if (a.kind === "shrine" && r < 3 && p.y >= a.y + 3.5)
        p.hp = Math.min(100, p.hp + dt * 18);
      if (a.kind === "crystals" && r < 7)
        this.cool = this.cool.map((c) => Math.max(0, c - dt * 2));
    }
    for (const a of this.actors) {
      const trapped = this.combat.distortion(a),
        localDt = trapped ? dt * 0.16 : dt;
      const ally = a.role === "companion";
      let target = p,
        dist = ally ? 17 : distance(p, a);
      for (const v of this.actors)
        if ((v.role === "companion") !== ally && distance(a, v) < dist) {
          target = v;
          dist = distance(a, v);
        }
      const follow = ally && target === p;
      const r = distance(a, target),
        attackRange = (follow ? 2.8 : 1.45) + a.oc.scale * 0.49;
      if (follow && r > 38) {
        a.x = p.x + 2;
        a.z = p.z + 2;
      }
      a.yaw = Math.atan2(a.x - target.x, a.z - target.z);
      const walk = r > attackRange && r < 50;
      if (walk) {
        const d = localDt * (follow ? 7.9 : 2.4) * a.oc.speed;
        a.x -= Math.sin(a.yaw) * d;
        a.z -= Math.cos(a.yaw) * d;
      } else if (
        !follow &&
        r <= attackRange &&
        a.timer <= 0 &&
        Math.abs(a.y - target.y) < 4
      ) {
        a.strike = 1;
        a.timer = 1.48;
        this.fx(a, 6, ally ? "#66ffda" : "#ff6160", 0.43);
        this.hit(target, ally ? 19 : a.role === "boss" ? 18 : 8);
      }
      l.collide(a, a.body.metrics.radius, a.body.metrics.height);
      a.y =
        l.surface(a.x, a.y, a.z) +
        a.body.metrics.hover +
        (trapped ? 1.4 + 0.42 * Math.sin(this.t * 3) : 0);
      if (a.oc.fly) a.y = Math.max(a.y, target.y);
      const gap = distance(p, a),
        min = p.body.metrics.radius + a.body.metrics.radius;
      if (gap < min && gap > 0.001 && Math.abs(a.y - p.y) < 2) {
        a.x += ((a.x - p.x) * (min - gap)) / gap;
        a.z += ((a.z - p.z) * (min - gap)) / gap;
      }
      a.update(l, this.t, localDt, walk ? 1 : 0);
    }
    this.actors = this.actors.filter((a) => {
      if (a.hp > 0) return true;
      a.dispose();
      return false;
    });
    for (const f of this.effects)
      if (f.points.visible) {
        f.age += dt;
        f.points.visible = f.age < f.duration;
        f.points.position.set(f.x - l.ox, f.y, f.z - l.oz);
        f.points.material.uniforms.age.value = f.age / f.duration;
      }
    this.weather.visible = ["Thunderstorm", "Starfall"].includes(w.weather);
    this.weather.position.copy(p.body.position);
    this.aura.position.copy(p.body.position);
    this.aura.scale.setScalar(
      p.oc.scale *
        (this.boosting || p.strike > 0 || this.combat.stage !== "idle"
          ? 1.6
          : 1),
    );
    for (const pts of [this.weather, this.aura]) {
      const u = pts.material.uniforms;
      const rain = w.weather === "Thunderstorm";
      u.kind.value = pts === this.aura ? 7 : rain ? 8 : 9;
      u.age.value = this.t;
      u.size.value = pts === this.aura ? 0.43 * p.oc.scale : 2;
      u.tone.value.copy(
        rgb(
          pts === this.aura
            ? w.aura || elements[p.oc.element]
            : rain
              ? "#7baffe"
              : "#ffde89",
        ),
      );
    }
  }
  loop = (now: number) => {
    this.frame = requestAnimationFrame(this.loop);
    const seconds = (now - this.last) * 0.001;
    if (this.paused) {
      this.last = now;
      return;
    }
    if (seconds < 0.0155) return;
    this.last = now;
    const dt = Math.min(seconds, 0.08);
    if (!this.photo) {
      this.land.stream();
      const sim = dt * this.world.timeScale,
        n = Math.max(1, Math.ceil(sim / 0.024));
      for (let i = 0; i < n; i++) this.simulate(sim / n);
    }
    const p = this.player,
      scale = p.oc.scale,
      cam = this.pipe.camera;
    this.cameraY += (p.y - this.cameraY) * Math.min(1, dt * 14);
    const metrics = p.body.metrics;
    const lens = this.photo
      ? 59
      : this.aiming
        ? 31
        : this.layout === "dogfight"
          ? 71
          : this.layout === "mount"
            ? 68
            : 59;
    cam.fov +=
      (lens + this.combat.impulse + (this.boosting ? 10 : 0) - cam.fov) *
      Math.min(1, dt * 11);
    cam.updateProjectionMatrix();
    const r =
      Math.max(metrics.distance, (metrics.span * 1.1) / cam.aspect) *
      (p.oc.hud?.camera === "orbit" ? 1.35 : 1) *
      this.zoom *
      (this.aiming && !this.photo ? 0.81 : 1);
    const target = new T.Vector3(
      p.x - this.land.ox,
      this.cameraY + metrics.focus + (this.land.mounted ? 0.35 : 0),
      p.z - this.land.oz,
    );
    if (this.aiming && !this.photo) {
      target.x += 0.51 * scale * Math.cos(this.yaw);
      target.z -= 0.51 * scale * Math.sin(this.yaw);
    }
    cam.position.set(
      target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * r,
      target.y + Math.sin(this.pitch) * r,
      target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * r,
    );
    cam.position.y = Math.max(
      this.land.ground(
        cam.position.x + this.land.ox,
        cam.position.z + this.land.oz,
      ) + 0.28,
      cam.position.y,
    );
    cam.lookAt(target);
    if (!this.photo) {
      cam.rotateZ(this.roll * 0.44);
      cam.position.y += this.combat.shake * Math.sin(this.t * 109);
    }
    if (
      !this.photo &&
      !this.chase &&
      this.layout === "mech" &&
      p.oc.hud?.camera === "cockpit"
    ) {
      p.body.visible = false;
      cam.position.copy(target);
      cam.lookAt(
        target
          .clone()
          .add(
            new T.Vector3(
              -Math.sin(this.yaw),
              -Math.tan(this.pitch),
              -Math.cos(this.yaw),
            ),
          ),
      );
    }
    this.frames++;
    this.period += Math.min(seconds, 1);
    if (this.period > 1.5) {
      this.fps = Math.round(this.frames / this.period);
      const pipe = this.pipe,
        q = clamp(
          pipe.quality + (this.fps < 49 ? -0.1 : this.fps > 58 ? 0.05 : 0),
          0.62,
          1,
        );
      if (q !== pipe.quality) {
        pipe.quality = q;
        pipe.resize();
      }
      this.frames = this.period = 0;
    }
    // Shorten the camera boom at solid walls.
    const endpoint = cam.position.clone();
    for (let i = 1; i <= 12; i++) {
      const probe = target.clone().lerp(endpoint, i / 12);
      if (
        this.land.collide(
          { x: probe.x + this.land.ox, z: probe.z + this.land.oz, y: probe.y },
          0.12,
        )
      ) {
        cam.position.copy(target).lerp(endpoint, Math.max(0.1, (i - 1) / 12));
        break;
      }
    }
    this.land.animate(this.t);
    this.pipe.draw(this.world, this.t);
    if (now - this.lastUI > 110) {
      this.lastUI = now;
      const h = Math.floor(this.world.hour * 60);
      const a = this.actors
        .filter((v) => v.role !== "companion" && distance(p, v) < 60)
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      this.status({
        layout: this.layout,
        aiming: this.aiming,
        altitude: Math.round(p.y),
        velocity: Math.round(this.velocity),
        stage: this.combat.stage,
        slot: this.combat.slot,
        bike: this.pilot
          ? "Dismount"
          : this.actors.some(
                (a) =>
                  a.role === "companion" &&
                  (a.oc.rideable || a.oc.runtime?.rideable) &&
                  distance(a, p) < 9,
              )
            ? "Pilot"
            : this.land.mounted
              ? "Dismount"
              : this.land.bike(p.x, p.z, p.y)
                ? "Ride"
                : "",
        hp: p.hp,
        weather: this.world.weather,
        biome:
          Math.max(Math.abs(p.x), Math.abs(p.z)) < 132
            ? "Neon City"
            : this.world.biome,
        fly: p.air,
        hour: [Math.floor(h / 60), h % 60]
          .map((v) => String(v).padStart(2, "0"))
          .join(":"),
        cool: this.cool.slice(),
        shield: p.shield > 0,
        target: a?.oc.name || "",
        enemy: a ? a.hp / a.max : 0,
        fps: this.fps,
        x: Math.round(p.x),
        z: Math.round(p.z),
      });
    }
  };
  photoSave() {
    this.land.animate(this.t);
    this.pipe.draw(this.world, this.t);
    const link = document.createElement("a");
    link.download = "AETHER-" + Date.now() + ".png";
    link.href = this.pipe.renderer.domElement.toDataURL();
    link.click();
  }
  dispose() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("keydown", this.key);
    window.removeEventListener("keyup", this.release);
    window.removeEventListener("blur", this.clear);
    const pipe = this.pipe;
    this.player.body.release();
    this.actors.forEach((a) => a.body.release());
    pipe.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.audio?.close();
    this.land.city.textures.forEach((t) => t.dispose());
    pipe.u.eyeMap.value?.dispose();
    pipe.maps.forEach((m) => m.dispose());
    pipe.bloom.dispose();
    pipe.extract.geometry.dispose();
    pipe.extract.material.dispose();
    pipe.buffer.dispose();
    pipe.cloudTexture.dispose();
    pipe.final.geometry.dispose();
    pipe.final.material.dispose();
    pipe.renderer.dispose();
  }
}
