import {
  cpSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
await import("tsx/esm");
const { Shell, Poster } = await import("./Shell.tsx");
const { Study } = await import("./Details.tsx");
const template = readFileSync("dist/index.html", "utf8");
for (const path of ["/", "/observatory/", "/observatory/filter/"]) {
  const detail = path.includes("filter");
  const html = template.replace(
    '<div id="root"></div>',
    '<div id="root">' +
      renderToString(createElement(detail ? Poster : Shell, { path })) +
      (detail
        ? '<article class="poster">' +
          renderToString(createElement(Study)) +
          "</article>"
        : "") +
      "</div>",
  );
  mkdirSync("dist" + path, { recursive: true });
  writeFileSync(
    "dist" + path + "index.html",
    detail
      ? html
          .replace("The Observatory", "The Filter")
          .replace("collection.webp", "instrument.webp")
          .replace(
            "Explore scientific discovery through working instruments.",
            "Which findings would you report? Explore Audited Discovery.",
          )
      : html,
  );
}
for (const file of [
  "AgentSSL",
  "contrastive-discovery",
  "robots.txt",
  "sitemap.xml",
  "_redirects",
])
  if (existsSync("../" + file))
    cpSync("../" + file, "dist/" + file, { recursive: true });
