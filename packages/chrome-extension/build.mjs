import * as esbuild from "esbuild";
import { cpSync, mkdirSync } from "fs";

const watch = process.argv.includes("--watch");

const distDir = "dist";
mkdirSync(distDir, { recursive: true });

// Copy static files
cpSync("manifest.json", `${distDir}/manifest.json`);
cpSync("src/popup/popup.html", `${distDir}/popup/popup.html`, { recursive: true });
cpSync("src/popup/popup.css", `${distDir}/popup/popup.css`);
mkdirSync(`${distDir}/icons`, { recursive: true });

// Copy icons if they exist
try {
  cpSync("icons", `${distDir}/icons`, { recursive: true });
} catch {
  // Icons directory may not exist yet
}

const buildOptions = {
  bundle: true,
  format: "esm",
  target: "chrome120",
  sourcemap: true,
};

// Build service worker
const bgBuild = esbuild.build({
  ...buildOptions,
  entryPoints: ["src/background/service-worker.ts"],
  outfile: `${distDir}/background.js`,
});

// Build popup
const popupBuild = esbuild.build({
  ...buildOptions,
  entryPoints: ["src/popup/popup.ts"],
  outfile: `${distDir}/popup/popup.js`,
});

await Promise.all([bgBuild, popupBuild]);

if (watch) {
  const bgCtx = await esbuild.context({
    ...buildOptions,
    entryPoints: ["src/background/service-worker.ts"],
    outfile: `${distDir}/background.js`,
  });
  const popupCtx = await esbuild.context({
    ...buildOptions,
    entryPoints: ["src/popup/popup.ts"],
    outfile: `${distDir}/popup/popup.js`,
  });
  await bgCtx.watch();
  await popupCtx.watch();
  console.log("Watching for changes...");
} else {
  console.log("Build complete!");
}
