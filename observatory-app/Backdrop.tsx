import type { CSSProperties } from "react";

// Each frame uses the original artwork's coordinate system. Borrow blank
// strips of the same linen behind the accessible, responsive HTML labels.
function Linen({
  x,
  y,
  w,
  h,
  dx = 0,
  dy,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  dx?: number;
  dy: number;
}) {
  const style: CSSProperties = {
    left: x / 11.22 + "%",
    top: y / 7 + "%",
    width: w / 11.22 + "%",
    height: h / 7 + "%",
    backgroundSize: 112200 / w + "% " + 140200 / h + "%",
    backgroundPosition:
      ((x + dx) / (1122 - w)) * 100 +
      "% " +
      ((y + dy) / (1402 - h)) * 100 +
      "%",
  };
  return <i style={style} />;
}
export function Backdrop({ detail = false }: { detail?: boolean }) {
  return (
    <div
      className={"backdrop " + (detail ? "detail" : "wide")}
      role="img"
      aria-label={
        detail
          ? "Twin maple hoops with linen screens and an orange crank."
          : "A miniature maple observatory with linen screens, a frosted prism and a wooden relief map."
      }
    >
      {detail ? (
        <>
          <Linen x={18} y={31} w={225} h={75} dy={941} />
          <Linen x={20} y={95} w={322} h={146} dy={865} />
        </>
      ) : (
        <>
          <Linen x={0} y={0} w={583} h={215} dy={0} dx={532} />
          <Linen x={147} y={605} w={150} h={41} dy={41} />
          <Linen x={482} y={606} w={148} h={39} dy={41} />
          <Linen x={795} y={626} w={143} h={35} dy={36} />
        </>
      )}
    </div>
  );
}
