import { useEffect, useRef, useState } from "react";
import { focus, type Frame } from "./layout";
import type { mount } from "./three";
export function Machine({
  frame,
  lite,
  fail,
  pick,
}: {
  frame: Frame;
  lite: boolean;
  fail: () => void;
  pick: (id: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof mount> | null>(null),
    latest = useRef(frame);
  latest.current = frame;
  const [ready, set] = useState(false);
  useEffect(() => {
    if (lite) return;
    let disposed = false;
    import("./three")
      .then(({ mount }) => {
        if (disposed) return;
        api.current = mount(host.current!, pick, fail);
        api.current.update(latest.current);
        set(true);
      })
      .catch(() => {
        if (!disposed) fail();
      });
    return () => {
      disposed = true;
      api.current?.dispose();
      api.current = null;
      set(false);
    };
  }, [lite]);
  useEffect(() => api.current?.update(frame), [frame]);
  const pin = frame.points.find((p) => p.c.id === frame.pin)!;
  const color = frame.fresh ? "#497e92" : "#db7a1b";
  return (
    <div className="machine" ref={host}>
      {(!ready || lite) && (
        <svg viewBox="0 0 1122 700" className="simple">
          <defs>
            <radialGradient id="ball" cx=".33" cy=".23" r=".77">
              <stop stopColor="white" />
              <stop offset=".53" stopColor={color} />
              <stop offset=".88" stopColor="#674122" />
              <stop offset="1" stopColor="#fff3d7" />
            </radialGradient>
          </defs>
          {[...frame.points, { ...pin, ...focus }].map(
            ({ c, x, y, r, lit }, index) => {
              const main = index === 300;
              return (
                <g
                  key={main ? "focus" : c.id}
                  style={{ transform: "translate(" + x + "px," + y + "px)" }}
                  onClick={() => pick(c.id)}
                >
                  <circle
                    r={r}
                    fill={!main && frame.pin === c.id ? "none" : "url(#ball)"}
                    fillOpacity={0.18 + lit * 0.78}
                    stroke={c.agent ? "white" : "#8c694a"}
                  />
                  {main && (
                    <path
                      d="M-31 16 Q-8 18 3 0 T31 -16"
                      fill="none"
                      stroke={lit > 0.5 ? "#fffad4" : color}
                      strokeWidth="2"
                    />
                  )}
                  {frame.truth && (
                    <circle
                      r={r * 0.38}
                      stroke="#312311"
                      fill={c.truth ? "black" : "white"}
                    />
                  )}
                </g>
              );
            },
          )}
        </svg>
      )}
    </div>
  );
}
