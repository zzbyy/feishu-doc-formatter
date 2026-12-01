import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import {
  documentMarkup,
  editableTableFixture,
  fixture,
  hydrationFixture,
  paragraph,
  stickyTableMarkup,
} from './feishu-fixture.mjs';

const userscriptUrl = new URL('../feishu-doc-formatter.user.js', import.meta.url);
const manifestUrl = new URL('../extension/manifest.json', import.meta.url);
const feishu = 'https://tenant.feishu.cn';
const lark = 'https://tenant.larksuite.com';
const rootSelector = '#page[data-ofd-root]';

let browser;
let userscriptSource;

before(async () => {
  userscriptSource = await readFile(userscriptUrl, 'utf8');
  browser = await chromium.launch({ channel: 'chromium' });
});

after(async () => {
  await browser?.close();
});

async function createGMHarness() {
  const store = new Map();
  const contexts = new Set();

  async function openPage(t, url, options) {
    const context = await browser.newContext({
      colorScheme: 'light',
      viewport: { width: 1320, height: 900 },
    });
    context.setDefaultTimeout(5000);
    await context.route(/^https?:\/\//, route => route.abort());

    const page = await context.newPage();
    const externalRequests = [];
    page.on('request', req => {
      if (req.url() !== url) externalRequests.push(req.url());
    });

    const pageEntry = { page, context };
    contexts.add(pageEntry);
    t.after(async () => {
      contexts.delete(pageEntry);
      await context.close();
    });

    // Expose a bridge so GM_setValue / GM_deleteValue sync across pages in this harness.
    await page.exposeFunction('__gmBridgeWrite', async (op, key, value) => {
      const oldValue = store.get(key);
      if (op === 'set') store.set(key, value);
      else if (op === 'delete') store.delete(key);
      const newValue = store.get(key);

      for (const other of contexts) {
        if (other.page === page || other.page.isClosed()) continue;
        await other.page.evaluate(({ op, key, oldValue, newValue }) => {
          window.__gmRemoteSync?.(op, key, oldValue, newValue);
        }, { op, key, oldValue, newValue }).catch(() => {});
      }
    });

    const initialEntries = Object.fromEntries(store.entries());
    await page.addInitScript(({ initial }) => {
      const local = new Map(Object.entries(initial));
      const listeners = new Map();
      const menuCommands = new Map();
      let nextMenuId = 1;

      window.__gmMenuCommands = menuCommands;
      window.__gmInvokeMenu = (labelSubstring) => {
        for (const entry of menuCommands.values()) {
          if (entry.caption.includes(labelSubstring)) {
            entry.callback();
            return true;
          }
        }
        return false;
      };
      window.__gmRemoteSync = (op, key, oldValue, newValue) => {
        if (op === 'set') local.set(key, newValue);
        else if (op === 'delete') local.delete(key);
        const cbs = listeners.get(key);
        if (cbs) {
          for (const cb of cbs) cb(key, oldValue, newValue, true);
        }
      };

      window.GM_getValue = (key, fallback) => (local.has(key) ? local.get(key) : fallback);
      window.GM_setValue = (key, value) => {
        local.set(key, value);
        void window.__gmBridgeWrite('set', key, value);
      };
      window.GM_deleteValue = (key) => {
        local.delete(key);
        void window.__gmBridgeWrite('delete', key, undefined);
      };
      window.GM_addValueChangeListener = (key, cb) => {
        if (!listeners.has(key)) listeners.set(key, new Set());
        listeners.get(key).add(cb);
        return () => listeners.get(key)?.delete(cb);
      };
      window.GM_registerMenuCommand = (caption, callback) => {
        const id = nextMenuId++;
        menuCommands.set(id, { caption, callback });
        return id;
      };
      window.GM_unregisterMenuCommand = (id) => {
        menuCommands.delete(id);
      };
    }, { initial: initialEntries });

    await page.route(url, route => route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: fixture(options),
    }));

    await page.goto(url);
    await page.evaluate(source => {
      const fn = new Function(source);
      fn();
    }, userscriptSource);

    return { page, externalRequests };
  }

  return { openPage, store };
}

function styles(page, selector, properties) {
  return page.locator(selector).evaluate((element, properties) => {
    const computed = getComputedStyle(element);
    return Object.fromEntries(properties.map(property => [
      property,
      computed.getPropertyValue(property).trim(),
    ]));
  }, properties);
}

async function waitForStyle(page, selector, property, value) {
  await page.waitForFunction(({ selector, property, value }) => {
    const element = document.querySelector(selector);
    return element && getComputedStyle(element).getPropertyValue(property).trim() === value;
  }, { selector, property, value });
}

test('userscript metadata matches manifest and contains no unsafe APIs', async () => {
  const manifest = JSON.parse(await readFile(manifestUrl, 'utf8'));
  const headerMatch = userscriptSource.match(/\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/);
  assert.ok(headerMatch, 'Missing UserScript metadata header');
  const header = headerMatch[1];

  assert.match(header, new RegExp(`@version\\s+${manifest.version.replaceAll('.', '\\.')}`));
  for (const pattern of manifest.content_scripts[0].matches) {
    assert.ok(header.includes(`@match        ${pattern}`), `Missing @match for ${pattern}`);
  }
  assert.match(header, /@run-at\s+document-idle/);

  // Security hygiene: no eval, innerHTML, fetch, XHR, or unsafeWindow.
  assert.doesNotMatch(userscriptSource, /\beval\s*\(/);
  assert.doesNotMatch(userscriptSource, /\bnew Function\b/);
  assert.doesNotMatch(userscriptSource, /\.innerHTML\b/);
  assert.doesNotMatch(userscriptSource, /\bfetch\s*\(/);
  assert.doesNotMatch(userscriptSource, /\bXMLHttpRequest\b/);
  assert.doesNotMatch(userscriptSource, /\bunsafeWindow\b/);
});

test('formats the document, leaves chrome untouched, and makes zero external requests', async t => {
  const harness = await createGMHarness();
  const { page, externalRequests } = await harness.openPage(t, `${feishu}/docx/synthetic-document`);
  await page.locator(rootSelector).waitFor();

  const title = await styles(page, '#title .ace-line', ['font-size', 'text-align']);
  const firstHeading = await styles(page, '#heading1 .ace-line', ['font-size', 'font-weight']);
  const secondHeading = await styles(page, '#heading2 .ace-line', ['font-size']);
  const prose = await styles(page, '#paragraph .ace-line', ['font-size', 'line-height']);
  assert.equal(title['font-size'], '23.375px');
  assert.equal(title['text-align'], 'right');
  assert.equal(firstHeading['font-size'], '19.125px');
  assert.equal(firstHeading['font-weight'], '600');
  assert.equal(secondHeading['font-size'], '17.85px');
  assert.equal(prose['font-size'], '17px');
  assert.equal(prose['line-height'], '27.625px');
  assert.equal(await page.locator('#paragraph').evaluate(el => el.getBoundingClientRect().width), 800);
  assert.equal((await styles(page, '#cell .ace-line', ['font-size']))['font-size'], '14.161px');
  assert.equal((await styles(page, '#code .code-line-wrapper', ['font-size']))['font-size'], '13.6px');
  assert.equal((await styles(page, '#code .code-hljs-number', ['color'])).color, 'rgb(122, 62, 157)');

  for (const selector of ['#app-header', '#app-tool', '#comments']) {
    assert.deepEqual(
      await styles(page, selector, ['color', 'font-size']),
      { color: 'rgb(9, 41, 87)', 'font-size': '14px' },
    );
  }
  assert.deepEqual(externalRequests, []);
});

test('follows dark/light colour scheme and supports hydration + delayed wiki mount', async t => {
  const harness = await createGMHarness();
  const { page: larkPage } = await harness.openPage(t, `${lark}/docx/synthetic-appearance`, hydrationFixture);
  await larkPage.locator(rootSelector).waitFor();

  assert.equal((await styles(larkPage, '#canvas', ['background-color']))['background-color'], 'rgb(255, 255, 255)');
  await larkPage.emulateMedia({ colorScheme: 'dark' });
  assert.equal((await styles(larkPage, '#canvas', ['background-color']))['background-color'], 'rgb(38, 38, 38)');
  assert.equal((await styles(larkPage, '#callout .callout-block', ['background-color']))['background-color'], 'rgb(33, 33, 33)');
  assert.equal((await styles(larkPage, '#callout-text .ace-line', ['color'])).color, 'rgb(255, 255, 255)');

  const { page: wikiPage } = await harness.openPage(t, `${feishu}/wiki/synthetic-page`, { hasDocument: false });
  assert.equal(await wikiPage.locator('[data-ofd-root]').count(), 0);
  await wikiPage.locator('#workspace').evaluate((ws, markup) => ws.insertAdjacentHTML('beforeend', markup), documentMarkup);
  await wikiPage.locator(rootSelector).waitFor();
  await wikiPage.locator('#body').evaluate((b, markup) => b.insertAdjacentHTML('beforeend', markup), paragraph('later', 'Later text'));
  await wikiPage.locator('#later[data-ofd-block="paragraph"]').waitFor();
});

test('opens Shadow DOM settings modal, previews live, syncs across tabs, validates, and resets', async t => {
  const harness = await createGMHarness();
  const { page: docA } = await harness.openPage(t, `${feishu}/docx/doc-a`);
  const { page: docB } = await harness.openPage(t, `${feishu}/docx/doc-b`);
  await docA.locator(rootSelector).waitFor();
  await docB.locator(rootSelector).waitFor();

  // Floating button is mounted inside Shadow DOM and visible on document routes.
  const fab = docA.locator('#ofd-userscript-host #ofd-fab');
  await fab.waitFor({ state: 'visible' });
  await fab.click();

  const dialog = docA.locator('#ofd-userscript-host [role="dialog"]');
  await dialog.waitFor({ state: 'visible' });

  // Edit settings and verify live preview updates before saving.
  await docA.locator('#ofd-userscript-host #bodySize').fill('20');
  await docA.locator('#ofd-userscript-host #lineWidth').fill('640');
  await docA.locator('#ofd-userscript-host #titleAlign').selectOption('center');
  await docA.locator('#ofd-userscript-host #tableWidthMode').selectOption('content');

  // Verify live preview inside Shadow DOM reflects draft immediately while document stays at 17px.
  await docA.waitForFunction(() => {
    const shadow = document.querySelector('#ofd-userscript-host')?.shadowRoot;
    const p = shadow?.querySelector('#preview [data-ofd-block="paragraph"]');
    return p && getComputedStyle(p).fontSize === '20px';
  });
  assert.equal((await styles(docA, '#paragraph .ace-line', ['font-size']))['font-size'], '17px');

  // Save and verify BOTH Tab A and Tab B update immediately.
  await docA.locator('#ofd-userscript-host button[form="settings"]').click();
  await docA.locator('#ofd-userscript-host #status').getByText('设置已保存').waitFor();

  await waitForStyle(docA, '#paragraph .ace-line', 'font-size', '20px');
  await waitForStyle(docA, '#paragraph', 'width', '640px');
  await waitForStyle(docA, '#title .ace-line', 'text-align', 'center');
  await waitForStyle(docA, '#native-table', 'width', '640px');

  await waitForStyle(docB, '#paragraph .ace-line', 'font-size', '20px');
  await waitForStyle(docB, '#paragraph', 'width', '640px');

  // Validation error blocks invalid saves.
  await docA.locator('#ofd-userscript-host #bodySize').fill('999');
  await docA.locator('#ofd-userscript-host button[form="settings"]').click();
  await docA.locator('#ofd-userscript-host #status').getByText('请检查标出的字段。').waitFor();
  assert.equal((await styles(docA, '#paragraph .ace-line', ['font-size']))['font-size'], '20px');

  // Reset restores defaults across both tabs.
  await docA.locator('#ofd-userscript-host #reset').click();
  await docA.locator('#ofd-userscript-host #status').getByText('已恢复默认').waitFor();
  await waitForStyle(docA, '#paragraph .ace-line', 'font-size', '17px');
  await waitForStyle(docB, '#paragraph .ace-line', 'font-size', '17px');

  // Escape closes the modal cleanly.
  await docA.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
});

test('toggles formatting and floating button cleanly via menu and SPA navigation', async t => {
  const harness = await createGMHarness();
  const { page } = await harness.openPage(t, `${feishu}/docx/synthetic-toggle`);
  await page.locator(rootSelector).waitFor();
  await page.locator('#ofd-userscript-host #ofd-fab').waitFor({ state: 'visible' });

  // Toggle formatting off via Tampermonkey menu command.
  const toggledOff = await page.evaluate(() => window.__gmInvokeMenu('当前已启用样式'));
  assert.equal(toggledOff, true);
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-ofd-block]').count(), 0);
  await waitForStyle(page, '#page', 'background-color', 'rgb(252, 253, 254)');

  // Toggle formatting back on.
  const toggledOn = await page.evaluate(() => window.__gmInvokeMenu('当前已停用样式'));
  assert.equal(toggledOn, true);
  await page.locator(rootSelector).waitFor();

  // Hide floating button via menu command.
  await page.evaluate(() => window.__gmInvokeMenu('隐藏悬浮设置按钮'));
  await page.locator('#ofd-userscript-host #ofd-fab').waitFor({ state: 'hidden' });

  // Open settings via Alt+Shift+O shortcut even when button is hidden.
  await page.keyboard.press('Alt+Shift+KeyO');
  await page.locator('#ofd-userscript-host [role="dialog"]').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');

  // Show floating button again, then navigate away from /docx/ and verify cleanup.
  await page.evaluate(() => window.__gmInvokeMenu('显示悬浮设置按钮'));
  await page.locator('#ofd-userscript-host #ofd-fab').waitFor({ state: 'visible' });
  await page.evaluate(() => history.pushState({}, '', '/drive/home'));
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  await page.locator('#ofd-userscript-host #ofd-fab').waitFor({ state: 'hidden' });
});

test('preserves editor typing and keeps modal keystrokes isolated from document', async t => {
  const harness = await createGMHarness();
  const { page } = await harness.openPage(t, `${feishu}/docx/synthetic-edit`);
  await page.locator(rootSelector).waitFor();

  // Typing in Feishu editor works natively.
  const editableLine = page.locator('#input [data-slate-string]');
  await editableLine.evaluate(node => {
    const selection = getSelection();
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    document.getElementById('page').focus();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await page.keyboard.type(' works');
  assert.equal(await editableLine.textContent(), 'Editable text works');

  // Opening modal and typing into an input does not leak keystrokes to window listeners.
  await page.evaluate(() => {
    window.__leakedKeys = [];
    document.addEventListener('keydown', e => window.__leakedKeys.push(e.key));
  });
  await page.locator('#ofd-userscript-host #ofd-fab').click();
  await page.locator('#ofd-userscript-host #bodySize').click();
  await page.keyboard.type('19');
  const leaked = await page.evaluate(() => window.__leakedKeys);
  assert.deepEqual(leaked, []);
});

test('aligns editable table handles and supports sticky table header rules', async t => {
  const harness = await createGMHarness();
  const { page } = await harness.openPage(t, `${feishu}/docx/synthetic-editable`, editableTableFixture);
  await page.locator(rootSelector).waitFor();

  await page.locator('#ofd-userscript-host #ofd-fab').click();
  await page.locator('#ofd-userscript-host #tableWidthMode').selectOption('content');
  await page.locator('#ofd-userscript-host button[form="settings"]').click();
  await page.locator('#ofd-userscript-host #status').getByText('设置已保存').waitFor();
  await page.keyboard.press('Escape');

  await waitForStyle(page, '#editable-grid', 'width', '800px');

  const { page: stickyPage } = await harness.openPage(t, `${feishu}/docx/synthetic-sticky`);
  await stickyPage.locator(rootSelector).waitFor();
  await stickyPage.locator('#body').evaluate((b, markup) => b.insertAdjacentHTML('beforeend', markup), stickyTableMarkup);
  await stickyPage.locator('#sticky-start[data-ofd-block="header-cell"]').waitFor();
  assert.equal((await styles(stickyPage, '#sticky-start', ['border-top-width']))['border-top-width'], '0px');
  assert.ok(parseFloat((await styles(stickyPage, '#sticky-start', ['border-bottom-width']))['border-bottom-width']) >= 1);
});
