import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  await p.route("https://preview.local/**", async (r) => {
    let path = new URL(r.request().url()).pathname;
    assert.ok(!path.endsWith("maple.png"));
    if (path.endsWith("/")) path += "index.html";
    await r.fulfill({ path: "dist" + path }).catch(() => r.abort());
  });
  for (const [width, height] of [
    [1122, 700],
    [1440, 900],
    [360, 640],
    [390, 844],
    [844, 390],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto("https://preview.local/");
    await p.evaluate(() => sessionStorage.clear());
    await p.waitForTimeout(220);
    const shot = (name) =>
      p.screenshot({ path: "/tmp/" + name + width + ".png" });
    await p.waitForSelector(".rendered canvas");
    await shot("room");
    if (width === 1122 || width === 390) {
      await p.locator(".orbit-toggle").click();
      await p.waitForSelector(".orbit");
      await p.waitForTimeout(650);
      assert.match(p.url(), /view=model/);
      const before = await p.locator("canvas").screenshot();
      await p.mouse.move(width * 0.44, height * 0.5);
      await p.mouse.down();
      await p.mouse.move(width * 0.55, height * 0.58, { steps: 3 });
      await p.mouse.up();
      await p.keyboard.press("ArrowLeft");
      const after = await p.locator("canvas").screenshot();
      assert.ok(!before.equals(after));
      await shot("orbit");
      await p.keyboard.press("Escape");
      await p.waitForSelector(".room:not(.orbit)");
    }
    await p.getByRole("link", { name: "Open The Filter" }).focus();
    await p.keyboard.press("Enter");
    await p.waitForSelector(".machine");
    await p.waitForTimeout(900);
    await p.waitForSelector(".machine canvas");
    await shot("filter");
    await p.getByRole("button", { name: "Switch evidence" }).click();
    assert.match(p.url(), /light=fresh/);
    await p.getByRole("button", { name: "Switch evidence" }).click();
    assert.match(p.url(), /light=explore/);
    await p.getByText("Fresh data", { exact: true }).focus();
    await p.keyboard.press("Space");
    await p.getByText("Control FDR", { exact: true }).click();
    await p.getByText("63 of 300 reported").waitFor({ timeout: 12000 });
    await p.getByText("Reveal truth", { exact: true }).click();
    await p.waitForTimeout(950);
    await shot("by");
    await p.locator(".inspect").click();
    await p.getByText("Previous").last().click();
    await p.keyboard.press("Escape");
    await p.reload();
    await p.getByText("63 of 300 reported").waitFor({ timeout: 12000 });
    await p
      .getByRole("button", { name: "Lightweight view" })
      .click({ timeout: 12000 });
    await p.locator(".simple").waitFor();
    await p.getByRole("button", { name: "Use 3D" }).click();
    await p.goBack();
    await p.locator(".room").waitFor();
    assert.match(
      await p.evaluate(() => sessionStorage.getItem("filter")),
      /light=fresh&rule=by/,
    );
    assert.deepEqual(errors, []);
    console.log("passed", width);
  }
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  await p.goto(
    "https://preview.local/observatory/filter/?v=1&run=demo-01&rule=by&light=fresh&q=05",
  );
  await p.waitForSelector(".simple");
  await p.getByText("63 of 300 reported").waitFor();
  await p.getByText("Individual", { exact: true }).click();
  await p.getByText("86 of 300 reported").waitFor();
  console.log("passed WebGL-disabled run");
} finally {
  await browser.close();
}
