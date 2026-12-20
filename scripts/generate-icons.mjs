import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BG = [0x0c, 0x0b, 0x0e]; // #0c0b0e
const PANEL = [0x14, 0x12, 0x18]; // #141218
const GOLD = [0xc9, 0xa8, 0x6a]; // #c9a86a

// Build CRC32 lookup table (IEEE 802.3)
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);

  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, y * stride + stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedBoxSdf(px, py, halfW, halfH, radius) {
  const qx = Math.abs(px) - halfW + radius;
  const qy = Math.abs(py) - halfH + radius;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - radius;
}

function makeStarPolygon(outerR, innerR, angleOffset = 0) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = angleOffset + (i * Math.PI) / 4 - Math.PI / 2;
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  return pts;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const abLenSq = abx * abx + aby * aby;
  const t = abLenSq === 0 ? 0 : Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function distToPolygonEdges(px, py, poly) {
  let minDist = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const d = distToSegment(px, py, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function blendRgb(dst, src, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const inv = 1 - a;
  dst[0] = dst[0] * inv + src[0] * a;
  dst[1] = dst[1] * inv + src[1] * a;
  dst[2] = dst[2] * inv + src[2] * a;
}

function renderIcon(size) {
  const scale = 2; // 2x supersampling for clean anti-aliased edges
  const hiSize = size * scale;
  const hiBuf = new Float32Array(hiSize * hiSize * 3);

  const half = hiSize / 2;
  const panelMargin = hiSize * 0.065;
  const panelHalf = half - panelMargin;
  const panelRadius = hiSize * 0.135;
  const borderHalfStroke = Math.max(1.2, hiSize * 0.0075);

  // Safe-zone aware celestial star geometry (~66% diameter inside maskable safe area)
  const outerCircleR = hiSize * 0.285;
  const outerCircleStroke = Math.max(1.0, hiSize * 0.0045);

  const innerCircleR = hiSize * 0.19;
  const innerCircleStroke = Math.max(0.8, hiSize * 0.003);

  const mainStar = makeStarPolygon(hiSize * 0.275, hiSize * 0.056, 0);
  const diagStar = makeStarPolygon(hiSize * 0.20, hiSize * 0.041, Math.PI / 4);
  const starStroke = Math.max(0.9, hiSize * 0.004);
  const diagStroke = Math.max(0.8, hiSize * 0.0028);
  const centerDotR = hiSize * 0.025;

  const pixel = [0, 0, 0];

  for (let y = 0; y < hiSize; y++) {
    const py = y + 0.5 - half;
    for (let x = 0; x < hiSize; x++) {
      const px = x + 0.5 - half;
      const dist = Math.hypot(px, py);

      // Full-bleed opaque obsidian background (maskable-safe)
      pixel[0] = BG[0];
      pixel[1] = BG[1];
      pixel[2] = BG[2];

      // Inner rounded panel
      const panelDist = roundedBoxSdf(px, py, panelHalf, panelHalf, panelRadius);
      if (panelDist <= 0.5) {
        const fillAlpha = Math.max(0, Math.min(1, 0.5 - panelDist));
        blendRgb(pixel, PANEL, fillAlpha);
      }

      // Thin gold frame border
      const borderEdge = Math.abs(panelDist) - borderHalfStroke;
      if (borderEdge <= 0.6) {
        const strokeAlpha = Math.max(0, Math.min(1, 0.6 - borderEdge));
        blendRgb(pixel, GOLD, strokeAlpha * 0.92);
      }

      // Concentric circles
      const outerRing = Math.abs(dist - outerCircleR) - outerCircleStroke;
      if (outerRing <= 0.6) {
        blendRgb(pixel, GOLD, Math.max(0, Math.min(1, 0.6 - outerRing)) * 0.78);
      }

      const innerRing = Math.abs(dist - innerCircleR) - innerCircleStroke;
      if (innerRing <= 0.6) {
        blendRgb(pixel, GOLD, Math.max(0, Math.min(1, 0.6 - innerRing)) * 0.48);
      }

      // Secondary 45-degree 4-point star
      if (pointInPolygon(px, py, diagStar)) {
        blendRgb(pixel, GOLD, 0.1);
      }
      const diagEdge = distToPolygonEdges(px, py, diagStar) - diagStroke;
      if (diagEdge <= 0.6) {
        blendRgb(pixel, GOLD, Math.max(0, Math.min(1, 0.6 - diagEdge)) * 0.65);
      }

      // Primary 4-point star (together forming an 8-point celestial star)
      if (pointInPolygon(px, py, mainStar)) {
        blendRgb(pixel, GOLD, 0.18);
      }
      const mainEdge = distToPolygonEdges(px, py, mainStar) - starStroke;
      if (mainEdge <= 0.6) {
        blendRgb(pixel, GOLD, Math.max(0, Math.min(1, 0.6 - mainEdge)) * 0.98);
      }

      // Center gold dot
      if (dist <= centerDotR + 0.6) {
        blendRgb(pixel, GOLD, Math.max(0, Math.min(1, centerDotR + 0.6 - dist)));
      }

      const idx = (y * hiSize + x) * 3;
      hiBuf[idx] = pixel[0];
      hiBuf[idx + 1] = pixel[1];
      hiBuf[idx + 2] = pixel[2];
    }
  }

  // Downsample 2x2 box filter into final opaque RGBA buffer
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const hiIdx = ((y * scale + sy) * hiSize + (x * scale + sx)) * 3;
          r += hiBuf[hiIdx];
          g += hiBuf[hiIdx + 1];
          b += hiBuf[hiIdx + 2];
        }
      }
      const denom = scale * scale;
      const outIdx = (y * size + x) * 4;
      rgba[outIdx] = Math.round(r / denom);
      rgba[outIdx + 1] = Math.round(g / denom);
      rgba[outIdx + 2] = Math.round(b / denom);
      rgba[outIdx + 3] = 255; // Opaque
    }
  }

  return encodePngRgba(size, size, rgba);
}

const outDir = path.resolve(process.cwd(), 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [192, 512]) {
  const png = renderIcon(size);
  const outPath = path.join(outDir, `icon-${size}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
