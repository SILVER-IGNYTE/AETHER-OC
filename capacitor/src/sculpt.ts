import * as T from "three";
import { Batch } from "./geometry";
import type { Rig } from "./rig";
type V = [number, number, number];
const skin = "#f6c4b2",
  ink = "#190f24";
export function sculpt(rig: Rig, b: Batch, mat: T.Material) {
  const o = rig.oc,
    [cloth, trim, hair, alloy] = o.palette;
  const blade = o.id === "default";
  const spring = (name: string, pos: V, mesh: Batch, rest = 0) => {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(...pos);
    rig.torso.add(bone);
    bone.add(mesh.mesh(mat));
    rig.chains.push({ bone, v: 0, rest, hair: true });
  };
  // Shaped jacket, double collar and inset belt.
  b.contour(
    cloth,
    [0, 0, 0],
    [
      [0, -0.13],
      [0.193, -0.115],
      [0.184, -0.04],
      [0.155, 0.04],
      [0.163, 0.15],
      [0.213, 0.27],
      [0.238, 0.348],
      [0.216, 0.392],
      [0.12, 0.435],
      [0, 0.45],
    ],
    0.75,
  );
  b.band(alloy, [0, 0.015, 0], 0.168, 0.181, 0.045, 0.84, 0.83);
  b.band(ink, [0, 0.017, 0], 0.172, 0.18, 0.026, 0.85);
  b.band(skin, [0, 0.46, 0], 0.072, 0.081, 0.17);
  b.contour(
    cloth,
    [0, 0, 0.04],
    [
      [0.123, 0.37],
      [0.124, 0.432],
      [0.157, 0.517],
      [0.15, 0.519],
      [0.099, 0.42],
    ],
    0.92,
  );
  b.band(trim, [0, 0.518, 0.04], 0.156, 0.155, 0.01, 0.92, 2);
  for (const d of [-1, 1]) {
    b.strand(
      alloy,
      [
        [d * 0.166, 0.407, -0.102],
        [d * 0.124, 0.327, -0.126],
        [d * 0.024, 0.17, -0.127],
        [0, 0.04, -0.13],
      ],
      0.016,
      0.64,
      0.9,
    );
    b.strand(
      trim,
      [
        [d * 0.219, 0.365, 0.064],
        [d * 0.15, 0.291, 0.132],
        [d * 0.046, 0.194, 0.135],
        [d * 0.013, 0.045, 0.132],
      ],
      0.011,
      1,
      2,
    );
    b.strand(
      alloy,
      [
        [d * 0.191, 0.379, 0.091],
        [d * 0.108, 0.315, 0.143],
        [0, 0.242, 0.162],
      ],
      0.021,
      0.65,
      0.84,
    );
  }
  b.shape("gem", trim, [0, 0.249, 0.161], [0.054, 0.12, 0.028], undefined, 2);
  // Chin, jaw, cheekbones and brow follow a revolved contour.
  b.contour(
    skin,
    [0, 0, -0.015],
    [
      [0.022, 0.478],
      [0.074, 0.495],
      [0.132, 0.537],
      [0.162, 0.588],
      [0.184, 0.661],
      [0.18, 0.774],
      [0.144, 0.831],
      [0.072, 0.861],
      [0, 0.87],
    ],
    1.035,
    0.09,
    28,
  );
  b.shape("orb", "#9e535e", [0, 0.555, -0.167], [0.059, 0.006, 0.01]);
  b.strand(
    "#e4a591",
    [
      [0, 0.642, -0.203],
      [0, 0.605, -0.204],
      [0.012, 0.596, -0.191],
    ],
    0.009,
  );
  rig.eyes.position.y = 0.657;
  rig.torso.add(rig.eyes);
  const eyes = new Batch();
  for (const d of [-1, 1]) {
    const r: V = [0, -d * 0.38, d * 0.14];
    b.shape("orb", skin, [d * 0.179, 0.624, 0], [0.053, 0.091, 0.052]);
    eyes.shape(
      "orb",
      "#fff4ed",
      [d * 0.077, 0, -0.191],
      [0.115, blade ? 0.045 : 0.068, 0.024],
      r,
    );
    eyes.shape(
      new T.CircleGeometry(1, 16),
      trim,
      [d * 0.077, 0, -0.207],
      [0.022, blade ? 0.024 : 0.033, 1],
      r,
      1.23,
    );
    eyes.strand(
      ink,
      [
        [d * 0.137, 0.032, -0.176],
        [d * 0.092, 0.021, -0.211],
        [d * 0.021, 0.013, -0.211],
      ],
      0.009,
    );
    eyes.strand(
      ink,
      [
        [d * 0.025, 0.039, -0.21],
        [d * 0.096, 0.065, -0.196],
        [d * 0.142, 0.062, -0.151],
      ],
      0.01,
    );
  }
  rig.eyes.add(eyes.mesh(mat));
  if (o.hair > 0) {
    b.shape(
      "orb",
      hair,
      [0, 0.771, 0.013],
      [0.435, 0.327, 0.438],
      undefined,
      0.32,
    );
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.031,
        z = Math.abs(x);
      b.strand(
        hair,
        [
          [x * 0.31, 0.917, 0.05],
          [x - 0.038, 0.881, -0.094],
          [x - 0.029, 0.795, -0.201 + z * 0.41],
          [
            x * 1.27 + 0.028,
            0.718 + 0.039 * Math.sin(i * 3.73) - z * 0.22,
            -0.23 + z * 0.39,
          ],
        ],
        0.043,
        0.57,
        0.34,
      );
      b.strand(
        hair,
        [
          [x * 0.51, 0.91, -0.04],
          [x, 0.933, 0.079],
          [x * 1.21 + 0.048, 0.853, 0.177 - z * 0.26],
          [x * 1.44 + 0.124, 0.764 + Math.sin(i * 4) * 0.085, 0.306 - z * 0.6],
        ],
        0.049,
        0.68,
        0.38,
      );
    }
    for (let i = -4; i <= 4; i++) {
      const tuft = new Batch(),
        len = Math.max(0.13, o.hair * (0.97 - Math.abs(i) * 0.08));
      for (const fin of [-1, 1])
        tuft.strand(
          hair,
          [
            [0, 0, 0],
            [i * 0.011, -len * 0.22, 0.08],
            [0.05 + fin * 0.02, -len * 0.61, 0.13],
            [
              0.117 + fin * 0.056 + i * 0.019,
              -len * (1 + fin * 0.12),
              0.145 + fin * 0.031,
            ],
          ],
          0.052,
          0.67,
          0.36,
        );
      spring(
        "Swept locks",
        [i * 0.041, 0.819, 0.111 - Math.abs(i) * 0.017],
        tuft,
        0.022 * i,
      );
    }
  }
  // Split coat tails are two curved, tapering surfaces with separately stitched hems.
  for (const d of [-1, 1]) {
    const coat = new Batch(),
      g = new T.BufferGeometry(),
      vertices: number[] = [],
      uv: number[] = [],
      indices: number[] = [];
    const seam = (u: number, v: number): V => [
      d * (0.009 + 0.064 * v + u * (0.163 + 0.139 * v)),
      -v * (0.87 - 0.151 * u),
      0.124 + 0.36 * v * v - 0.146 * u * u + 0.031 * v * Math.sin(u * 7),
    ];
    for (let y = 0; y <= 10; y++)
      for (let x = 0; x <= 6; x++) {
        const i = y * 7 + x;
        vertices.push(...seam(x / 6, y / 10));
        uv.push(x / 6, y / 10);
        if (y * x) indices.push(i - 8, i - 1, i, i - 8, i, i - 7);
      }
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    coat.shape(g, cloth, [0, 0, 0], [1, 1, 1]);
    for (const u of [0.045, 0.84, 0.955])
      coat.strand(
        u === 0.955 ? alloy : trim,
        [0, 0.35, 0.76, 1].map((v) => seam(u, v)),
        0.009,
        1,
        u === 0.955 ? 0.91 : 2,
      );
    coat.strand(
      alloy,
      [0, 0.36, 0.67, 1].map((u) => seam(u, 0.97)),
      0.011,
      1,
      0.89,
    );
    spring("Coat panel", [0, -0.006, 0], coat, d * 0.031);
  }
  if (o.blade) {
    const sword = new Batch();
    const axis = (v: number): V => [
      -v * 0.32,
      -v * 0.48,
      0.93 * v + 0.083 * v * v,
    ];
    const path = new T.CatmullRomCurve3(
      [0, 0.38, 0.77, 1.16].map((v) => new T.Vector3(...axis(v))),
    );
    sword.shape(
      new T.TubeGeometry(path, 16, 0.029, 8),
      cloth,
      [0, 0, 0],
      [1, 1, 1],
      undefined,
      0.81,
    );
    sword.strand(
      trim,
      [0, 0.38, 0.77, 1.19].map((v) => {
        const [x, y, z] = axis(v);
        return [x - 0.023, y - 0.017, z];
      }),
      0.017,
      1,
      2,
    );
    sword.strand(ink, [0, -0.17, -0.32].map(axis), 0.033);
    sword.shape(
      "rod",
      alloy,
      axis(0),
      [0.19, 0.036, 0.16],
      [1.1, 0, 0.21],
      0.92,
    );
    for (let i = 1; i <= 6; i++)
      sword.shape(
        "orb",
        i % 2 ? trim : alloy,
        axis(-0.042 * i),
        [0.057, 0.056, 0.056],
        undefined,
        0.77,
      );
    spring("Eclipse katana", [-0.238, 0.035, -0.046], sword);
  }
}
