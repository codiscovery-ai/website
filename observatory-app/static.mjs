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
const template = readFileSync("dist/index.html", "utf8");
for (const path of ["/", "/audited-discovery/iris/"]) {
  const detail = path.includes("iris");
  const html = template.replace(
    '<div id="root"></div>',
    '<div id="root">' +
      renderToString(createElement(detail ? Poster : Shell, { path })) +
      "</div>",
  );
  mkdirSync("dist" + path, { recursive: true });
  writeFileSync(
    "dist" + path + "index.html",
    detail
      ? html
          .replace(
            /<title>[^<]*<\/title>/,
            "<title>The Iris · CoDiscovery</title>",
          )
          .replace('codiscovery.ai/"', 'codiscovery.ai/audited-discovery/"')
          .replace("/home.svg", "/iris.png")
          .replace("collection.webp", "instrument.webp")
          .replace(
            "Research on open-ended scientific discovery with LLM agents.",
            "Not everything that shines is true. Light 150 glass spheres and see which are discoveries and which are luck.",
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
