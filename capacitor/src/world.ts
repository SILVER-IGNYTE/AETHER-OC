import { City, edge, type Solid } from "./city";
import { Creation, type Build } from "./builds";
import * as T from "three";
import { Batch, remove } from "./geometry";
import { clamp, type World } from "./imagine";
import { rgb, type Pipeline } from "./shaders";

const S = 48;
function hash(x: number, z: number) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z);
  x -= i;
  z -= j;
  x *= x * (3 - 2 * x);
  z *= z * (3 - 2 * z);
  return (
    (hash(i, j) * (1 - x) + hash(i + 1, j) * x) * (1 - z) +
    (hash(i, j + 1) * (1 - x) + hash(i + 1, j + 1) * x) * z
  );
}
const palettes = {
  Meadow: ["#38965d", "#b7dd5d", "#54ab63", "#fff3cb"],
  Forest: ["#24845d", "#a8df56", "#318e59", "#ffee9c"],
  Sakura: ["#79b565", "#deeb8e", "#ffa1c4", "#ffccdf"],
  Snow: ["#9bbbe9", "#fdfcff", "#8bafdc", "#ffffff"],
  Volcanic: ["#4b435a", "#975857", "#c9573e", "#ff8234"],
  Ocean: ["#75cfa2", "#fff3ab", "#55ac89", "#ffffff"],
  Desert: ["#eda05e", "#ffec9f", "#91ae56", "#ffcf81"],
};
type Tile = {
  platforms: { x: number; y: number; z: number; r: number }[];
  mesh: T.Mesh;
  x: number;
  z: number;
  decor?: T.Mesh;
};
export type Prop = {
  x: number;
  z: number;
  y: number;
  r: number;
  mesh: T.Mesh;
  vel: T.Vector3;
  type: "crystal" | "wall" | "hazard";
  key: string;
  tile: string;
  hp: number;
};
function tree(
  b: Batch,
  x: number,
  y: number,
  z: number,
  r: number,
  color: string,
) {
  b.shape(
    "spike",
    "#79604c",
    [x, y + r * 2, z],
    [r * 0.68, 4.6 * r, r * 0.68],
    [0.02, 0.3, 0.09],
  );
  for (let i = 0; i < 17; i++) {
    const h = hash(i, r * 120),
      k = i * 2.4;
    const a = Math.cos(k) * 1.9 * r * h,
      d = Math.sin(k) * 1.99 * r * h;
    if (i % 3 === 0)
      b.shape(
        "rod",
        "#6f5946",
        [x + a * 0.5, y + r * 2.64, z + d * 0.5],
        [r * 0.144, r * 2, r * 0.144],
        [d * 0.41, 0, -a * 0.41],
      );
    b.shape(
      "rock",
      rgb(color)
        .lerp(rgb("#fff99c"), i * 0.028)
        .multiplyScalar(0.83 + i * 0.027),
      [x + a, y + r * (3.2 + i * 0.092), z + d],
      [r * (2 + h), r * 1.85, r * (2 + h)],
      [k, k, 0],
    );
  }
}
export class Landscape {
  ox = 0;
  oz = 0;
  cx = Infinity;
  cz = Infinity;
  tiles = new Map<string, Tile>();
  props: Prop[] = [];
  destroyed = new Set<string>();
  pending: (() => void)[] = [];
  peaks: T.Mesh;
  city: City;
  builds: Creation[] = [];
  mounted?: Creation;
  clearBuilds() {
    for (const a of this.builds) remove(a);
    this.builds = [];
    this.mounted = undefined;
  }
  create(kind: Build, x: number, y: number, z: number) {
    const obj = new Creation(kind, x, y, z, this.pipe.toon);
    this.builds.push(obj);
    this.pipe.scene.add(obj);
    if (this.builds.length > 24) {
      const i = this.builds.findIndex((v) => v !== this.mounted);
      remove(this.builds.splice(i, 1)[0]);
    }
  }
  bike(x: number, z: number, y: number) {
    return this.builds.find(
      (a) =>
        (a.kind === "bike" || a.kind === "board") &&
        Math.hypot(x - a.x, z - a.z, y - a.y) < 5,
    );
  }
  animate(t: number) {
    this.city.animate(t, this.ox, this.oz);
    for (const a of this.builds) a.animate(t, this.ox, this.oz);
  }
  forNearby(x: number, z: number, visit: (v: Solid) => void) {
    if (Math.max(Math.abs(x), Math.abs(z)) < edge + 6)
      for (const v of this.city.solids) visit(v);
    for (const a of this.builds)
      if (Math.abs(x - a.x) < 12 && Math.abs(z - a.z) < 12)
        for (const v of a.solids) visit(v);
  }
  collide(
    p: { x: number; y: number; z: number },
    radius: number,
    height = 1.55,
  ) {
    let hit = false;
    this.forNearby(p.x, p.z, (v) => {
      if (p.y >= v.top - 0.14 || p.y + height < v.bottom) return;
      const dx = p.x - v.x,
        dz = p.z - v.z;
      const rx = v.w / 2 + radius - Math.abs(dx),
        rz = v.d / 2 + radius - Math.abs(dz);
      if (rx <= 0 || rz <= 0) return;
      hit = true;
      if (rx < rz) p.x += (Math.sign(dx) || 1) * rx;
      else p.z += (Math.sign(dz) || 1) * rz;
    });
    return hit;
  }
  constructor(
    public pipe: Pipeline,
    public w: World,
  ) {
    const b = new Batch();
    this.city = new City(pipe);
    pipe.scene.add(this.city);
    // Three continuous ridgelines, kept outside the streamed tiles.
    for (let layer = 0; layer < 3; layer++) {
      const segments = 900,
        d = 177 + layer * 46;
      for (let i = 0; i <= segments; i++) {
        const t = (i / segments) * Math.PI * 2,
          u = Math.cos(t),
          v = Math.sin(t);
        const ridge =
          5 +
          layer * 6 +
          noise(u * 9, v * 9 + layer * 16) * 26 +
          noise(u * 27, v * 27) * 7 +
          hash(i % segments, layer) * 2;
        const col = rgb(["#529699", "#6e98be", "#95b8da"][layer]).lerp(
          rgb("#ddf9ff"),
          noise(u * 32, v * 32) * 0.22,
        );
        const a = b.s.length;
        for (let k = 0; k <= 3; k++) {
          const r = d - (3 - k) * 7;
          b.point(
            u * r,
            k === 0 ? -21 : (ridge * k) / 3,
            v * r,
            0,
            1,
            0,
            col.clone().multiplyScalar(0.87 + k * 0.055),
          );
          if (i * k)
            b.idx.push(
              a + k - 5,
              a + k - 4,
              a + k,
              a + k,
              a + k - 1,
              a + k - 5,
            );
        }
      }
    }
    this.peaks = b.mesh(pipe.toon);
    pipe.scene.add(this.peaks);
  }
  height = (x: number, z: number) => {
    const n =
      noise(x / 37 + 24.26, z / 37 + 3.31) * 6 +
      noise(x / 11, z / 11) * 0.84 +
      noise(x / 4, z / 4) * 0.158;
    const fade = clamp((Math.max(Math.abs(x), Math.abs(z)) - edge) / 12, 0, 1);
    return (
      -0.045 +
      fade *
        ((n - 3.1) * this.w.terrain + (this.w.biome === "Ocean" ? -1.8 : 0.36))
    );
  };
  ground = (x: number, z: number) =>
    Math.max(
      -0.17,
      this.height(x, z),
      Math.max(Math.abs(x), Math.abs(z)) <= edge ? 0 : -1,
    );
  surface(x: number, y: number, z: number) {
    let floor = this.ground(x, z);
    this.forNearby(x, z, (v) => {
      if (
        y >= v.top - 0.16 &&
        Math.abs(x - v.x) <= v.w / 2 &&
        Math.abs(z - v.z) <= v.d / 2
      )
        floor = Math.max(floor, v.top);
    });
    return floor;
  }
  refresh() {
    for (const { mesh, decor } of this.tiles.values()) {
      remove(mesh);
      if (decor) remove(decor);
    }
    this.props.forEach((p) => remove(p.mesh));
    this.props = [];
    this.tiles.clear();
    this.cx = Infinity;
  }
  update(x: number, z: number) {
    const cx = Math.round(x / S),
      cz = Math.round(z / S);
    this.peaks.position.set(x - this.ox, 0, z - this.oz);
    if (cx === this.cx && cz === this.cz) return;
    const initial = !this.tiles.size;
    this.pending = [];
    this.cx = cx;
    this.cz = cz;
    for (const [k, t] of this.tiles) {
      if (Math.max(Math.abs(t.x / S - cx), Math.abs(t.z / S - cz)) > 3) {
        remove(t.mesh);
        if (t.decor) remove(t.decor);
        this.tiles.delete(k);
        this.props = this.props.filter((p) => {
          if (p.tile !== k) return true;
          remove(p.mesh);
          return false;
        });
      }
    }
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const a = i + cx,
          d = j + cz,
          k = a + "," + d;
        const ring = Math.max(Math.abs(i), Math.abs(j));
        if (!this.tiles.has(k)) {
          if (!initial && ring === 3) {
            this.pending.push(() => this.build(a * S, d * S, k));
            continue;
          }
          this.build(a * S, d * S, k);
        }
        const tile = this.tiles.get(k)!;
        if (ring < 2 && !tile.decor) {
          if (!ring) this.grass(tile);
          else
            this.pending.unshift(() => {
              if (!tile.decor) this.grass(tile);
            });
        } else if (ring >= 2 && tile.decor) {
          remove(tile.decor);
          tile.decor = undefined;
        }
      }
  }
  // Amortize distant geometry and foliage rebuilds across rendered frames.
  stream() {
    this.pending.shift()?.();
  }
  rebase(x: number, z: number) {
    this.ox = x;
    this.oz = z;
    for (const t of this.tiles.values()) {
      t.mesh.position.set(t.x - x, 0, t.z - z);
      t.decor?.position.copy(t.mesh.position);
    }
    for (const p of this.props) p.mesh.position.set(p.x - x, p.y, p.z - z);
  }
  addProp(
    x: number,
    z: number,
    type: Prop["type"],
    tile: string,
    key: string,
    h = 1,
  ) {
    if (this.destroyed.has(key)) return;
    const y = this.ground(x, z);
    const b = new Batch();
    if (type === "wall") {
      b.shape("rod", "#ebe9db", [0, h * 0.5, 0], [1.067, h, 1.067]);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        b.shape(
          "box",
          "#fff8df",
          [Math.cos(a) * 0.54, h * 0.51, Math.sin(a) * 0.54],
          [0.094, h * 0.94, 0.099],
          [0, -a, 0],
        );
      }
      for (const j of [0, 0.34, h - 0.24, h])
        b.shape("box", "#dfdfd2", [0, j, 0], [1.52, 0.236, 1.52]);
      for (const j of [0.68, h - 0.58])
        b.shape("rod", "#e5ba74", [0, j, 0], [1.26, 0.128, 1.26]);
    } else if (type === "hazard") {
      for (let i = 0; i < 8; i++)
        b.shape(
          "spike",
          i % 2 ? "#ff5427" : "#ffba3c",
          [Math.sin(i) * 0.61, 0.4, Math.cos(i) * 0.61],
          [0.53, hash(i, 3) + 0.56, 0.53],
          undefined,
          1.7,
        );
    } else {
      for (let i = -1; i <= 1; i++)
        b.shape(
          "gem",
          i === 0 ? "#41eafa" : "#75b4ff",
          [i * 0.313, 0.65, 0],
          [0.42, i === 0 ? 1.73 : 1.085, 0.44],
          [0, 0, -i * 0.41],
          1.7,
        );
      b.shape("rock", "#647687", [0, 0.11, 0], [1.14, 0.536, 0.96]);
    }
    const mesh = b.mesh(this.pipe.toon);
    this.pipe.scene.add(mesh);
    mesh.position.set(x - this.ox, y, z - this.oz);
    this.props.push({
      x,
      y,
      z,
      key,
      tile,
      type,
      r: type === "wall" ? 0.82 : 0.62,
      mesh,
      vel: new T.Vector3(),
      hp: type === "wall" ? 4 : 2,
    });
  }
  build(x: number, z: number, k: string) {
    const b = new Batch(),
      w = this.w;
    let seed = 1;
    const rand = () => hash(x + seed++, z + 412);
    const [low, high, leaves] = palettes[w.biome],
      dark = rgb(low),
      light = rgb(high);
    const n = w.terrain ? 32 : 16;
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = S * (i / n - 0.5),
          v = S * (j / n - 0.5),
          px = x + u,
          pz = z + v,
          h = this.height(px, pz);
        const c =
          h < 0.12
            ? rgb("#f7dc99")
            : dark
                .clone()
                .lerp(
                  light,
                  noise(px * 0.17, pz * 0.17) * 0.69 + 0.16 * rand(),
                );
        b.point(u, h, v, 0, 1, 0, c);
        const a = j * (n + 1) + i;
        if (i * j) b.idx.push(a - n - 2, a - 1, a, a, a - n - 1, a - n - 2);
      }
    for (let i = 0; i < (w.biome === "Forest" ? 31 : 7); i++) {
      const u = (rand() - 0.5) * S,
        v = (rand() - 0.5) * S,
        h = this.height(x + u, z + v);
      if (h < 0.24 || Math.hypot(x + u, z + v) < 9 || (x === 0 && z === 0))
        continue;
      if (i < 2 || w.biome === "Forest" || (w.biome === "Sakura" && i < 5))
        tree(b, u, h, v, rand() + 0.83, leaves);
      else
        b.shape(
          "rock",
          "#97a69c",
          [u, h - 0.29, v],
          [1 + rand() * 2, 1 + rand(), 1 + rand() * 2],
        );
    }
    if (w.hazard)
      for (let i = 0; i < 7; i++)
        this.addProp(
          x + (rand() - 0.5) * 30,
          z + (rand() - 0.5) * 30,
          "hazard",
          k,
          k + "h" + i,
        );
    const platforms: Tile["platforms"] = [];
    const mesh = b.mesh(this.pipe.toon);
    mesh.position.set(x - this.ox, 0, z - this.oz);
    this.pipe.scene.add(mesh);
    this.tiles.set(k, { x, z, mesh, platforms });
  }
  grass(tile: Tile) {
    const b = new Batch(),
      { x, z } = tile;
    let seed = 0;
    const rand = () => hash(x + seed++, z + 751);
    const [low, high, , flower] = palettes[this.w.biome],
      dark = rgb(low),
      light = rgb(high);
    if (Math.max(Math.abs(x), Math.abs(z)) < edge - S / 2) return;
    const density = this.pipe.quality < 0.8 ? 4600 : 7400;
    for (let i = 0; i < density; i++) {
      const u = (rand() - 0.5) * S,
        v = (rand() - 0.5) * S,
        h = this.height(x + u, z + v);
      if (h < 0.16 || (this.w.biome === "Desert" && rand() < 0.95)) continue;
      const l = 0.108 + rand() * 0.285,
        a = rand() * 6.28,
        dx = Math.cos(a) * 0.058,
        dz = Math.sin(a) * 0.058;
      const c = dark
        .clone()
        .lerp(light, 0.1 + 0.9 * rand())
        .multiplyScalar(1.14);
      const j = b.s.length;
      b.point(u - dx, h - 0.06, v - dz, 0, 1, 0, dark);
      b.point(u + dx, h - 0.06, v + dz, 0, 1, 0, c);
      b.point(u + dz, h + l, v - dx, 0, 1, 0, c, -1);
      b.idx.push(j, j + 1, j + 2);
      if (rand() < 0.051) {
        const col = rand() < 0.45 ? "#709aff" : flower;
        for (let k = 0; k < 4; k++) {
          const px = u + rand() * 0.33,
            pz = v + rand() * 0.33;
          const py = h + l * 0.86 + rand() * 0.073;
          const center = b.s.length;
          b.point(px, py, pz, 0, 1, 0, "#ffe68e", 0.2);
          for (let q = 0; q <= 6; q++) {
            const a = q * 1.0472;
            b.point(
              px + 0.082 * Math.sin(a),
              py + 0.051 + 0.037 * Math.cos(a),
              pz + 0.062 * Math.cos(a),
              0,
              1,
              0,
              col,
              0.45,
            );
            if (q) b.idx.push(center, center + q, center + q + 1);
          }
        }
      }
    }
    tile.decor = b.mesh(this.pipe.toon);
    tile.decor.position.copy(tile.mesh.position);
    this.pipe.scene.add(tile.decor);
  }
}
