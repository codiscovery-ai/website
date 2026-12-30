import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildModel, prism, shared, sunDirection } from "./model";
import { sunlight } from "./light";
import packed from "./light.bin?inline";

const light = Uint8Array.from(atob(packed.split(",")[1]), (c) =>
  c.charCodeAt(0),
);

const frame = { width: 1122, height: 700 };
const views = [
  {
    azimuth: 0.2928,
    elevation: 0.1698,
    distance: 35.06,
    target: [0, 1.557, 0],
    focal: 3330,
    shift: [17.7, 1.5],
  },
  {
    azimuth: 0.3121,
    elevation: 0.1307,
    distance: 16.09,
    target: [-2.838, 1.02, 1.441],
    focal: 3400,
    shift: [189, 10],
  },
  {
    azimuth: -0.38,
    elevation: 0.8,
    distance: 17,
    target: [-2.85, 1.08, 1.44],
    focal: 6300,
    shift: [189, 0],
  },
  {
    azimuth: -0.25,
    elevation: 1.18,
    distance: 18,
    target: [-2.85, 1.08, 1.44],
    focal: 4500,
    shift: [189, 8],
  },
  {
    azimuth: -0.25,
    elevation: 0.84,
    distance: 18,
    target: [-3.24, 0.05, 2.97],
    focal: 3480,
    shift: [189, -34],
  },
  {
    azimuth: -0.25,
    elevation: 0.84,
    distance: 18,
    target: [-3.15, 0.05, 2.65],
    focal: 2800,
    shift: [189, 10],
  },
  {
    azimuth: -0.25,
    elevation: 0.84,
    distance: 24,
    target: [-3.37, 0.05, 3.45],
    focal: 4050,
    shift: [189, 88],
  },
];
const upright: Record<number, Partial<(typeof views)[number]>> = {
  2: { focal: 5550, shift: [189, 45] },
  4: { shift: [189, 70] },
  5: { target: [-3.24, 0.05, 2.97], focal: 3480, shift: [189, 70] },
  6: {
    elevation: 0.95,
    focal: 3700,
    target: [-3.69, 0.05, 4.73],
    shift: [189, -365],
  },
};
const settled = 40;

const fullscreen =
  "varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}";
function createStudio() {
  const renderer = new T.WebGLRenderer({
    alpha: false,
    antialias: false,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.autoClear = false;
  renderer.info.autoReset = true;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(12, frame.width / frame.height, 4, 120);
  const model = buildModel(scene, light);
  const key = new T.DirectionalLight(new T.Color(...sunlight), 1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 1.6;
  // The lamp. It is always present, so switching it on never
  // has to rebuild the materials.
  const lamp = new T.SpotLight(0xffffff, 0, 0, 0.5, 1, 0);
  lamp.castShadow = true;
  lamp.shadow.autoUpdate = false;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.2;
  lamp.shadow.camera.far = 6;
  lamp.shadow.normalBias = 0.01;
  lamp.shadow.radius = 3;
  scene.add(key, key.target, lamp, lamp.target);

  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: {
        day: shared.day,
      },
      vertexShader: fullscreen,
      fragmentShader: `
 varying vec2 p;
 uniform float day;
 void main(){
 vec3 c=pow(mix(vec3(.988,.984,.976),vec3(.962,.953,.94),smoothstep(.2,1.5,p.x+p.y*.5)),vec3(2.2));
 // Undo the soft shoulder in develop, which would turn white to grey.
 c=mix(c,.72-.28*log(1.-(c-.72)/.28),step(.72,c));
 gl_FragColor=vec4(c*day*mix(vec3(.72,.55,.43),vec3(1.),day),1.);
 }`,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  scene.add(backdrop);

  // Each still view averages many frames with a jittered lens and sun. That
  // gives penumbrae that widen with distance, and clean edges, at no cost in motion.
  const options = { type: T.HalfFloatType, depthBuffer: true };
  const single = new T.WebGLRenderTarget(4, 4, { ...options, samples: 4 });
  const sums = [0, 1].map(
    () => new T.WebGLRenderTarget(4, 4, { ...options, depthBuffer: false }),
  );
  const quick = new T.WebGLRenderTarget(4, 4, { ...options, samples: 4 }),
    // The room as it stood when the flight began.
    sheet = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
  let quality = 1,
    beat = 12,
    moved = 0;
  function pace(ms: number) {
    if (ms > 250) return;
    beat += 0.08 * (ms - beat);
    if (beat > 25 && quality > 0.5) {
      quality -= 0.125;
      beat = 16;
    }
  }
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const average = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      next: { value: null },
      sum: { value: null },
      weight: { value: 1 },
    },
    vertexShader: fullscreen,
    fragmentShader:
      "varying vec2 p;uniform sampler2D next,sum;uniform float weight;void main(){gl_FragColor=mix(texture2D(sum,p),texture2D(next,p),weight);}",
  });
  const develop = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      sum: { value: null },
      sheet: { value: null as T.Texture | null },
      place: { value: new T.Vector3(0, 0, 1) },
      cover: { value: 0 },
    },
    vertexShader: fullscreen,
    fragmentShader: `
 varying vec2 p;
 uniform sampler2D sum,sheet;
 uniform vec3 place;
 uniform float cover;
 void main(){
 // Restore the edge contrast that averaging takes away.
 vec2 e=1./vec2(textureSize(sum,0));
 vec3 c=texture2D(sum,p).rgb;
 vec3 near=(texture2D(sum,p+vec2(e.x,0.)).rgb+texture2D(sum,p-vec2(e.x,0.)).rgb+texture2D(sum,p+vec2(0.,e.y)).rgb+texture2D(sum,p-vec2(0.,e.y)).rgb)*.25;
 c=max(c+.55*(c-near),0.);
 c=mix(c,.72+.28*(1.-exp(-(c-.72)/.28)),step(.72,c));
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 if(cover>0.)c=mix(c,texture2D(sheet,place.xy+p*place.z).rgb,cover);
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 gl_FragColor=vec4(c+(grain-.5)*.012,1.);
 }`,
  });
  function pass(material: T.Material, to: T.WebGLRenderTarget | null) {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(quad, flat);
  }

  const target = new T.Vector3(),
    shift = new T.Vector2(),
    size = new T.Vector2();
  // Where the reference frame sits inside the canvas, in CSS pixels. The canvas
  // fills the window and the scene simply continues past the frame.
  let box: { x: number; y: number; width: number } | null = null;
  function lens(jx = 0, jy = 0) {
    renderer.getSize(size);
    const { x: W, y: H } = size,
      { x, y, width } = box ?? { x: 0, y: 0, width: W },
      height = box ? (width * frame.height) / frame.width : H;
    if (box) camera.setViewOffset(width, height, -x, -y, W, H);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const m = camera.projectionMatrix.elements;
    m[8] -= ((2 * shift.x) / frame.width) * (width / W) + jx;
    m[9] += ((2 * shift.y) / frame.height) * (height / H) + jy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  const across = new T.Vector3(0, 1, 0).cross(sunDirection).normalize(),
    above = sunDirection.clone().cross(across);
  let shade = 0,
    near = false;
  function aim(i: number, near = false) {
    key.intensity = shared.day.value;
    const r = i ? 0.013 * Math.sqrt((i + 0.5) / settled) : 0,
      a = i * 2.39996;
    key.target.position.set(
      near ? -2.4 - 1.03 * shade : 0.1,
      0.4,
      near ? 0.9 + 1.62 * shade : 0,
    );
    key.position
      .copy(sunDirection)
      .addScaledVector(across, r * Math.cos(a))
      .addScaledVector(above, r * Math.sin(a))
      .multiplyScalar(14)
      .add(key.target.position);
    const reach = near ? 3.1 + 1.1 * shade : 6.1;
    if (key.shadow.camera.right !== reach) {
      Object.assign(key.shadow.camera, {
        left: -reach,
        right: reach,
        top: near ? reach : 4.6,
        bottom: near ? -reach : -4.6,
        near: 4,
        far: 24,
      });
      key.shadow.camera.updateProjectionMatrix();
    }
  }
  function look() {
    const { base, body } = model.glass,
      cube = () => new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType }),
      eye = new T.CubeCamera(0.05, 60, cube());
    body.getWorldPosition(eye.position);
    eye.position.y += prism.side / Math.sqrt(12); // the middle of its triangle
    scene.add(eye);
    aim(0);
    body.visible = backdrop.visible = model.close.visible = false;
    model.room.visible = true;
    shared.spread.value = 0;
    scene.background = new T.Color(0.95, 0.93, 0.9);
    eye.update(renderer, scene);
    body.material.uniforms.room.value = eye.renderTarget.texture;
    scene.overrideMaterial = new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader:
        "varying vec3 p;void main(){vec4 v=modelViewMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*v;}",
      fragmentShader:
        "varying vec3 p;void main(){gl_FragColor=vec4(length(p));}",
    });
    scene.background = new T.Color(30, 30, 30);
    eye.renderTarget = cube();
    eye.update(renderer, scene);
    body.material.uniforms.far.value = eye.renderTarget.texture;
    scene.overrideMaterial = scene.background = null;
    shared.spread.value = 1;
    body.visible = backdrop.visible = true;
    eye.removeFromParent();
  }
  function pose(at: number, tall = false) {
    const leg = Math.min(views.length - 2, Math.floor(at)),
      t = at - leg,
      view = (i: number) => (tall ? { ...views[i], ...upright[i] } : views[i]),
      a = view(leg),
      b = view(leg + 1),
      mix = (p: number, q: number) => p + (q - p) * t;
    const theta = mix(a.azimuth, b.azimuth),
      el = mix(a.elevation, b.elevation);
    const scale = Math.exp(
      mix(Math.log(a.focal / a.distance), Math.log(b.focal / b.distance)),
    );
    const distance = mix(a.distance, b.distance);
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(frame.height / 2 / (scale * distance)),
    );
    camera.aspect = frame.width / frame.height;
    camera.zoom = 1;
    target.fromArray(a.target).lerp(new T.Vector3().fromArray(b.target), t);
    shift.fromArray(a.shift).lerp(new T.Vector2().fromArray(b.shift), t);
    camera.position
      .set(
        Math.sin(theta) * Math.cos(el),
        Math.sin(el),
        Math.cos(theta) * Math.cos(el),
      )
      .multiplyScalar(distance)
      .add(target);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    lens();
    camera.updateMatrixWorld();
    const mixView = T.MathUtils.smoothstep(at, 0.1, 0.75);
    shared.dissolve.value = mixView;
    near = at > 0;
    shade = T.MathUtils.smoothstep(at, 3, 5);
    if (!at && !model.glass.body.material.uniforms.room.value) look();
  }
  let count = 0,
    timer = 0;
  // The room, or the bench that stands behind the iris close up.
  function shoot(to: T.WebGLRenderTarget, i: number, close: boolean) {
    model.room.visible = !close;
    model.close.visible = close;
    aim(i, close);
    renderer.setRenderTarget(to);
    renderer.clear();
    renderer.render(scene, camera);
  }
  function sampleFrame(still = true) {
    renderer.getDrawingBufferSize(size);
    if (single.width !== size.x || single.height !== size.y) {
      for (const t of [single, ...sums]) t.setSize(size.x, size.y);
      count = 0;
    }
    const i = count,
      { x: w, y: h } = size;
    shared.seed.value = i;
    lamp.shadow.needsUpdate = !i && lamp.intensity > 0.01;
    lens(
      i ? (((i * 0.7549) % 1) - 0.5) * (2 / w) : 0,
      i ? (((i * 0.5698) % 1) - 0.5) * (2 / h) : 0,
    );
    const small = !i && !still && quality < 1,
      shot = small ? quick : single;
    if (small) quick.setSize(Math.round(w * quality), Math.round(h * quality));
    shoot(shot, i, near);
    if (small) {
      develop.uniforms.sum.value = quick.texture;
      pass(develop, null);
      return;
    }
    const [from, to] = i % 2 ? sums : [sums[1], sums[0]];
    average.uniforms.next.value = single.texture;
    average.uniforms.sum.value = from.texture;
    average.uniforms.weight.value = 1 / (i + 1);
    pass(average, to);
    develop.uniforms.sum.value = to.texture;
    pass(develop, null);
    lens();
    count++;
  }
  function refine() {
    if (count >= settled || document.hidden || !renderer.domElement.isConnected)
      return;
    if (performance.now() - moved > 70) sampleFrame();
    timer = requestAnimationFrame(refine);
  }
  function render() {
    cancelAnimationFrame(timer);
    count = 0;
    moved = performance.now();
    sampleFrame(false);
    timer = requestAnimationFrame(refine);
  }
  // Where the iris stands on the screen, and how large.
  function spot() {
    camera.updateMatrixWorld();
    const at = model.iris.hoop.getWorldPosition(new T.Vector3()),
      top = at.clone().add(camera.up).project(camera);
    at.project(camera);
    return { x: (at.x + 1) / 2, y: (at.y + 1) / 2, size: top.y - at.y };
  }
  // Keep a picture of the room. The flight enlarges it over the close view and
  // fades it, so only the iris is drawn while the camera moves.
  let left = { x: 0, y: 0, size: 1 };
  function hold() {
    renderer.getDrawingBufferSize(size);
    sheet.setSize(size.x, size.y);
    develop.uniforms.sheet.value = null;
    pass(develop, sheet);
    develop.uniforms.sheet.value = sheet.texture;
    left = spot();
  }
  function cover(amount: number) {
    const now = spot(),
      z = left.size / now.size;
    develop.uniforms.cover.value = amount;
    develop.uniforms.place.value.set(left.x - now.x * z, left.y - now.y * z, z);
  }
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refine();
  });
  function settle() {
    render();
    cancelAnimationFrame(timer);
    while (count < settled) sampleFrame();
  }
  function fit(
    host: HTMLElement,
    inner?: { left: number; top: number; width: number } | null,
  ) {
    renderer.getSize(size);
    // A canvas that is too tall stays so, because resizing it stalls the flight.
    const W = Math.max(1, host.clientWidth),
      H = Math.max(1, host.clientHeight, inner && size.x === W ? size.y : 0);
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(8.3e6 / (W * H)));
    if (size.x !== W || size.y !== H || renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(W, H);
    }
    const outer = host.getBoundingClientRect();
    box = inner
      ? {
          x: inner.left - outer.left,
          y: inner.top - outer.top,
          width: inner.width,
        }
      : null;
    lens();
  }
  return {
    renderer,
    model,
    lamp,
    camera,
    scene,
    pose,
    target,
    shift,
    lens,
    render,
    hold,
    cover,
    pace,
    settle,
    fit,
  };
}
let current: ReturnType<typeof createStudio> | undefined;
export function studio() {
  if (!current || current.renderer.getContext().isContextLost())
    current = createStudio();
  return current;
}
// Draw the iris once, unseen, so that nothing is left to load on the way to it.
export function warm() {
  const s = studio();
  s.pose(1);
  s.render();
  return s;
}
export function showRoom(
  host: HTMLElement,
  stage: HTMLElement,
  onFail: () => void,
) {
  const s = warm(),
    canvas = s.renderer.domElement;
  host.append(canvas);
  s.pose(0);
  shared.iris.value = 0.976 * 0.45;
  canvas.addEventListener("webglcontextlost", onFail);
  const control = new OrbitControls(s.camera, canvas);
  control.enabled = false;
  control.enablePan = false;
  canvas.style.touchAction = "auto";
  control.target.copy(s.target);
  control.minPolarAngle = 0.13;
  control.maxPolarAngle = Math.PI * 0.49;
  control.minDistance = 12;
  control.maxDistance = 90;
  const turned = () => s.render();
  control.addEventListener("change", turned);
  function keyboard(e: KeyboardEvent) {
    if (
      document.querySelector("dialog[open]") ||
      !control.enabled ||
      ![
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "+",
        "-",
        "=",
      ].includes(e.key)
    )
      return;
    e.preventDefault();
    const offset = s.camera.position.clone().sub(control.target);
    const angles = new T.Spherical().setFromVector3(offset);
    if (e.key === "ArrowLeft") angles.theta -= 0.15;
    if (e.key === "ArrowRight") angles.theta += 0.15;
    if (e.key === "ArrowUp") angles.phi -= 0.12;
    if (e.key === "ArrowDown") angles.phi += 0.12;
    if (e.key.length === 1)
      angles.radius = T.MathUtils.clamp(
        angles.radius * (e.key === "-" ? 1.1 : 0.9),
        control.minDistance,
        control.maxDistance,
      );
    s.camera.position.copy(control.target).add(offset.setFromSpherical(angles));
    control.update();
    s.render();
  }
  window.addEventListener("keydown", keyboard);
  function resize() {
    if (control.enabled) {
      s.camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
    }
    s.fit(host, control.enabled ? null : stage.getBoundingClientRect());
    s.render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  s.hold();
  let raf = 0;
  return {
    orbit(on: boolean) {
      control.enabled = on;
      canvas.style.touchAction = on ? "none" : "auto";
      if (!on) {
        s.pose(0);
        resize();
      } else {
        s.shift.set(0, 0);
        control.target.set(0, 0.6, 0);
        const aspect = host.clientWidth / Math.max(1, host.clientHeight);
        s.camera.position
          .set(0.46, 0.42, 0.78)
          .normalize()
          .multiplyScalar(40 * Math.max(1, 1.6 / aspect))
          .add(control.target);
        resize();
        control.update();
      }
      s.render();
    },
    zoom(ms: number, arrive: () => void) {
      control.enabled = false;
      const from = stage.getBoundingClientRect().toJSON(),
        top = host.getBoundingClientRect().top;
      s.hold();
      stage.classList.add("arrived");
      const to = stage.getBoundingClientRect().toJSON();
      let start = 0,
        last = 0;
      function flight(time: number) {
        start ||= time - 16;
        const u = Math.min(1, (time - start) / ms),
          t = 1 - (1 - u) ** 3 * (1 + 3 * u), // leaves quickly and lands gently
          mix = (key: string) => from[key] + (to[key] - from[key]) * t;
        s.pose(t);
        s.fit(host, {
          left: mix("left"),
          top: mix("top") - top * t,
          width: mix("width"),
        });
        s.cover(1 - shared.dissolve.value);
        s.pace(time - last);
        last = time;
        s.render();
        if (u < 1) raf = requestAnimationFrame(flight);
        else arrive();
      }
      raf = requestAnimationFrame(flight);
      return () => cancelAnimationFrame(raf);
    },
    dispose() {
      window.removeEventListener("keydown", keyboard);
      cancelAnimationFrame(raf);
      s.cover(0);
      observer.disconnect();
      control.removeEventListener("change", turned);
      control.dispose();
      canvas.removeEventListener("webglcontextlost", onFail);
      canvas.remove();
    },
  };
}
