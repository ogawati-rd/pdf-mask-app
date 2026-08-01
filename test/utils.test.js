import test from "node:test";
import assert from "node:assert/strict";

import {
  clamp,
  createEmptyDocState,
  makePdfId,
  migrateDocShape
} from "../src/utils.js";

test("PDF識別子はファイル情報から安定して作られる", () => {
  const file = {
    name: "study.pdf",
    size: 1234,
    lastModified: 1700000000000
  };

  assert.equal(makePdfId(file), "pdf::study.pdf::1234::1700000000000");
});

test("新規ドキュメントは既存の保存形式を維持する", () => {
  const doc = createEmptyDocState({
    id: "pdf::study.pdf::1234::1700000000000",
    name: "study.pdf",
    size: 1234,
    lastModified: 1700000000000
  });

  assert.equal(doc.schemaVersion, 32);
  assert.deepEqual(doc.pages, {});
  assert.deepEqual(doc.indexEntries, []);
  assert.equal(doc.lastPage, 1);
  assert.equal(doc.favorite, false);
});

test("旧形式の線マスクを現在の形式へ移行して学習データを残す", () => {
  const legacyDoc = {
    id: "legacy",
    pages: {
      1: {
        masks: [
          {
            id: "mask-1",
            type: "line",
            points: [{ x: 0.1, y: 0.2 }, { x: 0.7, y: 0.8 }]
          }
        ],
        annotations: [{ id: "mark-1", type: "mark", kind: "star" }]
      }
    },
    pdfBlob: { legacy: true }
  };

  const migrated = migrateDocShape(legacyDoc);
  const mask = migrated.pages[1].masks[0];

  assert.deepEqual(
    { x1: mask.x1, y1: mask.y1, x2: mask.x2, y2: mask.y2 },
    { x1: 0.1, y1: 0.2, x2: 0.7, y2: 0.8 }
  );
  assert.equal("points" in mask, false);
  assert.equal("pdfBlob" in migrated, false);
  assert.equal(migrated.pages[1].annotations.length, 1);
  assert.deepEqual(migrated.indexEntries, []);
  assert.equal(migrated.schemaVersion, 32);
});

test("マイ目次を移行後も保持する", () => {
  const migrated = migrateDocShape({
    id: "with-index",
    pages: {},
    indexEntries: [{ id: "index-1", title: "重要", page: 3, createdAt: "2026-08-01" }]
  });

  assert.deepEqual(migrated.indexEntries, [
    { id: "index-1", title: "重要", page: 3, createdAt: "2026-08-01" }
  ]);
});

test("clampは値を指定範囲に収める", () => {
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(11, 0, 10), 10);
});
