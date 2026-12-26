// pdf.js loads its worker, fonts and image decoders by URL, so they must be public files.
// The version is part of the path, so an upgrade never mixes with files a browser has cached.
import { cp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const packageFile = createRequire(import.meta.url).resolve("pdfjs-dist/package.json");
const { version } = JSON.parse(await readFile(packageFile, "utf8"));
const source = path.dirname(packageFile);
const target = path.join(import.meta.dirname, "../public/pdfjs");

await rm(target, { recursive: true, force: true });
await Promise.all([
  cp(
    path.join(source, "build/pdf.worker.min.mjs"),
    path.join(target, version, "pdf.worker.min.mjs"),
  ),
  ...["cmaps", "iccs", "standard_fonts", "wasm"].map((folder) =>
    cp(path.join(source, folder), path.join(target, version, folder), { recursive: true }),
  ),
]);
