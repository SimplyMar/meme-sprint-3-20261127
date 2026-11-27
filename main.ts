// Writes a validated 1024x1024 PNG meme to /output/entry.png.
// Offline, deterministic, zero external dependencies.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_BYTES = 1_048_576;
const MAX_DIM = 1024;
const OUTPUT_PATH = "/output/entry.png";

function readValidatedPng(sourcePath: string): Buffer {
  const bytes = readFileSync(sourcePath);
  if (bytes.byteLength < 24 || !bytes.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error("entry.png does not start with a valid PNG signature");
  }
  if (bytes.byteLength > MAX_BYTES) {
    throw new Error(`entry.png exceeds ${MAX_BYTES} bytes (${bytes.byteLength})`);
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width < 1 || height < 1 || width > MAX_DIM || height > MAX_DIM) {
    throw new Error(`entry.png dimensions ${width}x${height} exceed ${MAX_DIM}x${MAX_DIM}`);
  }
  return bytes;
}

function assertPngChunkIntegrity(bytes: Buffer): void {
  const ihdrTag = bytes.subarray(12, 16).toString("ascii");
  if (ihdrTag !== "IHDR") {
    throw new Error(`Expected IHDR chunk at byte 12, found ${ihdrTag}`);
  }
  const iendTag = bytes.subarray(bytes.byteLength - 8, bytes.byteLength - 4).toString("ascii");
  if (iendTag !== "IEND") {
    throw new Error(`Expected IEND chunk at end of PNG, found ${iendTag}`);
  }
}

const source = resolve(import.meta.dirname, "entry.png");
const payload = readValidatedPng(source);
assertPngChunkIntegrity(payload);
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? dirname(OUTPUT_PATH);
const destPath = resolve(outputDir, "entry.png");
mkdirSync(outputDir, { recursive: true, mode: 0o755 });
writeFileSync(destPath, payload, { mode: 0o644 });
try {
  chmodSync(destPath, 0o644);
} catch {
  // Ignore on non-POSIX filesystems.
}
