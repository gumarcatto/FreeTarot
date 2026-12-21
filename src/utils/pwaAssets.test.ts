import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function readPngHeader(filePath: string) {
  const buf = fs.readFileSync(filePath);
  const signature = buf.subarray(0, 8);
  const chunkType = buf.subarray(12, 16).toString('ascii');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25];
  return { size: buf.length, signature, chunkType, width, height, colorType };
}

describe('Qualidade de Assets PWA', () => {
  it('gera ícones PNG válidos (IHDR, dimensões exatas e > 1000 bytes)', () => {
    for (const expectedSize of [192, 512]) {
      const iconPath = path.resolve(process.cwd(), 'public', 'icons', `icon-${expectedSize}.png`);
      expect(fs.existsSync(iconPath), `Ícone ausente: ${iconPath}`).toBe(true);

      const header = readPngHeader(iconPath);
      expect(header.size).toBeGreaterThan(1000);
      expect(header.signature.equals(PNG_SIGNATURE)).toBe(true);
      expect(header.chunkType).toBe('IHDR');
      expect(header.width).toBe(expectedSize);
      expect(header.height).toBe(expectedSize);
      expect(header.colorType).toBe(6); // RGBA
    }
  });

  it('manifest.webmanifest declara PNGs 192x192 e 512x512 com purpose any e maskable separados', () => {
    const manifestPath = path.resolve(process.cwd(), 'public', 'manifest.webmanifest');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
    };

    for (const dim of ['192', '512']) {
      for (const purpose of ['any', 'maskable']) {
        const found = manifest.icons.find(
          (icon) =>
            icon.src === `./icons/icon-${dim}.png` &&
            icon.sizes === `${dim}x${dim}` &&
            icon.type === 'image/png' &&
            icon.purpose === purpose,
        );
        expect(found, `Manifest sem entrada PNG ${dim}x${dim} (${purpose})`).toBeDefined();
      }
    }
  });

  it('index.html aponta apple-touch-icon para ./icons/icon-192.png mantendo favicon SVG', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('<link rel="apple-touch-icon" href="./icons/icon-192.png" />');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="./icons/icon-192.svg" />');
  });

  it('public/sw.js usa CACHE_NAME freetarot-rws-v5 e lista ícones PNG em SHELL_ASSETS', () => {
    const sw = fs.readFileSync(path.resolve(process.cwd(), 'public', 'sw.js'), 'utf8');
    expect(sw).toContain("const CACHE_NAME = 'freetarot-rws-v5';");
    expect(sw).toContain("'./icons/icon-192.png'");
    expect(sw).toContain("'./icons/icon-512.png'");
    expect(sw).toContain("'./icons/icon-192.svg'");
    expect(sw).toContain("'./icons/icon-512.svg'");
  });
});
