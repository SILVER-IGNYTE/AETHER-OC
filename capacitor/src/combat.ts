import type { Script } from "./runtime";
import * as T from "three";
import type { Game } from "./game";
import { clamp, type Spell, elements, starter } from "./imagine";
import { rgb } from "./shaders";
import { Batch } from "./geometry";

// Times are in simulation seconds. A held cast sustains the wind-up.
const modes = [
  { charge: 0.37, duration: 1.25, period: 0.14, damage: 9, rest: 3 },
  { charge: 0.18, duration: 0.38, period: 0.08, damage: 24, rest: 2 },
  { charge: 0.32, duration: 1.18, period: 0.5, damage: 11, rest: 6 },
  { charge: 0.51, duration: 3.15, period: 0.4, damage: 12, rest: 7 },
  { charge: 0.45, duration: 1.72, period: 0.19, damage: 15, rest: 5 },
  { charge: 0.49, duration: 1.16, period: 1, damage: 0, rest: 10 },
];
const beamMaterial = new T.ShaderMaterial({
  uniforms: { hue: { value: new T.Color() }, phase: { value: 0 } },
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  side: T.DoubleSide,
  vertexShader: `varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform vec3 hue;uniform float phase;varying vec2 q;
 void main(){float streak=pow(.5+.5*sin(q.x*37.7+q.y*57.-phase*21.),4.);
 gl_FragColor=vec4(hue+vec3(streak),.38+.49*streak);}`,
});
function luminous() {
  return new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
}
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) =>
  Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: { x: number; y: number; z: number }) =>
  new T.Vector3(p.x, p.y, p.z);
export class Combat {
  stage: "idle" | "wind-up" | "active" | "impact" = "idle";
  time = 0;
  slot = -1;
  held = false;
  next = 0;
  power = 1;
  size = 1;
  shake = 0;
  impulse = 0;
  spell: Spell = starter.spells[0];
  private mode = modes[0];
  private volley = 9;
  private reach = 23;
  private aim = new T.Vector3();
  private origin = new T.Vector3();
  private front = new T.Vector3();
  private light = new T.PointLight(0xffffff, 0, 12);
  private layer = new T.Group();
  private charge = new T.Mesh(new T.IcosahedronGeometry(0.24, 1), luminous());
  private beam = new T.Mesh(
    new T.CylinderGeometry(0.19, 0.26, 1, 12, 1, true),
    beamMaterial.clone(),
  );
  private rings = Array.from(
    { length: 4 },
    (_, i) =>
      new T.Mesh(new T.RingGeometry(0.96, 1, i === 2 ? 6 : 64), luminous()),
  );
  private blades = Array.from(
    { length: 9 },
    () => new T.Mesh(new T.OctahedronGeometry(0.21), luminous()),
  );
  private trail = new T.Mesh(new T.PlaneGeometry(1, 1, 18, 1), luminous());
  private ghosts: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  private scars: {
    mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
    age: number;
  }[] = [];
  private history: T.Vector3[] = [];
  private yaw = 0;
  constructor(private game: Game) {
    const b = new Batch();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      b.strand(
        "#ffffff",
        [
          [0, 0, 0],
          [Math.cos(a) * 0.59, 0, Math.sin(a) * 0.59],
          [Math.cos(a + 0.23) * 1.2, 0, Math.sin(a + 0.23) * 1.2],
          [Math.cos(a) * 2, 0, Math.sin(a) * 2],
        ],
        0.042,
      );
    }
    const cracks = b.mesh(luminous()).geometry;
    for (let i = 0; i < 7; i++) {
      const mesh = new T.Mesh(
        cracks,
        new T.MeshBasicMaterial({
          transparent: true,
          color: 0x160f35,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      mesh.visible = false;
      this.scars.push({ mesh, age: 9 });
      this.layer.add(mesh);
    }
    this.layer.add(
      this.charge,
      this.light,
      this.beam,
      this.trail,
      ...this.blades,
      ...this.rings,
    );
    this.trail.frustumCulled = false;
    this.beam.rotation.x = Math.PI / 2;
    game.pipe.scene.add(this.layer);
    this.clear();
  }
  private hide() {
    for (const m of [
      this.charge,
      this.beam,
      this.trail,
      ...this.rings,
      ...this.blades,
      ...this.ghosts,
    ])
      m.visible = false;
  }
  clear() {
    this.hide();
    this.held = false;
    this.stage = "idle";
    this.slot = -1;
    this.game.pipe.u.lightRGB.value.setRGB(0, 0, 0);
    this.light.intensity = 0;
    this.shake = this.impulse = 0;
    this.scars.forEach((s) => {
      s.age = 9;
      s.mesh.visible = false;
    });
    this.dropGhosts();
  }
  private dropGhosts() {
    for (const m of this.ghosts) {
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.ghosts = [];
  }
  start(slot: number, held = false) {
    const g = this.game,
      p = g.player;
    if (this.stage !== "idle" || g.cool[slot] > 0) return;
    this.spell = p.oc.spells[slot];
    this.slot = slot;
    this.stage = "wind-up";
    this.time = 0;
    this.held = held;
    this.yaw = g.yaw;
    this.size = clamp(Math.sqrt(p.oc.scale), 0.38, 4);
    const o = p.oc,
      k = this.spell.kind,
      base = modes[k];
    // Lock the cast profile until recovery, even if a rewrite changes movement.
    this.volley = clamp(
      4 + o.wings + o.tails + Math.floor(o.arms / 2),
      4,
      this.blades.length,
    );
    const heavy = o.plan === "mech",
      swift = clamp(Math.sqrt(o.speed), 0.85, 1.6);
    this.reach = heavy ? 32 : o.plan === "dragon" ? 27 : 23;
    this.mode = {
      ...base,
      charge: base.charge * (heavy ? 1.34 : 1 / swift),
      duration:
        k === 1
          ? base.duration / swift
          : k === 0 && heavy
            ? 1.65
            : base.duration,
      period:
        k === 4
          ? (base.duration * 0.64) / this.volley
          : k === 1
            ? base.period / swift
            : base.period,
      damage: base.damage * (heavy ? 1.2 : 1),
    };
    this.program = (o.programs ?? o.runtime?.spells)?.[slot];
    this.frame = 0;
    this.summoned = false;
    this.power = 1;
    if (this.program) {
      const { charge, duration, cooldown } = this.program;
      this.mode = { ...base, charge, duration, rest: cooldown };
      this.front.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this.run(this.program.onCharge);
    }
    this.history = [];
    this.next = 0;
    const color = rgb(this.spell.color);
    for (const m of [this.charge, this.trail, ...this.rings, ...this.blades])
      m.material.color.copy(color);
    this.beam.material.uniforms.hue.value.copy(color);
    this.light.color.copy(color);
    if (!this.program) g.sound(5);
    g.notify(this.spell.name);
  }
  release(slot: number, angle = 0) {
    if (this.slot === slot && this.stage === "wind-up") {
      this.held = false;
      this.yaw = this.game.yaw + angle;
    }
  }
  private scar(location: T.Vector3) {
    const g = this.game,
      s = this.scars.shift()!;
    this.scars.push(s);
    s.age = 0;
    s.mesh.position.copy(location);
    s.mesh.position.y =
      g.land.surface(location.x, location.y, location.z) + 0.042;
    s.mesh.rotation.y = g.t;
    s.mesh.scale.setScalar(this.size);
  }
  private ring(
    i: number,
    center: T.Vector3,
    r: number,
    h: number,
    opacity: number,
  ) {
    const m = this.rings[i];
    m.visible = true;
    m.position.copy(center);
    m.position.y += h;
    m.scale.setScalar(r);
    m.rotation.set(-Math.PI / 2, 0, this.game.t * (i % 2 ? 1 : -1));
    m.material.opacity = opacity;
  }
  private ghost() {
    const p = this.game.player;
    if (!this.ghosts.length) {
      p.body.updateMatrixWorld(true);
      const xyz: number[] = [];
      const v = new T.Vector3();
      p.body.traverse((m) => {
        if (!(m instanceof T.Mesh)) return;
        const pos = m.geometry.attributes.position,
          idx = m.geometry.index;
        for (let i = 0; i < (idx?.count ?? pos.count); i++) {
          v.fromBufferAttribute(pos, idx ? idx.getX(i) : i)
            .applyMatrix4(m.matrixWorld)
            .sub(p.body.position);
          xyz.push(v.x, v.y, v.z);
        }
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
      for (let i = 0; i < 5; i++) {
        const m = new T.Mesh(geo, luminous());
        m.material.color.copy(this.light.color);
        m.visible = false;
        this.ghosts.push(m);
        this.layer.add(m);
      }
    }
    const m = this.ghosts.shift()!;
    this.ghosts.push(m);
    m.visible = true;
    m.position.copy(point(p));
    m.material.opacity = 0.24;
  }
  private ribbon(v: T.Vector3) {
    this.history.unshift(v.clone());
    this.history.length = Math.min(19, this.history.length);
    const attr = this.trail.geometry.attributes.position;
    for (let i = 0; i <= 18; i++) {
      const a = this.history[Math.min(i, this.history.length - 1)];
      attr.setXYZ(i, a.x, a.y + 0.21 * this.size * (1 - i / 18), a.z);
      attr.setXYZ(i + 19, a.x, a.y - 0.21 * this.size * (1 - i / 18), a.z);
    }
    attr.needsUpdate = true;
    this.trail.visible = true;
    this.trail.material.opacity = 0.59;
  }
  private program?: Script;
  private frame = 0;
  private summoned = false;
  private run(commands: Script["onCast"], impact = false) {
    const g = this.game,
      p = g.player;
    const target = (distance: number) =>
      point(p).addScaledVector(
        this.front,
        clamp(distance, -32, 48) * this.size,
      );
    let hit = false;
    for (const [op, a, b, c, d, e, f] of commands) {
      switch (op) {
        case "tone":
          g.sound(
            5,
            clamp(a, 40, 3000),
            clamp(b, 40, 3000),
            clamp(c, 0.03, 0.8),
          );
          break;
        case "vfx": {
          const center = target(a);
          this.aim.copy(center);
          g.fx(
            Object.assign(center, { yaw: this.yaw }),
            13,
            this.spell.color,
            0.46,
            clamp(b, 0.15, 6) * this.size,
            [
              clamp(c, -32, 32),
              clamp(d, 0, 20),
              clamp(e, -8, 8),
              clamp(f, -12, 12),
            ],
            this.program?.wave,
          );
          break;
        }
        case "push": {
          const move = target(clamp(a, -12, 12));
          p.x = move.x;
          p.z = move.z;
          p.vy = clamp(p.vy + b, -18, 18);
          break;
        }
        case "heal":
          p.hp = Math.min(100, p.hp + clamp(a, 0, 80));
          break;
        case "shield":
          p.shield = clamp(a, 0, 10);
          break;
        case "echo":
          this.ghost();
          break;
        case "summon":
          if (!this.summoned) {
            this.summoned = true;
            g.spawn(
              {
                ...starter,
                plan: "construct",
                hover: true,
                name: this.spell.name,
                palette: p.oc.palette,
              },
              "companion",
            );
          }
          break;
        case "strike": {
          const center = target(a);
          if (
            g.damage(
              (v) =>
                dist(v, center) < clamp(b, 0.1, 20) * this.size &&
                Math.abs(v.y - p.y) < 10 * this.size,
              clamp(c, 0, 120) * this.power,
            )
          )
            hit = true;
          break;
        }
      }
    }
    if (hit && !impact) this.run(this.program!.onHit, true);
  }
  private execute() {
    const g = this.game,
      p = g.player,
      k = this.spell.kind;
    this.stage = "active";
    this.power = 1 + Math.min(0.8, this.time - this.mode.charge);
    this.time = 0;
    this.impulse = 6;
    if (!this.program) g.sound(k);
    g.cool[this.slot] = this.mode.rest * g.recharge;
    this.charge.visible = false;
    this.origin.copy(point(p));
    this.front.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.aim
      .copy(this.origin)
      .addScaledVector(
        this.front,
        [this.reach, 11 * clamp(Math.sqrt(p.oc.speed), 1, 2), 0, 5, 10, 3][k] *
          this.size,
      );
    if (this.program) {
      this.aim.copy(this.origin);
      this.run(this.program.onCast);
      return;
    }
    if (k === 0 || k === 1) this.scar(this.origin);
    if (k === 2) p.shield = 5 * this.power;
    if (k === 5) {
      if (/heal|bloom|mend|cure/i.test(this.spell.name))
        p.hp = Math.min(100, p.hp + 48 * this.power);
      else {
        const beast =
          p.oc.plan === "dragon" || /wolf|fox|beast/i.test(this.spell.name);
        g.spawn(
          {
            ...starter,
            name: this.spell.name,
            plan: beast ? "beast" : "construct",
            arms: 0,
            legs: beast ? 4 : 0,
            tails: beast ? 2 : 0,
            blade: false,
            hover: true,
            scale: 0.75 * this.size,
            palette: [
              p.oc.palette[0],
              this.spell.color,
              p.oc.palette[2],
              p.oc.palette[3],
            ],
            element: p.oc.element,
          },
          "companion",
        );
        const a = g.actors.at(-1)!;
        a.x = this.aim.x;
        a.z = this.aim.z;
        a.hp = 60 * this.power;
      }
    }
    g.fx(
      p,
      k === 0 ? 10 : k === 4 ? 11 : k,
      this.spell.color,
      this.mode.duration,
      this.size,
    );
  }
  private active(dt: number) {
    const g = this.game,
      p = g.player,
      k = this.spell.kind,
      m = this.mode,
      u = clamp(this.time / m.duration, 0, 1);
    const s = this.size,
      at = point(p),
      hand = at.clone().add(new T.Vector3(0, p.body.metrics.height * 0.59, 0));
    const tick = this.time >= this.next;
    if (tick) this.next += m.period;
    if (this.program) {
      const ticks = this.program.onTick;
      while (this.frame < ticks.length && this.frame <= u * ticks.length)
        this.run(ticks[this.frame++]);
      this.ribbon(this.aim);
      this.light.position.copy(this.aim);
      this.light.intensity = 3;
    } else {
      let tip = hand.clone();
      if (k === 0) {
        this.front
          .set(-Math.sin(this.yaw), -Math.sin(g.pitch), -Math.cos(this.yaw))
          .normalize();
        this.aim.copy(hand).addScaledVector(this.front, this.reach * s);
        this.beam.visible = true;
        this.beam.position.lerpVectors(hand, this.aim, 0.5);
        this.beam.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          this.front,
        );
        this.beam.scale.set(s * this.power, this.reach * s, s * this.power);
        this.beam.material.uniforms.phase.value = g.t;
        p.x -= this.front.x * dt * 1.52;
        p.z -= this.front.z * dt * 1.52;
        tip.lerp(this.aim, u);
        this.shake = 0.022;
      } else if (k === 1) {
        if (tick) this.ghost();
        const v = this.origin.clone().lerp(this.aim, 1 - (1 - u) ** 3);
        p.x = v.x;
        p.z = v.z;
        for (const m of this.ghosts) m.material.opacity *= Math.exp(-dt * 4);
      } else if (k === 4) {
        this.blades.forEach((b, i) => {
          if (i >= this.volley) {
            b.visible = false;
            return;
          }
          const a = i * 2.4 + this.time * 3;
          b.visible = true;
          b.position
            .set(Math.sin(a) * 2, 0.8 + Math.cos(a * 0.6), Math.cos(a) * 2)
            .multiplyScalar(s)
            .add(hand);
          const progress = clamp(
            (u - (i * 0.55) / this.volley - 0.08) * 3,
            0,
            1,
          );
          b.position.lerp(this.aim, progress);
          b.position.y += s * (1 + Math.sin(progress * Math.PI) * 2) * progress;
          b.scale.set(0.7, 1, 4).multiplyScalar(s);
          b.lookAt(this.aim);
          b.visible = progress < 1;
          if (i === 0) tip.copy(b.position);
        });
      } else {
        for (let i = 0; i < 4; i++)
          this.ring(
            i,
            this.aim,
            (k === 3 ? 7 : k === 2 ? 2 : 1.35) *
              s *
              (1 - i * 0.08) *
              Math.min(1, u * 5),
            0.1 + i * s * (0.34 + 0.22 * Math.sin(g.t * 4)),
            0.78,
          );
        tip.add(
          new T.Vector3(Math.sin(g.t * 7) * s, u * 2, Math.cos(g.t * 7) * s),
        );
      }
      this.ribbon(tip);
      this.light.position.copy(k === 3 || k === 4 ? this.aim : hand);
      this.light.intensity = 3 + Math.sin(this.time * 19);
      if (tick && k !== 5) {
        const reach = (a: { x: number; y: number; z: number }) => {
          const d = point(a).sub(hand),
            f = d.dot(this.front);
          if (k === 0)
            return (
              f > 0 &&
              f < this.reach * s &&
              d.addScaledVector(this.front, -f).length() < 2.6 * s
            );
          return (
            dist(a, k === 1 ? p : this.aim) < [0, 3, 2.4, 7, 4][k] * s &&
            Math.abs(a.y - p.y) < 6 * s
          );
        };
        if (k !== 4 || u > 0.36) g.damage(reach, m.damage * this.power);
      }
    }
    if (u >= 1) {
      this.stage = "impact";
      this.time = 0;
      this.hide();
      if (!this.program && (k === 1 || k === 2)) this.aim.copy(point(p));
      this.aim.y = g.land.surface(this.aim.x, this.aim.y, this.aim.z);
      this.scar(this.aim);
      g.fx(this.aim, 1, this.spell.color, 0.65, s * 0.62);
      g.sound(1);
      this.shake = 0.16;
      this.impulse = -3;
    }
  }
  distortion(a: { x: number; z: number }) {
    return (
      this.stage === "active" &&
      !this.program &&
      this.spell.kind === 3 &&
      dist(a, this.aim) < 7 * this.size
    );
  }
  update(dt: number) {
    const g = this.game,
      k = this.spell.kind,
      m = this.mode,
      p = g.player;
    this.layer.position.set(-g.land.ox, 0, -g.land.oz);
    this.impulse *= Math.exp(-dt * 6);
    this.shake *= Math.exp(-dt * 9);
    for (const scar of this.scars) {
      scar.age += dt;
      scar.mesh.visible = scar.age < 7;
      scar.mesh.material.opacity = Math.max(0, 1 - scar.age / 7);
    }
    if (this.stage === "idle") return;
    this.time += dt;
    if (this.stage === "wind-up") {
      const f = Math.min(1, this.time / m.charge);
      this.charge.visible = true;
      this.charge.position.copy(point(p));
      this.charge.position.y += p.body.metrics.height * 0.73;
      this.charge.scale.setScalar(
        (0.3 + f + 0.1 * Math.sin(26 * g.t)) * this.size,
      );
      this.light.position.copy(this.charge.position);
      this.light.intensity = f * 2;
      if (this.time >= m.charge && (!this.held || this.time > m.charge + 0.85))
        this.execute();
    } else if (this.stage === "active") this.active(dt);
    else {
      const f = this.time / 0.58;
      for (let i = 0; i < 2; i++)
        this.ring(
          i,
          this.aim,
          (1 + f * 5 + i * 0.4) * this.size,
          0.13,
          Math.max(0, 1 - f),
        );
      this.light.intensity = Math.max(0, 3 - f * 3);
      if (f >= 1) {
        this.stage = "idle";
        this.slot = -1;
        this.hide();
        this.dropGhosts();
      }
    }
    g.pipe.u.lightPos.value.copy(this.light.position).add(this.layer.position);
    g.pipe.u.lightRGB.value
      .copy(this.light.color)
      .multiplyScalar(0.4 * this.light.intensity);
  }
  pose() {
    if (this.stage === "idle" || this.stage === "impact") return;
    const p = this.game.player,
      k = this.spell.kind;
    const f =
      this.stage === "active" ? 1 : Math.min(1, this.time / this.mode.charge);
    p.body.rotation.y = p.yaw = this.yaw;
    p.body.torso.rotation.x += [-0.18, -0.64, 0.12, 0.27, -0.3, 0.15][k] * f;
    p.body.torso.rotation.z = Math.sin(f * Math.PI) * 0.17 * (k - 2);
    for (const { bone, arm, knee } of p.body.limbs) {
      if (arm) {
        bone.rotation.x = [1.55, -0.72, 1.1, 2.54, 2.07, 0.73][k] * f;
        bone.rotation.z =
          Math.sign(bone.position.x) *
          (0.18 + [0.03, 0.45, 0.29, 0.83, 1.21, 0.68][k] * f);
      } else knee.rotation.x -= f * (k === 1 ? 0.95 : 0.35);
    }
  }
}
