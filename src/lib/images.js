/**
 * Build-time image lookup for diagrams.
 *
 * An image path in a diagram is a public URL, e.g.
 * "/images/diagrams/ellen-covering-email.png", which lives at
 * public/images/diagrams/... This reads its pixel size so the renderer can
 * lay the card out, or returns null when the file is not there yet — and
 * the diagram then draws a placeholder instead of failing.
 *
 * Runs at BUILD time only (it reads the disk); the browser never sees it.
 */
import fs from "node:fs";
import path from "node:path";

const PUBLIC = path.resolve("public");

export function publicImageSize(url) {
  if (!url || !url.startsWith("/")) return null;
  const file = path.join(PUBLIC, decodeURIComponent(url));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) return null;
  return sizeOf(fs.readFileSync(file), path.extname(file).toLowerCase());
}

function sizeOf(buf, ext) {
  if (ext === ".png" && buf.readUInt32BE(0) === 0x89504e47)
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (ext === ".jpg" || ext === ".jpeg") {
    let i = 2;
    while (i < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m))
        return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  if (ext === ".webp" && buf.toString("ascii", 0, 4) === "RIFF") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (chunk === "VP8 ") return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    if (chunk === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
    }
  }
  return null;
}
