import assert from 'node:assert/strict';
import { test } from 'node:test';
import { documentMarkup, fixture } from './feishu-fixture.mjs';
import { invokeMenu, launchUserscript } from './userscript-harness.mjs';

test('blends the page comment footer into the reader without changing editing or focus', async t => {
  const { browser, context } = await launchUserscript({ colorScheme: 'dark' });
  t.after(() => browser.close());
  const page = await context.newPage();
  const url = 'https://tenant.feishu.cn/docx/synthetic-comment-footer';
  const footer = `<section class="page-main-item docx-global-comment"><div class="docx-global-comment__textarea">
    <div class="docx-global-comment__textarea--main"><div class="editor-kit-container"
      contenteditable="true" role="textbox" aria-label="Add comment" data-placeholder="Add comment"></div>
      <button aria-label="Add image">+</button></div></div></section>`;
  const nativeStyles = `
    .ccm-scope { --bg-body: #1a1a1a; --text: #f0f0f0; --hint: #939393; --border: #505050; --focus: #4c88ff; }
    @media (prefers-color-scheme: light) {
      .ccm-scope { --bg-body: white; --text: #1f2329; --hint: #8f959e; --border: #d0d3d6; --focus: #1456f0; }
    }
    .ccm-scope .docx-global-comment__textarea { background-color: var(--bg-body); min-height: 76px; position: sticky; }
    .docx-global-comment__textarea--main { display: flex; height: 40px; box-sizing: border-box; border: 1px solid var(--border); }
    .docx-global-comment__textarea--main:focus-within { border-color: var(--focus); }
    .editor-kit-container { flex: 1; color: var(--text); }
    .editor-kit-container:empty::before { content: attr(data-placeholder); color: var(--hint); }
  `;
  const body = fixture({ nativeStyles, documentContent:
    `<div class="page-main" id="reading">${documentMarkup}${footer}</div><div class="page-main" id="other">${footer}</div>` });
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body }));
  await page.goto(url);
  await page.locator('#page[data-ofd-root]').waitFor();
  const panel = page.locator('#reading .docx-global-comment__textarea');
  const other = page.locator('#other .docx-global-comment__textarea');
  const input = panel.getByRole('textbox');
  const bg = element => element.evaluate(e => getComputedStyle(e).backgroundColor);
  assert.equal(await bg(panel), 'rgb(38, 38, 38)');
  assert.equal(await bg(other), 'rgb(26, 26, 26)');
  assert.equal(await panel.evaluate(e => getComputedStyle(e).position), 'sticky');
  assert.equal((await panel.boundingBox()).height, 76);
  assert.equal(await input.evaluate(e => getComputedStyle(e, '::before').color), 'rgb(147, 147, 147)');
  await input.fill('Local draft');
  assert.equal(await panel.locator('.docx-global-comment__textarea--main').evaluate(e => getComputedStyle(e).borderColor),
    'rgb(76, 136, 255)');
  await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await bg(panel), 'rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await invokeMenu(page, '当前已启用样式');
  await page.locator('#page[data-ofd-root]').waitFor({ state: 'detached' });
  assert.equal(await bg(panel), 'rgb(26, 26, 26)');
  assert.equal(await input.textContent(), 'Local draft');
});
