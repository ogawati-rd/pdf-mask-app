import test from "node:test";
import assert from "node:assert/strict";

import {
  createBackupFilename,
  createDocumentBackup,
  parseDocumentBackup
} from "../src/backup.js";

const pdfBytes = new TextEncoder().encode("%PDF-1.7\nmock pdf body");

test("教材名から安全なバックアップ名を作る", () => {
  assert.equal(createBackupFilename("民法/総則.pdf"), "民法-総則.pdfmask");
});

test("PDFと学習データを一つのファイルにして復元できる", async () => {
  const documentState = {
    id: "pdf::study.pdf::24::1",
    name: "study.pdf",
    size: pdfBytes.byteLength,
    pages: {
      1: {
        masks: [{ id: "mask-1", type: "rect", x: 0.1, y: 0.2, w: 0.3, h: 0.1 }],
        annotations: []
      }
    },
    indexEntries: [{ id: "index-1", title: "重要", page: 1 }]
  };
  const pdfBlob = new Blob([pdfBytes], { type: "application/pdf" });

  const backup = createDocumentBackup(documentState, pdfBlob);
  const restored = await parseDocumentBackup(backup);

  assert.deepEqual(restored.documentState, documentState);
  assert.equal(restored.pdfBlob.type, "application/pdf");
  assert.deepEqual(
    new Uint8Array(await restored.pdfBlob.arrayBuffer()),
    pdfBytes
  );
});

test("PDFを含まない壊れたファイルは拒否する", async () => {
  const badBackup = new Blob(["not-a-backup"]);
  await assert.rejects(
    () => parseDocumentBackup(badBackup),
    /バックアップファイルが正しくありません/
  );
});
