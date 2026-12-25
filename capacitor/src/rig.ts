import { atlas } from "./atlas";
import * as T from "three";
import { Batch } from "./geometry";
import { type OC } from "./imagine";
type V = [number, number, number];
const white = "#fff9ed",
  skin = "#ffdaba";
export class Rig extends T.Group {
  release = () => {};
  spins: T.Bone[] = [];
  private generate(o: OC, source: T.ShaderMaterial) {
    const commands = o.runtime!.builder;
    const [surfaceTex, relief, emission] = atlas(
      1024,
      source.uniforms.surfaceTex.value.anisotropy,
      commands,
    );
    const material = new T.ShaderMaterial({
      vertexShader: source.vertexShader,
      fragmentShader: source.fragmentShader,
      side: T.DoubleSide,
      uniforms: {
        ...source.uniforms,
        surfaceTex: { value: surfaceTex },
        relief: { value: relief },
        emission: { value: emission },
      },
    });
    this.release = () => {
      material.dispose();
      surfaceTex.dispose();
      relief.dispose();
      emission.dispose();
    };
    const bones = new Map([["root", this.torso]]),
      batches = new Map<string, Batch>();
    for (const [key, id, parent, ...v] of commands) {
      if (key === "bone") {
        const bone = new T.Bone();
        bone.name = id;
        bone.position.set(v[0], v[1], v[2]);
        bones.get(parent)!.add(bone);
        bones.set(id, bone);
        if (v[3] === "spring")
          this.chains.push({ bone, v: 0, rest: 0, hair: true });
        if (v[3] === "spin") this.spins.push(bone);
        if (v[3] === "wing") this.wings.push(bone);
        if (v[3] === "leg" || v[3] === "arm")
          this.limbs.push({
            bone,
            knee: new T.Bone(),
            arm: v[3] === "arm",
            phase: v[0] < 0 ? Math.PI : 0,
          });
      } else if (key === "mesh") {
        const b = batches.get(id) || new Batch();
        b.shape(
          parent,
          v[0],
          [v[1], v[2], v[3]],
          [v[4], v[5], v[6]],
          [v[7], v[8], v[9]],
          Math.min(2, Math.max(0, v[10])),
        );
        batches.set(id, b);
      }
    }
    for (const [id, b] of batches) bones.get(id)!.add(b.mesh(material));
  }
  torso = new T.Bone();
  limbs: { bone: T.Bone; knee: T.Bone; phase: number; arm: boolean }[] = [];
  wings: T.Bone[] = [];
  chains: { bone: T.Bone; v: number; rest: number; hair: boolean }[] = [];
  eyes = new T.Bone();
  orbitals: T.Mesh[] = [];
  metrics: {
    height: number;
    radius: number;
    clearance: number;
    hover: number;
    distance: number;
    focus: number;
    stride: number;
    span: number;
  };
  wingVelocity: number[] = [];
  phase = 0;
  constructor(
    public oc: OC,
    mat: T.Material,
  ) {
    super();
    const o = oc,
      [base, accent, hair, gold] = o.palette;
    const human = o.plan === "humanoid",
      geo = o.plan === "construct",
      snake = o.plan === "serpent",
      dragon = o.plan === "dragon";
    this.scale.set(o.width, 1, o.depth).multiplyScalar(o.scale);
    this.add(this.torso);
    this.torso.position.y = 1;
    const b = new Batch();
    const mech = o.plan === "mech";
    if (o.runtime) this.generate(o, mat as T.ShaderMaterial);
    else {
      if (mech) {
        for (let i = 0; i < 5; i++) {
          b.band(
            i % 2 ? gold : base,
            [0, i * 0.122 - 0.15, 0],
            0.29 + 0.033 * i,
            0.263 + 0.025 * i,
            0.136,
            0.67,
            0.74,
          );
        }
        b.shape(
          "rock",
          hair,
          [0, 0.66, 0],
          [0.54, 0.54, 0.51],
          undefined,
          0.72,
        );
        b.shape(
          "orb",
          accent,
          [0, 0.68, -0.211],
          [0.43, 0.087, 0.105],
          undefined,
          2,
        );
        for (const d of [-1, 1]) {
          b.shape(
            "gem",
            gold,
            [d * 0.216, 0.876, 0],
            [0.124, 0.55, 0.21],
            [0, 0, -d * 0.31],
          );
          b.shape(
            "rock",
            base,
            [d * 0.43, 0.33, 0],
            [0.46, 0.42, 0.56],
            undefined,
            0.81,
          );
          b.shape(
            "rod",
            gold,
            [d * 0.23, 0.13, 0.31],
            [0.26, 0.76, 0.23],
            [0.2, 0, 0],
            0.68,
          );
          b.shape(
            "gem",
            accent,
            [d * 0.23, -0.36, 0.27],
            [0.155, 0.61, 0.16],
            undefined,
            2,
          );
        }
        b.shape(
          "ring",
          accent,
          [0, 0.24, 0.284],
          [0.36, 0.36, 0.36],
          undefined,
          2,
        );
      } else if (human) {
        b.band(base, [0, 0.14, 0], 0.204, 0.14, 0.39, 0.78);
        b.band(white, [0, 0.323, 0], 0.22, 0.197, 0.14, 0.75, 0.25);
        b.band(gold, [0, 0.39, 0], 0.21, 0.227, 0.022, 0.76, 0.85);
        b.band(gold, [0, 0.027, 0], 0.166, 0.177, 0.065, 0.83, 0.6);
        b.band(base, [0, -0.135, 0], 0.166, 0.331, 0.31, 0.78);
        b.band(gold, [0, -0.292, 0], 0.33, 0.337, 0.019, 0.78, 0.65);
        b.band(white, [0, -0.31, 0], 0.33, 0.359, 0.035, 0.78);
        b.band(base, [0, 0.432, 0], 0.135, 0.213, 0.085, 0.88);
        b.shape("rod", skin, [0, 0.49, 0], [0.127, 0.25, 0.13]);
        b.shape("orb", skin, [0, 0.676, -0.016], [0.409, 0.46, 0.389]);
        for (const side of [-1, 1]) {
          const eye = new Batch();
          eye.shape(
            "orb",
            white,
            [side * 0.085, 0.663, -0.19],
            [0.101, 0.096, 0.035],
            [0, -side * 0.32, 0],
          );
          eye.shape(
            "orb",
            base,
            [side * 0.086, 0.662, -0.205],
            [0.062, 0.09, 0.02],
          );
          eye.shape(
            "orb",
            accent,
            [side * 0.086, 0.65, -0.21],
            [0.048, 0.055, 0.019],
            undefined,
            1.23,
          );
          eye.shape(
            "orb",
            white,
            [side * 0.077, 0.68, -0.22],
            [0.019, 0.022, 0.012],
          );
          eye.shape(
            "orb",
            base,
            [side * 0.092, 0.706, -0.2],
            [0.113, 0.018, 0.016],
            [0, -side * 0.35, side * 0.12],
          );
          eye.shape(
            "orb",
            gold,
            [side * 0.088, 0.638, -0.221],
            [0.024, 0.012, 0.006],
            undefined,
            1.2,
          );
          const eyeMesh = eye.mesh(mat);
          eyeMesh.position.y = -0.66;
          this.eyes.add(eyeMesh);
          this.eyes.position.y = 0.66;
          this.torso.add(this.eyes);
          b.shape(
            "gem",
            gold,
            [side * 0.208, 0.571, 0],
            [0.048, 0.154, 0.052],
            undefined,
            0.8,
          );
          b.shape(
            "gem",
            accent,
            [side * 0.204, 0.326, 0.135],
            [0.117, 0.263, 0.08],
            [0, 0, -side * 0.46],
            0.64,
          );
        }
        b.shape("orb", "#b36263", [0, 0.563, -0.191], [0.041, 0.009, 0.008]);
        if (o.hair > 0) {
          b.shape(
            "orb",
            hair,
            [0, 0.764, 0.03],
            [0.487, 0.414, 0.468],
            undefined,
            0.37,
          );
          b.shape(
            "orb",
            hair,
            [0, 0.688, 0.108],
            [0.45, 0.453, 0.349],
            undefined,
            0.24,
          );
          for (let i = -5; i <= 5; i++) {
            const x = i * 0.042;
            b.strand(
              hair,
              [
                [x * 0.48, 0.915, 0],
                [x, 0.841, -0.122],
                [x, 0.776, -0.184 + Math.abs(x) * 0.44],
                [
                  x * 1.18 - 0.036,
                  0.653 + Math.sin(i * 4) * 0.05 - Math.abs(x) * 0.23,
                  -0.212 + Math.abs(x) * 0.53,
                ],
              ],
              0.053,
              0.55,
              0.3,
            );
          }
          for (const d of [-1, 1]) {
            b.strand(
              hair,
              [
                [d * 0.12, 0.86, -0.06],
                [d * 0.214, 0.65, -0.095],
                [d * 0.234, 0.46, -0.08],
                [d * 0.259, 0.28, -0.17],
              ],
              0.058,
              0.85,
            );
            b.shape(
              "gem",
              gold,
              [d * 0.194, 0.746, 0.186],
              [0.075, 0.27, 0.077],
              [0.23, 0, -d * 0.67],
              0.7,
            );
            b.shape(
              "gem",
              accent,
              [d * 0.186, 0.714, 0.217],
              [0.092, 0.141, 0.065],
              undefined,
              0.55,
            );
          }
          for (let i = -3; i <= 3; i++) {
            const lock = new T.Bone(),
              l = new Batch();
            lock.position.set(i * 0.046, 0.831, 0.152);
            this.torso.add(lock);
            const len = o.hair * (0.82 - Math.abs(i) * 0.07);
            l.strand(
              hair,
              [
                [0, 0, 0],
                [i * 0.02, -len * 0.32, 0.106],
                [i * 0.03 + 0.04, -len * 0.72, 0.155],
                [i * 0.055 + 0.129, -len, 0.23],
              ],
              0.069,
              0.52,
              0.33,
            );
            lock.add(l.mesh(mat));
            this.chains.push({ bone: lock, v: 0, rest: i * 0.042, hair: true });
          }
        }
        for (const d of [-1, 1]) {
          const cloth = new Batch(),
            cape = new T.Bone();
          cape.position.set(0.12 * d, 0.365, 0.106);
          this.torso.add(cape);
          const pts: V[] = [
            [0, 0, 0],
            [0.056 * d, -0.39, 0.11],
            [0.154 * d, -0.885, 0.218],
            [0.292 * d, -1.204, 0.43],
          ];
          cloth.strand(accent, pts, 0.152, 0.28, 0.17);
          cloth.strand(
            gold,
            pts.map(([x, y, z], j) => [
              x + d * 0.131 * (1 - (j * j) / 9),
              y,
              z + 0.016,
            ]),
            0.017,
            0.9,
            0.5,
          );
          cloth.shape(
            "gem",
            gold,
            [0.13 * d, -0.76, 0.226],
            [0.099, 0.279, 0.032],
            [-0.24, 0, d * 0.22],
            0.68,
          );
          cloth.shape(
            "gem",
            base,
            [0.13 * d, -0.76, 0.24],
            [0.057, 0.18, 0.024],
            [-0.24, 0, d * 0.22],
          );
          cape.add(cloth.mesh(mat));
          this.chains.push({ bone: cape, v: 0, rest: d * 0.02, hair: true });
        }
      } else if (geo) {
        b.shape("orb", accent, [0, 0, 0], [0.62, 0.62, 0.62], undefined, 2);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          b.strand(
            base,
            [
              [0, -0.7, 0],
              [0.49 * Math.cos(a), 0, 0.49 * Math.sin(a)],
              [0, 0.7, 0],
            ],
            0.095,
          );
        }
        for (let i = 0; i < 8; i++) {
          const component = new Batch();
          if (i < 2) {
            const diameter = 1.5 + i * 0.3;
            component.shape(
              "ring",
              i ? accent : gold,
              [0, 0, 0],
              [diameter, diameter, diameter],
              undefined,
              i ? 2 : 0.75,
            );
          } else {
            component.shape(
              "gem",
              hair,
              [0, 0, 0],
              [0.17, 0.45, 0.17],
              undefined,
              1,
            );
            component.shape(
              "ring",
              gold,
              [0, 0, 0],
              [0.25, 0.25, 0.25],
              [Math.PI / 2, 0, 0],
              0.65,
            );
          }
          const orbital = component.mesh(mat);
          this.orbitals.push(orbital);
          this.torso.add(orbital);
        }
      } else {
        b.shape(
          "orb",
          base,
          [0, 0.013, 0],
          [0.742, 0.784, 1.58],
          undefined,
          0.25,
        );
        b.shape("orb", hair, [0, -0.096, -0.5], [0.73, 0.693, 0.824]);
        b.strand(
          base,
          [
            [0, 0, -0.41],
            [0, 0.245, -0.643],
            [0, 0.47, -0.9],
          ],
          0.35,
        );
        b.shape(
          "orb",
          base,
          [0, 0.39, -0.923],
          [0.73, 0.702, 0.71],
          undefined,
          0.28,
        );
        b.shape(
          "orb",
          hair,
          [0, 0.29, -1.18],
          [0.49, 0.282, dragon ? 0.7 : 0.408],
        );
        b.shape(
          "orb",
          base,
          [0, 0.355, dragon ? -1.503 : -1.35],
          [0.173, 0.12, 0.11],
        );
        for (const d of [-1, 1]) {
          b.shape(
            "orb",
            accent,
            [d * 0.218, 0.476, -1.185],
            [0.127, 0.1, 0.087],
            [0, 0, d * 0.31],
            2,
          );
          for (let i = 0; i < 4; i++)
            b.shape(
              "spike",
              accent,
              [d * 0.28, 0.34 - i * 0.12, -0.686],
              [0.21, 0.414, 0.22],
              [1.31, 0, -d * 0.55],
              0.46,
            );
        }
        if (dragon || snake)
          for (let i = 0; i < 8; i++)
            b.shape(
              "spike",
              gold,
              [0, 0.44 - i * 0.012, i * 0.17 - 0.64],
              [0.17, 0.43, 0.27],
              [0.54, 0, 0],
              0.65,
            );
      }
      for (const d of [-1, 1]) {
        const y = human ? 0.842 : 0.66,
          z = human ? 0.02 : -0.87,
          x = d * (human ? 0.169 : 0.223);
        if (o.ears)
          b.shape(
            "spike",
            base,
            [x, y + 0.086, z],
            [0.24, 0.416, 0.19],
            [0.08, 0, -d * 0.37],
          );
        if (o.horns)
          b.strand(
            gold,
            [
              [x, y, z],
              [x * 1.4, y + 0.242, z + 0.09],
              [x * 1.6, y + 0.43, z + 0.3],
            ],
            0.079,
          );
      }
      // Cross-sections combine frontal width, side depth and vertical color bands.
      if (o.profile.length) {
        const shell = new T.BufferGeometry(),
          points: number[] = [],
          indices: number[] = [];
        const vertical = human || mech || geo;
        for (let row = 0; row < 16; row++) {
          const u = row / 15;
          const width =
            (0.45 + 0.55 * o.profile[row]) *
            (human ? 0.255 : mech ? 0.45 : geo ? 0.41 : 0.425);
          const depth =
            (0.48 + 0.52 * (o.sideProfile?.[row] ?? o.profile[row])) *
            (human ? 0.19 : mech ? 0.34 : 0.46);
          for (let k = 0; k < 24; k++) {
            const angle = (k * Math.PI) / 12,
              idx = row * 24 + k,
              next = row * 24 + ((k + 1) % 24);
            const x = width * Math.cos(angle),
              z = depth * Math.sin(angle);
            if (vertical)
              points.push(
                x,
                (0.5 - u) * (human ? 0.71 : mech ? 0.64 : 1.06) + 0.05,
                z,
              );
            else points.push(x, z, (u - 0.5) * 1.3);
            if (row)
              indices.push(idx - 24, idx, next, next, next - 24, idx - 24);
          }
        }
        shell.setAttribute("position", new T.Float32BufferAttribute(points, 3));
        shell.setIndex(indices);
        shell.computeVertexNormals();
        b.shape(shell, base, [0, 0, 0], [1, 1, 1], undefined, 0.44);
      }
      for (const p of o.parts)
        b.shape(p.shape, p.color, p.pos as V, p.size as V, undefined, 0.45);
      this.torso.add(b.mesh(mat));
      for (let i = 0; i < o.legs + o.arms; i++) {
        const arm = i >= o.legs,
          j = arm ? i - o.legs : i,
          d = j % 2 ? 1 : -1;
        const pivot = new T.Bone(),
          knee = new T.Bone(),
          upper = new Batch(),
          lower = new Batch();
        const z =
          human || mech
            ? Math.floor(j / 2) * 0.125
            : (Math.floor(j / 2) / Math.max(1, Math.ceil(o.legs / 2) - 1) -
                0.5) *
              1.07;
        pivot.position.set(
          d *
            (mech
              ? arm
                ? 0.43
                : 0.18
              : human
                ? arm
                  ? 0.234
                  : 0.107
                : 0.272),
          arm ? 0.328 - 0.126 * Math.floor(j / 2) : -0.04,
          z,
        );
        this.torso.add(pivot);
        pivot.add(knee);
        const l = arm ? 0.304 : 0.465,
          r = human ? (arm ? 0.057 : 0.089) : 0.142;
        pivot.rotation.z = d * (arm ? 0.187 : 0.068);
        knee.position.y = -l;
        upper.band(
          human && arm ? white : base,
          [0, -l * 0.5, 0],
          r,
          r * 0.82,
          l,
          1,
          0.22,
        );
        upper.shape(
          "orb",
          arm ? accent : base,
          [0, 0, 0],
          [r * 2.65, r * 2.9, r * 2.65],
          undefined,
          0.51,
        );
        lower.band(base, [0, -l * 0.46, 0], r * 0.93, r * 0.62, l, 1, 0.34);
        lower.band(gold, [0, -0.04, 0], r * 1.06, r * 0.984, 0.043, 1, 0.76);
        lower.shape(
          "orb",
          base,
          [0, -l + 0.015, -r * 0.37],
          [r * 1.75, r * 1.55, r * (arm ? 1.88 : 2.96)],
          undefined,
          0.45,
        );
        lower.shape(
          "gem",
          gold,
          [0, -l * 0.51, r * 0.712],
          [r * 0.68, l * 0.688, r * 0.48],
          undefined,
          0.52,
        );
        if (o.blade && arm && j === 1) {
          const blade = new T.Bone(),
            s = new Batch();
          blade.position.set(0.041, -l, 0);
          blade.rotation.set(-1.09, 0, 0.35);
          s.shape("rod", gold, [0, 0, 0], [0.04, 0.46, 0.04]);
          s.shape(
            "gem",
            gold,
            [0, -0.154, 0],
            [0.403, 0.102, 0.088],
            undefined,
            0.8,
          );
          s.shape(
            "gem",
            accent,
            [0, -0.686, 0],
            [0.139, 1.26, 0.073],
            undefined,
            2,
          );
          s.shape("gem", gold, [0, 0.23, 0], [0.09, 0.18, 0.09]);
          blade.add(s.mesh(mat));
          knee.add(blade);
        }
        if (mech) {
          upper.shape(
            "rock",
            hair,
            [0, -l * 0.43, 0],
            [0.32, l, 0.29],
            undefined,
            0.74,
          );
          lower.shape(
            "rod",
            accent,
            [0, -l * 0.23, 0],
            [0.23, 0.09, 0.23],
            undefined,
            2,
          );
          lower.shape(
            "rock",
            base,
            [0, -l * 0.79, 0],
            [0.32, l * 0.68, 0.38],
            undefined,
            0.6,
          );
        }
        if (o.bands?.length)
          lower.band(
            o.bands[arm ? 8 : 13],
            [0, -l * 0.53, 0],
            r * 1.04,
            r * 0.88,
            l * 0.3,
            1,
            0.54,
          );
        pivot.add(upper.mesh(mat));
        knee.add(lower.mesh(mat));
        this.limbs.push({
          bone: pivot,
          knee,
          phase: ((j % 2) + Math.floor(j / 2) + Number(arm)) * Math.PI,
          arm,
        });
      }
      for (let i = 0; i < o.wings; i++) {
        const wing = new T.Bone(),
          d = i % 2 ? 1 : -1,
          w = new Batch();
        wing.position.set(d * 0.115, 0.336, 0.107);
        wing.rotation.z = -d * Math.floor(i / 2) * 0.65;
        this.torso.add(wing);
        this.wings.push(wing);
        w.strand(
          gold,
          [
            [0, 0, 0],
            [d * 0.8, 0.67, 0.08],
            [d * 1.37, 0.825, 0.314],
            [d * 1.97, 1.249, 0.57],
          ],
          0.086,
        );
        for (let f = 0; f < 11; f++) {
          const a = f * 0.13 + 0.074,
            y = Math.sqrt(a) * 0.69;
          w.strand(
            f % 3 === 0 ? accent : hair,
            [
              [d * a, y, 0.19 * a],
              [d * (a + 0.19), y - 0.21, 0.32 * a],
              [d * (a + 0.62), y - 0.68, 0.4 * a + 0.2],
              [d * (a + 0.89), y - 0.72 + f * 0.026, 0.5 * a + 0.25],
            ],
            0.152,
            0.41,
          );
        }
        wing.add(w.mesh(mat));
      }
      for (let j = 0; j < o.tails; j++) {
        let parent = this.torso;
        const spread = (j - (o.tails - 1) / 2) * Math.min(0.52, 2.91 / o.tails);
        const count = snake ? 15 : 7;
        for (let k = 0; k < count; k++) {
          const joint = new T.Bone(),
            s = new Batch();
          joint.position.set(0, 0, k === 0 ? (human ? 0.149 : 0.56) : 0.276);
          joint.rotation.x = -0.19 * Math.cos(k * 0.65);
          const radius =
            (snake ? 0.36 : dragon ? 0.321 : 0.218) * (1 - (k / count) * 0.83);
          s.strand(
            k >= count - 2 ? hair : base,
            [
              [0, 0, -0.068],
              [0, 0, 0.193],
              [0, 0, 0.57],
            ],
            radius,
          );
          joint.add(s.mesh(mat));
          parent.add(joint);
          parent = joint;
          this.chains.push({
            bone: joint,
            rest: k === 0 ? spread : 0,
            v: 0,
            hair: false,
          });
        }
      }
    }
    this.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(this, true);
    const extent = box.getSize(new T.Vector3());
    const feet = this.limbs.filter((l) => !l.arm);
    const footY =
      !o.runtime && feet.length
        ? Math.min(
            ...feet.map((l) => new T.Box3().setFromObject(l.knee, true).min.y),
          )
        : box.min.y;
    const clearance = -footY + 0.015 * o.scale;
    const height = Math.max(o.scale * 0.6, box.max.y + clearance);
    const torsoBox = new T.Box3();
    for (const child of this.torso.children)
      if (child instanceof T.Mesh) torsoBox.expandByObject(child, true);
    const core = torsoBox.getSize(new T.Vector3());
    const radius = Math.max(
      0.22 * o.scale,
      Math.min(
        0.82 * o.scale * Math.max(o.width, o.depth),
        Math.max(core.x, core.z) * 0.45,
      ),
    );
    this.metrics = {
      height,
      radius,
      clearance,
      hover: o.hover ? Math.max(0.12, height * 0.31) : 0,
      distance: Math.max(
        height * 2.61,
        extent.z * 1.35 + height,
        extent.x * 1.06,
      ),
      focus: height * 0.81,
      stride: Math.min(
        3.7,
        Math.max(
          0.3,
          Math.sqrt(height * 0.5) * (mech ? 0.82 : dragon ? 1.14 : 1),
        ),
      ),
      span: extent.x,
    };
    this.wingVelocity = this.wings.map(() => 0);
  }
  animate(
    t: number,
    dt: number,
    running: number,
    air: boolean,
    strike: number,
  ) {
    this.spins.forEach((b) => (b.rotation.y = t * 1.6));
    this.eyes.scale.y =
      1 - 0.95 * Math.pow(Math.max(0, Math.cos(t * 1.69)), 420);
    this.phase += dt * (running ? 11 : 2);
    this.torso.position.y =
      1 +
      Math.sin(t * 2.7) * 0.014 +
      running * Math.abs(Math.sin(this.phase)) * 0.057;
    this.torso.rotation.x = -running * 0.132;
    if (this.orbitals.length) {
      this.torso.rotation.y = t * 0.42;
      this.orbitals.forEach((part, i) => {
        if (i < 2) {
          part.rotation.set(
            Math.sin(t + i) * 0.8,
            t * (i ? 1.4 : -1.1),
            0.5 + i,
          );
        } else {
          const a = ((i - 2) * Math.PI) / 3 + t * (0.85 + running);
          const r = 0.9 + strike * 0.42 + Math.sin(2 * t + i) * 0.055;
          part.position.set(
            Math.cos(a) * r,
            Math.sin(a * 2 + t) * 0.31,
            Math.sin(a) * r,
          );
          part.rotation.set(0.35 * Math.sin(a), -a, Math.cos(a) * 0.26);
        }
      });
    }
    for (const { bone, knee, phase, arm } of this.limbs) {
      const step = this.phase + phase;
      bone.rotation.z = Math.sign(bone.position.x) * (arm ? 0.187 : 0.068);
      bone.rotation.x =
        Math.sin(step) * running * 0.69 +
        (arm ? strike * 1.47 : 0) +
        (air ? (arm ? 0.5 : -0.24) : 0);
      knee.rotation.x =
        (arm ? 0.31 : -0.06) +
        (arm ? 0.42 : -0.79) * Math.max(0, Math.cos(step)) * running;
    }
    this.wings.forEach((w, i) => {
      const target =
        (i % 2 ? 1 : -1) *
        (0.42 + Math.sin(t * (air ? 7 : 2.5) - i * 0.12) * 0.44);
      this.wingVelocity[i] =
        (this.wingVelocity[i] + (target - w.rotation.y) * 118 * dt) *
        Math.exp(-dt * 10);
      w.rotation.y += this.wingVelocity[i] * dt;
    });
    this.chains.forEach((j, i) => {
      const target =
        j.rest + Math.sin(t * 3 - i * 0.44) * (j.hair ? 0.073 : 0.143);
      const key = j.hair ? "z" : "y";
      j.v += (target - j.bone.rotation[key]) * dt * 92;
      j.v *= Math.exp(-dt * 9);
      j.bone.rotation[key] += j.v * dt;
      if (j.hair)
        j.bone.rotation.x =
          -0.06 - running * 0.47 + Math.sin(t * 2 + i * 0.44) * 0.055;
    });
  }
}
