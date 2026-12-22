// Render the production model without controls or claims for static HTML,
// social previews, and devices with WebGL disabled.
import { chromium } from "playwright";
import { build } from "vite";
import { writeFile } from "node:fs/promises";

const bundle = await build({
  configFile: false,
  publicDir: false,
  build: {
    lib: { entry: "studio.ts", formats: ["es"] },
    write: false,
    minify: false,
  },
});
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.origin !== "https://preview.local") return r.abort();
    if (u.pathname === "/studio.js")
      return r.fulfill({
        contentType: "application/javascript",
        body: [bundle].flat()[0].output[0].code,
      });
    return r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Render</title>",
    });
  });
  await page.goto("https://preview.local/");
  for (const [i, name] of ["collection", "instrument"].entries()) {
    const url = await page.evaluate(async (view) => {
      const { studio } = await import("/studio.js");
      const s = studio();
      s.renderer.setSize(1683, 1050, false);
      s.pose(view);
      s.render();
      return s.renderer.domElement.toDataURL("image/webp", 0.94);
    }, i);
    if (errors.length) throw Error(errors.join("\n"));
    await writeFile(
      "public/" + name + ".webp",
      Buffer.from(url.split(",")[1], "base64"),
    );
  }
} finally {
  await browser.close();
}
