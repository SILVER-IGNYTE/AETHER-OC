import * as T from "three";
import { rgb } from "./shaders";
const cache = new Map<string, T.Color>();
function color(c: string) {
  if (!cache.has(c)) cache.set(c, rgb(c));
  return cache.get(c)!;
}
const prim = {
  box: new T.BoxGeometry(),
  orb: new T.SphereGeometry(0.5, 14, 10),
  rock: new T.DodecahedronGeometry(0.55, 0),
  leaf: new T.IcosahedronGeometry(0.56, 0),
  gem: new T.OctahedronGeometry(0.5),
  spike: new T.ConeGeometry(0.5, 1, 8),
  rod: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  ring: new T.TorusGeometry(0.48, 0.02, 5, 32),
};
const m = new T.Matrix4(),
  nm = new T.Matrix3(),
  vec = new T.Vector3(),
  quat = new T.Quaternion(),
  euler = new T.Euler();
type V = [number, number, number];
type C = string | T.Color;
export class Batch {
  detail: number[] = [];
  p: number[] = [];
  n: number[] = [];
  c: number[] = [];
  s: number[] = [];
  idx: number[] = [];
  point(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    c: C,
    s = 0,
  ) {
    const col = typeof c === "string" ? color(c) : c;
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(col.r, col.g, col.b);
    this.s.push(s);
    this.detail.push(0, 0, 0);
  }
  shape(
    k: keyof typeof prim | T.BufferGeometry,
    c: C,
    pos: V,
    size: V,
    rot: V = [0, 0, 0],
    s = 0,
  ) {
    const g = typeof k === "string" ? prim[k] : k;
    const v = g.attributes.position,
      n = g.attributes.normal;
    const offset = this.s.length;
    m.compose(
      vec.set(...pos),
      quat.setFromEuler(euler.set(...rot)),
      new T.Vector3(...size),
    );
    nm.getNormalMatrix(m);
    for (let i = 0; i < v.count; i++) {
      vec.fromBufferAttribute(v, i).applyMatrix4(m);
      const { x, y, z } = vec;
      vec.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.point(x, y, z, vec.x, vec.y, vec.z, c, s);
      if (g.attributes.uv && s >= 0 && s < 1.5) {
        const index = this.detail.length - 3;
        this.detail[index] = g.attributes.uv.getX(i);
        this.detail[index + 1] = g.attributes.uv.getY(i);
        this.detail[index + 2] =
          s === 1.23 ? 3 : k instanceof T.TubeGeometry ? 1 : s >= 0.5 ? 4 : 2;
      }
    }
    for (let i = 0; i < (g.index?.count || v.count); i++)
      this.idx.push(offset + (g.index ? g.index.getX(i) : i));
  }
  contour(
    c: C,
    pos: V,
    points: [number, number][],
    depth = 1,
    s = 0.28,
    segments = 18,
  ) {
    const shell = new T.LatheGeometry(
      points.map(([r, y]) => new T.Vector2(r, y)),
      segments,
    );
    shell.computeVertexNormals();
    this.shape(shell, c, pos, [1, 1, depth], [0, 0, 0], s);
  }
  band(c: C, pos: V, top: number, bottom: number, h: number, depth = 1, s = 0) {
    const l = h * 0.5;
    this.contour(
      c,
      pos,
      [
        [0, -l],
        [bottom * 0.88, -l],
        [bottom, -l * 0.88],
        [top, l * 0.82],
        [top * 0.92, l],
        [0, l],
      ],
      depth,
      s,
      12,
    );
  }
  strand(c: C, points: V[], width: number, depth = 1, s = 0.45) {
    const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)));
    const g = new T.TubeGeometry(path, 7, width, 5, false);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const t = Math.floor(i / 6) / 7,
        p = path.getPointAt(t);
      vec
        .fromBufferAttribute(a, i)
        .sub(p)
        .multiplyScalar((1 - t * t) * 0.94 + 0.06);
      vec.z *= depth;
      vec.add(p);
      a.setXYZ(i, vec.x, vec.y, vec.z);
    }
    g.computeVertexNormals();
    this.shape(g, c, [0, 0, 0], [1, 1, 1], [0, 0, 0], s);
  }
  mesh(mat: T.Material) {
    const geo = new T.BufferGeometry();
    for (const [k, a] of Object.entries({
      detail: this.detail,
      position: this.p,
      normal: this.n,
      tint: this.c,
      shine: this.s,
    }))
      geo.setAttribute(
        k,
        new T.Float32BufferAttribute(a, k === "shine" ? 1 : 3),
      );
    geo.setIndex(this.idx);
    return new T.Mesh(geo, mat);
  }
}
export function remove(o: T.Object3D) {
  o.removeFromParent();
  o.traverse((v) => {
    if (v instanceof T.Mesh || v instanceof T.Points) v.geometry.dispose();
  });
}
