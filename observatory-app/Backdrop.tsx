import { useRef, useState, useEffect } from "react";
import type { showRoom } from "./studio";

export function Backdrop({
  detail = false,
  orbit = false,
  zoom = false,
  fail,
}: {
  fail?: () => void;
  detail?: boolean;
  orbit?: boolean;
  zoom?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof showRoom> | null>(null);
  const [available, set] = useState(false);
  useEffect(() => {
    if (detail) return;
    let active = true;
    const lost = () => {
      if (active) {
        set(false);
        fail?.();
      }
    };
    import("./studio")
      .then(({ showRoom }) => {
        if (!active) return;
        api.current = showRoom(ref.current!, lost);
        set(true);
      })
      .catch(lost);
    return () => {
      active = false;
      api.current?.dispose();
      api.current = null;
    };
  }, [detail]);
  useEffect(() => {
    if (available) api.current?.orbit(orbit);
  }, [orbit, available]);
  useEffect(() => {
    if (
      zoom &&
      available &&
      !matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      api.current?.zoom();
  }, [zoom, available]);
  return (
    <div
      ref={ref}
      className={
        "backdrop " +
        (detail ? "detail" : "wide") +
        (available ? " rendered" : "")
      }
      role="img"
      aria-label={
        detail
          ? "Twin maple hoops with linen screens and an orange crank."
          : "A miniature maple observatory with linen screens, a frosted prism and a wooden relief map."
      }
    />
  );
}
