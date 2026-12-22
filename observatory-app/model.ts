import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const pi = Math.PI;
const V = T.Vector3;
export const modelScale = 0.914,
  axisHeight = 1.36,
  hoopOffset = 0.56;
export function group(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const obj = new T.Group();
  obj.name = name;
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}
function part(
  parent: T.Object3D,
  name: string,
  geometry: T.BufferGeometry,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function block(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  r = 0.015,
) {
  return part(parent, name, new RoundedBoxGeometry(w, h, d, 3, r), m, x, y, z);
}
function canvasMap(size: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  paint(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
function workshop() {
  let seed = 305;
  const random = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  const grain = canvasMap(1024, (c) => {
    c.fillStyle = "#f6ebdf";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 4900; i++) {
      const y = random() * 1024,
        x = random() * 1250 - 300;
      c.strokeStyle = i % 2 ? "#8e4921" : "#fff";
      c.globalAlpha = 0.028 + 0.26 * random();
      c.lineWidth = random() ** 4 * 4 + 0.27;
      c.beginPath();
      const length = 30 + random() * 840;
      for (let j = 0; j < length; j += 8) {
        const u = x + j;
        c.lineTo(
          u,
          y +
            6 * Math.sin(y * 0.026 + u * 0.007) +
            12 * Math.sin(u * 0.012 + y * 0.003) +
            1.6 * Math.sin(u * 0.039 + y * 0.025) +
            random(),
        );
      }
      c.stroke();
    }
  });
  grain.wrapS = grain.wrapT = T.MirroredRepeatWrapping;
  function wood(
    color: number,
    direction: "flat" | "vertical" | "turn" | "wall" = "flat",
  ) {
    const m = new T.MeshStandardMaterial({
      color,
      roughness: 0.68,
      map: grain,
    });
    m.customProgramCacheKey = () => direction;
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 woodPos;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nwoodPos=(modelMatrix*vec4(position,1.)).xyz;",
        );
      s.fragmentShader =
        "varying vec3 woodPos;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float h=woodPos.y;
 float shade=.86+.14*smoothstep(-.03,.39,h);
 float sunBand=woodPos.x*.75-woodPos.z+woodPos.y*.7;
 float streak=sin(sunBand*2.9+sin(sunBand*3.)*.46);
 shade*=1.+.06*streak+.085*sin(sunBand*1.31+.43);
 shade+=.16*exp(-abs(sunBand+.45)*3.);
 diffuseColor.rgb*=shade;
 ${direction === "wall" ? "diffuseColor.rgb*=.88+.34*smoothstep(.05,1.8,h);" : ""}
 `,
        );
      const uv =
        direction === "flat"
          ? "vec2(position.x+position.y*.24, position.z+position.y)"
          : direction === "vertical"
            ? "vec2(position.y, position.x+position.z)"
            : direction === "wall"
              ? "vec2(uv.y,uv.x)"
              : "vec2(atan(position.y,position.x)*1.21,length(position.xy)+position.z)";
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvMapUv = " + uv + " * vec2(.37,.63);",
      );
    };
    return m;
  }
  const thread = canvasMap(256, (c) => {
    c.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 16; i++) {
      for (let k = 0; k < 2; k++) {
        c.fillStyle = i % 3 ? "#fff9ed" : "#f3e4d3";
        c.globalAlpha = 0.8;
        c.fillRect(0, 16 * i, 256, 6 + random() * 3);
        c.fillStyle = "#795938";
        c.globalAlpha = 0.42;
        c.fillRect(0, 16 * i, 256, 1.6);
        c.rotate(pi / 2);
        c.translate(0, -256);
      }
    }
  });
  thread.repeat.set(11, 11);
  const linen = new T.MeshBasicMaterial({
    map: thread,
    color: 0xffedda,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  linen.forceSinglePass = true;
  const shadow = canvasMap(128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(70,29,3,.74)");
    grad.addColorStop(0.48, "rgba(74,32,8,.46)");
    grad.addColorStop(1, "rgba(81,45,14,0)");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  function contact(
    parent: T.Object3D,
    x: number,
    z: number,
    w: number,
    d: number,
    opacity = 0.5,
    y = 0.008,
  ) {
    const mesh = part(
      parent,
      "Contact shade",
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: shadow,
        transparent: true,
        opacity,
        depthWrite: false,
      }),
      x,
      y,
      z,
    );
    mesh.rotation.x = -pi / 2;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }
  return {
    wood,
    contact,
    linen,
    maple: wood(0xf6dbba),
    end: wood(0xc68d58),
    post: wood(0xf1cfa6, "vertical"),
    rim: wood(0xf6d2a6, "turn"),
    veneer: wood(0xefd0a6, "wall"),
    orange: new T.MeshStandardMaterial({ color: 0xf26513, roughness: 0.43 }),
  };
}
type Shop = ReturnType<typeof workshop>;

// Sweep a thin section along a bent centerline. Grain follows arc length.
function veneer(
  parent: T.Object3D,
  name: string,
  shop: Shop,
  control: number[][],
  thickness = 0.064,
) {
  const curve = new T.CatmullRomCurve3(
    control.map(([x, z, h]) => new V(x, h, z)),
  );
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const count = control.length * 14;
  for (let i = 0; i <= count; i++) {
    const p = curve.getPointAt(i / count),
      v = curve.getTangentAt(i / count);
    const normal = new V(v.z, 0, -v.x)
      .normalize()
      .multiplyScalar(thickness / 2);
    for (const [side, height] of [
      [1, 0],
      [1, 1],
      [1, 1],
      [-1, 1],
      [-1, 1],
      [-1, 0],
    ]) {
      pos.push(p.x + normal.x * side, p.y * height, p.z + normal.z * side);
      uv.push((i / count) * curve.getLength(), height * p.y);
    }
    if (i < count)
      for (let a = i * 6; a < i * 6 + 6; a += 2)
        indices.push(a, a + 1, a + 6, a + 1, a + 7, a + 6);
    if (i % 4 === 0 && p.y > 0.1)
      shop.contact(parent, p.x, p.z, 0.86, 0.85, 0.34);
  }
  indices.push(0, 1, 5, 5, 1, 4);
  const k = 6 * count;
  indices.push(k, k + 5, k + 1, k + 5, k + 4, k + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  shop.veneer.side = T.DoubleSide;
  return part(parent, name, g, shop.veneer);
}
function extrude(shape: T.Shape, depth: number, bevel: number) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 32,
  });
  return g.translate(0, 0, -depth / 2 + bevel);
}
function spindle(
  parent: T.Object3D,
  name: string,
  m: T.Material,
  x: number,
  radius: number,
  length: number,
) {
  const axle = part(
    parent,
    name,
    new T.CylinderGeometry(radius, radius, length, 48),
    m,
    x,
  );
  axle.rotation.z = pi / 2;
  return axle;
}
function makeFilter(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Filter", -3.02, 0, 0.34);
  base.rotation.y = 0.96;
  base.scale.setScalar(modelScale);
  block(base, "Maple foot", s.maple, 2.91, 0.12, 0.48, 0, 0.06, 0);
  s.contact(base, 0, 0, 4.1, 1, 0.83);
  for (const sign of [-1, 1]) {
    const post = group(
      base,
      sign < 0 ? "Crank support" : "Far support",
      sign * 1.31,
      0,
      0,
    );
    const outline = new T.Shape();
    outline.moveTo(-0.224, 0);
    outline.lineTo(0.224, 0);
    outline.lineTo(0.16, axisHeight);
    outline.absarc(0, axisHeight, 0.16, 0, pi, false);
    outline.closePath();
    const support = part(
      post,
      "Round shoulder",
      extrude(outline, 0.205, 0.012),
      s.post,
    );
    support.rotation.y = pi / 2;
    s.contact(post, 0, 0, 0.65, 0.96, 0.86);
    const journal = group(post, "Bearing", 0, axisHeight, 0);
    spindle(journal, "Pivot pin", s.maple, -sign * 0.115, 0.082, 0.34);
    spindle(journal, "Collar", s.end, -sign * 0.119, 0.108, 0.04);
  }
  const swivel = group(base, "Hoop pivot", 0, axisHeight, 0);
  const screens = [];
  for (const sign of [-1, 1]) {
    const hoop = group(
      swivel,
      sign === 1 ? "Report screen" : "Omitted screen",
      0,
      0,
      sign * hoopOffset,
    );
    const ring = new T.Shape();
    ring.absarc(0, 0, 1.157, 0, 2 * pi, false);
    const hole = new T.Path();
    hole.absarc(0, 0, 1.079, 0, 2 * pi, true);
    ring.holes.push(hole);
    part(hoop, "Laminated hoop", extrude(ring, 0.115, 0.009), s.rim);
    const mesh = part(
      hoop,
      "Woven linen",
      new T.CircleGeometry(1.079, 96),
      s.linen,
    );
    mesh.castShadow = false;
    mesh.renderOrder = sign > 0 ? 2 : 1;
    screens.push(hoop);
  }
  for (const side of [-1, 1])
    block(swivel, "Crosspiece", s.maple, 0.096, 0.11, 1.14, side * 1.15, 0, 0);
  const crank = group(base, "Crank pivot", -1.505, axisHeight, 0);
  const lever = new T.Shape();
  lever.absarc(0, 0, 0.115, 0, pi, false);
  lever.lineTo(-0.081, -0.76);
  lever.absarc(0, -0.76, 0.081, pi, 2 * pi, false);
  lever.closePath();
  part(crank, "Lever", extrude(lever, 0.09, 0.01), s.post).rotation.y = pi / 2;
  spindle(crank, "Fastener", s.end, -0.052, 0.055, 0.025);
  const grip = group(crank, "Switch evidence", 0, -0.76, 0);
  spindle(grip, "Handle", s.orange, -0.091, 0.121, 0.15);
  const knob = spindle(grip, "End cap", s.orange, -0.167, 0.116, 0.012);
  crank.rotation.x = 0.46;
  return { base, swivel, crank, knob, screens };
}
function makePrism(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Prism", -0.03, 0, 0.05);
  base.rotation.y = -0.25;
  s.contact(base, 0, 0, 3.45, 3.45, 0.88);
  block(base, "Plinth", s.maple, 1.74, 0.073, 1.74, 0, 0.04, 0);
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    vertexShader: `varying vec3 n;varying vec3 local;
 void main(){local=position;n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 n;varying vec3 local;
 void main(){
 vec3 N=normalize(n);
 float a=dot(N,normalize(vec3(-1.,.28,.6)));
 float height=(local.y+1.)*.5;
 float frost=.61-.32*height+.06*a;
 float base=exp(-pow(abs(local.y+.74)*6.,2.));
 vec3 c=mix(vec3(.76,.64,.55),vec3(1.,.975,.94),clamp(frost*.77+a*.32+.21*base,0.,1.));
 c+=vec3(.04*base+.026*sin(local.y*4.));
 gl_FragColor=vec4(c,.89);
 }`,
  });
  const crystal = part(
    base,
    "Frosted pyramid",
    new T.ConeGeometry(1.16, 1.94, 4, 1, false, pi / 4).toNonIndexed(),
    glass,
    0,
    1.05,
  );
  crystal.geometry.computeVertexNormals();
  crystal.castShadow = false;
  const edge = new T.MeshBasicMaterial({
    color: 0xfff7ef,
    transparent: true,
    opacity: 0.65,
  });
  const lines = new T.LineSegments(
    new T.EdgesGeometry(crystal.geometry),
    new T.LineBasicMaterial({
      color: 0xfffdf5,
      transparent: true,
      opacity: 0.45,
    }),
  );
  crystal.add(lines);
  for (const x of [-0.82, 0.82])
    for (const z of [-0.82, 0.82]) {
      const p = new V(x, 0.085, z),
        q = new V(0, 2.02, 0);
      const ridge = part(
        base,
        "Polished facet",
        new T.TubeGeometry(new T.LineCurve3(p, q), 1, 0.009, 8, false),
        edge,
      );
      ridge.castShadow = false;
    }
  return base;
}
function makeAtlas(parent: T.Object3D, s: Shop) {
  const base = group(parent, "Atlas", 3.16, 0, -0.35);
  s.contact(base, 0, 0, 3.95, 3.64, 0.8);
  const layers = [];
  for (let i = 0; i < 10; i++) {
    const points = [];
    for (let j = 0; j < 80; j++) {
      const a = (j / 80) * 2 * pi;
      const r =
        1 +
        0.104 * Math.cos(3 * a + i * 0.19) +
        0.115 * Math.sin(4 * a - i * 0.07) +
        0.092 * Math.sin(6 * a + i * 0.26);
      points.push(
        new T.Vector2(
          Math.cos(a) * r * (1.41 - 0.104 * i),
          Math.sin(a) * r * (1.55 - 0.103 * i),
        ),
      );
    }
    const contour = new T.Shape(points);
    contour.closePath();
    const g = extrude(contour, 0.112, 0.024);
    g.rotateX(-pi / 2);
    const layer = part(
      base,
      "Contour " + (i + 1),
      g,
      i % 2 ? s.maple : s.wood(0xeac4a2),
      -0.09 + i * 0.049,
      0.056 + 0.113 * i,
      -i * 0.002,
    );
    layers.push(layer);
  }
  return { base, layers };
}

export function buildModel(scene: T.Scene) {
  const s = workshop();
  const root = group(scene, "The Observatory");
  const room = group(root, "Collection");
  const board = block(
    root,
    "Maple platform",
    s.maple,
    10.25,
    0.292,
    4.75,
    0,
    -0.146,
    0,
    0.022,
  );
  const wall = veneer(room, "Bentwood gallery", s, [
    [-4.84, 0.48, 1.37],
    [-4.69, -0.94, 1.68],
    [-4.26, -1.88, 1.81],
    [-3.58, -2.17, 1.84],
    [-2.55, -1.88, 1.88],
    [-1.87, -1.35, 1.73],
    [-0.48, -2.19, 1.86],
    [0.41, -2.07, 1.69],
    [1.12, -1.44, 1.23],
    [2.71, -2.11, 1.49],
    [3.85, -1.98, 1.53],
    [4.72, -1.4, 1.42],
    [4.96, -0.16, 1.24],
    [4.53, 1.09, 0.81],
    [3.73, 2.08, 0.26],
  ]);
  const divider = veneer(room, "Bay return", s, [
    [-1.87, -1.35, 1.73],
    [-1.54, -0.61, 1.86],
    [-1.47, 0.24, 1.77],
    [-1.38, 0.84, 1.45],
  ]);
  const channel = veneer(
    room,
    "Inlaid guide",
    s,
    [
      [-3.99, 1.5, 0.012],
      [-3.1, 1.83, 0.012],
      [-1.52, 1.22, 0.012],
      [-0.03, 1.65, 0.012],
      [1.12, 1.5, 0.012],
      [2.5, 0.87, 0.012],
      [3.95, 1.03, 0.012],
    ],
    0.066,
  );
  channel.material = s.end;
  const filter = makeFilter(root, s),
    prism = makePrism(room, s),
    atlas = makeAtlas(room, s);
  s.contact(root, 0.09, 0.11, 13.5, 6.65, 0.93, -0.289);
  // A right-hand return stays in view on the isolated instrument stage.
  const closeWall = group(root, "Close stage");
  veneer(closeWall, "Close stage return", s, [
    [-2.35, -1.16, 1.06],
    [-1.88, -1.22, 1.33],
    [-1.12, -1.17, 1.89],
    [-0.5, -1.07, 2.05],
  ]);
  return {
    root,
    room,
    board,
    wall,
    divider,
    closeWall,
    channel,
    filter,
    prism,
    atlas,
  };
}
