import * as T from "three";
import { Batch } from "./geometry";
import type { Solid } from "./city";
export type Build = "board" | "bike" | "shrine" | "crystals";
const cyan = "#30eaff",
  pink = "#ff4f99",
  gold = "#ffba51",
  ink = "#263066";
export class Creation extends T.Group {
  solids: Solid[] = [];
  moving: T.Mesh;
  constructor(
    public kind: Build,
    public x: number,
    public y: number,
    public z: number,
    mat: T.Material,
  ) {
    super();
    const b = new Batch(),
      a = new Batch();
    const solid = (
      dx: number,
      dz: number,
      w: number,
      d: number,
      h: number,
      low = 0,
    ) =>
      this.solids.push({
        x: x + dx,
        z: z + dz,
        w,
        d,
        bottom: y + low,
        top: y + h,
      });
    if (kind === "board") {
      a.shape("orb", ink, [0, 0.22, 0], [0.76, 0.16, 2.45]);
      for (const d of [-1, 1]) {
        a.shape(
          "gem",
          cyan,
          [d * 0.28, 0.21, 0],
          [0.13, 0.12, 2.39],
          undefined,
          2,
        );
        a.shape(
          "ring",
          pink,
          [0, 0.12, d * 0.65],
          [0.58, 0.58, 1],
          [1.57, 0, 0],
          2,
        );
        a.shape(
          "gem",
          cyan,
          [d * 0.18, 0.2, 1.33],
          [0.12, 0.09, 1.1],
          undefined,
          2,
        );
      }
    } else if (kind === "bike") {
      a.shape("orb", ink, [0, 0.48, 0], [0.72, 0.49, 2.85]);
      a.shape("orb", "#554981", [0, 0.69, 0.09], [0.65, 0.27, 1.11]);
      a.shape("gem", cyan, [0, 0.59, -1.31], [0.55, 0.3, 0.71], undefined, 2);
      a.shape("rod", gold, [0, 1, -0.57], [0.07, 1.16, 0.07], [0, 0, 1.571]);
      for (const d of [-1, 1]) {
        a.shape(
          "ring",
          cyan,
          [0, 0.46, d * 0.98],
          [0.86, 0.86, 0.96],
          [0, 1.57, 0],
          2,
        );
        a.shape(
          "gem",
          "#dce9ff",
          [d * 0.33, 0.54, 0.09],
          [0.31, 0.49, 2.59],
          [0, d * 0.16, 0],
          0.86,
        );
        a.shape(
          "rod",
          pink,
          [d * 0.35, 0.5, 1],
          [0.21, 0.66, 0.23],
          [1.57, 0, 0],
          2,
        );
        a.shape(
          "gem",
          cyan,
          [d * 0.35, 0.5, 1.57],
          [0.18, 0.18, 1.2],
          undefined,
          2,
        );
      }
    } else if (kind === "shrine") {
      b.shape("spike", "#675487", [0, 1.7, 0], [8, 3.5, 8], [Math.PI, 0, 0]);
      b.shape("rod", ink, [0, 3.46, 0], [8, 0.36, 8]);
      b.shape("ring", gold, [0, 3.68, 0], [7.8, 7.8, 1], [1.57, 0, 0], 2);
      solid(0, 0, 6, 6, 3.64, 0.85);
      for (const d of [-1, 1]) {
        b.shape("rod", "#e73b56", [d * 1.79, 5.65, 0], [0.35, 4, 0.35]);
        solid(d * 1.79, 0, 0.36, 0.36, 7.62, 3.64);
        b.shape(
          "orb",
          gold,
          [d * 2.45, 6.56, 0],
          [0.48, 0.72, 0.48],
          undefined,
          2,
        );
        b.strand(
          ink,
          [
            [0, 7.77, 0],
            [d * 2.65, 7.89, 0],
            [d * 3.72, 8.56, 0],
          ],
          0.38,
          1.8,
        );
      }
      for (const h of [7, 7.55])
        b.shape("box", "#f34142", [0, h, 0], [5.98, 0.22, 0.47]);
      a.shape("ring", cyan, [0, 5.34, 0], [2.75, 2.75, 1], undefined, 2);
      a.shape("gem", gold, [0, 5.34, 0], [0.63, 1.65, 0.63], undefined, 2);
    } else {
      for (let i = 0; i < 18; i++) {
        const u = Math.cos(i * 2.4) * (1 + Math.sqrt(i) * 1.3),
          v = Math.sin(i * 2.4) * (1 + Math.sqrt(i) * 1.3),
          h = 1.75 + ((i * 7) % 11) * 0.33;
        solid(u, v, 0.82, 0.82, h);
        b.shape("rock", ink, [u, 0.18, v], [1.35, 0.71, 1.39]);
        for (let j = -1; j <= 1; j++)
          b.shape(
            "gem",
            j === 0 ? (i % 2 ? "#4bacff" : "#ab66ff") : cyan,
            [u + 0.31 * j, h * 0.39, v],
            [0.93, h * (j ? 0.6 : 1), 0.92],
            [0, 0, -j * 0.38],
            j ? 0.76 : 1.54,
          );
        a.shape(
          "gem",
          pink,
          [u, h + 0.27, v],
          [0.21, 0.41, 0.21],
          undefined,
          2,
        );
      }
    }
    this.moving = a.mesh(mat);
    this.add(this.moving);
    if (b.s.length) this.add(b.mesh(mat));
  }
  animate(t: number, ox: number, oz: number) {
    this.position.set(this.x - ox, this.y, this.z - oz);
    this.moving.position.y = Math.sin(t * 2.3) * 0.1;
    if (this.kind === "shrine") this.moving.rotation.y = t;
  }
}
