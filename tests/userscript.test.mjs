import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { catalogueFixture, documentMarkup, editableTableFixture, fixture, hydrationFixture, paragraph, stickyMaskFixture, stickyTableMarkup } from './feishu-fixture.mjs';
import { invokeMenu, launchUserscript, showSettings } from './userscript-harness.mjs';

const feishu = 'https://tenant.feishu.cn';
const lark = 'https://tenant.larksuite.com';
const rootSelector = '#page[data-ofd-root]';

let browser;
let context;

before(async () => {
  ({ browser, context } = await launchUserscript());
});

after(async () => {
  await browser?.close();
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
  const page = await openFixture(t, `${feishu}/docx/synthetic-options`);
  await showSettings(page);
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
    const element = document.querySelector(selector)
      ?? document.querySelector('#ofd-userscript-host')?.shadowRoot?.querySelector(selector);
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
  assert.deepEqual(dark, { 'background-color': 'rgb(38, 38, 38)', color: 'rgb(237, 237, 237)' });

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
  assert.equal(calloutText, 'rgb(237, 237, 237)');
  assert.deepEqual(await styles(page, '#app-header', ['background-color', 'color']), lightChrome);
  assert.equal(
    await page.locator('#callout .callout-block').evaluate(block => block.style.backgroundColor),
    'rgb(255, 245, 235)',
  );
});

test('themes the expanded outline and collapsed glyph on the active document only', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-outline`, catalogueFixture);
  await page.locator(rootSelector).waitFor();
  const outline = page.locator('#outline');
  const pin = outline.getByRole('button', { name: 'Toggle outline' });
  const list = outline.locator('.catalogue__list');
  const active = '#outline .catalogue__list-item.active .text';
  const inactive = '#outline .catalogue__list-item:not(.active) .text';
  const pinImage = (await styles(page, '#outline button', ['background-image']))['background-image'];
  await outline.evaluate(outline => {
    const pin = outline.querySelector('button');
    const pinWrapper = pin.parentElement;
    const list = outline.querySelector('.catalogue__list');
    pin.addEventListener('click', () => {
      const pinned = pinWrapper.dataset.pin === 'false';
      pinWrapper.dataset.pin = String(pinned);
      pin.className = pinned ? 'catalogue__pin-btn-pin' : 'catalogue__pin-btn-unpin';
      pin.setAttribute('aria-expanded', String(!pinned));
      list.hidden = pinned;
    });
    list.addEventListener('click', event => {
      const selected = event.target.closest('a');
      if (!selected) return;
      for (const link of list.querySelectorAll('a')) {
        link.parentElement.classList.toggle('active', link === selected);
        if (link === selected) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    });
  });

  const assertOutline = async (surface, text, selection, filter) => {
    await waitForStyle(page, '#outline .catalogue__list', 'background-color', surface);
    assert.equal(
      (await styles(page, '#outline .catalogue__pin-wrapper', ['background-color']))['background-color'],
      surface,
    );
    assert.equal((await styles(page, inactive, ['color'])).color, text);
    assert.equal((await styles(page, active, ['color'])).color, selection);
    const selected = await styles(page, '#outline .active .catalogue__item-title', ['background-color']);
    assert.notEqual(selected['background-color'], 'rgba(0, 0, 0, 0)');
    assert.equal((await styles(page, '#outline button', ['filter'])).filter, filter);
    assert.equal((await styles(page, '#outline button', ['background-image']))['background-image'], pinImage);
    assert.equal(
      (await styles(page, '#outside-outline .catalogue__list', ['background-color']))['background-color'],
      'rgb(250, 251, 252)',
    );
    assert.equal((await styles(page, '#outside-outline button', ['filter'])).filter, 'none');
  };

  await assertOutline('rgb(255, 255, 255)', 'rgb(117, 117, 117)', 'rgb(51, 51, 56)', 'brightness(0) invert(0.4588)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await assertOutline('rgb(38, 38, 38)', 'rgb(153, 153, 153)', 'rgb(237, 237, 237)', 'brightness(0) invert(0.6)');

  await pin.focus();
  await page.keyboard.press('Enter');
  await list.waitFor({ state: 'hidden' });
  assert.equal(await pin.getAttribute('aria-expanded'), 'false');
  assert.equal(await pin.getAttribute('class'), 'catalogue__pin-btn-pin');
  assert.equal((await styles(page, '#outline button', ['filter'])).filter, 'brightness(0) invert(0.6)');
  await page.keyboard.press('Enter');
  await list.waitFor({ state: 'visible' });
  assert.equal(await pin.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const second = outline.getByRole('link', { name: 'Second section' });
  assert.equal(await second.getAttribute('aria-current'), 'location');
  assert.equal(await outline.locator('.active .text').textContent(), 'Second section');
  await assertOutline('rgb(38, 38, 38)', 'rgb(153, 153, 153)', 'rgb(237, 237, 237)', 'brightness(0) invert(0.6)');

  await invokeMenu(page, '当前已启用样式');
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  await waitForStyle(page, '#outline .catalogue__list', 'background-color', 'rgb(250, 251, 252)');
  assert.equal((await styles(page, '#outline button', ['filter'])).filter, 'none');
  assert.equal(await second.getAttribute('aria-current'), 'location');
  await invokeMenu(page, '当前已停用样式');
  await page.locator(rootSelector).waitFor();
});

test('keeps sticky table masks at the reading surface color without changing their geometry', async t => {
  const page = await openFixture(t, `${feishu}/docx/synthetic-sticky-mask`, stickyMaskFixture);
  await page.locator(rootSelector).waitFor();
  const maskSelector = '#sticky-table .sticky-mask-container > .sticky-mask';
  const getMasks = () => page.locator(maskSelector).evaluateAll(masks => masks.map(mask => {
    const { width, height } = mask.getBoundingClientRect();
    const { backgroundColor, pointerEvents, position } = getComputedStyle(mask);
    return { width, height, backgroundColor, pointerEvents, position };
  }));
  const expectedGeometry = { width: 1050, height: 10, pointerEvents: 'none', position: 'sticky' };
  const assertSurface = async color => {
    assert.deepEqual(await getMasks(), Array.from({ length: 3 }, () => ({
      ...expectedGeometry, backgroundColor: color,
    })));
    assert.equal((await styles(page, '#sticky-table .sticky-row', ['background-color']))['background-color'], color);
    assert.equal(
      (await styles(page, '#outside-table .sticky-mask.second', ['background-color']))['background-color'],
      'rgb(26, 26, 26)',
    );
  };
  const assertSeparator = async () => {
    const separator = await styles(page, '#sticky-start', ['border-top-width', 'border-bottom-width', 'border-bottom-color']);
    assert.equal(separator['border-top-width'], '0px');
    assert.equal(separator['border-bottom-width'], '1px');
    assert.notEqual(separator['border-bottom-color'], 'rgba(0, 0, 0, 0)');
  };

  await assertSurface('rgb(255, 255, 255)');
  await assertSeparator();
  await page.emulateMedia({ colorScheme: 'dark' });
  const scrollLeft = await page.locator('#sticky-table .content-scroller').evaluate(scroller => {
    scroller.scrollLeft = 100;
    return scroller.scrollLeft;
  });
  assert.equal(scrollLeft, 100);
  await assertSurface('rgb(38, 38, 38)');
  await assertSeparator();

  await invokeMenu(page, '当前已启用样式');
  await page.locator(rootSelector).waitFor({ state: 'detached' });
  await assertSurface('rgb(26, 26, 26)');
  await invokeMenu(page, '当前已停用样式');
  await page.locator(rootSelector).waitFor();
});

test('saves reading settings, updates open documents and restores defaults', async t => {
  const documentPage = await openFixture(t, `${feishu}/docx/synthetic-settings`);
  const titlePage = await openFixture(t, `${lark}/docx/synthetic-settings-title`, hydrationFixture);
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
  await showSettings(options);
  for (const [key, value] of Object.entries(edits)) {
    assert.equal(await options.locator(`#${key}`).inputValue(), value);
  }
  assert.equal(await options.locator('#titleAlign').inputValue(), 'center');
  await options.keyboard.press('Escape');
  await options.locator('#ofd-userscript-host [role="dialog"]').waitFor({ state: 'hidden' });
  await showSettings(options);
  assert.equal(await options.locator('#bodySize').inputValue(), '20');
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
      await showSettings(options);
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

test('Obsidian prose preset matches the preview, direct blocks and Feishu wrappers', async t => {
  const page = await openFixture(t, feishu + '/docx/obzz');
  await page.locator(rootSelector).waitFor();
  await showSettings(page);
  await page.locator('#readingStyle').selectOption('obzz');
  await waitForStyle(page, '#preview [data-ofd-block="paragraph"]', 'line-height', '30.26px');
  assert.equal((await styles(page, '#paragraph', ['width'])).width, '800px');
  const save = page.getByRole('button', { name: '保存设置' });
  await save.click();
  await waitForStyle(page, '#paragraph', 'width', '640px');
  try {
    const verify = async () => {
      const text = await styles(page, '#paragraph .ace-line', [
        'font-family', 'font-size', 'line-height', 'color', 'text-autospace', '-webkit-font-smoothing',
      ]);
      assert.match(text['font-family'], /iA Writer Quattro V.*HYBaoSongJ/);
      assert.equal(text['font-size'], '17px');
      assert.equal(text['line-height'], '30.26px');
      assert.equal(text.color, 'rgb(51, 51, 56)');
      assert.equal(text['text-autospace'], 'normal');
      if (process.platform === 'darwin') assert.equal(text['-webkit-font-smoothing'], 'auto');
      assert.deepEqual(await styles(page, '#heading2 .ace-line', ['font-size', 'font-weight', 'line-height', 'letter-spacing']),
        { 'font-size': '21.76px', 'font-weight': '550', 'line-height': '29.376px', 'letter-spacing': '-0.3264px' });
      assert.equal((await styles(page, '#heading1', ['border-bottom-width']))['border-bottom-width'], '0px');
      assert.equal((await styles(page, '#native-table', ['width'])).width, '850px');
      assert.equal((await styles(page, '#inline-code', ['font-size']))['font-size'], '14.96px');
      assert.equal((await styles(page, '#code .code-line-wrapper', ['font-size']))['font-size'], '13.6px');
      assert.equal((await styles(page, '#code .code-line-wrapper', ['line-height']))['line-height'], '22.1px');
      assert.equal((await styles(page, '#app-header', ['font-size']))['font-size'], '14px');
      assert.deepEqual(await page.evaluate(() => {
        const box = id => document.getElementById(id).getBoundingClientRect();
        return [box('heading2').top - box('lead').bottom, box('paragraph').top - box('heading2').bottom,
          box('tail').top - box('paragraph').bottom];
      }), [64, 12, 16]);
    };
    await page.locator('#heading2').evaluate((heading, html) => heading.insertAdjacentHTML('beforebegin', html), paragraph('lead', 'Intro'));
    await page.locator('#paragraph').evaluate((p, html) => p.insertAdjacentHTML('afterend', html), paragraph('tail', 'Next'));
    await page.locator('#tail[data-ofd-top-level]').waitFor();
    await verify();
    await page.locator('#body').evaluate(body => {
      const group = document.createElement('div');
      group.className = 'root-render-unit-container';
      for (const block of [...body.children]) {
        const wrap = document.createElement('div');
        wrap.className = 'render-unit-wrapper';
        wrap.append(block);
        group.append(wrap);
      }
      body.append(group);
    });
    await verify();
    // A virtual render unit may own the entire section or a range of blocks.
    await page.locator('.root-render-unit-container').evaluate(group => {
      const first = group.firstElementChild;
      for (const wrapper of [...group.children].slice(1)) {
        first.append(...wrapper.children);
        wrapper.remove();
      }
    });
    await verify();
    await page.locator('.root-render-unit-container').evaluate(group => {
      const first = group.firstElementChild;
      const second = first.cloneNode(false);
      while (first.children.length > 3) second.append(first.children[3]);
      group.append(second);
    });
    await verify();
    await page.locator('#codeScale').fill('0.75');
    await page.locator('#bodySize').fill('19');
    await save.click();
    await waitForStyle(page, '#paragraph .ace-line', 'font-size', '19px');
    await waitForStyle(page, '#inline-code', 'font-size', '14.25px');
  } finally {
    await page.getByRole('button', { name: '恢复默认' }).click();
    await waitForStyle(page, '#paragraph', 'width', '800px');
  }
});


test('limits the light theme emphasis color to titles and prose emphasis and smooths actual text spans', async t => {
  const page = await openFixture(t, feishu + '/docx/obzz-colors', {
    documentContent: documentMarkup.replace('A table cell', '<strong id="cell-emphasis">Cell</strong>')
      .replace('Synthetic document paragraph',
      '正文 <strong id="bold">重点</strong> <span id="feishu-bold" style="font-weight: bold">加粗</span>' +
      '<span id="authored" style="font-weight: bold; color: red">保留标注色</span>' +
      '<a id="external" target="_blank" href="https://example.org"><strong>外链</strong></a>'),
    nativeStyles: '.ace-line span { -webkit-font-smoothing: antialiased; }',
  });
  const color = async selector => (await styles(page, selector, ['color'])).color;
  await page.locator(rootSelector).waitFor();
  await showSettings(page);
  await page.locator('#readingStyle').selectOption('obzz');
  await page.getByRole('button', { name: '保存设置' }).click();
  await waitForStyle(page, '#title .ace-line', 'color', 'rgb(56, 56, 56)');
  try {
    for (const q of ['#title .ace-line', '#heading1 .ace-line', '#heading2 .ace-line', '#bold', '#feishu-bold']) {
      assert.equal(await color(q), 'rgb(56, 56, 56)', q);
    }
    for (const q of ['#paragraph .ace-line > span', '#bullet .ace-line', '#quote-text .ace-line']) {
      assert.equal(await color(q), 'rgb(51, 51, 56)', q);
    }
    assert.equal(await color('#authored'), 'rgb(255, 0, 0)');
    assert.equal(await color('#cell-emphasis'), 'oklch(0.204627 0 0)');
    for (const q of ['#inline-link', '#external', '#external strong']) {
      assert.equal(await color(q), 'oklch(0.65 0.15 283)', q);
      assert.equal((await styles(page, q, ['text-decoration-line']))['text-decoration-line'], 'none', q);
    }
    assert.equal(await color('#cell-text .ace-line'), 'rgb(51, 51, 56)');
    assert.equal(await color('#app-header'), 'rgb(9, 41, 87)');
    if (process.platform === 'darwin') {
      await waitForStyle(page, '#paragraph .ace-line > span', '-webkit-font-smoothing', 'auto');
    }
    await page.emulateMedia({ colorScheme: 'dark' });
    await waitForStyle(page, '#paragraph .ace-line', 'color', 'rgb(237, 237, 237)');
    assert.equal(await color('#inline-link'), 'rgb(173, 81, 76)');
    assert.equal(await color('#heading1 .ace-line'), 'oklch(0.94 0 0)');
  } finally {
    await page.getByRole('button', { name: '恢复默认' }).click();
    await page.getByRole('status').getByText('已恢复默认').waitFor();
  }
});

test('Quattro emphasis preserves mixed text, other fonts, headings, links and tables', async t => {
  const page = await openFixture(t, feishu + '/docx/obzz-quattro', {
    documentContent: documentMarkup
      .replace('Synthetic document paragraph', '<span id="mixed" style="font-weight: bold">IEEE 标准</span> <b id="latin">Robotics</b>')
      .replace('First section', '<strong id="heading-word">Heading</strong>')
      .replace('another page', '<strong id="link-word">Link</strong>')
      .replace('A table cell', '<b id="cell-word">Cell</b>'),
  });
  await page.locator(rootSelector).waitFor();
  const original = await page.locator('#mixed').elementHandle();
  const font = async q => (await styles(page, q, ['font-family']))['font-family'];
  assert.doesNotMatch(await font('#mixed'), /OFD Quattro Emphasis/);
  await showSettings(page);
  const save = page.getByRole('button', { name: '保存设置' });
  await page.locator('#readingStyle').selectOption('obzz');
  await save.click();
  await waitForStyle(page, '#page', '--ofd-quattro-emphasis', 'on');
  try {
    assert.match(await font('#heading1 .ace-line'), /^"Google Sans Flex"/);
    for (const q of ['#mixed', '#latin']) {
      assert.match(await font(q), /^"OFD Quattro Emphasis".*iA Writer Quattro V/);
      assert.equal((await styles(page, q, ['font-weight']))['font-weight'], '600');
    }
    for (const q of ['#heading-word', '#cell-word', '#link-word', '#inline-code', '#paragraph .ace-line']) {
      assert.doesNotMatch(await font(q), /OFD Quattro Emphasis/);
    }
    assert.equal(await original.evaluate(node => node.isConnected && node.childNodes.length === 1 && node.textContent === 'IEEE 标准'), true);
    const faces = await page.evaluate(() => Array.from(document.fonts)
      .filter(f => f.family.includes('OFD Quattro Emphasis'))
      .map(f => [f.style, f.variationSettings, f.unicodeRange]));
    assert.equal(faces.length, 2);
    for (const [, axes, range] of faces) {
      assert.equal(axes, '"wght" 530');
      assert.match(range, /U\+20-7E/i);
      assert.doesNotMatch(range, /4E00/i);
    }
    await page.locator('#bodyFont').fill('Georgia, serif');
    await page.locator('#headingFont').fill('Avenir');
    await save.click();
    await waitForStyle(page, '#heading1 .ace-line', 'font-family', 'Avenir');
    assert.doesNotMatch(await font('#mixed'), /OFD Quattro Emphasis/);
    assert.match(await font('#mixed'), /Georgia/);
  } finally {
    await page.getByRole('button', { name: '恢复默认' }).click();
    await page.getByRole('status').getByText('已恢复默认').waitFor();
  }
});

test('centers top-level code at the configured prose width without losing horizontal scrolling', async t => {
  const session = await launchUserscript({
    gmValues: { 'reader.readingStyle': 'obzz', 'reader.lineWidth': 680 },
    colorScheme: 'dark',
  });
  t.after(() => session.browser.close());
  const page = await session.context.newPage();
  const url = feishu + '/docx/code-alignment';
  await page.route(url, route => route.fulfill({
    contentType: 'text/html; charset=utf-8',
    body: fixture({
      documentContent: documentMarkup.replace('const sample = ', 'longLine'.repeat(50)),
      nativeStyles: `
        #body { width: 820px; }
        .docx-code-block { margin-inline: 0; }
        .code-block-content { overflow-x: auto; white-space: pre; }
        .code-line-wrapper { width: max-content; }
      `,
    }),
  }));
  await page.goto(url);
  await page.locator('#code[data-ofd-top-level]').waitFor();
  for (const [available, expected] of [[820, 680], [530, 530], [1050, 680]]) {
    await page.locator('#body').evaluate((body, px) => { body.style.width = px + 'px'; }, available);
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const text = box('#paragraph');
      const code = box('#code .code-block');
      const scroller = document.querySelector('#code .code-block-content');
      scroller.scrollLeft = 50;
      return {
        left: text.left - code.left, right: text.right - code.right,
        width: code.width, scroll: scroller.scrollLeft, table: box('#native-table').width,
      };
    });
    assert.deepEqual(layout, { left: 0, right: 0, width: expected, scroll: 50, table: 850 });
  }
});
