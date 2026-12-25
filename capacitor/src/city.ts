import * as T from "three";
import { Batch } from "./geometry";
import { rgb, type Pipeline } from "./shaders";
export const edge = 132;
export type Solid = {
  x: number;
  z: number;
  w: number;
  d: number;
  bottom: number;
  top: number;
};
const towerVertex = `
attribute float style;
varying vec3 pos,normalCity,hue;
varying float mode;
void main(){
 vec4 local=instanceMatrix*vec4(position,1.);
 pos=local.xyz;
 normalCity=normal;
 mode=style;
 hue=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*modelMatrix*local;
}`;
const towerFragment = `
varying vec3 pos,normalCity,hue;
varying float mode;
uniform float clock,day,flash;
uniform vec3 offset,sunDir,skyTint,lightPos,lightRGB;uniform sampler2D panels,bumps,neon;
float randomId(vec2 p){return fract(sin(dot(p,vec2(83.12,24.57)))*2471.32);}
void main(){
 vec3 ray=pos+offset-cameraPosition;
 float dist=length(ray);
 float sun=max(0.,dot(normalCity,sunDir));
 vec3 col=hue*(.68+day*.31+sun*.31);
 if(mode>1.5){
 col=hue*(1.46+.15*sin(clock*2.+pos.y*.32));
 }else if(mode>.5&&normalCity.y<.2){
 vec2 p=vec2(abs(normalCity.x)>.5?pos.z:pos.x,pos.y);
 vec2 q=p*vec2(.86,.63);
 vec2 f=abs(fract(q)-.5);
 float pane=1.-smoothstep(.31,.41,max(f.x,f.y*1.46));
 float lit=randomId(floor(q));
 float shade=randomId(floor(q*vec2(.2,.06)));
 vec3 lamp=mix(vec3(.18,.59,1.),vec3(1.,.38,.68),smoothstep(.69,.84,shade));
 if(lit>.93)lamp=vec3(1.,.81,.46);
 col+=lamp*pane*(.13+step(.58,lit)*(.43+shade*.42))*(1.-day*.38);
 col+=vec3(.06,.13,.25)*pow(1.-abs(dot(normalize(ray),normalCity)),3.);
 col+=vec3(.06,.12,.22)*step(.96,fract(q.y*.2));
 }
 if(mode<-.5){
 vec2 tile=abs(fract(pos.xz*.5)-.5);
 vec2 cell=abs(mod(pos.xz+11.,22.)-11.);
 float grout=smoothstep(.482,.497,max(tile.x,tile.y));
 float wet=.74+.22*sin(pos.z*35.+sin(pos.x*28.));
 col+=wet*(vec3(.07,.33,.56)*exp(-abs(cell.x-5.)*.54)+vec3(.4,.043,.24)*exp(-abs(cell.y-6.)*.56));
 col+=vec3(.12,.15,.31)*pow(1.-abs(normalize(ray).y),4.);
 col+=vec3(.21,.08,.19)*exp(-abs(cell.x-3.3)*.87)*wet;
 col+=vec3(.16,.36,.45)*exp(-abs(cell.x-4.2)*4.);
 col*=1.-.5*grout;
 vec2 projected=abs(mod(pos.xz+sunDir.xz*4.+11.,22.)-11.);
 col*=.65+.35*smoothstep(5.,7.,min(projected.x,projected.y));
 }
 if(dist<62.&&mode<1.5){
 vec2 tex=(mode<-.5?pos.xz:vec2(abs(normalCity.x)>.5?pos.z:pos.x,pos.y))*.114;
 col*=.72+texture2D(panels,tex).rgb*.46;
 col+=.19*texture2D(neon,tex).rgb+.16*(texture2D(bumps,tex).r-.5);
 }
 vec3 delta=pos+offset-lightPos;
 col+=lightRGB/(1.+dot(delta,delta)*.23);
 float mist=1.-exp(-max(0.,dist-14.)*.0068);
 col=mix(col,mix(vec3(.26,.28,.57),vec3(.68,.86,1.),day)*skyTint,mist);
 gl_FragColor=vec4(col+flash*.42,1.);
}`;
export class City extends T.Group {
  solids: Solid[] = [];
  offset = new T.Vector3();
  traffic = new T.Group();
  textures: T.CanvasTexture[] = [];
  constructor(pipe: Pipeline) {
    super();
    const mat = new T.ShaderMaterial({
      uniforms: {
        ...pipe.u,
        panels: { value: pipe.maps[3] },
        bumps: { value: pipe.maps[4] },
        neon: { value: pipe.maps[5] },
        offset: { value: this.offset },
      },
      vertexShader: towerVertex,
      fragmentShader: towerFragment,
    });
    const entries: { s: Solid; color: string; style: number }[] = [];
    function block(
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: string,
      style = 0,
      solid = false,
    ) {
      const s = { x, z, w, d, bottom: y, top: y + h };
      entries.push({ s, color, style });
      if (solid) obstacles.push(s);
    }
    const obstacles = this.solids;
    const cyan = "#36d9ff",
      pink = "#ff4ea3",
      gold = "#ffaa45",
      navy = "#152046",
      steel = "#364676";
    const decor = new Batch();
    const boards = ["AETHER", "NOVA", "ORBIT", "AURORA"].map((word, i) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 256;
      const ctx = c.getContext("2d")!,
        tone = [cyan, pink, gold, "#ae76ff"][i];
      const grad = ctx.createLinearGradient(0, 0, 480, 240);
      grad.addColorStop(0, "#14163d");
      grad.addColorStop(1, tone);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, 496, 240);
      ctx.save();
      ctx.translate(405, 74);
      ctx.rotate(-0.32);
      for (let n = 0; n < 3; n++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 72 + n * 32, 72 - n * 25, 0, 0, 6.29);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = "white";
      ctx.font = "bold 33px sans-serif";
      ctx.fillText("✦   S K Y L I N E", 30, 55);
      ctx.font = "italic 900 98px sans-serif";
      ctx.shadowBlur = 14;
      ctx.shadowColor = tone;
      ctx.fillText(word, 24, 203, 465);
      for (let y = 0; y < 256; y += 5) {
        ctx.fillStyle = "#06184233";
        ctx.fillRect(0, y, 512, 1);
      }
      const tex = new T.CanvasTexture(c);
      this.textures.push(tex);
      return new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide });
    });
    block(0, -0.35, 0, edge * 2, 0.35, edge * 2, "#263055", -1);
    for (let i = -6; i < 6; i++)
      for (let j = -6; j < 6; j++) {
        const x = i * 22 + 11,
          z = j * 22 + 11;
        const seed = Math.abs(Math.sin(i * 443.97 + j * 761.13 + 7));
        const tone = [cyan, pink, "#9f71ff", gold][Math.abs(i * 5 + j * 3) % 4];
        if (Math.abs(x) === 11 && Math.abs(z) === 11) {
          // Open the central intersection into a plaza with four raised gardens.
          const side = Math.sign(x),
            front = Math.sign(z);
          decor.shape("rod", steel, [x, 0.31, z], [8, 0.62, 8]);
          decor.shape("rod", navy, [x, 0.65, z], [7.65, 0.12, 7.65]);
          decor.shape(
            "ring",
            cyan,
            [x, 0.59, z],
            [8, 8, 1],
            [Math.PI / 2, 0, 0],
            2,
          );
          obstacles.push({ x, z, w: 6, d: 6, bottom: 0, top: 0.71 });
          decor.strand(
            "#654570",
            [
              [x, 0.5, z],
              [x + 0.55, 2.4, z],
              [x, 4, z],
              [x - 0.83, 6, z],
            ],
            0.52,
          );
          for (let k = 0; k < 8; k++) {
            const u = Math.cos(k * 2.4) * 2.8,
              v = Math.sin(k * 2.4) * 2.8;
            decor.strand(
              "#794a84",
              [
                [x, 2.1, z],
                [x + u * 0.55, 3.88, z + v * 0.36],
                [x + u, 5, z + v],
              ],
              0.24,
            );
            for (let j = 0; j < 6; j++) {
              const h = 4.5 + 0.3 * j + Math.sin(k * 3) * 0.48;
              decor.shape(
                "rock",
                [
                  "#ae4788",
                  "#dc5190",
                  "#ff75ab",
                  "#ff95cf",
                  "#ffb0dc",
                  "#ffc7ea",
                ][j],
                [x + u + Math.sin(j * 4), h, z + v + Math.cos(j * 4)],
                [3.17, 1.89, 3.1],
                [j, k, 0],
                0.47,
              );
            }
          }
          const billboard = new T.Mesh(
            new T.PlaneGeometry(7.4, 3.7),
            boards[side > 0 ? 1 : 0],
          );
          billboard.position.set(x - side * 2, 10, z);
          billboard.rotation.y = Math.atan2(-x, -z);
          this.add(billboard);
          continue;
        }
        const h = 16 + seed * seed * 69;
        const w = 10 + seed * 2;
        block(x, 0, z, w, h, w, navy, 1, true);
        block(x, h, z, w * 0.72, h * 0.17, w * 0.72, steel, 1, true);
        block(x, h * 1.17, z, w * 0.73, 0.24, w * 0.73, tone, 2);
        if (seed > 0.5) {
          block(x, h * 1.17, z, 0.29, 8, 0.29, steel);
          block(x, h * 1.17 + 7, z, 0.29, 1.7, 0.29, pink, 2);
        }
        for (const d of [-1, 1]) {
          block(x + d * (w * 0.5 - 0.21), 0, z, 0.18, h, w + 0.08, tone, 2);
          block(x, 0, z + d * (w * 0.5 - 0.21), w + 0.09, h, 0.18, tone, 2);
        }
        for (const y of [1.1, 5.1, h * 0.71, h - 0.4]) {
          block(x, y, z, w + 0.46, 0.47, w + 0.46, steel);
          block(x, y + 0.43, z, w + 0.48, 0.099, w + 0.48, tone, 2);
        }
        if (Math.abs(x) < 40 && Math.abs(z) < 75) {
          for (const axis of [0, 1]) {
            const sign = -Math.sign(axis ? x : z);
            const board = new T.Mesh(
              new T.PlaneGeometry(w - 0.7, (w - 0.7) / 2),
              boards[Math.abs(i + 2 * j + axis) % 4],
            );
            board.position.set(
              x + (axis ? sign * (w / 2 + 0.32) : 0),
              6.6 + seed * 3,
              z + (axis ? 0 : sign * (w / 2 + 0.32)),
            );
            board.rotation.y = axis
              ? (sign * Math.PI) / 2
              : sign < 0
                ? Math.PI
                : 0;
            this.add(board);
          }
        }
      }
    for (const swap of [false, true]) {
      const piece = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        c: string,
        mode = 0,
        solid = false,
      ) =>
        swap
          ? block(z, y, x, d, h, w, c, mode, solid)
          : block(x, y, z, w, h, d, c, mode, solid);
      for (const sign of [-1, 1]) {
        const end = sign * edge;
        for (const side of [-1, 1]) {
          piece(side * 70, 0, end, 124, 20, 3, steel, 1, true);
          piece(side * 70, 19, end, 124, 0.42, 3.4, cyan, 2);
          piece(side * 9, 0, end, 4, 29, 6, navy, 1, true);
          piece(side * 7, 0, end, 0.35, 19, 6.2, gold, 2);
          for (let n = 0; n < 6; n++) {
            const a = sign * (11 + n * 22);
            piece(side * 4.2, 0.012, a, 0.067, 0.014, 14, cyan, 2);
            piece(side * 3.97, 0.012, a, 0.028, 0.014, 14, "#adcaff", 2);
            piece(side * 4.35, 0, a, 0.15, 4.2, 0.15, steel);
            piece(side * 4.35, 2.3, a, 0.16, 1.74, 0.16, pink, 2);
            piece(side * 3.88, 4.1, a, 1.1, 0.11, 0.24, cyan, 2);
          }
        }
        piece(0, 16, end, 18, 5, 5, navy, 0, true);
        piece(0, 16, end, 18, 0.3, 5.2, gold, 2);
        const gate = new T.Mesh(
          new T.PlaneGeometry(11, 3.7),
          boards[swap ? (sign > 0 ? 1 : 2) : sign > 0 ? 3 : 0],
        );
        gate.position.set(
          swap ? end - sign * 2.55 : 0,
          18.6,
          swap ? 0 : end - sign * 2.55,
        );
        gate.rotation.y = swap ? -sign * 1.57 : sign > 0 ? Math.PI : 0;
        this.add(gate);
        for (const n of [1, 3, 5]) {
          const z = sign * (11 + 22 * n),
            y = n === 3 ? 14 : 7;
          piece(0, y - 0.64, z, 15, 0.64, 4, steel, 0, true);
          for (const d of [-1, 1]) {
            piece(0, y, z + d * 2, 15, 0.12, 0.13, cyan, 2);
            piece(0, y + 0.86, z + d * 2, 15, 0.08, 0.11, pink, 2);
            for (let x = -6; x <= 6; x += 2)
              piece(x, y, z + d * 2, 0.08, 0.86, 0.08, steel);
          }
        }
      }
    }
    for (const r of [2.95, 3.15, 3.22])
      decor.shape(
        "ring",
        r === 3.15 ? gold : cyan,
        [0, 0.025, 0],
        [r * 2, r * 2, 0.22],
        [Math.PI / 2, 0, 0],
        1.65,
      );
    for (const z of [-24, 72]) {
      decor.shape("ring", cyan, [0, 13, z], [10, 10, 1.2], [0.18, 0, 0], 2);
      decor.shape("ring", pink, [0, 13, z], [8, 8, 0.6], [-0.44, 0.34, 0], 2);
      decor.shape("gem", gold, [0, 13, z], [1.7, 5, 0.86], undefined, 2);
    }
    this.add(decor.mesh(pipe.toon));
    const geometry = new T.BoxGeometry();
    geometry.setAttribute(
      "style",
      new T.InstancedBufferAttribute(
        new Float32Array(entries.map((v) => v.style)),
        1,
      ),
    );
    const blocks = new T.InstancedMesh(geometry, mat, entries.length);
    entries.forEach(({ s, color }, i) => {
      blocks.setMatrixAt(
        i,
        new T.Matrix4()
          .makeScale(s.w, s.top - s.bottom, s.d)
          .setPosition(s.x, (s.top + s.bottom) / 2, s.z),
      );
      blocks.setColorAt(i, rgb(color));
    });
    this.add(blocks, this.traffic);
    const taxi = new Batch();
    taxi.shape("orb", steel, [0, 0, 0], [3, 0.73, 1.2]);
    taxi.shape("orb", navy, [0, 0.33, 0], [1.74, 0.54, 1.07]);
    taxi.shape("box", pink, [-2, 0.03, 0], [3, 0.096, 0.77], undefined, 2);
    taxi.shape("gem", cyan, [1.25, 0, 0], [0.63, 0.22, 1], undefined, 2);
    const vehicle = taxi.mesh(pipe.toon);
    for (let i = 0; i < 20; i++) {
      const v = vehicle.clone();
      v.position.set(0, 10 + (i % 4) * 5, ((i % 5) - 2) * 22);
      this.traffic.add(v);
    }
  }
  animate(t: number, ox: number, oz: number) {
    this.position.set(-ox, 0, -oz);
    this.offset.copy(this.position);
    this.visible = Math.max(Math.abs(ox), Math.abs(oz)) < 576;
    this.traffic.children.forEach(
      (v, i) => (v.position.x = ((t * (8 + (i % 4)) + i * 49) % 254) - 127),
    );
  }
}
