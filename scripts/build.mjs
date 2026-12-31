import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");

const isWatch = process.argv.includes("--watch");

async function copyStaticAssets() {
  await mkdir(path.join(distDir, "icons"), { recursive: true });
  await cp(
    path.join(srcDir, "manifest.json"),
    path.join(distDir, "manifest.json"),
  );
  await cp(
    path.join(srcDir, "popup", "popup.html"),
    path.join(distDir, "popup.html"),
  );
  await cp(
    path.join(srcDir, "popup", "popup.css"),
    path.join(distDir, "popup.css"),
  );
  await cp(path.join(srcDir, "icons"), path.join(distDir, "icons"), {
    recursive: true,
  });
}

const buildOptions = {
  entryPoints: {
    background: path.join(srcDir, "background", "index.ts"),
    popup: path.join(srcDir, "popup", "popup.ts"),
  },
  outdir: distDir,
  bundle: true,
  format: "esm",
  target: ["firefox115"],
  sourcemap: false,
  logLevel: "info",
};

await rm(distDir, { recursive: true, force: true });
await copyStaticAssets();

if (isWatch) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  console.log("Watching for changes...");
} else {
  await esbuild.build(buildOptions);
}
