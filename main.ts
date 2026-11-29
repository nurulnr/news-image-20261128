// news-image-20261128 entry (Node 22, standard library only).
//
// The front page itself lives in entry.png beside this file: a dense
// 1024x1024 newspaper page summing up Saturday 28 November 2026 in
// 45 stories. This program only copies that image to the output
// directory the grader provides, then reports on stderr if the picture
// breaks any of the gate's limits (at most 1 MiB, at most 1024x1024).
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The copy is byte-identical on every run and touches no network.

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, "entry.png");
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, join(outDir, "entry.png"));

  const problems = checkPicture(source);
  for (const p of problems) console.error(p);
}

type Dims = { width: number; height: number };

// Read a PNG's or JPEG's pixel size from its opening bytes, or null when
// the bytes are neither format. PNG keeps it in the IHDR chunk; JPEG in
// its first frame header, found by walking the segment markers.
function readDims(buf: Buffer): Dims | null {
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (buf.length >= 24 && pngMagic.every((b, i) => buf[i] === b)) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length < 3 || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) {
    return null;
  }
  let pos = 2;
  while (pos + 9 < buf.length && buf[pos] === 0xff) {
    const marker = buf[pos + 1]!;
    if (marker === 0xff) {
      pos += 1;
    } else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      pos += 2;
    } else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 &&
               marker !== 0xc8 && marker !== 0xcc) {
      return { width: buf.readUInt16BE(pos + 7), height: buf.readUInt16BE(pos + 5) };
    } else if (marker === 0xd9 || marker === 0xda) {
      return null;
    } else {
      pos += 2 + buf.readUInt16BE(pos + 2);
    }
  }
  return null;
}

// Every gate limit the picture breaks, as one warning line each; the
// program still copies the file, so a local run surfaces the problem
// before the entry is submitted.
function checkPicture(path: string): string[] {
  const bytes = statSync(path).size;
  const head = readFileSync(path).subarray(0, Math.min(bytes, 4 * 1024 * 1024));
  const dims = readDims(head);
  const warnings: string[] = [];
  if (bytes > MAX_BYTES) {
    warnings.push(`entry.png is ${bytes.toLocaleString("en-US")} bytes, over the ${MAX_BYTES.toLocaleString("en-US")}-byte cap`);
  }
  if (dims === null) {
    warnings.push("entry.png is neither a PNG nor a JPEG the gate can measure");
  } else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    warnings.push(`entry.png is ${dims.width}x${dims.height}px, over the ${MAX_SIDE}x${MAX_SIDE} cap`);
  }
  return warnings;
}

main();
