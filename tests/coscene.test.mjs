import assert from 'node:assert/strict';
import { test } from 'node:test';
import { launchUserscript } from './userscript-harness.mjs';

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
