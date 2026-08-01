import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(fileURLToPath(new URL("..", import.meta.url)));

test("Service Workerの事前キャッシュ対象がすべて存在する", async () => {
  const source = await readFile(path.join(projectRoot, "service-worker.js"), "utf8");
  const arrayMatch = source.match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);

  assert.ok(arrayMatch, "PRECACHE_URLSが見つかりません");

  const assetUrls = [...arrayMatch[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.ok(assetUrls.length > 0, "事前キャッシュ対象が空です");

  await Promise.all(
    assetUrls
      .filter((assetUrl) => assetUrl !== "./")
      .map(async (assetUrl) => {
        const relativePath = assetUrl.replace(/^\.\//, "").split("?")[0];
        await access(path.join(projectRoot, relativePath));
      })
  );
});

test("HTMLとService Workerのキャッシュ番号が一致する", async () => {
  const [html, worker] = await Promise.all([
    readFile(path.join(projectRoot, "index.html"), "utf8"),
    readFile(path.join(projectRoot, "service-worker.js"), "utf8")
  ]);

  const htmlVersions = [...html.matchAll(/(?:style\.css|app\.js)\?v=(\d+)/g)]
    .map((match) => match[1]);
  const workerVersion = worker.match(/CACHE_NAME = `\$\{CACHE_PREFIX\}v(\d+)`/)?.[1];

  assert.deepEqual(htmlVersions, ["34", "34"]);
  assert.equal(workerVersion, "34");
  assert.match(worker, /key\.startsWith\(CACHE_PREFIX\)/);
});

test("PWAマニフェストは相対URLで起動する", async () => {
  const manifest = JSON.parse(
    await readFile(path.join(projectRoot, "manifest.json"), "utf8")
  );

  assert.equal(manifest.start_url, "./index.html");
  assert.equal(manifest.display, "standalone");
});

test("アプリが参照する画面要素はHTMLにすべて存在する", async () => {
  const [html, appSource] = await Promise.all([
    readFile(path.join(projectRoot, "index.html"), "utf8"),
    readFile(path.join(projectRoot, "src/app-core.js"), "utf8")
  ]);
  const htmlIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  const referencedIds = [...appSource.matchAll(/getElementById\("([^"]+)"\)/g)]
    .map((match) => match[1]);

  assert.deepEqual(
    referencedIds.filter((id) => !htmlIds.has(id)),
    []
  );
});
