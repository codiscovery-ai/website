import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { brick } from "./loop";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export const wood = {
  maple: "#e9cba5",
  honey: "#d8a873",
  birch: "#efe3d0",
  sand: "#dfb98a",
  oak: "#b3804f",
  walnut: "#6f4630",
  ash: "#cbc1b1",
};
export const red = "#8a3b2f";
const ink = "#30221b";

function grain(material: T.MeshStandardMaterial, seed: number) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seed = { value: seed * 7.3 };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSolid;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSolid = position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vSolid; uniform float seed;
float hash(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
float soft(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0,1);
 return mix(mix(mix(hash(i),hash(i+e.yxx),f.x),mix(hash(i+e.xyx),hash(i+e.yyx),f.x),f.y),
 mix(mix(hash(i+e.xxy),hash(i+e.yxy),f.x),mix(hash(i+e.xyy),hash(i+1.),f.x),f.y),f.z);}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec3 g=vSolid+seed;
float bands=soft(g*vec3(.45,6.,6.)),fibre=soft(g*vec3(1.8,46.,46.));
diffuseColor.rgb*=1.06-.15*bands-.12*fibre;`,
      );
  };
  return material;
}
const paints = new Map<string, T.MeshStandardMaterial>();
let turn = 0;
export function paint(color: string) {
  const seed = Object.values(wood).includes(color) ? 1 + (turn++ % 6) : 0,
    key = color + seed;
  if (!paints.has(key)) {
    const material = new T.MeshStandardMaterial({ color, roughness: 0.62 });
    paints.set(key, seed ? grain(material, seed) : material);
  }
  return paints.get(key)!;
}
export function put(
  shape: T.BufferGeometry,
  color: string,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(shape, paint(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
export const slab = (w: number, h: number, d: number, r: number) =>
  new RoundedBoxGeometry(w, h, d, 5, r);
const pill = (r: number, length: number) =>
  new T.CapsuleGeometry(r, length, 8, 24);
function cut(outline: T.Shape, depth: number, bevel: number) {
  const shape = new T.ExtrudeGeometry(outline, {
    depth: depth - 2 * bevel,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 48,
  });
  return shape.translate(0, 0, bevel - depth / 2);
}
function rounded<P extends T.Path>(
  s: P,
  w: number,
  h: number,
  r: number,
  y = 0,
) {
  const x = w / 2 - r,
    top = y + h / 2 - r,
    low = y - h / 2 + r;
  s.absarc(x, top, r, 0, Math.PI / 2, false);
  s.absarc(-x, top, r, Math.PI / 2, Math.PI, false);
  s.absarc(-x, low, r, Math.PI, Math.PI * 1.5, false);
  s.absarc(x, low, r, Math.PI * 1.5, Math.PI * 2, false);
  s.closePath();
  return s;
}

// A line drawing inlaid in the face of a toy.
function inlay(stroke: string, color: string, width: number, size: number) {
  const canvas = document.createElement("canvas"),
    pen = canvas.getContext("2d")!;
  canvas.width = canvas.height = 512;
  pen.scale(4, 4);
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.lineCap = pen.lineJoin = "round";
  pen.stroke(new Path2D(stroke));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.Mesh(
    new T.PlaneGeometry(size, size),
    new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false }),
  );
}

const brickShape = slab(brick.w, brick.h, brick.d, 0.055),
  yes = inlay("M36 66 56 86 94 44", ink, 9, 0.4),
  no = inlay("M42 42 86 86M86 42 42 86", "#fbf3ea", 9, 0.4);
export type Kind = "open" | "real" | "false";
// A candidate. It carries no mark until its truth is shown.
export function block() {
  const mesh = put(brickShape, wood.maple),
    coats = { open: mesh.material, real: paint(wood.ash), false: paint(red) },
    marks = { real: yes.clone(), false: no.clone() };
  for (const m of Object.values(marks)) {
    m.position.z = brick.d / 2 + 0.004;
    mesh.add(m);
  }
  function show(kind: Kind) {
    mesh.material = coats[kind];
    marks.real.visible = kind === "real";
    marks.false.visible = kind === "false";
  }
  show("open");
  return Object.assign(mesh, { show });
}

const visor = new T.MeshPhysicalMaterial({
  color: ink,
  roughness: 0.34,
  clearcoat: 0.32,
  clearcoatRoughness: 0.25,
});
// The agent, turned from maple. Its head sits on a bearing and turns toward its work.
export function agent() {
  const g = new T.Group(),
    head = new T.Group();
  function turned(to: T.Group, wide: number, color: string, line: number[][]) {
    const shape = new T.LatheGeometry(
      line.map(([x, y]) => new T.Vector2(x, y)),
      96,
    );
    const mesh = put(shape.scale(wide, 1, 1), color);
    to.add(mesh);
    return mesh;
  }
  // prettier-ignore
  turned(g, 1.12, wood.walnut, [[0, 0], [0.196, 0], [0.217, 0.015], [0.217, 0.033], [0.21, 0.042], [0, 0.042]]);
  // prettier-ignore
  turned(g, 1.12, wood.sand, [[0, 0.042], [0.21, 0.042], [0.225, 0.047], [0.236, 0.058], [0.242, 0.076], [0.244, 0.1], [0.241, 0.134], [0.231, 0.177], [0.223, 0.219], [0.212, 0.26], [0.196, 0.298], [0.175, 0.331], [0.155, 0.35], [0.134, 0.36], [0.105, 0.364], [0, 0.364]]);
  turned(g, 1.12, wood.walnut, [
    [0.11, 0.36],
    [0.11, 0.42],
  ]);
  // prettier-ignore
  turned(head, 1.26, wood.maple, [[0, 0], [0.115, 0], [0.17, 0.008], [0.218, 0.023], [0.254, 0.045], [0.278, 0.07], [0.292, 0.096], [0.298, 0.118], [0.3, 0.145]]);
  turned(head, 1.26, ink, [
    [0.3, 0.145],
    [0.3, 0.355],
  ]).material = visor;
  // prettier-ignore
  turned(head, 1.26, wood.maple, [[0.3, 0.355], [0.298, 0.382], [0.291, 0.411], [0.277, 0.439], [0.256, 0.464], [0.228, 0.486], [0.191, 0.504], [0.146, 0.517], [0.095, 0.525], [0.045, 0.529], [0, 0.53]]);
  // The eyes are inlays that follow the curve of the visor.
  for (const side of [-0.278, 0.278]) {
    const eye = new T.CapsuleGeometry(0.0255, 0.052, 12, 32),
      at = eye.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const turn = side + at.getX(i) / 0.378,
        out = 0.3005 + Math.max(0, at.getZ(i)) * 0.06;
      at.setXYZ(
        i,
        1.26 * out * Math.sin(turn),
        0.25 + at.getY(i),
        out * Math.cos(turn),
      );
    }
    eye.computeVertexNormals();
    head.add(put(eye, wood.birch));
  }
  head.position.y = 0.42;
  g.add(head);
  return Object.assign(g, { head });
}

export const tray = (w: number, d = 1.2, color = wood.birch) =>
  put(slab(w, 0.14, d, 0.05), color, 0, 0.07);
export const dowel = (length: number, r = 0.05, color = ink) =>
  put(pill(r, length).rotateZ(Math.PI / 2), color);

// Half of a data table: rows and columns ruled on a board.
export function board(color: string) {
  const g = new T.Group(),
    rule = color === wood.walnut ? "#c9a07c" : "#9a6a44";
  g.add(put(slab(2.7, 1.2, 0.24, 0.05), color, 0, 0.6));
  for (const y of [0.3, 0.6, 0.9])
    g.add(put(new T.BoxGeometry(2.4, 0.018, 0.01), rule, 0, y, 0.12));
  for (const x of [-0.6, 0, 0.6])
    g.add(put(new T.BoxGeometry(0.018, 0.94, 0.01), rule, x, 0.6, 0.12));
  return g;
}
export function lens() {
  const g = new T.Group(),
    handle = put(pill(0.075, 0.75), wood.honey, 0, -1.02),
    glass = new T.Mesh(
      new T.CircleGeometry(0.5, 64),
      new T.MeshStandardMaterial({
        color: "#fff",
        transparent: true,
        opacity: 0.28,
        roughness: 0.1,
      }),
    );
  g.add(
    glass,
    handle,
    put(new T.TorusGeometry(0.52, 0.06, 20, 80), wood.walnut),
  );
  g.rotation.z = 0.6;
  return g;
}
// The audit: candidates pass through it, behind the holdout.
export function gate() {
  const g = new T.Group(),
    shape = rounded(new T.Shape(), 3.5, 3.6, 0.22, 1.8),
    door = new T.Path();
  door.moveTo(-1.05, 0.14);
  door.lineTo(-1.05, 0.5);
  door.absarc(0, 0.5, 1.05, Math.PI, 0, true);
  door.lineTo(1.05, 0.14);
  door.closePath();
  shape.holes.push(door);
  for (const z of [-0.72, 0.72]) {
    const wall = put(cut(shape, 0.24, 0.04), wood.maple, 0, 0, z);
    g.add(wall);
  }
  g.add(put(slab(3.3, 0.22, 1.5, 0.04), wood.maple, 0, 3.4));
  return g;
}
// Holds the candidate list, open at the top.
export function rack(w: number, h: number) {
  const g = new T.Group();
  g.add(put(slab(w + 0.32, 0.14, 1.06, 0.04), wood.walnut, 0, 0.07));
  for (const side of [-1, 1])
    g.add(
      put(
        slab(0.16, h + 0.14, 1.06, 0.04),
        wood.walnut,
        side * (w / 2 + 0.08),
        h / 2 + 0.07,
      ),
    );
  return g;
}
const glyphs = {
  synthetic: "M30 30H78V78H30ZM50 50H98V98H50Z",
  galaxies:
    "M64 57A7 7 0 1 1 63.9 57M75 45C95 48 101 72 88 87C78 98 60 101 46 95M53 83C33 80 27 56 40 41C50 30 68 27 82 33",
  health: "M20 66H43L52 44 64 92 76 30 85 66H108",
  materials:
    "M64 24 98.600 44V84L64 104 29.400 84V44ZM64 64V104M64 64 98.600 44M64 64 29.400 44",
  fly: "M64 82V66L44 47M64 66 86 42M64 82A9 9 0 1 1 63.900 82M38 32A9 9 0 1 1 37.900 32M92 27A9 9 0 1 1 91.900 27",
};
export function token(name: keyof typeof glyphs) {
  const g = new T.Group(),
    outline = new T.Shape();
  outline.absarc(0, 0, 0.94, 0, Math.PI * 2, false);
  const glyph = inlay(glyphs[name], ink, 3.2, 1.55);
  glyph.position.z = 0.156;
  g.add(put(cut(outline, 0.3, 0.06), wood.maple), glyph);
  return g;
}

function light(scene: T.Scene, renderer: T.WebGLRenderer) {
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  const sun = new T.DirectionalLight("#fff3e2", 1.9);
  sun.position.set(-4, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, {
    left: -17,
    right: 17,
    top: 13,
    bottom: -13,
    near: 1,
    far: 50,
  });
  sun.shadow.radius = 9;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  return sun;
}

// Where the camera looks: the center, the least height and width it sees, and how far down the floor sits.
export type View = { x: number; h: number; w?: number; floor?: number };
// A live scene that only runs while it is on screen.
export function stage(
  host: HTMLElement,
  tick: (dt: number, t: number) => View,
  lift = 0.2,
) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true }),
    scene = new T.Scene(),
    camera = new T.OrthographicCamera(),
    pointer = new T.Vector2(9, 9),
    labels: { el: HTMLElement; at: T.Vector3 }[] = [],
    spot = new T.Vector3(),
    floor = new T.Mesh(
      new T.PlaneGeometry(90, 60),
      new T.ShadowMaterial({ color: "#6b4a34", opacity: 0.16 }),
    );
  let width = 1,
    height = 1,
    last = 0,
    t = 0,
    on = false;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.prepend(renderer.domElement);
  const sun = light(scene, renderer);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  function draw(dt: number) {
    t += dt;
    const { x, h: least, w: wide = 0, floor: low = 0.8 } = tick(dt, t),
      h = Math.max(least, (wide * height) / width),
      w = (h * width) / height,
      y = (low - 0.5) * h;
    Object.assign(camera, {
      left: -w / 2,
      right: w / 2,
      top: h / 2,
      bottom: -h / 2,
      near: 0.1,
      far: 90,
    });
    camera.position.set(x, y + Math.sin(lift) * 40, Math.cos(lift) * 40);
    camera.lookAt(x, y, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sun.position.x = x - 4;
    sun.target.position.x = x;
    for (const { el, at } of labels) {
      spot.copy(at).project(camera);
      el.style.translate = `${((spot.x + 1) / 2) * width}px ${((1 - spot.y) / 2) * height}px`;
    }
    renderer.render(scene, camera);
  }
  function loop(now: number) {
    if (!on) return;
    draw(Math.min(0.04, (now - last) / 1000));
    last = now;
    requestAnimationFrame(loop);
  }
  new ResizeObserver(() => {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setSize(width, height, false);
    draw(0);
  }).observe(host);
  new IntersectionObserver(([e]) => {
    const start = e.isIntersecting && !on;
    on = e.isIntersecting;
    if (!start) return;
    last = performance.now();
    requestAnimationFrame(loop);
  }).observe(host);
  host.addEventListener("pointermove", (e) => {
    const box = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      1 - ((e.clientY - box.top) / box.height) * 2,
    );
  });
  host.addEventListener("pointerleave", () => pointer.set(9, 9));
  return {
    scene,
    floor,
    pointer,
    label(html: string, x = 0, y = 0, z = 0, kind = "") {
      const el = document.createElement("p");
      el.className = "label " + kind;
      el.innerHTML = html;
      host.append(el);
      const at = new T.Vector3(x, y, z);
      labels.push({ el, at });
      return { el, at };
    },
  };
}
