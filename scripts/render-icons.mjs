// Rebuild with node scripts/render-icons.mjs after installing Playwright's Chromium.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const destination = new URL('../extension/icons/', import.meta.url);
await mkdir(destination, { recursive: true });

const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  for (const size of [16, 24, 32, 48, 128]) {
    const png = await page.evaluate(size => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      const compact = size <= 24;
      ctx.scale(size / 128, size / 128);
      function fill(path, color) {
        ctx.fillStyle = color;
        ctx.fill(new Path2D(path));
      }

      // Folded page with a light cut edge that stays visible on dark toolbars.
      const paper = new Path2D('M25 6 H77 L114 43 V111 Q114 122 103 122 H25 Q14 122 14 111 V17 Q14 6 25 6 Z');
      const ink = ctx.createLinearGradient(24, 10, 101, 118);
      ink.addColorStop(0, '#8663DC');
      ink.addColorStop(0.56, '#6846BD');
      ink.addColorStop(1, '#523092');
      ctx.fillStyle = ink;
      ctx.fill(paper);
      ctx.save();
      ctx.clip(paper);
      ctx.strokeStyle = '#A58ADE';
      ctx.lineWidth = compact ? 3 : 2;
      ctx.stroke(paper);
      fill('M76 6 L114 43 V49 L82 42 Q74 40 74 32 Z', '#50318E');
      fill('M77 6 L114 43 L85 39 Q77 38 77 30 Z', '#CFBDF5');
      ctx.restore();

      // A drop cap and two lines of type. At toolbar sizes its serifs become solid blocks.
      if (compact) {
        fill('M24 48 H72 V64 H64 V56 H56 V88 H64 V96 H32 V88 H40 V56 H32 V64 H24 Z', '#FFFFFF');
        ctx.fillStyle = '#F2EAFE';
        ctx.fillRect(80, 64, 24, 8);
        ctx.fillRect(72, 80, 32, 8);
      } else {
        fill('M26 46 H75 L77 62 H73 Q69 53 58 53 H57 V85 Q57 90 66 91 V95 H35 V91 Q44 90 44 85 V53 H43 Q32 53 29 62 H25 Z', '#FFFFFF');
        fill('M81 64 H101 Q103 64 103 66 V69 Q103 71 101 71 H81 Q79 71 79 69 V66 Q79 64 81 64 Z', '#F2EAFE');
        fill('M71 80 H101 Q103 80 103 82 V85 Q103 87 101 87 H71 Q69 87 69 85 V82 Q69 80 71 80 Z', '#F2EAFE');
      }
      return canvas.toDataURL('image/png').split(',')[1];
    }, size);
    await writeFile(new URL(`icon-${size}.png`, destination), Buffer.from(png, 'base64'));
  }
} finally {
  await browser.close();
}
