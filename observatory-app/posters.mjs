// Export the production model for static HTML, social previews, small screens
// and devices with WebGL disabled.
import { writeFile } from "node:fs/promises";
import { withModule } from "./page.mjs";

const folder = process.argv[2] ?? "public";
// Size of each picture, then where the room's frame lies in it: left, top, width.
const pictures = {
  collection: [2400, 1200, 450, 0, 1500],
  audited: [960, 720, -200, -655, 2900],
  contrastive: [960, 720, -1062, -744, 3100],
  covered: [960, 720, -1845, -665, 2900],
  instrument: [1683, 1050],
};
await withModule("studio.ts", async (page) => {
  for (const [name, picture] of Object.entries(pictures)) {
    const url = await page.evaluate(async ([w, h, left, top, width]) => {
      const { studio } = await import("/module.js");
      const s = studio(),
        host = document.createElement("div"),
        stage = document.createElement("div");
      host.style.cssText =
        "position:absolute;left:0;top:0;width:" + w + "px;height:" + h + "px";
      stage.style.cssText =
        "position:absolute;left:" +
        left +
        "px;top:" +
        top +
        "px;width:" +
        width +
        "px";
      host.append(stage);
      document.body.append(host);
      s.pose(width ? 0 : 1);
      if (!width) s.shift.set(0, -100);
      s.fit(host, width ? stage.getBoundingClientRect() : null);
      s.settle();
      host.remove();
      return s.renderer.domElement.toDataURL("image/webp", 0.92);
    }, picture);
    await writeFile(
      folder + "/" + name + ".webp",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
});
