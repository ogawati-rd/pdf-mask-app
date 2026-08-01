const BACKUP_MAGIC = "PDFMASK1";
const BACKUP_FORMAT = "pdf-mask-app-backup";
const BACKUP_VERSION = 1;
const HEADER_BYTES = 12;
const MAX_METADATA_BYTES = 50 * 1024 * 1024;

export function createBackupFilename(documentName) {
  const baseName = String(documentName || "教材")
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|]/g, "-")
    .trim() || "教材";
  return `${baseName}.pdfmask`;
}

export function createDocumentBackup(documentState, pdfBlob) {
  if (!documentState?.id || !documentState?.name) {
    throw new Error("教材データが正しくありません。");
  }
  if (!(pdfBlob instanceof Blob) || pdfBlob.size === 0) {
    throw new Error("PDF本体が見つかりません。");
  }

  const metadata = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    document: documentState
  };
  const metadataBytes = new TextEncoder().encode(JSON.stringify(metadata));
  const header = new ArrayBuffer(HEADER_BYTES);
  const headerBytes = new Uint8Array(header);
  headerBytes.set(new TextEncoder().encode(BACKUP_MAGIC), 0);
  new DataView(header).setUint32(8, metadataBytes.byteLength, false);

  return new Blob(
    [header, metadataBytes, pdfBlob],
    { type: "application/x-pdf-mask-backup" }
  );
}

export async function parseDocumentBackup(backupBlob) {
  if (!(backupBlob instanceof Blob) || backupBlob.size <= HEADER_BYTES) {
    throw new Error("バックアップファイルが正しくありません。");
  }

  const header = await backupBlob.slice(0, HEADER_BYTES).arrayBuffer();
  const magic = new TextDecoder().decode(new Uint8Array(header, 0, 8));
  const metadataLength = new DataView(header).getUint32(8, false);

  if (magic !== BACKUP_MAGIC) {
    throw new Error("PDF暗記アプリのバックアップではありません。");
  }
  if (
    metadataLength <= 0 ||
    metadataLength > MAX_METADATA_BYTES ||
    HEADER_BYTES + metadataLength >= backupBlob.size
  ) {
    throw new Error("バックアップの構造が壊れています。");
  }

  let metadata;
  try {
    const metadataText = await backupBlob
      .slice(HEADER_BYTES, HEADER_BYTES + metadataLength)
      .text();
    metadata = JSON.parse(metadataText);
  } catch {
    throw new Error("バックアップ情報を読み取れませんでした。");
  }

  const documentState = metadata?.document;
  if (
    metadata?.format !== BACKUP_FORMAT ||
    metadata?.version !== BACKUP_VERSION ||
    !documentState?.id ||
    !documentState?.name ||
    typeof documentState.pages !== "object"
  ) {
    throw new Error("対応していないバックアップ形式です。");
  }

  const pdfBlob = backupBlob.slice(
    HEADER_BYTES + metadataLength,
    backupBlob.size,
    "application/pdf"
  );
  const signatureArea = new TextDecoder().decode(
    new Uint8Array(await pdfBlob.slice(0, 1024).arrayBuffer())
  );
  if (!signatureArea.includes("%PDF-")) {
    throw new Error("バックアップ内のPDFが壊れています。");
  }

  return {
    documentState,
    pdfBlob,
    exportedAt: metadata.exportedAt || null
  };
}
