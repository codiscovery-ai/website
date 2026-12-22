import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Frame } from "./layout";

export function mount(
  host: HTMLElement,
  pick: (id: number) => void,
  fail: () => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", fail);
  host.append(canvas);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-5.63, 5.63, 2.385, -2.385, 0.1, 60);
  camera.position.set(0, 11, 16);
  camera.lookAt(0, 0.71, 0);
  const gen = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment(),
    env = gen.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.49;
  room.dispose();
  gen.dispose();
  const daylight = new T.DirectionalLight(0xffefda, 1.85);
  daylight.position.set(-5, 8, 4);
  scene.add(daylight);
  const metal = new T.MeshStandardMaterial({
    color: 0xe3ac60,
    metalness: 0.94,
    roughness: 0.24,
  });
  const texture = document.createElement("canvas");
  texture.width = texture.height = 512;
  const ctx = texture.getContext("2d")!;
  ctx.fillStyle = "#e4b477";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    ctx.strokeStyle = i % 2 ? "#ffeed119" : "#6b341110";
    ctx.beginPath();
    const y = Math.random() * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      170,
      y + 8 * Math.sin(y),
      360,
      y - 5,
      512,
      y + Math.random() * 6,
    );
    ctx.stroke();
  }
  const grain = new T.CanvasTexture(texture);
  grain.colorSpace = T.SRGBColorSpace;
  const wood = new T.MeshStandardMaterial({ map: grain, roughness: 0.58 });
  const dark = new T.MeshStandardMaterial({ color: 0x926138 });
  const red = new T.MeshStandardMaterial({ color: 0xcd3710 });
  function part(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  for (const x of [-3.32, 3.32]) {
    part(new RoundedBoxGeometry(3.19, 0.46, 4.91, 5, 0.19), wood, x, -0.2);
    part(new RoundedBoxGeometry(2.99, 0.14, 4.68, 4, 0.07), metal, x, 0);
    part(new RoundedBoxGeometry(2.89, 0.14, 4.57, 4, 0.07), dark, x, 0.018);
  }
  for (const [r, y, h, m] of [
    [1.89, -0.26, 0.37, wood],
    [1.73, -0.04, 0.12, metal],
    [1.56, 0.12, 0.26, wood],
    [1.1, 0.27, 0.06, metal],
    [0.85, 0.33, 0.1, dark],
  ] as const)
    part(new T.CylinderGeometry(r, r, h, 96), m, 0, y);
  const center = new T.Vector3(0, 1.82, 0);
  const pivot = part(
    new T.TorusGeometry(1.45, 0.064, 16, 112),
    metal,
    0,
    center.y,
  );
  pivot.rotation.x = -0.28;
  const inner = part(
    new T.TorusGeometry(1.31, 0.051, 16, 104),
    metal,
    0,
    center.y,
  );
  inner.rotation.z = 0.45;
  for (const x of [-1.56, 1.56]) {
    part(new T.CylinderGeometry(0.05, 0.085, 1.68, 24), metal, x, 0.96);
    part(
      new T.CylinderGeometry(0.15, 0.15, 0.3, 32),
      metal,
      x,
      1.82,
    ).rotation.z = Math.PI / 2;
  }
  part(
    new T.CylinderGeometry(0.053, 0.06, 0.54),
    metal,
    0.61,
    0.31,
    1.31,
  ).rotation.x = 1;
  part(new T.SphereGeometry(0.125, 24, 16), red, 0.61, 0.45, 1.54);
  const orbMat = new T.MeshPhysicalMaterial({
    transparent: true,
    opacity: 0.75,
    roughness: 0.12,
    clearcoat: 1,
    depthWrite: false,
  });
  const orb = part(new T.SphereGeometry(0.91, 64, 48), orbMat, 0, center.y);
  const rim = part(
    new T.TorusGeometry(0.914, 0.018, 10, 100),
    new T.MeshBasicMaterial({ color: 0xfff9df }),
    0,
    center.y,
  );
  rim.quaternion.copy(camera.quaternion);
  const wire = new T.MeshBasicMaterial({ depthTest: false });
  const filament = part(
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(-0.76, -0.37, 0),
        new T.Vector3(-0.22, -0.24, 0.14),
        new T.Vector3(0.21, 0.16, 0),
        new T.Vector3(0.72, 0.41, -0.08),
      ]),
      32,
      0.023,
      8,
      false,
    ),
    wire,
    0,
    center.y,
  );
  filament.renderOrder = 3;
  wire.transparent = true;
  const point = new T.PointLight(0xff9c19, 4, 4);
  point.position.copy(center);
  scene.add(point);
  const temp = new T.Object3D(),
    color = new T.Color(),
    warm = new T.Color(0xff990b),
    cool = new T.Color(0x61ccff);
  function instances(g: T.BufferGeometry, m: T.Material) {
    const mesh = new T.InstancedMesh(g, m, 300);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }
  const balls = instances(
    new T.SphereGeometry(1, 14, 10),
    new T.MeshStandardMaterial({ roughness: 0.16, metalness: 0.28 }),
  );
  const rings = instances(
    new T.TorusGeometry(1, 0.076, 5, 16),
    new T.MeshBasicMaterial({ color: 0xfff6dc }),
  );
  const cores = instances(
    new T.CircleGeometry(0.41, 12),
    new T.MeshBasicMaterial({ depthTest: false }),
  );
  const outlines = instances(
    new T.TorusGeometry(0.41, 0.07, 4, 12),
    new T.MeshBasicMaterial({ color: 0x19120f }),
  );
  const current = Array.from({ length: 300 }, () => new T.Vector4(0, 0, 0, 0));
  let start = current.map((v) => v.clone()),
    frame: Frame,
    prior: Frame | undefined,
    raf = 0,
    elapsed = 0,
    last = 0,
    angle = 0,
    fromAngle = 0;
  const light = warm.clone(),
    fromLight = warm.clone();
  function draw() {
    const t = Math.min(1, elapsed / 850),
      ease = (v: number) => v * v * (3 - 2 * v);
    light.lerpColors(fromLight, frame.fresh ? cool : warm, ease(t));
    angle = T.MathUtils.lerp(fromAngle, frame.fresh ? -0.85 : 0.85, ease(t));
    inner.rotation.y = angle;
    cores.visible = outlines.visible = frame.truth;
    for (const { c, x, z, r, lit } of frame.points) {
      const i = c.id - 1,
        v = current[i],
        a = start[i],
        pin = c.id === frame.pin;
      const f = ease(Math.min(1, Math.max(0, t * 1.24 - (i % 17) * 0.014)));
      v.set(
        T.MathUtils.lerp(a.x, x, f),
        T.MathUtils.lerp(a.y, z, f),
        T.MathUtils.lerp(a.z, r, f),
        T.MathUtils.lerp(a.w, lit, ease(t)),
      );
      const moving = Math.abs(x - a.x) > 0.1 || Math.abs(z - a.y) > 0.1;
      temp.position.set(
        v.x,
        0.1 + v.z + (moving ? Math.sin(f * Math.PI) * 0.48 : 0),
        v.y,
      );
      temp.quaternion.copy(camera.quaternion);
      const place = (mesh: T.InstancedMesh, scale: number) => {
        temp.scale.setScalar(scale);
        temp.updateMatrix();
        mesh.setMatrixAt(i, temp.matrix);
      };
      place(balls, pin ? 0 : v.z);
      balls.setColorAt(
        i,
        color
          .set(0x665444)
          .lerp(light, v.w)
          .lerp(new T.Color(0xffffff), 0.18 * v.w),
      );
      place(rings, c.agent || pin ? v.z : 0);
      if (pin) {
        orbMat.color.copy(light);
        orbMat.opacity = 0.19 + 0.68 * v.w;
        orbMat.emissive.copy(light).multiplyScalar(0.56 * v.w);
        wire.color.copy(light).lerp(new T.Color(0xfffbda), v.w);
        rim.visible = c.agent;
        point.color.copy(light);
        point.intensity = v.w * 3.4;
        filament.rotation.z = ((c.id % 9) - 4) * 0.06;
        temp.position.copy(center);
      }
      if (frame.truth) {
        const size = pin ? 0.39 : v.z;
        temp.translateZ(pin ? 0.97 : v.z * 1.02);
        place(cores, size);
        place(outlines, size);
        cores.setColorAt(i, color.set(c.truth ? 0x19120f : 0xffffff));
      }
    }
    for (const mesh of [balls, rings, cores, outlines]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    elapsed += Math.min(60, now - last);
    last = now;
    draw();
    if (elapsed < 850 && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function update(next: Frame) {
    cancelAnimationFrame(raf);
    const replay = frame && next.replay !== frame.replay;
    const skip = frame && next.skip !== frame.skip;
    if (!frame || frame.points !== next.points || replay) {
      if (replay && prior) {
        const saved = frame;
        frame = prior;
        elapsed = 850;
        draw();
        frame = saved;
      } else prior = frame;
      start = current.map((v) => v.clone());
      fromLight.copy(light);
      fromAngle = angle;
      elapsed = frame ? 0 : 850;
    }
    frame = next;
    if (
      frame.reduced ||
      skip ||
      (frame.paused && prior && frame.points !== prior.points && elapsed === 0)
    )
      elapsed = 850;
    last = performance.now();
    draw();
    if (!frame.paused && elapsed < 850) raf = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(() => {
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(host.clientWidth, host.clientHeight);
    if (frame) draw();
  });
  observer.observe(host);
  const ray = new T.Raycaster();
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    const hit = ray.intersectObjects([orb, balls, rings])[0];
    if (hit) pick(hit.instanceId == null ? frame.pin : hit.instanceId + 1);
  };
  const resume = () => {
    if (!document.hidden && !frame.paused && elapsed < 850) {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };
  document.addEventListener("visibilitychange", resume);
  return {
    update,
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
          if (o instanceof T.InstancedMesh) o.dispose();
        }
      });
      grain.dispose();
      env.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
