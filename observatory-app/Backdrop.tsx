import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type RefObject,
} from "react";
import type { showRoom } from "./studio";

export const flight = 1000; // milliseconds from the room to one object

// The live room. It fills the window, and the stage element says where the
// reference frame sits so labels line up with the model.
export function Backdrop({
  stage,
  orbit,
  zoom,
  fail,
}: {
  stage: RefObject<HTMLDivElement | null>;
  orbit: boolean;
  zoom: boolean;
  fail: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null),
    api = useRef<ReturnType<typeof showRoom> | null>(null);
  const [available, set] = useState(false);
  // The next page takes over the same canvas as it mounts, so let go of it before that.
  useLayoutEffect(() => {
    if (!ref.current!.clientWidth) return; // small screens show pictures instead
    let active = true;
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
    if (
      zoom &&
      available &&
      !matchMedia("(prefers-reduced-motion:reduce)").matches
    )
      api.current?.zoom(flight);
  }, [zoom, available]);
  return (
    <div
      ref={ref}
      className={"scene" + (available ? " rendered" : "")}
      role="img"
      aria-label="A maple room with a wooden iris, a glass prism splitting light into colours, and a block under a cloth."
    />
  );
}
