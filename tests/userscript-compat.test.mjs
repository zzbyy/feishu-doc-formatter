import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { fixture } from './feishu-fixture.mjs';
import { invokeMenu, launchUserscript, resourceOrigin, scriptPath } from './userscript-harness.mjs';

const feishuUrl = 'https://tenant.feishu.cn/docx/upgrade-fixture';
const cosceneUrl = 'https://page.coscene.io/a/synthetic-upgrade/';
const settingsHost = '#ofd-userscript-host';

async function openPage(context, url, body) {
  const page = await context.newPage();
  const nonResourceRequests = [];
  page.on('request', request => {
    const { origin } = new URL(request.url());
    if (request.url() !== url && origin !== resourceOrigin) nonResourceRequests.push(request.url());
  });
  await page.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body }));
  await page.goto(url);
  await page.waitForFunction(() => window.__testGMCommands?.size === 3);
  return { page, nonResourceRequests };
}

test('retains the published userscript identity and scoped grants', async () => {
  const [source, packageJson] = await Promise.all([
    readFile(scriptPath, 'utf8'),
    readFile(new URL('../package.json', import.meta.url), 'utf8'),
  ]);
  const header = source.match(/\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/)?.[1];
  assert.ok(header);
  assert.match(header, /^\/\/\s*@name\s+飞书文档 · Obsidian 阅读样式\s*$/m);
  assert.match(header, /@namespace\s+https:\/\/github\.com\/zzbyy\/feishu-doc-formatter\s*$/m);
  assert.equal(header.match(/@version\s+(\S+)/)?.[1], JSON.parse(packageJson).version);
  for (const pattern of ['https://*.feishu.cn/*', 'https://*.larksuite.com/*', 'https://page.coscene.io/*']) {
    assert.ok(header.match(/@match\s+\S+/g).some(line => line.endsWith(pattern)), pattern);
  }
  assert.match(header, /@run-at\s+document-idle/);
  assert.match(header, /@downloadURL\s+https:\/\/raw\.githubusercontent\.com\/zzbyy\/feishu-doc-formatter\/[^\s/]+\/feishu-doc-formatter\.user\.js\s*$/m);
  assert.match(header, /@grant\s+GM_unregisterMenuCommand\s*$/m);
  assert.deepEqual([...header.matchAll(/@connect\s+(\S+)/g)].map(match => match[1]), ['raw.githubusercontent.com']);
  assert.deepEqual([...header.matchAll(/@resource\s+(\S+)/g)].map(match => match[1]), ['iaRegular', 'iaItalic']);
  assert.doesNotMatch(source, /\beval\s*\(|\bnew Function\b|\.innerHTML\b|\bfetch\s*\(|\bXMLHttpRequest\b|\bunsafeWindow\b/);
});

test('preserves stored disable and hidden-button choices while upgrading to CoScene support', async t => {
  const { browser, context } = await launchUserscript({
    gmValues: {
      'reader.__rev': 'upstream-revision',
      'reader.__enabled': false,
      'reader.__showButton': false,
      'reader.bodySize': 22,
    },
  });
  t.after(() => browser.close());
  const { page: feishu, nonResourceRequests } = await openPage(context, feishuUrl, fixture());
  const { page: coscene } = await openPage(context, cosceneUrl, `<!doctype html>
    <div class="page" data-frame>
      <header class="masthead"><h1>Reading sample</h1></header>
      <main id="doc" class="doc"><h2>A section</h2><p id="sample">An existing document.</p></main>
    </div>`);
  const fab = feishu.locator(`${settingsHost} #ofd-fab`);
  const dialog = feishu.locator(`${settingsHost} [role="dialog"]`);
  assert.equal(await feishu.locator('[data-ofd-root]').count(), 0);
  assert.equal(await coscene.locator('[data-ofd-coscene-document]').count(), 0);
  assert.equal(await fab.isVisible(), false);
  await feishu.reload();
  await feishu.waitForFunction(() => window.__testGMCommands?.size === 3);
  assert.equal(await feishu.locator('[data-ofd-root]').count(), 0);
  assert.equal(await fab.isVisible(), false);

  await feishu.keyboard.press('Alt+Shift+KeyO');
  await dialog.waitFor({ state: 'visible' });
  await feishu.locator('#controls:enabled').waitFor({ state: 'attached' });
  assert.equal(await feishu.locator('#ofd-enabled-toggle').isChecked(), false);
  assert.equal(await feishu.locator('#bodySize').inputValue(), '22');
  await feishu.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });

  await invokeMenu(feishu, '当前已停用样式');
  await feishu.locator('#page[data-ofd-root]').waitFor();
  await coscene.locator('#doc[data-ofd-coscene-document]').waitFor();
  await coscene.waitForFunction(() => getComputedStyle(document.querySelector('#sample')).fontSize === '22px');
  assert.equal(await fab.isVisible(), false);
  await invokeMenu(feishu, '显示悬浮设置按钮');
  await fab.waitFor({ state: 'visible' });
  assert.equal(await feishu.evaluate(() => window.__testGMCommands.size), 3);

  await invokeMenu(coscene, '当前已启用样式');
  await coscene.locator('#doc[data-ofd-coscene-document]').waitFor({ state: 'detached' });
  await feishu.locator('#page[data-ofd-root]').waitFor({ state: 'detached' });
  assert.equal(await coscene.locator('[data-ofd-coscene-title], [data-ofd-coscene-node]').count(), 0);
  assert.equal(await feishu.locator('#page [data-ofd-block]').count(), 0);
  assert.deepEqual(nonResourceRequests, []);
});

test('opens settings from the existing floating button without leaking input to Feishu', async t => {
  const { browser, context } = await launchUserscript();
  t.after(() => browser.close());
  const { page } = await openPage(context, feishuUrl, fixture());
  const fab = page.locator(`${settingsHost} #ofd-fab`);
  await fab.waitFor({ state: 'visible' });
  await page.evaluate(() => {
    window.__feishuKeys = [];
    document.addEventListener('keydown', event => window.__feishuKeys.push(event.key));
  });
  await fab.click();
  const input = page.locator(`${settingsHost} #bodySize`);
  await input.click();
  await page.keyboard.type('19');
  assert.equal(await input.inputValue(), '19');
  assert.deepEqual(await page.evaluate(() => window.__feishuKeys), []);

  await page.keyboard.press('Escape');
  await page.locator(`${settingsHost} [role="dialog"]`).waitFor({ state: 'hidden' });
  await page.evaluate(() => history.pushState({}, '', '/drive/home'));
  await fab.waitFor({ state: 'hidden' });
});
