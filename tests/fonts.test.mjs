import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { fixture } from './feishu-fixture.mjs';

const extension = fileURLToPath(new URL('../extension/', import.meta.url));
const samples = [
  ['latin', 'iAWriterMonoV-Regular', 'iAWriterMonoV.ttf'],
  ['italic', 'iAWriterMonoV-Italic', 'iAWriterMonoV-Italic.ttf'],
  ['han', 'LXGWNeoZhiSongScreenFull', 'LXGWNeoZhiSongScreenFull.ttf'],
];

test('renders local fonts when available and packaged glyphs when local lookup is disabled', async () => {
  for (const localFonts of [true, false]) {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    });
    try {
      const page = context.pages()[0];
      const cdp = await context.newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      await cdp.send('CSS.setLocalFontsEnabled', { enabled: localFonts });
      const loaded = new Set();
      const external = [];
      page.on('request', request => {
        if (request.resourceType() !== 'font') return;
        const url = new URL(request.url());
        if (url.protocol === 'chrome-extension:') loaded.add(url.pathname.split('/').pop());
        else external.push(request.url());
      });
      const url = 'https://example.feishu.cn/docx/font-test';
      const markup = fixture().replace('Synthetic document paragraph',
        '<span id="latin">Writer</span><i id="italic">Italic</i><span id="han">阅读霞鹜</span>');
      await page.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: markup }));
      await page.goto(url);
      await page.locator('[data-ofd-root]').waitFor();
      const installed = await page.evaluate(async names => {
        const available = [];
        for (const name of names) {
          try {
            await new FontFace('LocalLookupProbe', 'local("' + name + '")').load();
            available.push(name);
          } catch { /* This face is not available locally on this test machine. */ }
        }
        document.body.getBoundingClientRect();
        await document.fonts.ready;
        return available;
      }, samples.map(([, name]) => name));
      const { root } = await cdp.send('DOM.getDocument');
      for (const [id, name, filename] of samples) {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#' + id });
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
        assert.ok(fonts.some(f => f.postScriptName === name && f.glyphCount > 0 && (localFonts || f.isCustomFont)),
          id + ' rendered with ' + JSON.stringify(fonts));
        assert.equal(loaded.has(filename), !localFonts || !installed.includes(name), filename + ' source');
      }
      if (!localFonts) assert.equal(loaded.size, 3);
      assert.deepEqual(external, []);
    } finally {
      await context.close();
    }
  }
});
