import { useEffect, useRef, useState } from "react";
import type { Frame } from "./layout";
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
  const color = frame.fresh ? "#1680ac" : "#db7400";
  return (
    <div className="machine" ref={host}>
      {(!ready || lite) && (
        <svg viewBox="-520 -220 1040 440" className="simple">
          <defs>
            <radialGradient id="ball" cx=".32" cy=".2" r=".8">
              <stop stopColor="white" />
              <stop offset=".5" stopColor={color} />
              <stop offset="1" stopColor="#613715" />
            </radialGradient>
          </defs>
          {[-332, 332].map((x) => (
            <rect
              key={x}
              x={x - 157}
              y="-126"
              width="314"
              height="300"
              rx="32"
              fill="#ecc79c"
              stroke="#aa793e"
              strokeWidth="5"
            />
          ))}
          <circle
            cy="-16"
            r="144"
            fill="#ffeacc"
            stroke="#b08245"
            strokeWidth="9"
          />
          <ellipse
            cy="-16"
            rx="77"
            ry="141"
            stroke="#a97d43"
            strokeWidth="7"
            fill="none"
            transform={"rotate(" + (frame.fresh ? 35 : -35) + ")"}
          />
          {frame.points.map(({ c, x, z, r, lit }) => (
            <g
              key={c.id}
              transform={"translate(" + x * 100 + "," + (z * 59 + 24) + ")"}
              onClick={() => pick(c.id)}
            >
              <circle
                r={r * 88}
                fill={frame.pin === c.id ? "none" : "url(#ball)"}
                fillOpacity={0.17 + lit * 0.83}
                stroke={
                  frame.pin === c.id ? "#c23e12" : c.agent ? "white" : "#765436"
                }
              />
              {frame.truth && (
                <circle
                  r={r * 40}
                  stroke="#312311"
                  fill={c.truth ? "black" : "white"}
                />
              )}
            </g>
          ))}
          <g onClick={() => pick(frame.pin)}>
            <circle
              cy="-16"
              r="87"
              fill="url(#ball)"
              opacity={0.16 + pin.lit * 0.84}
              stroke={pin.c.agent ? "white" : color}
              strokeWidth="5"
            />
            <path
              d="M-67 17 Q0 20 67 -56"
              fill="none"
              stroke={color}
              strokeWidth="6"
            />
            {frame.truth && (
              <circle
                cy="-16"
                r="16"
                fill={pin.c.truth ? "black" : "white"}
                stroke="black"
                strokeWidth="4"
              />
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
