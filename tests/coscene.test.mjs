import assert from 'node:assert/strict';
import { test } from 'node:test';
import { invokeMenu, launchUserscript } from './userscript-harness.mjs';

const markup = `<!doctype html>
  <html lang="en">
  <head><meta charset="utf-8">
    <style>
      #tool, #interactive-grid { font: 13px sans-serif; color: rgb(20, 50, 90); }
      #readable-table { min-width: 900px; }
    </style>
  </head>
  <body>
    <nav aria-label="Workspace"><button id="tool">Menu</button></nav>
    <div class="page" data-frame>
      <header class="masthead"><h1>CoScene documentation sample</h1><div class="meta">Sample metadata</div></header>
      <main class="doc" id="doc">
        <h2>Reading section</h2>
        <p id="prose">A synthetic paragraph for the CoScene reading page.</p>
        <div class="scroll"><table id="readable-table">
          <thead><tr><th>Example</th><th>Status</th></tr></thead>
          <tbody><tr><td>Document</td><td>Ready</td></tr></tbody>
        </table></div>
        <table role="grid" id="interactive-grid"><tbody><tr><td>Native control</td></tr></tbody></table>
      </main>
    </div>
  </body></html>`;

test('styles CoScene reading pages and preserves their interactive controls', async t => {
  const { browser, context } = await launchUserscript();
  t.after(() => browser.close());
  const page = await context.newPage();
  await page.setViewportSize({ width: 700, height: 900 });
  const url = 'https://page.coscene.io/a/synthetic-reader/';
  await page.route(url, route => route.fulfill({ contentType: 'text/html; charset=utf-8', body: markup }));
  await page.goto(url);

  const doc = page.locator('#doc[data-ofd-root][data-ofd-coscene-document]');
  await doc.waitFor();
  assert.equal(await page.locator('[data-ofd-coscene-title]').textContent(), 'CoScene documentation sample');
  assert.equal(await page.locator('#prose').evaluate(prose => getComputedStyle(prose).fontSize), '17px');
  assert.equal(await page.locator('#tool').evaluate(tool => getComputedStyle(tool).fontSize), '13px');
  assert.equal(await page.locator('#interactive-grid').evaluate(grid => getComputedStyle(grid).fontSize), '13px');
  assert.equal(await page.locator('#interactive-grid').getAttribute('data-ofd-block'), null);

  const scroll = page.locator('.scroll[data-ofd-coscene-scroll]');
  await scroll.waitFor();
  const hasHorizontalScroll = await scroll.evaluate(wrapper => {
    wrapper.scrollLeft = 100;
    return wrapper.scrollWidth > wrapper.clientWidth && wrapper.scrollLeft > 0;
  });
  assert.equal(hasHorizontalScroll, true);
});

test('uses one reading canvas across the masthead, prose, and full-bleed sticky tabs', async t => {
  const { browser, context } = await launchUserscript();
  t.after(() => browser.close());
  const header = '<header class="masthead"><h1>Document</h1></header>';
  const content = '<h2>Section</h2><p>Example <code>inline</code></p>';
  const tabs = '<nav class="tabs"><a href="#section">Section</a></nav>';
  for (const [name, frame] of [
    ['masthead', `<div class="page" data-frame>${header}<main class="doc" id="doc">${content}</main></div>`],
    ['tabs', `<article class="doc" data-frame>${header}<p>Introduction</p>${tabs}<section>${content}</section></article>`],
  ]) {
    const page = await context.newPage();
    const url = 'https://page.coscene.io/a/synthetic-canvas-' + name + '/';
    await page.route(url, route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
      <style>
        :root { color-scheme: light; --ground: #f9f6f2; }
        :root[data-theme="dark"] { color-scheme: dark; --ground: #181512; }
        body { background: var(--ground); }
        .tabs { position: sticky; background: var(--ground); box-shadow: 0 0 0 100vmax var(--ground); }
      </style><body>${frame}</body>` }));
    await page.goto(url);
    await page.locator('body[data-ofd-coscene-canvas]').waitFor();
    const surfaces = () => page.evaluate(() => {
      function background(element) {
        while (getComputedStyle(element).backgroundColor === 'rgba(0, 0, 0, 0)') element = element.parentElement;
        return getComputedStyle(element).backgroundColor;
      }
      return Array.from(document.querySelectorAll('body, .masthead, .doc, .tabs'), background);
    });
    for (const [theme, system, expected] of [['light', 'dark', 'rgb(255, 255, 255)'], ['dark', 'light', 'rgb(38, 38, 38)']]) {
      await page.emulateMedia({ colorScheme: system });
      await page.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
      assert.ok((await surfaces()).every(color => color === expected), name + ' in ' + theme);
      assert.equal(await page.locator('.doc p').first().evaluate(p => getComputedStyle(p).color),
        theme === 'dark' ? 'rgb(237, 237, 237)' : 'rgb(51, 51, 56)');
      if (name === 'tabs') assert.ok((await page.locator('nav').evaluate(node => getComputedStyle(node).boxShadow)).includes(expected));
      assert.notEqual(await page.locator('code').evaluate(node => getComputedStyle(node).backgroundColor), expected);
    }
    await invokeMenu(page, '当前已启用样式');
    await page.locator('[data-ofd-coscene-canvas]').waitFor({ state: 'detached' });
    assert.ok((await surfaces()).every(color => color === 'rgb(24, 21, 18)'));
    // The next tab shares the same script preferences.
    await invokeMenu(page, '当前已停用样式');
    await page.locator('body[data-ofd-coscene-canvas]').waitFor();
    await page.close();
  }
});
