import { atlas } from "./atlas";
import * as T from "three";
import { clamp, type World } from "./imagine";
const shared = `
uniform float clock,day,wind,storm,eclipse,flash;
uniform vec3 sunDir,sunColor,skyTint;
uniform sampler2D clouds;
const float PI=3.14159265359;
vec3 horizon(){return mix(vec3(.12,.16,.33),vec3(.76,.92,1.),day)*skyTint+flash*.6;}
vec3 atmosphere(vec3 c,vec3 p){
 vec3 d=p-cameraPosition; float r=length(d);
 float optical=0.;
 // Integrate density through a shallow ground haze along the view ray.
 for(int i=0;i<4;i++){
  float h=max(0.,cameraPosition.y+d.y*(float(i)+.5)*.25);
  optical+=exp(-h*.028)*.25;
 }
 float amount=1.-exp(-max(0.,r-8.)*(.002+.003*optical+storm*.006));
 float mu=max(dot(normalize(d),sunDir),0.);
 return mix(c,horizon()+.16*sunColor*pow(mu,8.),amount);
}
vec3 sky(vec3 d){
 float u=atan(d.z,d.x)/PI+.5+clock*.001*wind;
 vec2 uv=vec2(1.-abs(fract(u)*2.-1.),clamp(d.y*1.51+.083,0.,1.));
 vec3 cloud=texture2D(clouds,uv).rgb;
 cloud=mix(cloud,vec3(.04,.2,.58),smoothstep(.52,.9,d.y));
 vec3 c=mix(cloud*vec3(.22,.24,.56),cloud,day)*skyTint;
 c=mix(horizon(),c,smoothstep(-.04,.12,d.y));
 float mu=max(dot(sunDir,d),0.);
 float disc=smoothstep(.9987,.99895,mu);
 vec3 radiance=sunColor*(.27*pow(mu,9.)+.6*pow(mu,100.)+1.8*disc);
 c+=radiance*(1.-storm);
 if(eclipse>.5)c=mix(c,vec3(.08,.01,.07),smoothstep(.9989,.99905,mu));
 vec2 star=d.xz/(d.y+.25)*190.;
 float seed=fract(sin(dot(floor(star),vec2(73.34,25.13)))*4583.);
 c+=step(.985,seed)*(1.-smoothstep(.0,.12,length(fract(star)-.5)))*(1.-day)*smoothstep(.01,.4,d.y);
 return c+flash;
}
`;
const sceneVS = `
attribute vec3 tint;
attribute float shine;attribute vec3 detail;varying vec3 tileUV;
varying vec3 world,N,col;
varying float glossy;
uniform float clock,wind;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 if(shine<-.5)p.x+=sin(clock*2.3+p.z*.86+p.x)*wind*.052;
 tileUV=detail;world=p.xyz; N=normalize(mat3(modelMatrix)*normal);
 col=tint; glossy=shine;
 gl_Position=projectionMatrix*viewMatrix*p;
}`;
const toonFS =
  shared +
  `
varying vec3 world,N,col;
varying float glossy;
 varying vec3 tileUV;
 uniform sampler2D surfaceTex,relief,emission,eyeMap;
 uniform vec3 lightPos,lightRGB;
 void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-world);
 vec3 cloth=col,glint=vec3(0.);
 if(tileUV.z>.5&&length(world-cameraPosition)<36.){
 float cell=floor(tileUV.z+.5)-1.;
 vec2 uv=(vec2(mod(cell,2.),floor(cell*.5))+.01+.98*vec2(tileUV.x,tileUV.y))*.5;
 if(cell<.5)uv=uv.yx;
 vec2 bump=texture2D(relief,uv).rg-.5;
 n=normalize(n+vec3(bump*.52,0.));
 cloth*=.72+texture2D(surfaceTex,uv).rgb*.49;
 glint=texture2D(emission,uv).rgb*(cell==2.?1.1:.32);
 }
 if(abs(glossy-1.23)<.005){
   vec4 iris=texture2D(eyeMap,tileUV.xy);
   gl_FragColor=vec4(col*(.14+iris.r*1.9)+vec3(iris.g),1.);return;
 }
 float l=dot(n,sunDir);
 float ramp=.36*smoothstep(-.26,-.17,l)+.64*smoothstep(.24,.36,l);
 vec3 base=mix(cloth*vec3(.52,.57,.76),cloth*vec3(1.06,1.03,.96),ramp);
 float rim=pow(1.-clamp(abs(dot(n,v)),0.,1.),3.);
 float spec=smoothstep(.92,.947,dot(n,normalize(sunDir+v)));
 vec3 c=base*mix(vec3(.64,.67,.91),vec3(1.),day)*mix(vec3(1.),skyTint,.28);
 if(tileUV.z>.5)c=max(c,vec3(.023,.033,.062))+rim*vec3(.11,.21,.36);
 c+=max(0.,glossy)*(.44*spec*sunColor+rim*vec3(.19,.25,.38));
 if(glossy>.49&&glossy<1.2){
   float vh=clamp(dot(v,normalize(sunDir+v)),0.,1.);
   vec3 F=mix(vec3(.04),cloth,.68)+vec3(.48)*pow(1.-vh,5.);
   float nh=max(0.,dot(n,normalize(sunDir+v)));
   float alpha=.105;
   float d=alpha/pow(nh*nh*(alpha-1.)+1.,2.);
   c+=F*d*.22*sunColor*max(l,0.);
 }
 c+=glint+lightRGB/(1.+dot(world-lightPos,world-lightPos)*.52);
 if(glossy>1.4)c=col*1.7;
 gl_FragColor=vec4(atmosphere(c+flash*.45,world),1.);
}`;
const simpleVS = `varying vec3 world; void main(){vec4 w=modelMatrix*vec4(position,1.);world=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const waterFS =
  shared +
  `
varying vec3 world;
void main(){
 vec2 p=world.xz; float t=clock*1.35;
 float a=sin(p.x*1.7+p.y*3.+t)+sin(p.y*6.-p.x*2.+sin(p.x*4.+t)-t);
 vec3 n=normalize(vec3(sin(p.x*3.+t)*.02,1.,a*.032));
 vec3 d=normalize(world-cameraPosition);
 vec3 r=reflect(d,n);
 float f=.19+.65*pow(1.-max(0.,dot(-d,n)),3.);
 vec3 c=mix(vec3(.04,.72,.75)*(.24+.76*day),sky(r),f);
 c+=smoothstep(1.91,2.,a)*.33*day+pow(max(0.,dot(r,sunDir)),210.)*sunColor;
 gl_FragColor=vec4(atmosphere(c,world),1.);
}`;
const compositeVS = `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const compositeFS = `
uniform sampler2D frame,bloom;
varying vec2 st;
vec3 hot(vec2 uv,float lod){return max(vec3(0.),textureLod(bloom,uv,lod-1.).rgb-.36);}
void main(){
 vec3 c=texture2D(frame,st).rgb;
 vec3 glow=hot(st,2.)+.8*hot(st,3.)+.7*hot(st,4.)+.65*hot(st,5.);
 gl_FragColor=vec4(c+glow*.56,1.);
}`;
export const rgb = (s: string) => new T.Color(s).convertLinearToSRGB();
export class Pipeline {
  renderer: T.WebGLRenderer;
  camera = new T.PerspectiveCamera(59, 1, 0.04, 600);
  scene = new T.Scene();
  cloudTexture = new T.TextureLoader().load("./clouds.webp");
  maps: T.CanvasTexture[] = [];
  u = {
    lightPos: { value: new T.Vector3() },
    lightRGB: { value: new T.Color(0) },
    eyeMap: { value: null as T.Texture | null },
    surfaceTex: { value: null as T.Texture | null },
    relief: { value: null as T.Texture | null },
    emission: { value: null as T.Texture | null },
    clock: { value: 0 },
    day: { value: 1 },
    wind: { value: 1 },
    storm: { value: 0 },
    eclipse: { value: 0 },
    flash: { value: 0 },
    sunDir: { value: new T.Vector3() },
    sunColor: { value: new T.Color() },
    skyTint: { value: new T.Color() },
    clouds: { value: this.cloudTexture },
  };
  toon = new T.ShaderMaterial({
    uniforms: this.u,
    vertexShader: sceneVS,
    fragmentShader: toonFS,
    side: T.DoubleSide,
  });
  sky = new T.Mesh(
    new T.SphereGeometry(470, 36, 20),
    new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader: simpleVS,
      fragmentShader:
        shared +
        "varying vec3 world;void main(){gl_FragColor=vec4(sky(normalize(world-cameraPosition)),1.);}",
      side: T.BackSide,
      depthWrite: false,
    }),
  );
  water = new T.Mesh(
    new T.PlaneGeometry(620, 620),
    new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader: simpleVS,
      fragmentShader: waterFS,
      side: T.DoubleSide,
    }),
  );
  buffer = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
  });
  bloom = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    minFilter: T.LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  extract = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { source: { value: this.buffer.texture } },
      vertexShader: compositeVS,
      fragmentShader:
        "uniform sampler2D source;varying vec2 st;void main(){vec3 c=texture2D(source,st).rgb;gl_FragColor=vec4(max(c-.66,vec3(0.))*1.6,1.);}",
    }),
  );

  final = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        bloom: { value: this.bloom.texture },
        frame: { value: this.buffer.texture },
      },
      vertexShader: compositeVS,
      fragmentShader: compositeFS,
    }),
  );
  hdr: boolean;
  quality = 1;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      powerPreference: "high-performance",
      antialias: false,
      alpha: false,
    });
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const eyes = document.createElement("canvas");
    eyes.width = eyes.height = 1024;
    const ctx = eyes.getContext("2d")!;
    const g = ctx.createRadialGradient(512, 448, 38, 512, 512, 510);
    for (const [n, c] of [
      [0, "#080000"],
      [0.23, "#090000"],
      [0.26, "#ff0000"],
      [0.72, "#a00000"],
      [0.95, "#180000"],
      [1, "#040000"],
    ] as const)
      g.addColorStop(n, c);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 88; j++) {
      const a = j * 2.4;
      ctx.strokeStyle = "rgba(255,0,0,.37)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(512 + Math.sin(a) * 186, 512 + Math.cos(a) * 186);
      ctx.lineTo(512 + Math.sin(a) * 413, 512 + Math.cos(a) * 413);
      ctx.stroke();
    }
    ctx.fillStyle = "#00ff00";
    for (const [x, y, r] of [
      [286, 260, 91],
      [751, 700, 33],
      [662, 840, 21],
    ]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const eyeMap = new T.CanvasTexture(eyes);
    eyeMap.anisotropy = aniso;
    this.u.eyeMap.value = eyeMap;
    this.maps = [...atlas(2048, aniso, [], true), ...atlas(2048, aniso)];
    [this.u.surfaceTex.value, this.u.relief.value, this.u.emission.value] =
      this.maps;
    this.hdr = this.renderer.extensions.has("EXT_color_buffer_float");
    this.water.rotation.x = -Math.PI / 2;
    this.water.position.y = -0.17;
    this.sky.renderOrder = 2;
    this.extract.frustumCulled = this.final.frustumCulled = false;
    this.scene.add(this.sky, this.water);
    this.resize();
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    const ratio =
      Math.min(devicePixelRatio * 1.15, 1.5, Math.sqrt(2000000 / (w * h))) *
      this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.buffer.setSize(Math.floor(w * ratio), Math.floor(h * ratio));
    this.bloom.setSize(Math.ceil((w * ratio) / 2), Math.ceil((h * ratio) / 2));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  draw(w: World, t: number) {
    const u = this.u,
      ang = ((w.hour - 6) / 12) * Math.PI;
    const eclipse = w.weather === "Crimson Eclipse",
      storm = w.weather === "Thunderstorm";
    const day = clamp((Math.sin(ang) + 0.16) * 2.7, 0, 1);
    u.day.value = eclipse ? 0.62 : storm ? 0.52 : day;
    u.sunDir.value
      .set(
        0.72 * Math.cos(ang),
        eclipse ? 0.34 : Math.max(0.1, Math.abs(Math.sin(ang)) * 0.84),
        -0.62,
      )
      .normalize();
    u.skyTint.value.copy(
      rgb(
        w.sky ||
          (eclipse
            ? "#ff3b50"
            : storm
              ? "#8393b1"
              : day > 0.25 && Math.sin(ang) < 0.32
                ? "#ffac83"
                : "#ffffff"),
      ),
    );
    u.sunColor.value.copy(rgb(w.sun || (day < 0.2 ? "#adcbff" : "#ffefbe")));
    u.clock.value = t;
    u.wind.value = storm ? 3 : w.wind;
    u.storm.value = +storm;
    u.eclipse.value = +eclipse;
    u.flash.value = storm && t % 6.4 < 0.19 ? 0.56 : 0;
    this.sky.position.copy(this.camera.position);
    this.water.position.x = this.camera.position.x;
    this.water.position.z = this.camera.position.z;
    const r = this.renderer;
    const useBloom = this.hdr && this.quality > 0.68;
    if (useBloom) r.setRenderTarget(this.buffer);
    r.render(this.scene, this.camera);
    if (useBloom) {
      r.setRenderTarget(this.bloom);
      r.render(this.extract, this.camera);
      r.setRenderTarget(null);
      r.render(this.final, this.camera);
    }
  }
}
export function particles(n: number, weather = false) {
  const geo = new T.BufferGeometry();
  const a = new Float32Array(n * 3);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  geo.setAttribute("position", new T.BufferAttribute(a, 3));
  const material = new T.ShaderMaterial({
    uniforms: {
      curve: { value: new T.Vector4() },
      age: { value: 0 },
      kind: { value: 0 },
      tone: { value: new T.Color() },
      size: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float age,kind,size;uniform vec4 curve;
 varying float energy;
 void main(){
 float a=position.x*6.283185,h=position.y,r=position.z,t=age;
 vec3 axis=vec3(cos(a),0.,sin(a));
 vec3 p=axis*t*(1.+r);
 energy=(1.-t)*(.5+h);
 if(kind<.5){p=axis*r*.4+vec3(0.,h*.6,-t*16.+r*2.);}
 else if(kind<1.5){p=axis*t*8.+vec3(0.,.4+h*sin(t*3.14),0.);}
 else if(kind<2.5){p=axis*sin(h*3.14)*1.65;p.y=cos(h*3.14)*1.65+1.;}
 else if(kind<3.5){p=vec3(cos(a+t*9.+h*5.),0.,sin(a+t*9.+h*5.))*(1.+h*3.);p.y=h*5.*sin(t*3.14);}
 else if(kind<4.5){p=axis*r*4.;p.y=max(0.,14.+h*5.-t*26.);p.x+=p.y*.3;}
 else if(kind<5.5){p=axis*r*1.6;p.y=3.*fract(h+t);}
 else if(kind<6.5){float b=(r-.5)*2.8+t*3.-1.5;p=vec3(sin(b)*(2.+h*.5),1.+sin(b)*.65,-cos(b)*(2.+h*.5));}
 else if(kind<7.5){p=axis*(.56+r*.16);p.y=1.8*fract(h+t*.46);energy=.7*(1.-p.y*.5);}
 else if(kind>12.5){float angle=a+t*curve.x;float radius=(.24+r*.7)*(1.+.42*cos(a*curve.y))*sin(t*3.14159);
 p=vec3(cos(angle)*radius,h*.45+curve.z*t,sin(angle)*radius-curve.w*t);energy*=1.6;}
 else if(kind>11.5){p=vec3((r-.5)*.57,h*1.5,t*2.);energy*=.5;}
 else if(kind>10.5){float b=floor(a*1.9)*.524;p=vec3(cos(b),0.,sin(b))*(.5+4.*t);p.y=(1.-t)*(h*2.+2.);}
 else if(kind>9.5){p=axis*.15+vec3(0.,1.,-17.*r);energy*=1.6;}
 else {p=(position-.5)*vec3(56.,32.,56.);p.y=(fract(h-t*(kind<8.5?.85:.24))-.45)*32.;p.x+=(kind>8.5?.65:.08)*p.y;energy=.8;}
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp(size*(kind>7.5?90.:55.)/max(.1,-v.z),1.,64.);
 }`,
    fragmentShader: `uniform vec3 tone;uniform float kind;varying float energy;
 void main(){vec2 q=gl_PointCoord-.5;if(kind>9.5){q.x*=3.5;}if(kind>7.5&&kind<9.5){q.x+=(kind>8.5?.65:.08)*q.y;q.x*=5.;}
 float a=max(0.,1.-length(q)*2.);gl_FragColor=vec4(tone*2.,a*energy);}`,
  });
  const obj = new T.Points(geo, material);
  obj.frustumCulled = false;
  obj.visible = weather;
  return obj;
}
