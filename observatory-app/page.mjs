// Bundle one module in memory and open it in a blank Chromium page.
import { chromium } from "playwright";
import { build } from "vite";

export async function withModule(entry, use) {
  const bundle = await build({
    configFile: false,
    assetsInclude: ["**/*.bin"],
    publicDir: false,
    logLevel: "warn",
    build: {
      lib: { entry, formats: ["es"] },
      write: false,
      minify: false,
      target: "es2022",
    },
  });
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(0);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") console.log(m.text());
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "https://preview.local") return r.abort();
      return u.pathname === "/module.js"
        ? r.fulfill({
            contentType: "application/javascript",
            body: [bundle].flat()[0].output[0].code,
          })
        : r.fulfill({
            contentType: "text/html",
            body: "<!doctype html><title>Render</title>",
          });
    });
    await page.goto("https://preview.local/");
    await use(page);
    if (errors.length) throw Error(errors.join("\n"));
  } finally {
    await browser.close();
  }
}
