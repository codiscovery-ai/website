// Regenerate light.bin after changing model.ts, light.ts or bake.ts.
import { writeFile } from "node:fs/promises";
import { withModule } from "./page.mjs";

await withModule("bake.ts", async (page) => {
  const base64 = await page.evaluate(
    async (rays) => {
      const { bake } = await import("/module.js");
      const blob = new Blob(bake(rays));
      return new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result.split(",")[1]);
        reader.readAsDataURL(blob);
      });
    },
    Number(process.argv[2] ?? 160),
  );
  const bytes = Buffer.from(base64, "base64");
  await writeFile("light.bin", bytes);
  console.log("light.bin", bytes.length);
});
