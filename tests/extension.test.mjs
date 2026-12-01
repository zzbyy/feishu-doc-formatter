import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { documentMarkup, editableTableFixture, fixture, hydrationFixture, paragraph, stickyTableMarkup } from './feishu-fixture.mjs';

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

async function openOptions(t) {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const page = await context.newPage();
  t.after(() => page.close());
  const optionsPath = await worker.evaluate(() => chrome.runtime.getManifest().options_ui.page);
  await page.goto(new URL(optionsPath, worker.url()).href);
  await page.locator('#controls:enabled').waitFor({ state: 'attached' });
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

  const options = await openOptions(t);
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

test('switches between table widths without editing author column widths', async t => {
  const narrow = await openFixture(t, `${feishu}/docx/synthetic-table-width`);
  const wide = await openFixture(t, `${feishu}/docx/synthetic-table-overflow`);
  const table = '#native-table';
  await narrow.locator(table).evaluate(table => {
    table.style.width = '300px';
    const columns = table.querySelectorAll('col');
    columns[0].setAttribute('width', '100');
    columns[1].setAttribute('width', '200');
  });
  await wide.locator('#table-scroll').evaluate(pane => { pane.style.width = '800px'; });
  const wideScrollArea = '#table-scroll .content-scroller';
  await wide.locator(wideScrollArea).evaluate(scroller => {
    scroller.style.maxWidth = '800px';
    scroller.style.overflowX = 'hidden';
  });
  await wide.locator('#column-heading').evaluate(cell => { cell.style.minWidth = '300px'; });
  await narrow.locator(rootSelector).waitFor();
  await wide.locator(rootSelector).waitFor();
  const options = await openOptions(t);
  const save = options.getByRole('button', { name: '保存设置' });
  const widthMode = options.locator('#tableWidthMode');
  await waitForStyle(narrow, table, 'width', '300px');

  for (const [mode, width] of [['content', '800px'], ['page', '1050px'], ['custom', '240px'], ['auto', '300px']]) {
    await widthMode.selectOption(mode);
    if (mode === 'custom') await options.locator('#tableCustomWidth').fill('240');
    await save.click();
    await options.getByRole('status').getByText('设置已保存').waitFor();
    await waitForStyle(narrow, table, 'width', width);
    const ratio = await narrow.locator(table).evaluate(table => {
      const cells = table.rows[0].cells;
      return cells[0].getBoundingClientRect().width / cells[1].getBoundingClientRect().width;
    });
    assert.ok(Math.abs(ratio - 0.5) < 0.02, `${mode} changed the column ratio to ${ratio}`);
    if (mode === 'content') {
      await waitForStyle(wide, wideScrollArea, 'width', '800px');
      const { clientWidth, scrollWidth, scrollLeft } = await wide.locator(wideScrollArea).evaluate(scroll => {
        scroll.scrollLeft = 100;
        return { clientWidth: scroll.clientWidth, scrollWidth: scroll.scrollWidth, scrollLeft: scroll.scrollLeft };
      });
      assert.equal(clientWidth, 800);
      assert.equal(scrollWidth, 850);
      assert.ok(scrollLeft > 0);
    }
    if (mode === 'custom') {
      await options.reload();
      await options.locator('#controls:enabled').waitFor({ state: 'attached' });
      assert.equal(await widthMode.inputValue(), 'custom');
      assert.equal(await options.locator('#tableCustomWidth').inputValue(), '240');
    }
  }
  assert.deepEqual(
    await narrow.locator(table).evaluate(table => ({
      width: table.style.width,
      columns: Array.from(table.querySelectorAll('col'), col => col.getAttribute('width')),
    })),
    { width: '300px', columns: ['100', '200'] },
  );
  await options.getByRole('button', { name: '恢复默认' }).click();
  await options.getByRole('status').getByText('已恢复默认').waitFor();
});

test('keeps editable table handles aligned and reachable through resize and scrolling', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-editable-table`, editableTableFixture);
  await page.locator(rootSelector).waitFor();
  const options = await openOptions(t);
  const save = options.getByRole('button', { name: '保存设置' });
  const mode = options.locator('#tableWidthMode');
  const scroller = '#editable-pane .content-scroller';
  const grip = page.getByRole('button', { name: 'Drag table' });
  const selectRow = page.getByRole('button', { name: 'Select row' });
  const insert = page.getByRole('button', { name: 'Insert a row' });
  const selectFirstColumn = page.getByRole('button', { name: 'Select first column' });
  const selectLastColumn = page.getByRole('button', { name: 'Select last column' });
  const insertBeforeFirst = page.getByRole('button', { name: 'Insert before first column' });
  const insertBetweenColumns = page.getByRole('button', { name: 'Insert between columns' });
  const insertAfterLast = page.getByRole('button', { name: 'Insert after last column' });
  const resizeColumn = page.getByRole('button', { name: 'Resize first column' });

  const assertAligned = async ({ width, scrollLeft = 0 }) => {
    await waitForStyle(page, '#editable-grid', 'width', width);
    const viewport = await page.locator(scroller).boundingBox();
    await page.mouse.move(viewport.x + 20, viewport.y + 20);
    await insert.waitFor();
    const positions = await page.locator('#editable-pane').evaluate(pane => {
      const rect = selector => pane.querySelector(selector).getBoundingClientRect();
      const mid = box => box.left + box.width / 2;
      const first = rect('#editable-first');
      const last = rect('#editable-last');
      const headers = [...pane.querySelectorAll('.table-header-bar--col .table-header')]
        .map(header => header.getBoundingClientRect());
      const dots = [...pane.querySelectorAll('.table-insert-hotzone.docx-col')]
        .map(dot => mid(dot.getBoundingClientRect()));
      return {
        columnLeft: first.left,
        viewportLeft: rect('.content-scroller').left,
        scrollLeft: pane.querySelector('.content-scroller').scrollLeft,
        railRight: rect('.table-header-bar--row .table-header').right,
        gripLeft: rect('.hover-drag-icon-wrapper').left,
        headerDeltas: [headers[0].left - first.left, headers[0].right - first.right,
          headers[1].left - last.left, headers[1].right - last.right],
        dotDeltas: dots.map((center, index) => center - [first.left, first.right, last.right][index]),
        guideDelta: mid(rect('.table-add-line-symbol.vertical')) - first.right,
        resizeDelta: rect('.column-resizer-item').right - first.right,
      };
    });
    assert.equal(positions.scrollLeft, scrollLeft);
    const left = scrollLeft ? positions.viewportLeft : positions.columnLeft;
    assert.ok(Math.abs(positions.railRight - left) <= 1, `row rail drifted by ${positions.railRight - left}px`);
    assert.ok(Math.abs(positions.gripLeft + 45 - left) <= 1, 'table grip drifted from the row rail');
    assert.ok(positions.headerDeltas.every(delta => Math.abs(delta) <= 2), `top handles drifted: ${positions.headerDeltas}`);
    assert.ok(positions.dotDeltas.every(delta => Math.abs(delta) <= 2), `top insertion dots drifted: ${positions.dotDeltas}`);
    assert.ok(Math.abs(positions.guideDelta) <= 2, `active column guide drifted by ${positions.guideDelta}px`);
    assert.ok(Math.abs(positions.resizeDelta) <= 1, `column handle drifted by ${positions.resizeDelta}px`);
    for (const handle of [grip, selectRow, insert, selectFirstColumn, selectLastColumn, insertBetweenColumns, resizeColumn]) {
      await handle.click({ trial: true });
    }
    if (viewport.width >= parseInt(width, 10)) {
      await insertBeforeFirst.click({ trial: true });
      await insertAfterLast.click({ trial: true });
    }
  };

  await assertAligned({ width: '500px' });
  await mode.selectOption('content');
  await save.click();
  await options.getByRole('status').getByText('设置已保存').waitFor();
  await assertAligned({ width: '800px' });

  const originalLeft = (await page.locator('#editable-grid').boundingBox()).x;
  await page.setViewportSize({ width: 1040, height: 900 });
  await page.waitForFunction(left => Math.abs(document.querySelector('#editable-grid').getBoundingClientRect().left - left) > 1, originalLeft);
  await assertAligned({ width: '800px' });

  await mode.selectOption('custom');
  await options.locator('#tableCustomWidth').fill('350');
  await save.click();
  await options.getByRole('status').getByText('设置已保存').waitFor();
  await waitForStyle(page, scroller, 'width', '350px');
  await assertAligned({ width: '450px' });
  const scrollLeft = await page.locator(scroller).evaluate(pane => {
    // Feishu's controls are outside the scroller and track its offset separately.
    pane.addEventListener('scroll', () => {
      const controls = pane.parentElement.querySelectorAll('.table-header-bar__inner, .table-insert-bar-inner');
      for (const track of controls) track.style.transform = `translateX(${-pane.scrollLeft}px)`;
      const guide = pane.closest('.scrollable-wrapper').querySelector('.table-add-line-symbol.vertical');
      guide.style.left = `${200 - pane.scrollLeft}px`;
    });
    pane.scrollLeft = 60;
    return pane.scrollLeft;
  });
  assert.equal(scrollLeft, 60);
  await waitForStyle(page, '.table-header-bar__inner', 'transform', 'matrix(1, 0, 0, 1, -60, 0)');
  await assertAligned({ width: '450px', scrollLeft: 60 });
  await options.getByRole('button', { name: '恢复默认' }).click();
  await options.getByRole('status').getByText('已恢复默认').waitFor();
});

test('paints only inside table grid edges and separates real header and body rows', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-table-grid`);
  await page.locator(rootSelector).waitFor();
  await page.locator('#body').evaluate((body, markup) => {
    body.insertAdjacentHTML('beforeend', markup);
  }, stickyTableMarkup);
  await page.locator('#sticky-start[data-ofd-block="header-cell"]').waitFor();

  const border = async (selector, edge) => (await styles(page, selector, [`border-${edge}-width`]))[`border-${edge}-width`];
  const edgeColor = async (selector, edge) => (await styles(page, selector, [`border-${edge}-color`]))[`border-${edge}-color`];
  const table = page.locator('#native-table');
  const firstCell = '#column-heading';
  assert.equal(await border('#table-frame', 'top'), '0px');
  assert.equal(await border(firstCell, 'top'), '0px');
  assert.equal(await border(firstCell, 'left'), '0px');
  assert.equal(await border('#other-heading', 'right'), '0px');
  assert.equal(await border('#cell', 'bottom'), '0px');
  assert.equal(await border(firstCell, 'right'), '1px');
  assert.equal(await border(firstCell, 'bottom'), '1px');
  assert.equal((await styles(page, firstCell, ['box-shadow']))['box-shadow'], 'none');
  await page.locator(firstCell).evaluate(cell => cell.classList.add('selected'));
  assert.match((await styles(page, firstCell, ['box-shadow']))['box-shadow'], /rgb\(40, 90, 160\)/);
  const gridColor = await edgeColor(firstCell, 'bottom');

  await table.evaluate(table => table.classList.add('header-column'));
  await page.locator('#column-heading[data-ofd-block="header-cell"]').waitFor();
  assert.equal(await edgeColor(firstCell, 'bottom'), gridColor);
  await table.evaluate(table => table.classList.replace('header-column', 'header-row'));
  await page.locator('#other-heading[data-ofd-block="header-cell"]').waitFor();
  const separatorColor = await edgeColor(firstCell, 'bottom');
  assert.notEqual(separatorColor, gridColor);
  assert.equal(await edgeColor('#sticky-start', 'bottom'), separatorColor);
  assert.equal(await border('#sticky-start', 'top'), '0px');

  const options = await openOptions(t);
  await options.locator('#tableBorderWidth').fill('0');
  const previewHeader = '#preview th:first-child';
  await waitForStyle(options, previewHeader, 'border-right-width', '0px');
  assert.ok(parseFloat((await styles(options, previewHeader, ['border-bottom-width']))['border-bottom-width']) > 0);
  await options.getByRole('button', { name: '保存设置' }).click();
  await options.getByRole('status').getByText('设置已保存').waitFor();
  await waitForStyle(page, firstCell, 'border-right-width', '0px');
  assert.ok(parseFloat(await border(firstCell, 'bottom')) > 0);
  assert.ok(parseFloat(await border('#sticky-start', 'bottom')) > 0);
  await table.evaluate(table => table.rows[1].remove());
  await waitForStyle(page, firstCell, 'border-bottom-width', '0px');
  await page.locator('#sticky-body-start').evaluate(cell => cell.parentElement.remove());
  await waitForStyle(page, '#sticky-start', 'border-bottom-width', '0px');
  await options.getByRole('button', { name: '恢复默认' }).click();
  await options.getByRole('status').getByText('已恢复默认').waitFor();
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
