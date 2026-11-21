import { readdirSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { gzipSync } from "node:zlib";

const assetsDirectory = resolve("dist/assets");
const javascriptFiles = (directory) =>
  readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return javascriptFiles(path);
    return entry.isFile() && path.endsWith(".js") ? [path] : [];
  });

const files = javascriptFiles(assetsDirectory);
if (files.length === 0) {
  throw new Error(`No JavaScript bundles found in ${assetsDirectory}`);
}

const compressedBytes = files.reduce(
  (total, path) => total + gzipSync(readFileSync(path)).byteLength,
  0,
);
const budgetBytes = 1024 * 1024;
const compressedKiB = Math.ceil(compressedBytes / 1024);
const budgetKiB = budgetBytes / 1024;

console.log(`Compressed JavaScript: ${compressedKiB} KiB / ${budgetKiB} KiB`);
if (compressedBytes > budgetBytes) {
  throw new Error("Compressed JavaScript bundles exceed the 1 MiB budget");
}
