/**
 * Vite ビルド後に dist/precache-manifest.json を生成する。
 * Service Worker が install 時に JS/CSS などハッシュ付きアセットを先読みできるようにする。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const distDir = "dist";
const indexPath = join(distDir, "index.html");

const html = readFileSync(indexPath, "utf8");
const urls = new Set([
  "index.html",
  "manifest.json",
  "favicon.svg",
  "sw.js",
]);

for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/g)) {
  const value = match[1];
  if (
    value.startsWith("http://") ||
    value.startsWith("https://") ||
    value.startsWith("//") ||
    value.startsWith("data:")
  ) {
    continue;
  }
  const normalized = value.replace(/^\//, "");
  urls.add(normalized);
}

const manifest = {
  version: "build",
  generatedAt: new Date().toISOString(),
  urls: [...urls].sort(),
};

writeFileSync(
  join(distDir, "precache-manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  "utf8",
);

console.log(`precache-manifest.json: ${manifest.urls.length} URLs`);
