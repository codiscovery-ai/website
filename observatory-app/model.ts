import * as T from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";

// One unit is 10 cm, Y is up.
const pi = Math.PI;
const V = T.Vector3;
type Point = [number, number, number];
export const modelScale = 0.829,
  axisHeight = 1.3,
  tabRest = -0.52,
  tabTravel = 2.1,
  weaveRest = 2.2;
export const facing = -0.25,
  lean = 0.3;
export const board = { width: 10.25, depth: 6.1, height: 0.3 };
export const sunDirection = new V(-0.69, 0.715, 0.11).normalize();

// Uniforms shared by every material. dissolve runs 0 (gallery) to 1 (close-up).
export const shared = {
  dissolve: { value: 0 },
  seed: { value: 0 },
  noise: { value: noiseTexture() },
  spread: { value: 1 },
  day: { value: 1 },
  iris: { value: 0.42 },
};
function noiseTexture() {
  const n = 32,
    data = new Uint8Array(n ** 3);
  let seed = 305;
  for (let i = 0; i < data.length; i++)
    data[i] = 256 * ((seed = (16807 * seed) % 2147483647) / 2147483647);
  const map = new T.Data3DTexture(data, n, n, n);
  map.format = T.RedFormat;
  map.wrapS = map.wrapT = map.wrapR = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Which view a surface belongs to. The two sets dissolve through each other.
type Set = "both" | "room" | "close";
const dissolve = {
  both: "",
  room: "if(grainHash()<dissolve)discard;",
  close: "if(grainHash()>=dissolve)discard;",
};
const hash = `
uniform float dissolve;
uniform float seed;
uniform float spread;
float grainHash(){return fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588,vec2(.06711056,.00583715))));}
`;
// Baked sky and bounce light replaces the ambient term. See bake.ts.
export function lit(
  m: T.MeshStandardMaterial,
  set: Set,
  color = "",
  extra = "",
) {
  m.userData.set = set;
  m.customProgramCacheKey = () => set + color + extra;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader =
      "attribute vec3 bake;attribute vec3 bakeClose;attribute vec3 grain;varying vec3 vBake;varying vec3 vGrain;varying vec3 vSolid;varying vec3 vPlace;uniform float dissolve;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 vec3 b=mix(bake,bakeClose,dissolve);
 vBake=b*b*5.;
 vBake=mix(vec3(dot(vBake,vec3(.3,.55,.15))),vBake,.62);
 vGrain=grain;
 vSolid=normal;
 vPlace=position;`,
      );
    s.fragmentShader =
      "varying vec3 vBake;varying vec3 vGrain;varying vec3 vSolid;varying vec3 vPlace;uniform float day;uniform highp sampler3D noise;\n" +
      hash +
      extra +
      s.fragmentShader
        .replace("#include <clipping_planes_fragment>", dissolve[set])
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\n" + color,
        )
        .replace(
          "#include <lights_fragment_maps>",
          "#include <lights_fragment_maps>\nirradiance+=vBake*day;",
        );
  };
  return m;
}
const grainNoise = `
float soft(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(noise,(i+f+.5)/32.,0.).r;}
float fine(vec3 p){return texture(noise,p/32.).r;}
float line(float r){float f=fract(r),a=clamp(fwidth(r)*1.5,.02,1.),k=fract(sin(floor(r)*12.9898)*4375.85);return (.08+1.25*k*k)*smoothstep(.4,.97,f)*(1.-smoothstep(1.-a,1.,f))*(1.-smoothstep(.4,1.,a));}
`;
const maple = `
 vec3 g=vGrain;
 float drift=soft(g*vec3(.2,1.1,1.1));
 float wander=soft(g*vec3(.8,3.5,3.5)+7.);
 float rings=(g.y*3.4+g.z*7.)+drift*3.4+wander*.6;
 float tight=(g.y*11.+g.z*13.)+drift*11.+wander*3.4;
 float late=line(rings)*(.35+.9*soft(g*vec3(.7,2.4,2.4)+19.));
 float hair=line(tight)*(.2+1.1*soft(g*vec3(.9,4.,4.)+31.));
 float fibre=fine(g*vec3(4.,95.,95.))-.5;
 float pore=smoothstep(.62,.92,fine(g*vec3(7.,150.,150.)+3.));
 float tone=soft(g*vec3(.3,.7,.7)+11.)-.5;
 float curl=soft(vec3(g.x*7.,g.y*1.6,g.z*1.6)+23.)-.5;
 diffuseColor.rgb*=1.+.05*tone+.025*curl;
 diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.63,.49),clamp(.34*late+.26*hair+.24*fibre+.28*pore,-.12,1.));
`;
function canvasMap(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  return new T.CanvasTexture(canvas);
}
function weave() {
  const size = 1024,
    threads = 44,
    pitch = size / threads;
  let seed = 9176;
  const random = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  const wobble = () => {
    const values = Array.from({ length: 24 }, random);
    return (t: number) => {
      const k = Math.floor(t * 24),
        f = t * 24 - k,
        e = f * f * (3 - 2 * f);
      return values[k % 24] * (1 - e) + values[(k + 1) % 24] * e;
    };
  };
  const yarns = [0, 1].map(() =>
    Array.from({ length: threads }, () => ({
      width: 0.25 + 0.17 * random() ** 1.5,
      tone: 0.9 + 0.1 * random(),
      slub: wobble(),
      bend: wobble(),
    })),
  );
  const map = canvasMap(size, (c) => {
    const image = c.createImageData(size, size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let color = 0.8,
          alpha = 0.3,
          top = -1;
        for (const [side, a, b] of [
          [0, x, y],
          [1, y, x],
        ]) {
          const i = Math.floor(a / pitch),
            yarn = yarns[side][i],
            t = b / size;
          const center = 0.5 + 0.16 * (yarn.bend(t) - 0.5);
          const d =
            Math.abs(a / pitch - i - center) /
            (yarn.width * (0.72 + 0.62 * yarn.slub(t)));
          if (d > 1) continue;
          const over = Math.sin((b / pitch) * pi + i * pi) * (side ? 1 : -1);
          if (over <= top) continue;
          top = over;
          color =
            yarn.tone *
            (0.8 + 0.2 * Math.sqrt(1 - d * d)) *
            (0.92 + 0.08 * over);
          alpha = 0.93;
        }
        const k = 4 * (y * size + x),
          v = 255 * (color + 0.03 * (random() - 0.5));
        image.data.set([v, v * 0.985, v * 0.955, 255 * alpha], k);
      }
    c.putImageData(image, 0, 0);
  });
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
  map.anisotropy = 8;
  map.center.set(0.5, 0.5);
  map.repeat.setScalar(weaveRest);
  return map;
}
function linen() {
  const map = weave();
  const m = lit(
    new T.MeshStandardMaterial({
      map,
      color: new T.Color(1.04, 1.0, 0.96),
      roughness: 1,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
    "both",
  );
  const base = m.onBeforeCompile;
  m.customProgramCacheKey = () => "linen";
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.fragmentShader = s.fragmentShader.replace(
      "#include <lights_physical_pars_fragment>",
      T.ShaderChunk.lights_physical_pars_fragment.replace(
        "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
        "float dotNL = dot( geometryNormal, directLight.direction ); dotNL = dotNL > 0. ? dotNL : -1.02 * dotNL;",
      ),
    );
  };
  m.forceSinglePass = true;
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
  });
  depth.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec2 vWeave;\n" +
      s.vertexShader.replace(
        "#include <clipping_planes_vertex>",
        "vWeave=uv*46.;gl_Position.z+=.008;",
      );
    s.fragmentShader =
      "varying vec2 vWeave;\n" +
      s.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "vec2 w=fract(vWeave);if(min(w.x,w.y)>.3)discard;",
      );
  };
  return { front: m, depth };
}
function wood(color: number, set: Set = "both", finish = "") {
  return lit(
    new T.MeshStandardMaterial({ color, roughness: 0.62, side: T.DoubleSide }),
    set,
    maple + finish,
    grainNoise,
  );
}
const bench = `
 diffuseColor.a*=1.-smoothstep(5.2,6.6,length(vPlace.xz));
 diffuseColor.rgb*=mix(vec3(.86,.66,.52),vec3(1.),day);
`;
function workshop() {
  const stage = lit(
    new T.MeshStandardMaterial({ color: 0xeef3f7, roughness: 1 }),
    "close",
    bench,
  );
  stage.transparent = true;
  return {
    maple: wood(0xeed1b2),
    post: wood(0xeccfae),
    pin: wood(0xc79a6c),
    floor: wood(0xefd3b9, "room"),
    veneer: wood(0xebcaa5, "room"),
    plinth: wood(0xeed1b2, "room"),
    lit: wood(0xeed1b2, "room", spectrum),
    cloth: lit(
      new T.MeshStandardMaterial({
        color: 0xe6d9c6,
        roughness: 1,
        side: T.DoubleSide,
      }),
      "room",
      "",
      "",
    ),
    inlay: wood(0xd3a878, "room"),
    seam: wood(0xb08256, "room"),
    gap: wood(0x553620, "room"),
    stage,
    stageWall: wood(0xeccba6, "close"),
    linen: linen(),
    blades: blades(),
    seam2: wood(0x6b4524),
    orange: lit(
      new T.MeshStandardMaterial({ color: 0xe4682a, roughness: 0.5 }),
      "both",
    ),
  };
}
const leaves = `
uniform float iris;
const float ring=1.12,cut=1.06,leafTurn=6.2831853/11.;
float swing(){return 2.*asin(clamp((cut-iris)/(2.*ring),0.,1.));}
vec2 pin(float k,float w){return (cut-iris)*vec2(sin(k*leafTurn+.5*w),-cos(k*leafTurn+.5*w));}
float leaf(vec2 q,float w){
 float s=max(length(q),1e-4),d=max(cut-iris,1e-4);
 float g=acos(clamp((s*s+d*d-cut*cut)/(2.*s*d),-1.,1.));
 return ceil((atan(q.y,q.x)+g-.5*w+1.5707963)/leafTurn);
}
`;
function blades() {
  const wooden = maple.replace(
    "vec3 g=vGrain;",
    `
 float w=swing(),k=leaf(vPlace.xy,w);
 vec2 c=vPlace.xy-pin(k,w);
 float e=length(c)-cut,px=fwidth(vPlace.x)+fwidth(vPlace.y);
 float over=cut-length(vPlace.xy-pin(k-1.,w));
 float id=mod(k,11.),a=atan(c.y,c.x)-k*leafTurn-w;
 a-=6.2831853*floor((a+3.1415927)/6.2831853);
 vec3 g=vec3(a*cut+id*2.7,e,id*1.9);`,
  );
  const m = lit(
    new T.MeshStandardMaterial({
      color: 0xeed1b2,
      roughness: 0.55,
      side: T.DoubleSide,
      alphaToCoverage: true,
    }),
    "both",
    wooden +
      `
 if(e<-px)discard;
 diffuseColor.a=clamp(.5+e/px,0.,1.);
 diffuseColor.rgb*=.93+.12*fract(sin(id*78.2+1.)*437.5);
 if(over>0.)diffuseColor.rgb*=1.-.46*exp(-over/.012)-.24*exp(-over/.06);
 diffuseColor.rgb*=1.+.16*(1.-smoothstep(.003,.003+px,e));`,
    grainNoise + leaves,
  );
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    side: T.DoubleSide,
  });
  depth.onBeforeCompile = (s) => {
    s.uniforms.iris = shared.iris;
    s.vertexShader =
      "varying vec2 at;\n" +
      s.vertexShader.replace(
        "#include <clipping_planes_vertex>",
        "at=position.xy;",
      );
    s.fragmentShader =
      "varying vec2 at;\n" +
      leaves +
      s.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "float w=swing();if(length(at-pin(leaf(at,w),w))<cut)discard;",
      );
  };
  return { leaf: m, depth };
}
type Shop = ReturnType<typeof workshop>;

function ground() {
  const m = new T.ShadowMaterial({ color: 0x5a4838, opacity: 0.36 });
  m.userData.set = "room";
  m.onBeforeCompile = (s) => {
    s.uniforms.dissolve = shared.dissolve;
    s.vertexShader =
      "attribute vec3 bake;varying float vOpen;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvOpen=bake.g*bake.g;",
      );
    s.fragmentShader =
      "varying float vOpen;uniform float dissolve;\n" +
      s.fragmentShader.replace(
        "gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );",
        "float open=clamp(vOpen/OPEN,0.,1.);gl_FragColor=vec4(color,(1.-dissolve)*(1.-(1.-opacity*(1.-getShadowMask()))*mix(1.,open,.85)));",
      );
    s.fragmentShader = s.fragmentShader.replace(
      "OPEN",
      m.userData.open.toFixed(4),
    );
  };
  return m;
}
export function group(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const obj = new T.Group();
  obj.name = name;
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
type Grain = (x: number, y: number, z: number) => Point;
const along: Record<string, Grain> = {
  x: (x, y, z) => [x, y, z],
  y: (x, y, z) => [y, z, x],
  hoop: (x, y, z) => [Math.atan2(x, -y) * 1.2, Math.hypot(x, y), z],
};
// Share identical corners so each needs one baked value. The odd offset keeps
// rounding away from ties, which keeps the order the same in every browser.
function weld(g: T.BufferGeometry) {
  const p = g.getAttribute("position"),
    q = g.getAttribute("normal"),
    seen = new Map<string, number>(),
    pos: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)],
      b = [q.getX(i), q.getY(i), q.getZ(i)];
    const key =
      a.map((v) => Math.round(v * 4000 + 0.1237)).join() +
      b.map((v) => Math.round(v * 50 + 0.1237)).join();
    if (!seen.has(key)) {
      seen.set(key, pos.length / 3);
      pos.push(...a);
      normal.push(...b);
    }
    index.push(seen.get(key)!);
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  return out.setIndex(index);
}
let cut = 0;
function part(
  parent: T.Object3D,
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
  { grain = along.x, step = 0.11, at = [0, 0, 0] as Point } = {},
) {
  if (step) {
    geometry = toCreasedNormals(geometry, 0.62);
    geometry = weld(new TessellateModifier(step, 9).modify(geometry));
  }
  const p = geometry.getAttribute("position"),
    offset = 3.37 * ++cut;
  if (!geometry.getAttribute("grain")) {
    const g = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = grain(p.getX(i), p.getY(i), p.getZ(i));
      g.set([a + offset, b, c + offset], i * 3);
    }
    geometry.setAttribute("grain", new T.BufferAttribute(g, 3));
  }
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...at);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.bake = material.userData.set;
  parent.add(mesh);
  return mesh;
}
export function block(w: number, h: number, d: number, r = 0.015, step = 0.1) {
  const half = [w / 2, h / 2, d / 2];
  const lines = half.map((a) => {
    const n = Math.max(1, Math.ceil((2 * (a - r)) / step));
    const inner = Array.from(
      { length: n + 1 },
      (_, i) => (a - r) * ((2 * i) / n - 1),
    );
    return [-a, 0.4 * r - a, ...inner, a - 0.4 * r, a];
  });
  const pos: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  const point = new V(),
    core = new V();
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3],
        start = pos.length / 3,
        n = lines[v].length;
      for (const a of lines[u])
        for (const b of lines[v]) {
          point.setComponent(axis, side * half[axis]);
          point.setComponent(u, a).setComponent(v, b);
          for (let k = 0; k < 3; k++)
            core.setComponent(
              k,
              T.MathUtils.clamp(
                point.getComponent(k),
                r - half[k],
                half[k] - r,
              ),
            );
          point.sub(core).normalize();
          normal.push(...point.toArray());
          pos.push(...point.multiplyScalar(r).add(core).toArray());
        }
      for (let i = 0; i < lines[u].length - 1; i++)
        for (let j = 0; j < n - 1; j++) {
          const k = start + i * n + j,
            q = [k, k + n, k + 1, k + n, k + n + 1, k + 1];
          index.push(...(side > 0 ? q : q.reverse()));
        }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  return g.setIndex(index);
}
function extrude(shape: T.Shape, depth: number, bevel: number) {
  return new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    curveSegments: 40,
  }).translate(0, 0, -depth / 2 + bevel);
}
function rim(radius: number, width: number, depth: number, b = 0.013) {
  const profile: T.Vector2[] = [];
  const x = [radius - width, radius],
    y = depth / 2;
  const corners: [number, number, number, number][] = [
    [x[1], -y, 0, 1],
    [x[1], y, -1, 0],
    [x[0], y, 0, -1],
    [x[0], -y, 1, 0],
  ];
  corners.forEach(([cx, cy, dx, dy], i) => {
    const [nx, ny] = corners[(i + 1) % 4],
      [px, py] = [Math.sign(cx - (x[0] + x[1]) / 2), Math.sign(cy)];
    profile.push(new T.Vector2(cx - px * b * 0.3, cy - py * b * 0.3));
    const a = new T.Vector2(cx + dx * b, cy + dy * b),
      e = new T.Vector2(nx - dx * b, ny - dy * b);
    for (const t of [0, 0.03, 0.5, 0.97, 1]) profile.push(a.clone().lerp(e, t));
  });
  profile.push(profile[0].clone());
  return new T.LatheGeometry(profile, 112).rotateX(pi / 2);
}
function spindle(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  x: number,
  radius: number,
  length: number,
) {
  const b = Math.min(0.012, length / 4),
    h = length / 2;
  const profile = [
    [0, -h],
    [radius - b, -h],
    [radius - b * 0.3, -h + b * 0.3],
    [radius, -h + b],
    [radius, h - b],
    [radius - b * 0.3, h - b * 0.3],
    [radius - b, h],
    [0, h],
  ].map(([r, y]) => new T.Vector2(r, y));
  const mesh = part(parent, name, new T.LatheGeometry(profile, 40), m, {
    step: 0,
    grain: along.y,
    at: [x, 0, 0],
  });
  mesh.rotation.z = pi / 2;
  return mesh;
}
function veneer(
  parent: T.Object3D,
  name: string,
  material: T.Material,
  control: Point[],
  thickness = 0.075,
  rows = 16,
) {
  const curve = new T.CatmullRomCurve3(
    control.map(([x, z, h]) => new V(x, h, z)),
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = 800;
  const length = curve.getLength(),
    count = Math.ceil(length / 0.085),
    r = thickness / 2,
    ease = 0.012;
  const section: [number, (h: number) => number][] = [];
  for (let j = 0; j <= rows; j++)
    section.push([r, (h) => ((h - 2 * ease) * j) / rows]);
  section.push([r, (h) => h - ease], [r - ease * 0.3, (h) => h - ease * 0.3]);
  section.push([r - ease, (h) => h], [0, (h) => h]);
  const profile = [
    ...section,
    ...section
      .slice(0, -1)
      .reverse()
      .map(([s, f]) => [-s, f] as (typeof section)[0]),
  ];
  const n = profile.length,
    pos: number[] = [],
    grain: number[] = [],
    index: number[] = [];
  const offset = 5.1 * ++cut;
  function ring(t: number) {
    const p = curve.getPointAt(t),
      v = curve.getTangentAt(t);
    const side = new V(v.z, 0, -v.x).normalize();
    for (const [s, f] of profile) {
      const y = f(p.y);
      pos.push(p.x + side.x * s, y, p.z + side.z * s);
      grain.push(y + offset, t * length, s);
    }
  }
  for (let i = 0; i <= count; i++) {
    ring(i / count);
    if (i < count)
      for (let a = 0; a < n - 1; a++) {
        const k = i * n + a;
        index.push(k, k + 1, k + n, k + 1, k + n + 1, k + n);
      }
  }
  for (const end of [0, 1]) {
    const k = pos.length / 3;
    ring(end);
    for (let a = 0; a < (n - 1) / 2; a++) {
      const q = [
        k + a,
        k + a + 1,
        k + n - 1 - a,
        k + a + 1,
        k + n - 2 - a,
        k + n - 1 - a,
      ];
      index.push(...(end ? q : q.reverse()));
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("grain", new T.Float32BufferAttribute(grain, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return part(parent, name, g, material, { step: 0 });
}
function plane(w: number, d: number, step: number) {
  return new T.PlaneGeometry(
    w,
    d,
    Math.ceil(w / step),
    Math.ceil(d / step),
  ).rotateX(-pi / 2);
}

export function prop(
  parent: T.Object3D,
  name: string,
  geometry: T.BufferGeometry,
  paint?: number | T.Material,
) {
  const material =
    typeof paint === "object"
      ? paint
      : paint
        ? lit(
            new T.MeshStandardMaterial({ color: paint, roughness: 0.5 }),
            "both",
          )
        : wood(0xeed1b2);
  const mesh = part(parent, name, geometry, material, { step: 0 });
  const even = new Uint8Array(geometry.getAttribute("position").count * 3);
  const warm = even.map((_, i) => [150, 135, 121][i % 3]);
  const bake = new T.BufferAttribute(warm, 3, true);
  geometry.setAttribute("bake", bake).setAttribute("bakeClose", bake);
  return mesh;
}
const plinth = 0.07 * modelScale;
function seat(
  parent: T.Object3D,
  s: Shop,
  w: number,
  d: number,
  { h = plinth, x = 0, top = s.plinth as T.Material } = {},
) {
  const gap = part(parent, "Gap", plane(w + 0.026, d + 0.026, 0.1), s.gap, {
    step: 0,
    at: [x, 0.004, 0],
  });
  gap.castShadow = gap.receiveShadow = false;
  part(parent, "Plinth", block(w, h, d, 0.012, 0.07), top, {
    step: 0,
    at: [x, h / 2, 0],
  });
}
function makeIris(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Iris", -2.85, 0, 1.44);
  base.rotation.y = facing;
  base.scale.setScalar(modelScale);
  seat(base, s, 3.3, 1.5, { h: 0.07, top: s.maple });
  for (const x of [-1.5, 1.5]) {
    const post = group(base, "Post", x, 0, 0);
    const outline = new T.Shape();
    outline.moveTo(-0.42, 0);
    outline.lineTo(0.42, 0);
    outline.lineTo(0.4, 0.1);
    outline.lineTo(0.2, axisHeight - 0.02);
    outline.absarc(0, axisHeight, 0.2, 0, pi, false);
    outline.lineTo(-0.4, 0.1);
    outline.closePath();
    part(post, "Round shoulder", extrude(outline, 0.18, 0.014), s.post, {
      grain: along.y,
    }).rotation.y = pi / 2;
  }
  const hoop = group(base, "Hoop", 0, axisHeight, 0);
  hoop.rotation.x = -lean;
  spindle(hoop, "Axle", s.pin, -1.31, 0.08, 0.26);
  spindle(hoop, "Axle", s.pin, 1.31, 0.08, 0.26);
  part(hoop, "Laminated hoop", rim(1.2, 0.138, 0.15), s.maple, {
    grain: along.hoop,
    step: 0,
  });
  const blade = part(
    hoop,
    "Blades",
    new T.RingGeometry(0, 1.077, 96, 14),
    s.blades.leaf,
    { step: 0 },
  );
  blade.customDepthMaterial = s.blades.depth;
  for (let i = 1; i < 4; i++) {
    const under = blade.clone();
    under.userData = {};
    under.castShadow = false;
    under.position.z = -0.009 * i;
    hoop.add(under);
  }
  for (let i = 0; i <= 12; i++) {
    const a = tabRest - (i / 12) * tabTravel,
      long = i % 6 ? 0.026 : 0.044;
    const mark = part(hoop, "Mark", block(long, 0.007, 0.004, 0.001), s.seam2, {
      step: 0,
      at: [1.174 * Math.cos(a), 1.174 * Math.sin(a), 0.076],
    });
    mark.rotation.z = a;
    mark.castShadow = false;
  }
  const ring = group(hoop, "Ring", 0, 0, 0.1);
  ring.rotation.z = -0.45 * tabTravel;
  part(ring, "Turning ring", rim(1.143, 0.078, 0.056, 0.01), s.pin, {
    grain: along.hoop,
    step: 0,
  });
  const tab = part(ring, "Tab", block(0.2, 0.19, 0.075, 0.03, 0.05), s.orange, {
    step: 0,
    at: [1.2 * Math.cos(tabRest), 1.2 * Math.sin(tabRest), 0.022],
  });
  tab.rotation.z = tabRest;
  return { base, hoop, ring, tab, linen: s.linen.front };
}

export const prism = {
  side: 1.95,
  depth: 1.3,
  x: -0.63,
  z: -0.6,
};
const rise = (prism.side * Math.sqrt(3)) / 2;
const reach = 0.6,
  margin = 0.12,
  long = prism.side + reach + 2 * margin;
const spectrum = `
 float fan=(vPlace.x-${(margin + prism.side - long / 2).toFixed(4)})/${reach.toFixed(3)};
 vec3 hue=exp(-pow((vec3(fan)-vec3(.8,.5,.22))/vec3(.2,.18,.2),vec3(2.)));
 hue.r+=.3*exp(-pow(fan/.12,2.));
 float beam=spread*step(.5,vSolid.y)*smoothstep(0.,.03,fan)*(1.-smoothstep(.93,1.,fan))*(1.-smoothstep(${(prism.depth / 2 - 0.02).toFixed(3)},${(prism.depth / 2).toFixed(3)},abs(vPlace.z)));
 diffuseColor.rgb*=1.-.4*beam;
 totalEmissiveRadiance+=diffuseColor.rgb*hue*vec3(1.,.8,1.)*beam*1.35;
`;
function glass() {
  return new T.ShaderMaterial({
    uniforms: { ...shared, room: { value: null }, far: { value: null } },
    vertexShader: `
varying vec3 vN,vV,vP;
void main(){
 vec4 p=modelMatrix*vec4(position,1.);
 vP=position;
 vN=normal;
 vV=(cameraPosition-p.xyz)*mat3(modelMatrix);
 gl_Position=projectionMatrix*viewMatrix*p;
}`,
    fragmentShader:
      hash +
      `
varying vec3 vN,vV,vP;
uniform samplerCube room,far;
uniform float day;
uniform mat4 modelMatrix;
const vec3 centre=vec3(0.,${(rise / 3).toFixed(4)},0.);
// The room was drawn once from the prism's centre, with its distances. A ray that
// leaves elsewhere is followed until it reaches what stands there.
vec3 seen(vec3 p,vec3 d){
 vec3 a=mat3(modelMatrix)*(p-centre),b=mat3(modelMatrix)*d,q=a+b*2.;
 float t=2.;
 for(int i=0;i<8;i++){
  t=clamp(t+(textureLod(far,q,0.).r-length(q))*.8,.01,30.);
  q=a+b*t;
 }
 return textureLod(room,q,0.).rgb;
}
float fresnel(float c,float n){
 float g=sqrt(max(0.,n*n-1.+c*c)),a=(g-c)/(g+c),b=(c*(g+c)-1.)/(c*(g-c)+1.);
 return clamp(.5*a*a*(1.+b*b),0.,1.);
}
vec3 inside(vec3 p,vec3 d,float n){
 vec3 sum=vec3(0.);
 float left=1.;
 for(int i=0;i<7;i++){
  vec3 face=vec3(0.,-1.,0.);
  float t=d.y<0.?-p.y/d.y:1e3;
  for(int k=0;k<4;k++){
   vec3 f=k<2?vec3(k==0?.8660254:-.8660254,.5,0.):vec3(0.,0.,k==2?1.:-1.);
   float a=dot(f,d);
   if(a<1e-4)continue;
   float e=((k<2?${(rise / 2).toFixed(5)}:${(prism.depth / 2).toFixed(4)})-dot(f,p))/a;
   if(e<t){t=e;face=f;}
  }
  t=max(t,0.);
  p+=d*t;
  left*=exp(-.06*t);
  vec3 o=refract(d,-face,n);
  float back=dot(o,o)<.5?1.:fresnel(dot(o,face),n);
  if(back<1.)sum+=left*(1.-back)*seen(p,o);
  left*=back;
  if(left<.12)break;
  d=reflect(d,face);
 }
 return sum+left*.5;
}
void main(){
 if(grainHash()<dissolve)discard;
 vec3 N=normalize(vN),V=normalize(vV);
 vec3 c;
 float shake=fract(seed*.618034+.5)-.5;
 for(int k=0;k<3;k++){
  float n=1.515+.022*(float(k)-1.+shake);
  c[k]=inside(vP,refract(-V,N,1./n),n)[k];
 }
 float f=fresnel(max(dot(N,V),0.),1.52);
 c=mix(c*vec3(.93,.975,.96),seen(vP,reflect(-V,N))*1.15,f);
 float across=min(${(rise / 2).toFixed(5)}-dot(vec2(abs(vP.x),vP.y),vec2(.8660254,.5)),vP.y),deep=${(prism.depth / 2).toFixed(4)}-abs(vP.z);
 float side=max(across,deep),near=min(side,abs(across-deep)+side);
 c=mix(vec3(1.,.95,.88),c,.4+.6*smoothstep(.004,.02,near));
 gl_FragColor=vec4(c*day,1.);
}`,
  });
}
function makePrism(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Prism", prism.x, 0, prism.z);
  base.rotation.y = facing;
  seat(base, s, long, prism.depth + 0.24, {
    x: long / 2 - margin - prism.side / 2,
    top: s.lit,
  });
  const half = prism.side / 2,
    outline = new T.Shape([
      new T.Vector2(-half, 0),
      new T.Vector2(half, 0),
      new T.Vector2(0, rise),
    ]);
  const body = new T.Mesh(extrude(outline, prism.depth, 0.012), glass());
  body.name = "Glass prism";
  body.castShadow = true;
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.uniforms.seed = shared.seed;
    s.uniforms.dissolve = shared.dissolve;
    s.fragmentShader =
      hash +
      s.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "if(grainHash()>.42)discard;",
      );
  };
  body.customDepthMaterial = depth;
  body.position.y = plinth - 0.014;
  base.add(body);
  return { base, body };
}

function makeCover(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Covered", 3.05, 0, -1.05);
  base.rotation.y = facing;
  seat(base, s, 2.4, 2.05);
  const around = 220,
    down = 54,
    top = 1.3,
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  const edge = new T.CatmullRomCurve3(
    (
      [
        [0, 0.975],
        [0.3, 0.985],
        [0.55, 1],
        [0.64, 0.97],
        [0.67, 0.88],
        [0.7, 0.5],
        [0.76, 0.2],
        [0.84, 0.03],
        [0.95, 0.005],
      ] as [number, number][]
    ).map(([r, y]) => new V(r, y * top, 0)),
    false,
    "centripetal",
  );
  for (let j = 0; j <= down; j++) {
    const p = edge.getPointAt(j / down),
      loose = T.MathUtils.smoothstep(j / down, 0.42, 0.95),
      hard = T.MathUtils.smoothstep(j / down, 0.1, 0.4);
    for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * 2 * pi;
      const square =
          (Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6) ** (-1 / 6),
        corner = Math.cos(4 * a + pi) * 0.5 + 0.5,
        fold =
          0.6 * Math.sin(12 * a + 1.1 * Math.sin(2 * a + 1)) +
          0.4 * Math.sin(23 * a + 1.6 * Math.sin(3 * a) + 2);
      const r =
        p.x * (1 + (square - 1) * hard * (1 - 0.25 * loose)) +
        loose * (0.05 + 0.09 * corner) * fold +
        0.05 * loose * corner;
      pos.push(r * Math.cos(a), Math.max(p.y, 0.006), r * Math.sin(a) * 0.86);
      uv.push(((i / around) * 2 * pi * 0.9) / 1.15, (j / down) * 1.75);
      if (i < around && j < down) {
        const k = j * (around + 1) + i;
        index.push(
          k,
          k + 1,
          k + around + 1,
          k + 1,
          k + around + 2,
          k + around + 1,
        );
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  part(base, "Cloth", g.scale(1.02, 1.14, 1.02), s.cloth, {
    step: 0,
    at: [0, plinth, 0],
  });
  return base;
}

export function buildModel(scene: T.Scene, light?: Uint8Array | null) {
  const s = workshop();
  const root = group(scene, "The Observatory");
  const room = group(root, "Collection");
  const { width, depth, height } = board;
  const platform = group(room, "Maple platform");
  part(platform, "Slab", block(width, height, depth, 0.014, 0.16), s.floor, {
    at: [0, -height / 2, 0],
    step: 0,
  });
  part(platform, "Surface", plane(width - 0.03, depth - 0.03, 0.062), s.floor, {
    at: [0, 0.001, 0],
    step: 0,
  }).castShadow = false;
  for (const x of [-1, 1])
    part(platform, "End seam", plane(0.014, depth - 0.02, 0.1), s.seam, {
      at: [x * (width / 2 - 0.24), 0.002, 0],
      step: 0,
    }).castShadow = false;
  const divider = veneer(room, "Iris bay", s.veneer, [
    [-5.05, 1.25, 1.36],
    [-5.05, 0.55, 1.86],
    [-5.0, -0.3, 2.24],
    [-4.78, -1.2, 2.4],
    [-4.25, -2.0, 2.37],
    [-3.5, -2.36, 2.22],
    [-2.85, -2.2, 2.06],
    [-2.42, -1.6, 1.92],
    [-2.15, -0.8, 1.78],
    [-1.95, -0.1, 1.69],
    [-1.8, 0.45, 1.64],
    [-1.62, 1.08, 1.61],
  ]);
  const wall = veneer(room, "Bentwood gallery", s.veneer, [
    [-2.165, -0.85, 1.66],
    [-2.2, -1.2, 1.67],
    [-2.26, -1.7, 1.69],
    [-2.14, -2.25, 1.74],
    [-1.75, -2.64, 1.86],
    [-1.0, -2.78, 1.99],
    [-0.35, -2.62, 1.93],
    [0.05, -2.25, 1.8],
    [0.4, -2.05, 1.5],
    [0.85, -2.17, 1.33],
    [1.4, -2.5, 1.47],
    [2.2, -2.78, 1.69],
    [3.2, -2.78, 1.76],
    [4.1, -2.42, 1.66],
    [4.64, -1.72, 1.45],
    [4.86, -0.9, 1.24],
    [4.8, -0.1, 1.04],
    [4.6, 0.6, 0.76],
    [4.33, 1.08, 0.48],
    [3.92, 1.42, 0.22],
  ]);
  const channel = veneer(
    room,
    "Inlaid guide",
    s.inlay,
    [
      [-4.55, 2.2, 0.012],
      [-3.6, 2.5, 0.012],
      [-2.6, 2.76, 0.012],
      [-1.7, 2.74, 0.012],
      [-0.9, 2.3, 0.012],
      [-0.1, 1.72, 0.012],
      [0.8, 1.45, 0.012],
      [1.8, 1.6, 0.012],
      [2.7, 1.95, 0.012],
      [3.5, 2.1, 0.012],
      [4.4, 1.95, 0.012],
    ],
    0.1,
    1,
  );
  const iris = makeIris(root, s),
    glass = makePrism(room, s),
    cover = makeCover(room, s);
  const sweep = part(room, "Studio sweep", plane(24, 17, 0.13), ground(), {
    at: [0.6, -height - 0.002, 0],
    step: 0,
  });
  sweep.castShadow = false;
  const close = group(root, "Close stage");
  part(close, "Bench", plane(13.4, 13.4, 0.105), s.stage, {
    at: [-1.5, 0, 5],
    step: 0,
    grain: (x, y, z) => [
      x * 0.95 + z * 0.31 + 2.03,
      y,
      z * 0.95 - x * 0.31 + 3,
    ],
  }).castShadow = false;
  const closeWall = veneer(close, "Close stage return", s.stageWall, [
    [-3.4, -0.9, 1.52],
    [-2.96, -1.02, 1.5],
    [-2.55, -1.19, 1.57],
    [-2.02, -1.4, 1.84],
    [-1.67, -1.51, 2.02],
    [-0.9, -1.75, 2.4],
    [0.2, -2.1, 2.7],
  ]);

  // Attach baked light. Without it the parts fall back to an even glow.
  const baked: T.Mesh[] = [];
  root.traverse((o) => {
    if (o.userData.bake) baked.push(o as T.Mesh);
  });
  const sets = (m: T.Mesh) => (m.userData.bake === "both" ? 2 : 1);
  const bytes = baked.reduce(
    (n, m) => n + 3 * sets(m) * m.geometry.getAttribute("position").count,
    0,
  );
  if (light && light.length !== bytes) {
    console.warn("light.bin does not match model.ts. Run node bake.mjs.");
    light = null;
  }
  const data = light ?? new Uint8Array(bytes).fill(140);
  let at = 0;
  for (const m of baked) {
    const n = m.geometry.getAttribute("position").count * 3;
    const values = Array.from(
      { length: sets(m) },
      (_, i) =>
        new T.BufferAttribute(
          data.slice(at + i * n, at + (i + 1) * n),
          3,
          true,
        ),
    );
    at += n * values.length;
    m.geometry.setAttribute("bake", values[0]);
    m.geometry.setAttribute("bakeClose", values.at(-1)!);
  }
  const open = sweep.geometry.getAttribute("bake").getY(0);
  (sweep.material as T.Material).userData.open = open * open;
  return {
    root,
    room,
    close,
    board: platform,
    wall,
    divider,
    closeWall,
    channel,
    iris,
    glass,
    cover,
    baked,
  };
}
