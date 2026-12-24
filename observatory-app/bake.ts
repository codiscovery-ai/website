// Offline path tracer. Runs in a browser page from bake.mjs and returns one
// irradiance value per vertex: soft sky light plus warm bounces between parts.
import * as T from "three";
import { MeshBVH } from "three-mesh-bvh";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildModel, board, sunDirection } from "./model";
import { sunlight } from "./light";

const sun = new T.Color(...sunlight);
const sample = new T.Vector3();
function sky(d: T.Vector3, out: T.Color) {
  const window = Math.max(0, d.dot(sample.set(-0.62, 0.7, 0.36))) ** 2.2;
  const level = 0.34 + 0.15 * Math.max(0, d.y) + 0.45 * window;
  return out.setRGB(level, level * 0.935, level * 0.885);
}
function radical(i: number, base: number) {
  let f = 1,
    r = 0;
  while (i > 0) {
    f /= base;
    r += f * (i % base);
    i = Math.floor(i / base);
  }
  return r;
}
export function bake(rays = 160) {
  const model = buildModel(new T.Scene());
  model.root.updateMatrixWorld(true);
  let seed = 77;
  const random = () => (seed = (16807 * seed) % 2147483647) / 2147483647;
  function world(view: "room" | "close") {
    const parts = model.baked.filter(
      (m) =>
        [view, "both"].includes(m.userData.bake) && m.name !== "Studio sweep",
    );
    const albedo: T.Color[] = [],
      sheer: number[] = [],
      owner: number[] = [];
    const merged = mergeGeometries(
      parts.map((m, k) => {
        const g = new T.BufferGeometry();
        const source = m.geometry.index
          ? m.geometry.toNonIndexed()
          : m.geometry;
        g.setAttribute("position", source.getAttribute("position").clone());
        g.applyMatrix4(m.matrixWorld);
        albedo.push((m.material as T.MeshStandardMaterial).color);
        sheer.push(m.name === "Woven linen" ? 0.4 : 0);
        for (let i = 0; i < source.getAttribute("position").count / 3; i++)
          owner.push(k);
        return g;
      }),
    );
    // Index explicitly so face numbers keep their owners after the tree reorders them.
    const bvh = new MeshBVH(merged, { indirect: true } as object);
    const ray = new T.Ray();
    function hit(o: T.Vector3, d: T.Vector3) {
      ray.origin.copy(o);
      ray.direction.copy(d);
      let far = 0;
      for (let k = 0; k < 6; k++) {
        const h = bvh.raycastFirst(ray, T.DoubleSide);
        if (!h) return null;
        const id = owner[h.faceIndex!];
        far += h.distance;
        if (!sheer[id] || random() > sheer[id])
          return {
            point: h.point.clone(),
            normal: h.face!.normal.clone(),
            id,
            far,
          };
        ray.origin.copy(h.point).addScaledVector(d, 0.002);
      }
      return null;
    }
    const floorY = view === "room" ? -board.height - 0.002 : -50;
    const sweep = new T.Color(0.82, 0.8, 0.77);
    const tangent = new T.Vector3(),
      other = new T.Vector3();
    function cosine(n: T.Vector3, u: number, v: number, out: T.Vector3) {
      tangent.set(Math.abs(n.x) > 0.8 ? 0 : 1, Math.abs(n.x) > 0.8 ? 1 : 0, 0);
      other.crossVectors(n, tangent).normalize();
      tangent.crossVectors(other, n);
      const r = Math.sqrt(u),
        a = 2 * Math.PI * v;
      return out
        .copy(n)
        .multiplyScalar(Math.sqrt(1 - u))
        .addScaledVector(tangent, r * Math.cos(a))
        .addScaledVector(other, r * Math.sin(a))
        .normalize();
    }
    function radiance(o: T.Vector3, d: T.Vector3, depth: number, out: T.Color) {
      const h = hit(o, d);
      let point: T.Vector3, normal: T.Vector3, color: T.Color;
      if (h) {
        ({ point, normal } = h);
        color = albedo[h.id];
        if (normal.dot(d) > 0) normal.negate();
      } else if (d.y < -0.001 && floorY > -50) {
        point = o.clone().addScaledVector(d, (floorY - o.y) / d.y);
        normal = new T.Vector3(0, 1, 0);
        color = sweep;
      } else return sky(d, out);
      point.addScaledVector(normal, 0.004);
      const facing = normal.dot(sunDirection);
      const direct =
        facing > 0 && !hit(point, sunDirection) ? facing / Math.PI : 0;
      if (depth < 3) {
        const next = cosine(normal, random(), random(), new T.Vector3());
        radiance(point, next, depth + 1, out);
      } else out.setRGB(0.22, 0.19, 0.16);
      out.r += sun.r * direct;
      out.g += sun.g * direct;
      out.b += sun.b * direct;
      return out.multiply(color);
    }
    return { hit, cosine, radiance };
  }
  const bytes: Uint8Array[] = [];
  const views = { room: world("room"), close: world("close") };
  for (const m of model.baked) {
    const p = m.geometry.getAttribute("position"),
      q = m.geometry.getAttribute("normal");
    const flip = new T.Matrix3().getNormalMatrix(m.matrixWorld);
    for (const view of m.userData.bake === "both"
      ? (["room", "close"] as const)
      : ([m.userData.bake] as ("room" | "close")[])) {
      const { cosine, radiance, hit } = views[view];
      const cache = new Map<string, T.Color | null>();
      const cells: { at: T.Vector3; light: T.Color }[] = [];
      const result: (T.Color | null)[] = [],
        places: T.Vector3[] = [];
      const d = new T.Vector3(),
        c = new T.Color();
      for (let i = 0; i < p.count; i++) {
        const o = new T.Vector3()
          .fromBufferAttribute(p, i)
          .applyMatrix4(m.matrixWorld);
        const n = new T.Vector3()
          .fromBufferAttribute(q, i)
          .applyMatrix3(flip)
          .normalize();
        const key = [...o.toArray(), ...n.toArray()]
          .map((v) => v.toFixed(3))
          .join();
        places.push(o);
        if (!cache.has(key)) {
          const start = o.clone().addScaledVector(n, 0.006);
          if (n.y > -0.5 && Math.abs(o.y) < 0.004) start.y = 0.009;
          const total = new T.Color(0, 0, 0);
          let buried = 0;
          const turn = random();
          for (let k = 0; k < rays; k++) {
            cosine(n, (k + 0.5) / rays, (radical(k, 2) + turn) % 1, d);
            // Points hidden under another solid would leave a dark halo.
            if (k % 8 === 0) {
              const h = hit(start, d);
              if (h && h.far < 0.35 && h.normal.dot(d) > 0) buried++;
            }
            total.add(radiance(start, d, 0, c));
          }
          const light =
            buried > rays / 8 / 2 ? null : total.multiplyScalar(Math.PI / rays);
          cache.set(key, light);
          if (light) cells.push({ at: o, light });
        }
        result.push(cache.get(key)!);
      }
      const values = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        let light = result[i];
        if (!light) {
          let best = Infinity;
          for (const cell of cells) {
            const e = cell.at.distanceToSquared(places[i]);
            if (e < best) {
              best = e;
              light = cell.light;
            }
          }
        }
        light?.toArray(values, 3 * i);
      }
      if (m.geometry.type === "PlaneGeometry") {
        const { widthSegments, heightSegments } = (
          m.geometry as T.PlaneGeometry
        ).parameters;
        const w = widthSegments! + 1,
          h = heightSegments! + 1;
        for (let pass = 0; pass < 2; pass++) {
          const old = values.slice();
          for (let y = 0; y < h; y++)
            for (let x = 0; x < w; x++)
              for (let j = 0; j < 3; j++) {
                let sum = 0;
                for (let dy = -1; dy < 2; dy++)
                  for (let dx = -1; dx < 2; dx++) {
                    const a = Math.min(w - 1, Math.max(0, x + dx)),
                      b = Math.min(h - 1, Math.max(0, y + dy));
                    sum +=
                      ((2 - Math.abs(dx)) *
                        (2 - Math.abs(dy)) *
                        old[3 * (b * w + a) + j]) /
                      16;
                  }
                values[3 * (y * w + x) + j] = sum;
              }
        }
      }
      // Square-root coding matches the decode in model.ts.
      bytes.push(
        Uint8Array.from(values, (v) =>
          Math.round(255 * Math.min(1, Math.sqrt(v / 5))),
        ),
      );
    }
  }
  return bytes;
}
