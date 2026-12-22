import { modelScale } from "./model";
import { studio } from "./studio";
import * as T from "three";
import { focus, type Frame } from "./layout";

// Real spheres in an orthographic camera aligned to the supplied model.
// The radial shell, selection rim, filament and core use one draw call.
export function mount(
  host: HTMLElement,
  pick: (id: number) => void,
  fail: () => void,
) {
  const { renderer, scene, camera, model, pose, fit } = studio();
  pose(1);
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", fail);
  host.append(canvas);
  fit(host);
  const geo = new T.SphereGeometry(1, 24, 16);
  const values = new T.InstancedBufferAttribute(new Float32Array(301 * 4), 4);
  geo.setAttribute("attributesForClaim", values);
  const mat = new T.ShaderMaterial({
    transparent: true,
    uniforms: { cool: { value: 0 }, reveal: { value: false } },
    vertexShader: `
 attribute vec4 attributesForClaim;
 varying vec4 claim;
 varying vec3 n;
 void main(){
 claim=attributesForClaim;
 n=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec3 n;
 varying vec4 claim;
 uniform float cool;
 uniform bool reveal;
 void main(){
 vec3 v=normalize(n);
 float r=length(v.xy);
 float p=claim.x;
 float rim=smoothstep(.87,.99,r);
 vec3 tint=mix(vec3(.98,.57,.15),vec3(.33,.73,.89),cool);
 float shine=pow(max(0.,dot(v,normalize(vec3(-.42,.55,.75)))),60.);
 float bounce=pow(max(0.,dot(v,normalize(vec3(.4,-.66,.63)))),16.);
 vec3 rgb=mix(vec3(.45,.35,.27),tint,p);
 rgb=mix(rgb,vec3(1.,.96,.86),.45*(1.-r)+shine+.65*bounce);
 rgb*=1.-.46*smoothstep(.55,.89,r);
 rgb=mix(rgb,vec3(1.,.96,.86),rim*(.48+.52*claim.y));
 float alpha=max(.17+.69*p,.73*rim+shine+bounce);
 if(claim.w>1.5){
 float curve=v.y-.31*sin(3.6*v.x);
 float wire=1.-smoothstep(.006,.036,abs(curve));
 wire*=1.-smoothstep(.66,.82,r);
 rgb=mix(rgb,mix(vec3(.21,.31,.35),vec3(1.,1.,.92),p),wire);
 alpha=max(alpha,wire);
 }
 if(reveal && r<.39){rgb=vec3((claim.z>.5 && r<.28)?.98:.1);alpha=1.;}
 if(claim.w<-.5)alpha=rim;
 gl_FragColor=vec4(rgb,alpha);
 }`,
  });
  const balls = new T.InstancedMesh(geo, mat, 301);
  balls.frustumCulled = false;
  balls.renderOrder = 4;
  scene.add(balls);
  // Convert the shared layout to hoop-local coordinates once per change.
  // Positions then travel with their physical axle, even during retargeting.
  model.filter.base.updateMatrixWorld(true);
  const rayDirection = camera.getWorldDirection(new T.Vector3());
  const planes = model.filter.screens.map((screen) => ({
    inverse: screen.matrixWorld.clone().invert(),
    normal: new T.Vector3(0, 0, 1).transformDirection(screen.matrixWorld),
    center: screen.getWorldPosition(new T.Vector3()),
    depth: screen.position.z,
  }));
  const temp = new T.Object3D();
  const current = Array.from({ length: 301 }, () => new T.Vector4());
  const radii = new Float32Array(301);
  let origins = radii.slice();
  const slots = current.map((v) => v.clone());
  const sizes = radii.slice();
  const ids = new Float32Array(301);
  const truths = new Float32Array(301);
  function place(frame: Frame) {
    const pinned = frame.points.find((p) => p.c.id === frame.pin)!;
    for (const { x, y, c, r, lit } of [
      ...frame.points,
      { ...pinned, ...focus },
    ]) {
      const main = r === focus.r,
        i = main ? 300 : c.id - 1;
      const plane = planes[main || c.inReport ? 1 : 0];
      const pt = temp.position
        .set(x / 561 - 1, 1 - y / 350, 0)
        .unproject(camera);
      const d =
        (plane.center.clone().sub(pt).dot(plane.normal) +
          (r * modelScale) / 222 +
          0.008) /
        rayDirection.dot(plane.normal);
      pt.addScaledVector(rayDirection, d).applyMatrix4(plane.inverse);
      const limit = 1.072 - r / 222;
      const scale = Math.min(1, limit / Math.hypot(pt.x, pt.y));
      slots[i].set(pt.x * scale, pt.y * scale, pt.z + plane.depth, lit);
      sizes[i] = (r * modelScale) / 222;
      ids[i] = Number(c.agent);
      truths[i] = Number(!c.truth);
    }
  }
  let from = current.map((v) => v.clone()),
    frame: Frame,
    previous: Frame | undefined,
    raf = 0,
    elapsed = 0,
    last = 0,
    startLight = 0;
  function draw() {
    const t = Math.min(1, elapsed / 840),
      ease = (v: number) => v * v * (3 - 2 * v);
    mat.uniforms.cool.value = T.MathUtils.lerp(
      startLight,
      Number(frame.fresh),
      ease(t),
    );
    mat.uniforms.reveal.value = frame.truth;
    const motion = Math.sin(t * Math.PI) * (frame.fresh ? -1 : 1);
    model.filter.crank.rotation.x = 0.31 + motion * 0.86;
    model.filter.swivel.rotation.x = motion * 0.105;
    model.filter.base.updateMatrixWorld(true);
    for (let i = 0; i < 301; i++) {
      const f = ease(Math.min(1, Math.max(0, t * 1.24 - (i % 17) * 0.014)));
      const v = current[i].lerpVectors(from[i], slots[i], f);
      radii[i] = T.MathUtils.lerp(origins[i], sizes[i], f);
      temp.position
        .set(v.x, v.y, v.z)
        .applyMatrix4(model.filter.swivel.matrixWorld);
      temp.scale.setScalar(radii[i]);
      temp.updateMatrix();
      balls.setMatrixAt(i, temp.matrix);
      values.setXYZW(
        i,
        v.w,
        ids[i],
        truths[i],
        i === 300 ? 2 : i === frame.pin - 1 ? -1 : 0,
      );
    }
    values.needsUpdate = balls.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    elapsed += Math.min(60, now - last);
    last = now;
    draw();
    if (elapsed < 840 && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function update(next: Frame) {
    cancelAnimationFrame(raf);
    const replay = frame && next.replay !== frame.replay,
      skip = frame && next.skip !== frame.skip;
    const changed =
      !frame || frame.points !== next.points || frame.pin !== next.pin;
    if (changed || replay) {
      if (replay && previous) {
        const saved = frame;
        frame = previous;
        place(frame);
        elapsed = 840;
        draw();
        frame = saved;
      } else previous = frame;
      origins = radii.slice();
      place(next);
      from = current.map((v) => v.clone());
      startLight = mat.uniforms.cool.value;
      elapsed = frame ? 0 : 840;
    }
    frame = next;
    if (frame.reduced || skip || (changed && frame.paused)) elapsed = 840;
    last = performance.now();
    draw();
    if (!frame.paused && elapsed < 840) raf = requestAnimationFrame(tick);
  }
  const observer = new ResizeObserver(() => {
    fit(host);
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
    const id = ray.intersectObject(balls)[0]?.instanceId;
    if (id !== undefined) pick(id === 300 ? frame.pin : id + 1);
  };
  const resume = () => {
    if (!document.hidden && !frame.paused && elapsed < 840) {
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
      geo.dispose();
      mat.dispose();
      balls.dispose();
      scene.remove(balls);
      canvas.onclick = null;
      canvas.remove();
    },
  };
}
