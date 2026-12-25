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
    this.body.position.set(this.x - land.ox, this.y, this.z - land.oz);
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
    this.shadow.scale.setScalar(0.56 * this.oc.scale);
    this.shadow.material.opacity = 0.31 / (1 + Math.max(0, this.y - floor));
  }
  dispose() {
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
  pitch = 0.103;
  zoom = 1;
  t = 0;
  last = 0;
  frame = 0;
  paused = false;
  photo = false;
  lift = 0;
  fps = 60;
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
    this.base = oc;
    this.player = new Actor(oc, "player", this.pipe);
    this.player.y = this.cameraY = this.land.ground(0, 0);
    window.addEventListener("resize", this.resize);
    window.addEventListener("keydown", this.key);
    window.addEventListener("keyup", this.release);
    window.addEventListener("blur", this.clear);
    this.frame = requestAnimationFrame(this.loop);
  }
  resize = () => this.pipe.resize();
  clear = () => {
    this.keys.clear();
    this.stick = [0, 0];
    this.lift = 0;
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
    if (e.code === "KeyF") this.flight();
    if (e.code === "KeyE") this.cast(6);
    if (/^Digit[1-6]$/.test(e.code)) this.cast(+e.code.slice(-1) - 1);
  };
  release = (e: KeyboardEvent) => this.keys.delete(e.code);
  equip(oc: OC, permanent = true) {
    if (permanent) this.base = oc;
    const p = this.player;
    p.dispose();
    this.player = Object.assign(new Actor(oc, "player", this.pipe), {
      x: p.x,
      z: p.z,
      y: p.y,
      yaw: p.yaw,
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
    npc.y = this.land.ground(npc.x, npc.z);
    this.actors.push(npc);
  }
  rewrite(data: Rewrite, reference?: OC) {
    const d: Rewrite = sanitize(data);
    if (d.reset) {
      Object.assign(this.world, defaults);
      this.land.destroyed.clear();
      this.equip(this.base);
      this.player.hp = 100;
      this.dash = 0;
      this.player.x = this.player.z = this.yaw = 0;
      this.pitch = 0.103;
      this.zoom = 1;
      this.player.y = this.cameraY = this.land.ground(0, 0);
    }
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
    if (d.element && !d.spells) patch.spells = spells("", d.element);
    if (d.rig && !d.spawn) Object.assign(patch, d.rig);
    if (reference && !d.spawn) Object.assign(patch, reference);
    if (Object.keys(patch).length)
      this.equip({ ...this.player.oc, ...patch }, false);
    this.fx(this.player, 5, this.world.aura || "#ffdf81", 0.69);
    this.notify(
      Object.entries(d)
        .filter(([k]) => k !== "count")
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
      p.vy = 7.5 * stride(p.oc.scale);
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
        this.notify("Revived at the meadow");
        a.hp = 100;
        a.shield = 5;
        a.x = a.z = 0;
        a.y = this.land.ground(0, 0);
        a.vy = 0;
      } else this.notify(a.oc.name + " defeated");
    }
  }
  cast(i: number) {
    const p = this.player,
      s = p.oc.spells[i],
      k = s?.kind ?? 6,
      color = s?.color || "#e4fcff";
    if ((i < 6 && this.cool[i] > 0) || (i === 6 && p.strike > 0.32)) return;
    if (i < 6) {
      this.cool[i] = [1, 3, 8, 4, 5, 9][k];
      this.notify(s.name);
    }
    p.yaw = this.yaw;
    p.strike = 1;
    const scale = stride(p.oc.scale);
    const target = {
      x: p.x - Math.sin(p.yaw) * 6 * scale,
      y: p.y,
      z: p.z - Math.cos(p.yaw) * 6 * scale,
    };
    this.fx(
      k === 4 ? target : p,
      k,
      color,
      [0.59, 0.73, 1.9, 1.5, 1.28, 1.14, 0.34][k],
      scale,
    );
    if (k === 2) {
      p.shield = 5;
      return;
    }
    if (k === 5) {
      p.hp = Math.min(100, p.hp + 42);
      return;
    }
    const reach = (a: { x: number; z: number; y: number }) => {
      const x = (a.x - p.x) / scale,
        z = (a.z - p.z) / scale,
        f = -x * Math.sin(p.yaw) - z * Math.cos(p.yaw);
      if (Math.abs(p.y - a.y) > 6 * scale) return false;
      return k === 0
        ? f >= 0 &&
            f < 17 &&
            Math.abs(x * Math.cos(p.yaw) - z * Math.sin(p.yaw)) < 2
        : k === 4
          ? distance(a, target) < 5 * scale
          : distance(a, p) < (k === 6 ? 3.6 : k === 3 ? 5 : 8) * scale;
    };
    for (const a of this.actors)
      if (a.role !== "companion" && reach(a)) {
        this.hit(a, [34, 46, 0, 51, 80, 0, 23][k]);
        if (k === 3) {
          a.x = (a.x + p.x) / 2;
          a.z = (a.z + p.z) / 2;
        }
      }
    this.land.props = this.land.props.filter((o) => {
      if (!reach(o)) return true;
      o.hp -= k === 6 ? 1 : 2;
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
  }
  simulate(dt: number) {
    const p = this.player,
      w = this.world,
      l = this.land,
      keys = this.keys;
    this.t += dt;
    w.hour = (w.hour + dt * 0.014) % 24;
    this.dash -= dt;
    this.cool = this.cool.map((v) => Math.max(0, v - dt));
    const ix =
        this.stick[0] + Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
      iz = this.stick[1] + Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
    const len = Math.hypot(ix, iz),
      run = clamp(len, 0, 1);
    const sx = Math.sin(this.yaw),
      cz = Math.cos(this.yaw);
    const speed =
      (dt * p.oc.speed * 6.45 * stride(p.oc.scale)) / Math.max(1, len);
    const boost =
      this.dash > 0.52 && !this.blinkBurst ? dt * 35 * p.oc.dash : 0;
    const dx = (ix * cz + iz * sx) * speed - boost * sx,
      dz = (iz * cz - ix * sx) * speed - boost * cz;
    p.x += dx;
    p.z += dz;
    if (len > 0.02 && p.strike <= 0) {
      const a = Math.atan2(-dx, -dz) - p.yaw;
      p.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 17);
    }
    if (Math.abs(p.x - l.ox) > 96 || Math.abs(p.z - l.oz) > 96)
      l.rebase(Math.round(p.x / 96) * 96, Math.round(p.z / 96) * 96);
    l.update(p.x, p.z);
    let wall = false;
    for (const o of l.props) {
      const dist = distance(o, p);
      if (
        dist < o.r + 0.33 * p.oc.scale &&
        Math.abs(p.y - o.y) < (o.type === "wall" ? 5 : 1.65)
      ) {
        if (o.type === "hazard") {
          if (p.hurt <= 0) this.hit(p, 12);
        } else if (o.type === "wall") {
          const overlap = o.r + 0.33 * p.oc.scale - dist;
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
      (p.oc.hover ? 0.55 + 0.14 * Math.sin(this.t * 2) : 0);
    if (p.air || !w.gravity) {
      const lift =
        this.lift + Number(keys.has("Space")) - Number(keys.has("KeyC"));
      p.vy = lift * 6 * stride(p.oc.scale);
    } else if (wall) p.vy = 5.3;
    else p.vy -= 20 * dt * w.gravity;
    p.y = Math.min(130, p.y + dt * p.vy);
    if ((p.y <= floor + 0.024 && p.vy <= 0) || p.y < floor) {
      p.y = floor;
      p.vy = 0;
      p.jumps = 0;
    }
    if (w.biome === "Volcanic" && floor < 0 && p.hurt <= 0) this.hit(p, 9);
    p.update(l, this.t, dt, run);
    for (const a of this.actors) {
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
        const d = dt * (follow ? 7.9 : 2.4) * a.oc.speed;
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
      a.y = l.ground(a.x, a.z) + (a.oc.hover ? 0.62 : 0);
      a.update(l, this.t, dt, walk ? 1 : 0);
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
    this.aura.scale.setScalar(p.oc.scale);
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
    const r = (p.oc.plan === "humanoid" ? 5.34 : 6.72) * scale * this.zoom;
    const target = new T.Vector3(
      p.x - this.land.ox,
      this.cameraY + scale * 1.43,
      p.z - this.land.oz,
    );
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
    this.pipe.draw(this.world, this.t);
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
    if (now - this.lastUI > 110) {
      this.lastUI = now;
      const h = Math.floor(this.world.hour * 60);
      const a = this.actors
        .filter((v) => v.role !== "companion" && distance(p, v) < 60)
        .sort((a, b) => distance(p, a) - distance(p, b))[0];
      this.status({
        hp: p.hp,
        weather: this.world.weather,
        biome: this.world.biome,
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
    pipe.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    pipe.buffer.dispose();
    pipe.cloudTexture.dispose();
    pipe.final.geometry.dispose();
    pipe.final.material.dispose();
    pipe.renderer.dispose();
  }
}
