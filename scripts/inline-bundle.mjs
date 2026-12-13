import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  throw new Error(`dist/index.html not found at ${indexPath}`);
}

let html = fs.readFileSync(indexPath, 'utf8');

// Inline stylesheets: <link rel="stylesheet" ... href="./assets/...">
html = html.replace(
  /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']\.\/(assets\/[^"']+)["'][^>]*>/gi,
  (_match, relPath) => {
    const cssFile = path.join(distDir, relPath);
    if (!fs.existsSync(cssFile)) {
      throw new Error(`Referenced CSS file not found: ${cssFile}`);
    }
    const rawCss = fs.readFileSync(cssFile, 'utf8');
    const safeCss = rawCss.replace(/<\/style/gi, '<\\/style');
    return `<style>${safeCss}</style>`;
  },
);

// Also support href before rel attribute order if Vite emits it
html = html.replace(
  /<link\b[^>]*href=["']\.\/(assets\/[^"']+\.css)["'][^>]*rel=["']stylesheet["'][^>]*>/gi,
  (_match, relPath) => {
    const cssFile = path.join(distDir, relPath);
    if (!fs.existsSync(cssFile)) {
      throw new Error(`Referenced CSS file not found: ${cssFile}`);
    }
    const rawCss = fs.readFileSync(cssFile, 'utf8');
    const safeCss = rawCss.replace(/<\/style/gi, '<\\/style');
    return `<style>${safeCss}</style>`;
  },
);

// Inline module scripts: <script type="module" ... src="./assets/..."></script>
html = html.replace(
  /<script\b[^>]*type=["']module["'][^>]*src=["']\.\/(assets\/[^"']+)["'][^>]*>\s*<\/script>/gi,
  (_match, relPath) => {
    const jsFile = path.join(distDir, relPath);
    if (!fs.existsSync(jsFile)) {
      throw new Error(`Referenced JS file not found: ${jsFile}`);
    }
    const rawJs = fs.readFileSync(jsFile, 'utf8');
    const safeJs = rawJs.replace(/<\/script/gi, '<\\/script');
    return `<script type="module">${safeJs}</script>`;
  },
);

fs.writeFileSync(indexPath, html, 'utf8');

// Remove dist/assets directory now that CSS & JS are inlined
const assetsDir = path.join(distDir, 'assets');
if (fs.existsSync(assetsDir)) {
  fs.rmSync(assetsDir, { recursive: true, force: true });
}

// Create .nojekyll to disable Jekyll processing on GitHub Pages
fs.writeFileSync(path.join(distDir, '.nojekyll'), '', 'utf8');

const finalBytes = fs.statSync(indexPath).size;
console.log(`Inlined CSS + JS into dist/index.html (${finalBytes} bytes) and created dist/.nojekyll.`);
