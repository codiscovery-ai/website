import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await p.route("https://preview.local/**", async (r) => {
    let path = new URL(r.request().url()).pathname;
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
    await shot("room");
    await p.getByRole("link", { name: "Open The Filter" }).focus();
    await p.keyboard.press("Enter");
    await p.waitForSelector(".machine");
    await p.waitForTimeout(900);
    await shot("filter");
    await p.getByRole("button", { name: "Switch evidence" }).click();
    assert.match(p.url(), /light=fresh/);
    await p.getByRole("button", { name: "Switch evidence" }).click();
    assert.match(p.url(), /light=explore/);
    await p.getByText("Fresh data", { exact: true }).focus();
    await p.keyboard.press("Space");
    await p.getByText("Control FDR", { exact: true }).click();
    await p.getByText("63 of 300 reported").waitFor({ timeout: 2500 });
    await p.getByText("Reveal truth", { exact: true }).click();
    await p.waitForTimeout(950);
    await shot("by");
    await p.locator(".inspect").click();
    await p.getByText("Previous").last().click();
    await p.keyboard.press("Escape");
    await p.reload();
    await p.getByText("63 of 300 reported").waitFor({ timeout: 2500 });
    await p
      .getByRole("button", { name: "Lightweight view" })
      .click({ timeout: 2500 });
    await p.locator(".simple").waitFor();
    await p.getByRole("button", { name: "Use 3D" }).click();
    await p.goBack();
    await p.locator(".room").waitFor();
    assert.match(
      await p.evaluate(() => sessionStorage.getItem("filter")),
      /light=fresh&rule=by/,
    );
    console.log("passed", width);
  }
} finally {
  await browser.close();
}
