import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { documentMarkup, fixture, hydrationFixture, paragraph } from './feishu-fixture.mjs';

const extensionPath = fileURLToPath(new URL('../extension', import.meta.url));
const feishu = 'https://tenant.feishu.cn';
const lark = 'https://tenant.larksuite.com';
const rootSelector = '#page[data-ofd-root]';

let context;

before(async () => {
  context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    colorScheme: 'light',
    viewport: { width: 1320, height: 900 },
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });
  context.setDefaultTimeout(5000);
  await context.route(/^https?:\/\//, route => route.abort());
});

after(async () => {
  await context?.close();
});

async function openFixture(t, url, options) {
  const page = await context.newPage();
  t.after(() => page.close());
  await page.route(url, route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: fixture(options),
  }));
  await page.goto(url);
  return page;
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

test('formats the document and leaves application chrome untouched', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-document`);
  await page.locator(rootSelector).waitFor();

  const annotatedBlocks = {
    title: 'title',
    heading1: 'heading-1',
    heading2: 'heading-2',
    paragraph: 'paragraph',
    bullet: 'bullet-list',
    ordered: 'ordered-list',
    quote: 'quote',
    code: 'code',
    table: 'table',
    cell: 'cell',
    divider: 'divider',
  };
  for (const [id, kind] of Object.entries(annotatedBlocks)) {
    await page.locator(`#${id}[data-ofd-block="${kind}"]`).waitFor({ state: 'attached' });
  }

  const title = await styles(page, '#title .ace-line', ['font-size', 'text-align']);
  const firstHeading = await styles(page, '#heading1 .ace-line', ['font-size', 'font-weight']);
  const secondHeading = await styles(page, '#heading2 .ace-line', ['font-size']);
  const prose = await styles(page, '#paragraph .ace-line', [
    'font-family', 'font-size', 'line-height',
  ]);
  assert.equal(title['font-size'], '23.375px');
  assert.equal(firstHeading['font-size'], '19.125px');
  assert.equal(firstHeading['font-weight'], '600');
  assert.equal(secondHeading['font-size'], '17.85px');
  assert.equal(title['text-align'], 'right');
  assert.equal(prose['font-size'], '17px');
  assert.notEqual(prose['font-family'], 'sans-serif');
  assert.equal(prose['line-height'], '27.625px');
  const paragraphWidth = await page.locator('#paragraph').evaluate(
    paragraph => paragraph.getBoundingClientRect().width,
  );
  assert.equal(paragraphWidth, 800);

  assert.equal(
    (await styles(page, '#quote .quote-container-block', ['border-left-width']))['border-left-width'],
    '1px',
  );
  assert.equal((await styles(page, '#ordered-marker', ['color'])).color, 'rgb(181, 181, 181)');
  assert.notEqual(
    (await styles(page, '#inline-link', ['color']))['color'],
    (await styles(page, '#inline .ace-line', ['color']))['color'],
  );
  assert.equal(
    (await styles(page, '#inline-code', ['background-color']))['background-color'],
    'rgb(245, 245, 245)',
  );
  assert.equal(
    (await styles(page, '#cell .ace-line', ['font-size']))['font-size'],
    '14.161px',
  );
  assert.equal((await styles(page, '#divider hr', ['border-top-width']))['border-top-width'], '2px');

  for (const selector of ['#app-header', '#app-tool', '#comments']) {
    assert.deepEqual(
      await styles(page, selector, ['color', 'font-size']),
      { color: 'rgb(9, 41, 87)', 'font-size': '14px' },
    );
  }
  assert.equal(
    (await styles(page, 'body', ['background-color']))['background-color'],
    'rgb(243, 244, 245)',
  );
});

test('formats native code lines and leaves syntax colors and toolbar alone', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-code`);
  const frame = '#code .editor-kit-code-block';
  await page.locator(`${frame}[data-ofd-code-frame]`).waitFor();

  const codeLine = await styles(page, '#code .code-line-wrapper', [
    'font-family', 'font-size', 'line-height', 'color',
  ]);
  assert.match(codeLine['font-family'], /SF Mono/);
  assert.equal(codeLine['font-size'], '13.6px');
  assert.equal(codeLine['line-height'], '22.1px');

  const syntaxNumber = await styles(page, '#code .code-hljs-number', ['color']);
  assert.equal(syntaxNumber.color, 'rgb(122, 62, 157)');
  assert.notEqual(syntaxNumber.color, codeLine.color);

  for (const selector of [frame, '#code .code-block-line']) {
    assert.equal(
      (await styles(page, selector, ['background-color']))['background-color'],
      'rgb(245, 245, 245)',
    );
  }
  assert.deepEqual(await styles(page, '#code-copy', ['color', 'font-size']), {
    color: 'rgb(9, 41, 87)',
    'font-size': '12px',
  });
  assert.equal(await page.locator('#code-copy').getAttribute('aria-label'), 'Copy code');
});

test('formats a Wiki document inserted after the page loads', async t => {
  const page = await openFixture(t, `${feishu}/wiki/synthetic-page`, { hasDocument: false });
  assert.equal(await page.locator('[data-ofd-root]').count(), 0);
  await page.locator('#workspace').evaluate((workspace, markup) => {
    workspace.insertAdjacentHTML('beforeend', markup);
  }, documentMarkup);
  await page.locator(rootSelector).waitFor();

  await page.locator('#body').evaluate((body, markup) => {
    body.insertAdjacentHTML('beforeend', markup);
  }, paragraph('later', 'A paragraph loaded later'));
  await page.locator('#later[data-ofd-block="paragraph"]').waitFor();
  assert.deepEqual(
    await styles(page, '#later .ace-line', ['font-size', 'line-height', 'color']),
    await styles(page, '#paragraph .ace-line', ['font-size', 'line-height', 'color']),
  );
});

test('preserves native typing, node identity and editor attributes', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-edit`);
  await page.locator(rootSelector).waitFor();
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
  const originalNode = await editableLine.elementHandle();

  await page.keyboard.type(' works');
  assert.equal(await editableLine.textContent(), 'Editable text works');
  await page.keyboard.press('Backspace');
  assert.equal(await editableLine.textContent(), 'Editable text work');
  assert.equal(await editableLine.evaluate((node, original) => node === original, originalNode), true);
  assert.equal(await page.locator('#page').getAttribute('contenteditable'), 'true');
  assert.equal(await page.locator('#page').getAttribute('data-slate-editor'), 'true');
  assert.equal(await page.locator('#input').getAttribute('data-record-id'), 'record-input');
  assert.equal(await page.locator('#comments').textContent(), 'A comment outside the document');
});

test('follows the system colour scheme in an open Lark document', async t => {
  const page = await openFixture(t, `${lark}/docx/synthetic-appearance`);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.locator(rootSelector).waitFor();
  const colors = async () => ({
    ...(await styles(page, '#page', ['background-color'])),
    ...(await styles(page, '#paragraph .ace-line', ['color'])),
  });
  const light = await colors();
  assert.deepEqual(light, { 'background-color': 'rgb(255, 255, 255)', color: 'rgb(51, 51, 56)' });

  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await colors();
  assert.deepEqual(dark, { 'background-color': 'rgb(38, 38, 38)', color: 'rgb(255, 255, 255)' });

  await page.emulateMedia({ colorScheme: 'light' });
  assert.deepEqual(await colors(), light);
});

test('styles the reading canvas, title icon and callout across hydration', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-hydration`, hydrationFixture);
  await page.locator(rootSelector).waitFor();

  const assertTitleGroup = async iconClass => {
    const { iconGap, rightGap, iconSize } = await page.locator('#title').evaluate((title, iconClass) => {
      const icon = title.querySelector(iconClass).getBoundingClientRect();
      const textRange = document.createRange();
      textRange.selectNodeContents(title.querySelector('.ace-line'));
      const text = textRange.getBoundingClientRect();
      return {
        iconGap: text.left - icon.right,
        rightGap: title.getBoundingClientRect().right - text.right,
        iconSize: icon.width,
      };
    }, iconClass);
    assert.ok(iconGap >= 7 && iconGap <= 9, `title gap was ${iconGap}px`);
    assert.ok(Math.abs(rightGap) <= 1, `title ended ${rightGap}px from the right edge`);
    assert.equal(iconSize, 23.375);
  };

  await assertTitleGroup('.page-block-title-icon');
  assert.equal(
    (await styles(page, '#canvas', ['background-color']))['background-color'],
    'rgb(255, 255, 255)',
  );
  const lightChrome = await styles(page, '#app-header', ['background-color', 'color']);

  await page.locator('.page-block-title-icon').evaluate(icon => {
    const replacement = document.createElement('span');
    replacement.className = 'custom-icon';
    replacement.setAttribute('contenteditable', 'false');
    replacement.innerHTML = '<span class="gpf-biz-suite-custom-icon__icon-emoji">📄</span>';
    icon.replaceWith(replacement);
  });
  await assertTitleGroup('.custom-icon');

  await page.emulateMedia({ colorScheme: 'dark' });
  const canvas = await styles(page, '#canvas', ['background-color']);
  const callout = await styles(page, '#callout .callout-block', ['background-color']);
  const { color: calloutText } = await styles(page, '#callout-text .ace-line', ['color']);
  assert.equal(canvas['background-color'], 'rgb(38, 38, 38)');
  assert.equal(callout['background-color'], 'rgb(33, 33, 33)');
  assert.equal(calloutText, 'rgb(255, 255, 255)');
  assert.deepEqual(await styles(page, '#app-header', ['background-color', 'color']), lightChrome);
  assert.equal(
    await page.locator('#callout .callout-block').evaluate(block => block.style.backgroundColor),
    'rgb(255, 245, 235)',
  );
});

test('saves reading settings, updates open documents and restores defaults', async t => {
  const documentPage = await openFixture(t, `${feishu}/docx/synthetic-settings`);
  const titlePage = await openFixture(t, `${feishu}/docx/synthetic-settings-title`, hydrationFixture);
  await documentPage.locator(rootSelector).waitFor();
  await titlePage.locator(rootSelector).waitFor();

  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const options = await context.newPage();
  t.after(() => options.close());
  const optionsPath = await worker.evaluate(() => chrome.runtime.getManifest().options_ui.page);
  await options.goto(new URL(optionsPath, worker.url()).href);
  await options.locator('#controls:enabled').waitFor({ state: 'attached' });
  const save = options.getByRole('button', { name: '保存设置' });
  const reset = options.getByRole('button', { name: '恢复默认' });

  const edits = {
    bodySize: '20', bodyLineHeight: '1.8', lineWidth: '640',
    h2Size: '24', titleSize: '28', tableFont: 'monospace', tableSize: '18',
    tableLineHeight: '1.5', tablePaddingX: '16', tablePaddingY: '10',
    tableBorderWidth: '2', tableHeaderWeight: '750', codeScale: '0.7',
  };
  for (const [key, value] of Object.entries(edits)) await options.locator(`#${key}`).fill(value);
  await options.locator('#titleAlign').selectOption('center');
  await options.locator('#tableCellAlign').selectOption('center');
  const prose = '#paragraph .ace-line';
  const cell = '#cell-text .text-editor';
  await waitForStyle(options, '#preview [data-ofd-block="paragraph"]', 'font-size', '20px');
  assert.equal((await styles(documentPage, prose, ['font-size']))['font-size'], '17px');

  await save.click();
  await options.getByRole('status').getByText('设置已保存').waitFor();
  await waitForStyle(documentPage, prose, 'font-size', '20px');
  assert.equal((await styles(documentPage, prose, ['line-height']))['line-height'], '36px');
  assert.equal((await styles(documentPage, '#paragraph', ['width'])).width, '640px');
  assert.equal((await styles(documentPage, '#native-table', ['width'])).width, '850px');
  assert.equal((await styles(documentPage, '#code .code-line-wrapper', ['font-size']))['font-size'], '14px');
  await waitForStyle(titlePage, '#title', 'justify-content', 'center');
  const iconGroupSkew = await titlePage.locator('#title').evaluate(title => {
    const outer = title.getBoundingClientRect();
    const icon = title.querySelector('.page-block-title-icon').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(title.querySelector('.ace-line'));
    return Math.abs((icon.left - outer.left) - (outer.right - range.getBoundingClientRect().right));
  });
  assert.ok(iconGroupSkew <= 1, `title group was off center by ${iconGroupSkew / 2}px`);
  assert.equal((await styles(titlePage, '#title .ace-line', ['font-size']))['font-size'], '28px');

  await waitForStyle(documentPage, cell, 'line-height', '27px');
  assert.deepEqual(await styles(documentPage, cell, ['font-family', 'font-size', 'text-align']), {
    'font-family': 'monospace', 'font-size': '18px', 'text-align': 'center',
  });
  assert.deepEqual(
    await styles(documentPage, '#cell', ['padding-top', 'padding-left', 'border-right-width']),
    { 'padding-top': '10px', 'padding-left': '16px', 'border-right-width': '2px' },
  );
  assert.equal((await styles(documentPage, '#cell-alt-text .text-editor', ['text-align']))['text-align'], 'right');
  assert.equal((await styles(documentPage, '#cell-alt', ['vertical-align']))['vertical-align'], 'middle');
  assert.equal((await styles(documentPage, '#table-heading .ace-line', ['font-size']))['font-size'], '24px');
  assert.equal(await documentPage.locator('#table-link').getAttribute('href'), '/docx/synthetic-link');
  assert.deepEqual(await styles(documentPage, '#table-control', ['font-size', 'color']), {
    'font-size': '12px', color: 'rgb(9, 41, 87)',
  });

  assert.equal(await documentPage.locator('#column-heading').getAttribute('data-ofd-block'), 'cell');
  await documentPage.locator('#native-table').evaluate(table => table.classList.add('header-row'));
  await documentPage.locator('#column-heading[data-ofd-block="header-cell"]').waitFor();
  const header = '#column-heading-text .text-editor';
  assert.equal((await styles(documentPage, header, ['font-weight']))['font-weight'], '750');
  assert.equal((await styles(documentPage, cell, ['font-weight']))['font-weight'], '400');

  await options.reload();
  await options.locator('#controls:enabled').waitFor({ state: 'attached' });
  for (const [key, value] of Object.entries(edits)) {
    assert.equal(await options.locator(`#${key}`).inputValue(), value);
  }
  assert.equal(await options.locator('#titleAlign').inputValue(), 'center');
  await documentPage.reload();
  await waitForStyle(documentPage, prose, 'font-size', '20px');
  await waitForStyle(documentPage, cell, 'line-height', '27px');

  await options.locator('#bodySize').fill('999');
  await options.locator('#tableSize').fill('22');
  await save.click();
  await options.getByRole('status').getByText('请检查标出的字段。').waitFor();
  assert.equal((await styles(documentPage, prose, ['font-size']))['font-size'], '20px');
  assert.equal((await styles(documentPage, cell, ['font-size']))['font-size'], '18px');

  await reset.click();
  await options.getByRole('status').getByText('已恢复默认').waitFor();
  assert.equal(await options.locator('#bodySize').inputValue(), '');
  await waitForStyle(documentPage, prose, 'font-size', '17px');
  await waitForStyle(documentPage, cell, 'font-size', '14.161px');
  await waitForStyle(titlePage, '#title', 'justify-content', 'flex-end');
});

test('does not style lookalike DOM outside supported routes or documents', async t => {
  const unsupported = await openFixture(t, `${feishu}/sheets/synthetic-page`, { lookalike: true });
  await unsupported.waitForLoadState('load');
  assert.equal(await unsupported.locator('[data-ofd-root], [data-ofd-block]').count(), 0);
  assert.equal((await styles(unsupported, '#page', ['background-color']))['background-color'], 'rgb(252, 253, 254)');

  const unrelated = await openFixture(t, `${feishu}/wiki/synthetic-page`, {
    hasDocument: false,
    lookalike: true,
  });
  await unrelated.waitForLoadState('load');
  assert.equal(await unrelated.locator('[data-ofd-root], [data-ofd-block]').count(), 0);
  await unrelated.locator('#workspace').evaluate((workspace, markup) => {
    workspace.insertAdjacentHTML('beforeend', markup);
  }, documentMarkup);
  await unrelated.locator(rootSelector).waitFor();
  assert.equal(await unrelated.locator('#lookalike [data-ofd-root], #lookalike [data-ofd-block]').count(), 0);
});

test('removes formatting when single-page navigation leaves a document route', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-navigation`);
  await page.locator(rootSelector).waitFor();
  await page.evaluate(() => history.pushState({}, '', '/drive/home'));
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-ofd-block]').count(), 0);
  await waitForStyle(page, '#page', 'background-color', 'rgb(252, 253, 254)');

  await page.evaluate(() => history.back());
  await page.locator(rootSelector).waitFor();
  await page.locator('#paragraph[data-ofd-block="paragraph"]').waitFor();

  await page.evaluate(() => history.pushState({}, '', '/wiki/synthetic-navigation?table=tblSynthetic'));
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-ofd-block]').count(), 0);
  await waitForStyle(page, '#page', 'background-color', 'rgb(252, 253, 254)');
});
