import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './feishu-fixture.mjs';
import { launchUserscript, resourceOrigin, showSettings } from './userscript-harness.mjs';

const family = 'LXGW Neo ZhiSong Screen Full';
const postScript = 'LXGWNeoZhiSongScreenFull';
const fontFixture = `${resourceOrigin}/lxgw`;
const pinnedFont = 'https://raw.githubusercontent.com/zzbyy/feishu-doc-formatter/' +
  '561bb6b7f9f57a737b6cc9f79e0364777752cef2/extension/fonts/LXGWNeoZhiSongScreenFull.ttf';

const samples = [
  ['latin', 'iAWriterMonoV-Regular', 'iA Writer Mono V', 'iaRegular'],
  ['italic', 'iAWriterMonoV-Italic', 'iA Writer Mono V Italic', 'iaItalic'],
  ['han', postScript, family],
];

async function launchFontUserscript({ localCjkMissing = false } = {}) {
  const result = await launchUserscript();
  await result.context.addInitScript(({ fixture, family, localCjkMissing }) => {
    // DevTools can bypass CSS local() and still reach an installed font by family name.
    if (localCjkMissing) {
      const NativeFontFace = FontFace;
      window.FontFace = class extends NativeFontFace {
        constructor(name, source, descriptors) {
          super(name, name === family && typeof source === 'string'
            ? 'local("OFD Missing CJK Test Face")' : source, descriptors);
        }
      };
    }
    window.__testGMRequests = [];
    window.GM_xmlhttpRequest = request => {
      window.__testGMRequests.push(request);
      const controller = new AbortController();
      void (async () => {
        try {
          const response = await fetch(fixture, {
            signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
          });
          request.onload({ status: response.status, response: await response.arrayBuffer(), finalUrl: request.url });
        } catch {
          request.onerror();
        }
      })();
      return { abort: () => controller.abort() };
    };
  }, { fixture: fontFixture, family, localCjkMissing });
  return result;
}

async function fontPage(context, url, markup, localFonts) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  await cdp.send('CSS.setLocalFontsEnabled', { enabled: localFonts });
  const resourceFonts = new Set();
  const externalFonts = [];
  page.on('request', request => {
    if (request.resourceType() !== 'font') return;
    const url = new URL(request.url());
    if (url.origin === resourceOrigin) resourceFonts.add(url.pathname.slice(1));
    else externalFonts.push(request.url());
  });
  await page.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: markup }));
  await page.goto(url);
  return { page, cdp, resourceFonts, externalFonts };
}

async function waitForCjk(page) {
  await page.waitForFunction(family => [...document.fonts].some(face =>
    face.family.replace(/^['"]|['"]$/g, '') === family && face.status === 'loaded'), family, { timeout: 15_000 });
}

async function fontRequests(page) {
  return page.evaluate(() => (window.__testGMRequests ?? []).map(request => ({
    url: request.url,
    method: request.method,
    anonymous: request.anonymous,
    responseType: request.responseType,
    referer: request.headers?.Referer,
  })));
}

const expectedRequest = {
  url: pinnedFont, method: 'GET', anonymous: true, responseType: 'arraybuffer', referer: '',
};

test('uses local faces first and renders real fallback glyphs when local fonts are disabled', async () => {
  for (const localFonts of [true, false]) {
    const { browser, context } = await launchFontUserscript({ localCjkMissing: !localFonts });
    try {
      const url = 'https://example.feishu.cn/docx/font-test';
      const markup = fixture().replace('Synthetic document paragraph',
        '<span id="latin">Writer</span><i id="italic">Italic</i><span id="han">阅读霞鹜</span>');
      const { page, cdp, resourceFonts, externalFonts } = await fontPage(context, url, markup, localFonts);
      await page.locator('[data-ofd-root]').waitFor();
      await waitForCjk(page);
      const installed = await page.evaluate(async names => {
        const available = [];
        for (const [name, alternate] of names) {
          const sources = `local("${name}"), local("${alternate}")`;
          try {
            await new FontFace('LocalLookupProbe', sources).load();
            available.push(name);
          } catch { /* This face is unavailable in this browser. */ }
        }
        document.body.getBoundingClientRect();
        await document.fonts.ready;
        return available;
      }, samples.map(([, name, alternate]) => [name, alternate]));
      const { root } = await cdp.send('DOM.getDocument');
      for (const [id, name, , resource] of samples) {
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#' + id });
        const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
        assert.ok(fonts.some(f => f.postScriptName === name && f.glyphCount > 0 && (localFonts || f.isCustomFont)),
          `${id} rendered with ${JSON.stringify(fonts)}`);
        if (resource) assert.equal(resourceFonts.has(resource), !localFonts || !installed.includes(name), `${resource} source`);
      }
      if (!localFonts) assert.equal(resourceFonts.size, 2);
      assert.deepEqual(await fontRequests(page), localFonts && installed.includes(postScript) ? [] : [expectedRequest]);
      assert.deepEqual(externalFonts, []);
    } finally {
      await browser.close();
    }
  }
});

test('reuses the verified CJK data offline in a later CoScene tab and the settings preview', async t => {
  const { browser, context } = await launchFontUserscript({ localCjkMissing: true });
  t.after(() => browser.close());
  const url = 'https://page.coscene.io/a/font-cache/';
  const documentMarkup = '<!doctype html><div class="page"><main id="doc" class="doc"><p>缓存字体</p></main></div>';
  const { page } = await fontPage(context, url, documentMarkup, false);
  await waitForCjk(page);
  assert.deepEqual(await fontRequests(page), [expectedRequest]);
  await page.waitForFunction(() => new Promise(resolve => {
    const open = indexedDB.open('ofd-reader-fonts');
    open.onerror = () => resolve(false);
    open.onsuccess = () => {
      const db = open.result;
      const count = db.transaction('font-by-digest').objectStore('font-by-digest').count();
      count.onsuccess = () => { db.close(); resolve(count.result === 1); };
    };
  }));
  await page.close();

  await context.route(fontFixture, route => route.abort());
  const offline = await fontPage(context, url, documentMarkup, false);
  await waitForCjk(offline.page);
  assert.deepEqual(await fontRequests(offline.page), []);

  const preview = await fontPage(context, 'https://page.coscene.io/', '<!doctype html><main>Index</main>', false);
  assert.equal(await preview.page.evaluate(family => [...document.fonts]
    .some(face => face.family.replace(/^['"]|['"]$/g, '') === family), family), false);
  await showSettings(preview.page);
  await waitForCjk(preview.page);
  assert.deepEqual(await fontRequests(preview.page), []);
});
