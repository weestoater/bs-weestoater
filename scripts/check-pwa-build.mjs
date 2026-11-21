import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const outputDirectory = resolve("dist");
const manifestPath = resolve(outputDirectory, "manifest.webmanifest");
const serviceWorkerPath = resolve(outputDirectory, "sw.js");

if (!existsSync(manifestPath)) {
  throw new Error("PWA manifest is missing from dist/");
}
if (!existsSync(serviceWorkerPath)) {
  throw new Error("PWA service worker is missing from dist/");
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
if (!manifest.name || !manifest.icons?.length) {
  throw new Error("PWA manifest must define a name and at least one icon");
}

for (const icon of manifest.icons) {
  const iconPath = resolve(outputDirectory, icon.src.replace(/^\/+/, ""));
  if (!existsSync(iconPath)) {
    throw new Error(`PWA manifest icon is missing from dist/: ${icon.src}`);
  }
}

console.log("PWA manifest, service worker, and referenced icons are present.");
