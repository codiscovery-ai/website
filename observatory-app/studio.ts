import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildModel, axisHeight, modelScale } from "./model";

function createStudio() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5.61, 5.61, 3.5, -3.5, 0.1, 90);
  const model = buildModel(scene);
  const sky = new T.HemisphereLight(0xfff5ee, 0xffdec7, 2.09);
  const key = new T.DirectionalLight(0xffefe3, 2.46);
  key.position.set(-8, 8, 1.5);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 0.1,
    far: 30,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.00014;
  key.shadow.radius = 3.5;
  const rim = new T.DirectionalLight(0xfff4ef, 0.79);
  rim.position.set(-2, 3, -5);
  scene.add(sky, key, rim);
  const floor = new T.Mesh(
    new T.PlaneGeometry(100, 100),
    new T.ShadowMaterial({ opacity: 0.23, color: 0x583116 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.295;
  floor.receiveShadow = true;
  scene.add(floor);
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      vertexShader:
        "varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,1.,1.);}",
      fragmentShader: `
 varying vec2 p;
 void main(){
 float h=p.y+p.x*.55;
 float sun=(1.-smoothstep(.48,.74,h))*.15;
 sun+=.074*exp(-pow(abs(h-.65)*48.,2.))+.055*exp(-pow(abs(h-.55)*36.,2.));
 float noise=fract(sin(dot(p,vec2(123.61,419.23)))*43151.07);
 vec3 linen=mix(vec3(.88,.80,.735),vec3(.61,.557,.51),h*.63);
 gl_FragColor=vec4(linen+sun+(noise-.5)*.015,1.);
 }`,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  scene.add(backdrop);
  const target = new T.Vector3();
  const right = new T.Vector3(),
    up = new T.Vector3();
  function pose(t: number) {
    const theta = 0.24 + 0.06 * t,
      el = 0.28 - 0.105 * t;
    const normal = new T.Vector3(
      Math.sin(theta) * Math.cos(el),
      Math.sin(el),
      Math.cos(theta) * Math.cos(el),
    );
    right.set(Math.cos(theta), 0, -Math.sin(theta));
    up.crossVectors(normal, right);
    camera.top = 3.5;
    camera.bottom = -3.5;
    camera.zoom = 1 + t * (2.22 / modelScale - 1);
    camera.updateProjectionMatrix();
    target.set(0, 0, 0).lerp(model.filter.base.position, t);
    target.y = axisHeight * modelScale * t;
    target.addScaledVector(right, (-1.24 * t) / camera.zoom);
    target.addScaledVector(up, (1.43 - 1.84 * t) / camera.zoom);
    camera.position.copy(target).addScaledVector(normal, 27);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    // The wall and adjacent bays lower out of the viewing path.
    const retreat = T.MathUtils.smoothstep(t, 0.28, 0.84);
    model.room.position.y = -2.45 * retreat;
    model.room.visible = retreat < 1;
    model.closeWall.position.y =
      -2.2 * (1 - T.MathUtils.smoothstep(t, 0.66, 1));
    model.closeWall.visible = t > 0.66;
    model.board.scale.x = 1 + Math.max(0, t - 0.65) * 1.65;
    model.board.position.z = Math.max(0, t - 0.72) * 4.28;

    model.filter.swivel.rotation.x = 0;
    model.filter.crank.rotation.x = 0.31;
  }
  function render() {
    renderer.render(scene, camera);
  }
  function fit(host: HTMLElement) {
    renderer.setPixelRatio(
      Math.min(1.5, devicePixelRatio, 2000 / Math.max(1, host.clientWidth)),
    );
    renderer.setSize(host.clientWidth, host.clientHeight, false);
  }
  return { renderer, model, camera, scene, pose, target, render, fit };
}
let shared: ReturnType<typeof createStudio> | undefined;
export function studio() {
  if (!shared || shared.renderer.getContext().isContextLost())
    shared = createStudio();
  return shared;
}
export function showRoom(host: HTMLElement, onFail: () => void) {
  const s = studio(),
    canvas = s.renderer.domElement;
  host.append(canvas);
  s.pose(0);
  canvas.addEventListener("webglcontextlost", onFail);
  const control = new OrbitControls(s.camera, canvas);
  control.enabled = false;
  control.enablePan = false;
  canvas.style.touchAction = "auto";
  control.target.copy(s.target);
  control.minPolarAngle = 0.13;
  control.maxPolarAngle = Math.PI * 0.49;
  control.minZoom = 0.52;
  control.maxZoom = 2;
  control.addEventListener("change", s.render);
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
      s.camera.zoom = T.MathUtils.clamp(
        s.camera.zoom * (e.key === "-" ? 0.9 : 1.1),
        0.52,
        2,
      );
    s.camera.position.copy(control.target).add(offset.setFromSpherical(angles));
    s.camera.updateProjectionMatrix();
    control.update();
    s.render();
  }
  window.addEventListener("keydown", keyboard);
  function resize() {
    if (control.enabled) {
      const half = (5.61 * host.clientHeight) / Math.max(1, host.clientWidth);
      s.camera.top = half;
      s.camera.bottom = -half;
      s.camera.updateProjectionMatrix();
    }
    s.fit(host);
    s.render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  s.fit(host);
  s.render();
  let raf = 0;
  return {
    orbit(on: boolean) {
      control.enabled = on;
      canvas.style.touchAction = on ? "none" : "auto";
      if (!on) s.pose(0);
      else {
        s.camera.zoom = Math.min(
          0.84,
          (1.18 * host.clientHeight) / host.clientWidth,
        );
        control.target.set(0, 0.8, 0);
        s.camera.position.set(13, 14, 21);
        resize();
        control.update();
      }
      s.render();
    },
    zoom() {
      control.enabled = false;
      const start = performance.now();
      function flight(time: number) {
        const t = Math.max(0, Math.min(1, (time - start) / 650));
        s.pose(t * t * (3 - 2 * t));
        s.render();
        if (t < 1) raf = requestAnimationFrame(flight);
      }
      raf = requestAnimationFrame(flight);
    },
    dispose() {
      window.removeEventListener("keydown", keyboard);
      cancelAnimationFrame(raf);
      observer.disconnect();
      control.removeEventListener("change", s.render);
      control.dispose();
      canvas.removeEventListener("webglcontextlost", onFail);
      canvas.remove();
    },
  };
}
