import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type RefObject,
} from "react";
import type { showRoom } from "./studio";

const flight = 1100; // milliseconds from the room to one object

// The live room. It fills the window, and the stage element says where the
// reference frame sits so labels line up with the model.
export function Backdrop({
  stage,
  orbit,
  zoom,
  arrive,
  fail,
}: {
  stage: RefObject<HTMLDivElement | null>;
  orbit: boolean;
  zoom: boolean;
  arrive: () => void;
  fail: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof showRoom> | null>(null);
  const [available, set] = useState(false);
  // The next page takes over the same canvas as it mounts, so let go of it before that.
  useLayoutEffect(() => {
    let active = true;
    if (!ref.current!.clientWidth) {
      // Small screens show pictures instead, and get the iris ready meanwhile.
      const timer = setTimeout(async () => {
        const [{ warm }] = await Promise.all([
          import("./studio"),
          import("./Iris"),
        ]);
        if (active) warm();
      }, 1000);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }
    const lost = () => {
      if (active) {
        set(false);
        fail();
      }
    };
    import("./studio")
      .then(({ showRoom }) => {
        if (!active) return;
        api.current = showRoom(ref.current!, stage.current!, lost);
        set(true);
        import("./Iris"); // ready before the flight to it
      })
      .catch(lost);
    return () => {
      active = false;
      api.current?.dispose();
      api.current = null;
    };
  }, []);
  useEffect(() => {
    if (available) api.current?.orbit(orbit);
  }, [orbit, available]);
  useEffect(() => {
    if (!zoom) return;
    const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    if (api.current && !still) return api.current.zoom(flight, arrive);
    const timer = setTimeout(arrive, still ? 0 : 250);
    return () => clearTimeout(timer);
  }, [zoom]);
  return (
    <div
      ref={ref}
      className={"scene" + (available ? " rendered" : "")}
      role="img"
      aria-label="A maple room with a wooden iris, a glass prism splitting light into colours, and a block under a cloth."
    />
  );
}
