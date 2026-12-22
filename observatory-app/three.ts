import * as T from "three";
import { focus, type Frame } from "./layout";

// Real spheres in an orthographic camera aligned to the supplied model.
// The radial shell, selection rim, filament and core use one draw call.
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
    camera = new T.OrthographicCamera(0, 1122, 700, 0, 0.1, 1000);
  camera.position.z = 500;
  const geo = new T.SphereGeometry(1, 32, 20);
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
 n=normal;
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
  scene.add(balls);
  const temp = new T.Object3D(),
    current = Array.from({ length: 301 }, () => new T.Vector4());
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
    const pinned = frame.points.find((p) => p.c.id === frame.pin)!;
    for (const { c, x, y, r, lit } of [
      ...frame.points,
      { ...pinned, ...focus },
    ]) {
      const main = r === focus.r,
        i = main ? 300 : c.id - 1,
        v = current[i],
        a = from[i];
      const f = ease(Math.min(1, Math.max(0, t * 1.24 - (i % 17) * 0.014)));
      v.set(
        T.MathUtils.lerp(a.x, x, f),
        T.MathUtils.lerp(a.y, y, f),
        T.MathUtils.lerp(a.z, r, f),
        T.MathUtils.lerp(a.w, lit, ease(t)),
      );
      temp.position.set(
        v.x,
        700 - v.y + (Math.abs(x - a.x) > 120 ? Math.sin(f * Math.PI) * 35 : 0),
        main ? 100 : 0,
      );
      temp.scale.setScalar(v.z);
      temp.updateMatrix();
      balls.setMatrixAt(i, temp.matrix);
      values.setXYZW(
        i,
        v.w,
        Number(c.agent),
        Number(!c.truth),
        main ? 2 : c.id === frame.pin ? -1 : 0,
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
        elapsed = 840;
        draw();
        frame = saved;
      } else previous = frame;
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
      renderer.dispose();
      canvas.remove();
    },
  };
}
