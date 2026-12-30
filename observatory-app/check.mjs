// Play The Iris from start to finish in the built site.
import { chromium } from "playwright";
import assert from "node:assert/strict";

const shots = process.argv[2] ?? "/tmp",
  handOnly = process.argv[3] === "hand"; // skip the window sizes
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
async function open(width, height, options = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
    ...options,
  });
  page.setDefaultTimeout(90000);
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") page.errors.push(m.text().slice(0, 300));
  });
  await page.route("https://preview.local/**", async (r) => {
    let path = new URL(r.request().url()).pathname;
    if (!path.includes(".")) path = path.replace(/\/?$/, "/index.html");
    await r.fulfill({ path: "dist" + path }).catch(() => r.abort());
  });
  page.title_ = (name) => page.getByRole("heading", { name }).waitFor();
  page.dial_ = (value) =>
    page.getByRole("slider", { name: "Open the iris" }).fill(value);
  page.press_ = (name) => page.getByRole("button", { name }).click();
  page.shot = async (name) => {
    await page.waitForTimeout(4500);
    await page.screenshot({
      path: shots + "/check_" + width + "x" + height + "_" + name + ".png",
    });
    for (const box of await page
      .locator(".iris .beat :is(h1, p, button, a, input, small)")
      .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON())))
      assert.ok(
        !box.width ||
          (box.left >= 0 && box.right <= width && box.bottom <= height),
        name + " overflows at " + width,
      );
    const hit = await page.evaluate(() => {
      const box = (e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          return range.getBoundingClientRect();
        },
        shown = [...document.querySelectorAll(".tags li")].filter(
          (e) => getComputedStyle(e).opacity > 0,
        ),
        all = [
          ...document.querySelectorAll(".beat h1, .mast button"),
          ...shown,
        ];
      return shown
        .filter((e) => {
          const a = box(e);
          return all.some((other) => {
            const b = box(other);
            return (
              other !== e &&
              a.left < b.right &&
              b.left < a.right &&
              a.top < b.bottom &&
              b.top < a.bottom
            );
          });
        })
        .map((e) => e.textContent);
    });
    assert.deepEqual(hit, [], name + " captions touch at " + width);
  };
  return page;
}
try {
  const sizes = handOnly
    ? []
    : [
        [1440, 900],
        [1920, 860],
        [360, 640],
        [390, 844],
        [844, 390],
        [667, 375],
        [768, 1024],
      ];
  await Promise.all(
    sizes.map(async ([width, height]) => {
      const p = await open(width, height);
      await p.goto("https://preview.local/");
      const home = () =>
        p.waitForSelector(
          width > height ? ".room .rendered canvas" : ".room img:visible",
        );
      await home();
      await p.shot("room");
      assert.equal(await p.locator(".projects article").count(), 3);
      for (const box of await p
        .locator(".room :is(h1, h2, p, nav a)")
        .evaluateAll((all) =>
          all.map((e) => e.getBoundingClientRect().toJSON()),
        ))
        assert.ok(
          box.left >= 0 && box.right <= width,
          "home overflows at " + width,
        );
      if (width === 1440) {
        await p.goto("https://preview.local/?view=model");
        await p.waitForSelector(".orbit");
        await p.keyboard.press("ArrowLeft");
        await p.shot("orbit");
        await p.keyboard.press("Escape");
        await p.waitForSelector(".room:not(.orbit)");
      }
      await p.getByRole("link", { name: "View project: Audited" }).focus();
      await p.keyboard.press("Enter");
      await p.title_("The Iris");
      assert.ok(p.url().endsWith("/audited-discovery"));
      assert.equal(await p.locator("#iris").count(), 0, "the zoom reloads");
      await p.waitForSelector(".iris canvas");
      await p.shot("0");
      await p.press_("Begin");
      await p.press_("Move it for me");
      await p.title_("It lights up");
      await p.shot("1");
      await p.press_("Pour in the rest");
      await p.press_("Move it for me");
      await p.press_("Gather the brightest");
      await p.dial_("28");
      await p.getByText("28 kept").waitFor();
      await p.shot("3");
      await p.press_("See which are real");
      await p.title_(/\d+ of 28 were luck/);
      await p.shot("4");
      await p.press_("Add a second lamp");
      await p.press_("Switch it on");
      await p.press_("Gather the brightest");
      await p.dial_("29");
      await p.shot("5");
      await p.press_("See which are real");
      await p.title_("9 of 29 were luck");
      await p.press_("Let the iris decide");
      await p.press_("Gather the brightest");
      await p.press_("Open it for me");
      await p.title_("It stops at 18");
      await p.shot("7");
      await p.press_("See which are real");
      await p.title_("Only 1 of 18 was luck");
      await p.shot("10");
      await p.press_("Compare the trays");
      await p.title_("How to keep luck low");
      await p.shot("8");
      for (const box of await p
        .locator(".tags li:nth-child(-n + 3)")
        .evaluateAll((all) =>
          all.map((e) => e.getBoundingClientRect().toJSON()),
        ))
        assert.ok(
          box.left >= 0 && box.right <= width && box.bottom <= height,
          "tray caption is outside at " + width,
        );
      await p.press_("Play again");
      await p.title_("Each glass ball is an idea");
      await p.press_("Move it for me");
      await p.press_("Pour in the rest");
      await p.press_("Move it for me");
      await p.press_("Gather the brightest");
      await p.dial_("28");
      await p.press_("See which are real");
      await p.title_(/\d+ of 28 were luck/);
      await p.shot("9");
      await p.press_("CoDiscovery");
      await home();
      await p.getByRole("link", { name: "View project: Audited" }).click();
      await p
        .getByRole("link", { name: "Go straight to the research" })
        .click();
      await p.title_("Controlling False Discoveries");
      await p.goBack();
      assert.match(p.url(), /\/audited-discovery\/?$/);
      assert.deepEqual(p.errors, []);
      console.log("passed", width, height);
      await p.close();
    }),
  );

  for (const [width, height] of sizes) {
    const p = await open(width, height);
    await p.goto("https://preview.local/audited-discovery/");
    await p
      .frameLocator("#iris")
      .getByRole("link", { name: "Go straight to the research" })
      .click();
    await p.title_("Controlling False Discoveries");
    for (const [i, part] of [
      "#title",
      "#paradigms figure",
      "#method .text > div:last-child",
      "#evaluation .scene",
      "#data .text > div:last-child",
      "#results table",
      "#cite",
    ].entries()) {
      await p.locator(part).evaluate((e) => e.scrollIntoView());
      await p.waitForTimeout(1500);
      await p.screenshot({
        path: shots + "/check_" + width + "x" + height + "_paper" + i + ".png",
      });
      const out = await p
        .locator("h1, h2, h3, p, figcaption, nav a, th, td, dd, pre")
        .evaluateAll((all) =>
          all
            .filter((e) => {
              const box = e.getBoundingClientRect();
              return (
                e.checkVisibility({ opacityProperty: true }) &&
                box.bottom > 0 &&
                box.top < innerHeight &&
                (box.left < 0 || box.right > innerWidth)
              );
            })
            .map((e) => e.textContent),
        );
      assert.deepEqual(out, [], part + " overflows at " + width);
    }
    assert.deepEqual(p.errors, []);
    console.log("passed paper", width, height);
    await p.close();
  }

  const p = await open(800, 520, { reducedMotion: "no-preference" });
  const canvas = p.locator(".iris canvas"),
    cursor = () => canvas.evaluate((e) => e.style.cursor),
    picture = async () =>
      (
        await p.screenshot({ clip: { x: 215, y: 0, width: 370, height: 340 } })
      ).toString("base64"),
    still = async () => {
      let last;
      for (let i = 0; i < 60; i++) {
        const now = await picture();
        if (now === last) return;
        last = now;
        await p.waitForTimeout(400);
      }
      assert.fail("the glass never comes to rest");
    },
    middle = [400, 200];
  async function turn(angle) {
    const at = (a) => [
      middle[0] + 161 * Math.cos(a),
      middle[1] + 147 * Math.sin(a),
    ];
    for (let i = 0; i < 80 && (await cursor()) !== "grab"; i++) {
      await p.mouse.move(...at(0.5 + (i % 2) / 100));
      await p.waitForTimeout(300);
    }
    if ((await cursor()) !== "grab")
      await p.screenshot({ path: shots + "/failed.png" });
    assert.equal(await cursor(), "grab", "the ring cannot be held");
    await p.mouse.down();
    for (let i = 1; i <= 16; i++)
      await p.mouse.move(...at(0.5 + (angle * i) / 16));
    await p.mouse.up();
  }
  const kept = async () =>
    parseInt(await p.locator(".count output").innerText(), 10);
  await p.goto("https://preview.local/audited-discovery/iris/");
  await p.press_("Begin");
  await p.waitForTimeout(3000);
  await still();
  await p.mouse.move(340, 240);
  await p.mouse.move(...middle, { steps: 6 });
  await p.press_("Pour in the rest");
  await still();
  for (let i = 0; i < 60; i++) {
    const a = i * 0.5,
      d = 10 + 2.1 * i;
    await p.mouse.move(
      middle[0] + d * Math.cos(a),
      middle[1] + 0.92 * d * Math.sin(a),
    );
    await p.waitForTimeout(100);
  }
  assert.notEqual(await cursor(), "none");
  await p.mouse.move(330, 380, { steps: 5 });
  await still();
  const before = await picture();
  await p.mouse.move(400, 480, { steps: 5 });
  await p.waitForTimeout(1500);
  assert.ok((await picture()) === before, "the lamp follows to the button");
  await p.press_("Gather the brightest");
  await still();
  await turn(0.8);
  await p.waitForTimeout(500);
  const some = await kept();
  assert.ok(some > 5 && some < 60, "kept " + some);
  await still();
  await p.press_("Start again");
  await still();
  await turn(2.6);
  await p.getByText("150 kept").waitFor();
  await p.press_("See which are real");
  await p.title_("127 of 150 were luck");
  await p.press_("Add a second lamp");
  await p.press_("Switch it on");
  await p.press_("Gather the brightest");
  await still();
  await p.press_("Open it for me");
  await p.press_("See which are real");
  await p.title_("9 of 29 were luck");
  await p.press_("Let the iris decide");
  await p.press_("Gather the brightest");
  await still();
  await turn(2.6);
  await p.title_("It stops at 18");
  assert.equal(await kept(), 18);
  await p.press_("See which are real");
  await p.press_("Compare the trays");
  await still();
  await p.press_("Play again");
  await still();
  await p.mouse.move(340, 240);
  await p.mouse.move(...middle, { steps: 6 });
  await p.title_("It lights up");
  await p.press_("Pour in the rest");
  await still();
  assert.deepEqual(p.errors, []);
  console.log("passed pointer run");
  await p.close();

  const q = await open(1122, 700);
  await q.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  await q.goto("https://preview.local/audited-discovery/iris/");
  await q.waitForSelector(".flat");
  await q.press_("Begin");
  await q.press_("Move it for me");
  await q.press_("Pour in the rest");
  await q.press_("Move it for me");
  await q.press_("Gather the brightest");
  await q.press_("Open it for me");
  await q.press_("See which are real");
  await q.screenshot({ path: shots + "/flat.png" });
  await q.title_(/\d+ of 28 were luck/);
  await q.press_("Add a second lamp");
  await q.press_("Switch it on");
  await q.press_("Gather the brightest");
  await q.press_("Open it for me");
  await q.press_("See which are real");
  await q.title_("9 of 29 were luck");
  await q.press_("Let the iris decide");
  await q.press_("Gather the brightest");
  await q.press_("Open it for me");
  await q.press_("See which are real");
  await q.press_("Compare the trays");
  await q.title_("How to keep luck low");
  console.log("passed WebGL-disabled run");
} finally {
  await browser.close();
}
