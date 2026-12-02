export function paragraph(id, text, zoneAttributes = '') {
  return block('text', zone(`<span data-slate-string="true">${text}</span>`, zoneAttributes), id);
}

function block(type, content, id = type) {
  return `<div id="${id}" class="block docx-${type}-block ${type}-block" data-block-type="${type}" data-block-id="${id}" data-record-id="record-${id}">
    ${content}
  </div>`;
}

function zone(content, attributes = '') {
  return `<div class="zone-container text-editor" data-zone-container ${attributes}><div class="ace-line">${content}</div></div>`;
}

function tableCell(id, content, attributes = '') {
  return `<td id="${id}" class="table-cell-block" data-block-type="table_cell" data-block-id="${id}" data-record-id="record-${id}" ${attributes}>${content}</td>`;
}

const authoredColumns = '<colgroup><col width="300"><col width="550"></colgroup>';

function tablePane(content, id = '', slot = '', mask = '') {
  return `<div ${id && `id="${id}"`} class="scrollable-wrapper">
    <div class="scrollable-container">
      ${mask}
      <div class="scrollable-item">${content}</div>
    </div>
    ${slot}
  </div>`;
}

const stickyMasks = ['', 'second', 'third'].map(kind =>
  `<div class="sticky-mask-container" aria-hidden="true"><div class="sticky-mask ${kind}"></div></div>`,
).join('');

export const stickyTableMarkup = block('table', tablePane(`
  <div class="docx-table-inner-wrapper">
    <table class="sticky-row-wrapper" style="width: 850px">
      ${authoredColumns}
      <tbody><tr class="sticky-row first-row" data-index="0">
        ${tableCell('sticky-start', paragraph('sticky-start-text', 'Sticky label'))}
        ${tableCell('sticky-end', paragraph('sticky-end-text', 'Sticky status'))}
      </tr></tbody>
    </table>
    <div class="content-scroller" style="margin-top:-41px">
      <div class="table-scrollable-content"><div class="table-content-padding">
        <table class="table header-row" style="width: 850px; padding-top: 41px">
          ${authoredColumns}
          <tbody><tr class="docx-table-tr should-hide-border-top" data-index="1">
            ${tableCell('sticky-body-start', paragraph('sticky-body-text', 'A status entry'))}
            ${tableCell('sticky-body-end', paragraph('sticky-body-status', 'Pending'))}
          </tr></tbody>
        </table>
      </div></div>
    </div>
  </div>`, '', '', stickyMasks), 'sticky-table');

export const documentMarkup = `
  <section class="docx-page-block" data-block-type="page">
    <div id="page" class="page-block root-block" data-slate-editor="true" data-content-editable-root="true" contenteditable="true" spellcheck="false">
      <div class="page-block-header">
        <h1 id="title" class="page-block-content">${zone('Synthetic document title')}</h1>
      </div>
      <div id="body" class="page-block-children">
        ${block('heading1', zone('First section'))}
        ${block('heading2', zone('Second section'))}
        ${paragraph('paragraph', 'Synthetic document paragraph')}
        ${block('bullet', `<div class="list-wrapper"><span class="bullet">•</span>${zone('A bullet')}</div>`)}
        ${block('ordered', `<div class="list-wrapper"><span id="ordered-marker" class="order">1.</span>${zone('A numbered item')}</div>`)}
        ${block('quote_container', `<div class="quote-container-block">${paragraph('quote-text', 'A quotation')}</div>`, 'quote')}
        ${block('code', `<div class="editor-kit-code-block code-block">
          <div class="code-block-header" contenteditable="false">
            <span>JavaScript</span><button id="code-copy" aria-label="Copy code">Copy</button>
          </div>
          <div class="code-block-content">
            <div class="code-block-line" aria-hidden="true"></div>
            <div class="zone-container text-editor code-block-zone-container" data-zone-container>
              <div class="ace-line"><div class="code-line-wrapper" data-line-num="1">const sample = <span class="code-hljs-number">1</span>;</div></div>
            </div>
          </div>
        </div>`)}
        ${block('table', `
          <div role="toolbar" contenteditable="false"><button id="table-control">Insert row</button></div>
          ${tablePane(`<div id="table-frame" class="docx-table-inner-wrapper">
            <div class="content-scroller">
              <div class="table-scrollable-content">
                <div class="table-content-padding">
                  <table id="native-table" class="table" style="width: 850px">
                    ${authoredColumns}
                    <tbody>
                      <tr class="first-row" data-index="0">
                        ${tableCell('column-heading', paragraph('column-heading-text', 'Column title'))}
                        ${tableCell('other-heading', paragraph('other-heading-text', 'Another title'))}
                      </tr>
                      <tr data-index="1">
                        ${tableCell('cell', paragraph('cell-text', 'A table cell'))}
                        ${tableCell('cell-alt', paragraph('cell-alt-text', 'See <a id="table-link" data-link-node href="/docx/synthetic-link">details</a>', 'style="text-align: right"') +
                          block('heading2', zone('A nested heading'), 'table-heading'), 'style="vertical-align: middle"')}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>`, 'table-scroll')}`)}
        ${block('divider', '<hr>')}
        ${paragraph('inline', 'See <a id="inline-link" data-link-node href="/docx/another-synthetic-document">another page</a> or use <code id="inline-code">sample</code>.')}
        ${paragraph('input', 'Editable text')}
      </div>
    </div>
  </section>
`;

function catalogue(id) {
  return `<div class="catalogue-container">
    <nav class="catalogue" id="${id}" aria-label="Document outline">
      <div class="catalogue__pin">
        <div class="catalogue__pin-wrapper" data-pin="false">
          <button type="button" class="catalogue__pin-btn-unpin" aria-label="Toggle outline" aria-expanded="true"></button>
        </div>
      </div>
      <div class="catalogue__main">
        <ul class="catalogue__list">
          <li class="catalogue__list-item active"><a class="catalogue__item-title" href="#heading1" aria-current="location"><span class="text">First section</span></a></li>
          <li class="catalogue__list-item"><a class="catalogue__item-title" href="#heading2"><span class="text">Second section</span></a></li>
        </ul>
      </div>
    </nav>
  </div>`;
}

export const catalogueFixture = {
  documentContent: `
    <div class="bear-web-x-container">
      ${catalogue('outline')}
      ${documentMarkup}
    </div>
    <div class="bear-web-x-container">${catalogue('outside-outline')}</div>`,
  nativeStyles: `
    .catalogue__list { width: 210px; background-color: rgb(250, 251, 252); }
    .catalogue__item-title .text { color: rgb(31, 35, 41); }
    .catalogue__pin-wrapper { display: inline-flex; background-color: rgb(246, 247, 248); }
    .catalogue__pin-wrapper button {
      width: 26px;
      height: 26px;
      background: transparent linear-gradient(rgb(31, 35, 41), rgb(31, 35, 41)) center / 12px 12px no-repeat;
      color: rgb(31, 35, 41);
    }
  `,
};

export const stickyMaskFixture = {
  documentContent: `
    <section class="docx-page-block" data-block-type="page">
      <div id="page" class="page-block root-block" data-content-editable-root="true">
        <div id="body" class="page-block-children">${stickyTableMarkup}</div>
      </div>
    </section>
    <div id="outside-table">${stickyMasks}</div>`,
  nativeStyles: `
    .scrollable-container { position: relative; }
    .sticky-mask-container { position: absolute; inset: 0; pointer-events: none; }
    .sticky-mask-container .sticky-mask {
      position: sticky;
      top: 0;
      width: 100%;
      height: 10px;
      pointer-events: none;
      background-color: rgb(26, 26, 26);
    }
    .ccm-scope .docx-table-block .sticky-mask-container .sticky-mask,
    .ccm-scope .docx-table-block .sticky-row-wrapper .sticky-row { background-color: rgb(26, 26, 26); }
    #sticky-table .content-scroller { width: 650px; overflow: auto; }
  `,
};

export const hydrationFixture = {
  documentContent: `
    <div id="canvas" class="page-main" style="background-color: rgb(255, 255, 255)">
      <section class="docx-page-block" data-block-type="page">
        <div id="page" class="page-block root-block" data-slate-editor="true" data-content-editable-root="true" contenteditable="true">
          <div class="page-block-header">
            <h1 id="title" class="page-block-content">
              <span class="page-block-title-icon" contenteditable="false">📄</span>
              ${zone('Synthetic title')}
            </h1>
          </div>
          <div id="body" class="page-block-children">
            ${block('callout', `<div class="callout-block" style="background-color: rgb(255, 245, 235)">
              ${paragraph('callout-text', 'A synthetic note')}
            </div>`)}
          </div>
        </div>
      </section>
    </div>`,
  nativeStyles: `
    #app-header { background-color: rgb(239, 243, 247); }
    #canvas { padding: 35px; }
    .page-block-content { display: flex; align-items: flex-start; gap: 8px; width: 760px; }
    .page-block-content > :is(.page-block-title-icon, .custom-icon) { width: 40px; height: 40px; font-size: 40px; }
    .page-block-content > .text-editor { flex: 1; min-width: 0; }
  `,
};

export const editableTableFixture = {
  documentContent: `
    <section class="docx-page-block" data-block-type="page">
      <div id="page" class="page-block root-block" data-content-editable-root="true" contenteditable="true">
        <div id="body" class="page-block-children">
          ${block('table', tablePane(`
            <div class="docx-table-inner-wrapper">
              <div class="content-scroller">
                <div class="table-scrollable-content">
                  <div class="table-content-padding">
                    <table id="editable-grid" class="table" style="width: 500px">
                      <colgroup><col width="200"><col width="300"></colgroup>
                      <tbody><tr class="first-row">
                        ${tableCell('editable-first', paragraph('editable-first-text', 'First cell'), 'style="min-width: 180px"')}
                        ${tableCell('editable-last', paragraph('editable-last-text', 'Last cell'))}
                      </tr></tbody>
                    </table>
                    <div class="column-resizer" contenteditable="false">
                      <div class="docx-table-inside-resizer-line-container"></div>
                      <div class="column-resizer-item" style="min-width: 200px">
                        <button type="button" class="resizer-line-hotzone" aria-label="Resize first column"></button>
                      </div>
                      <div class="column-resizer-item" style="min-width: 300px"></div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="header-and-insert-wrapper sticky" contenteditable="false">
                <div class="table-header-bar table-header-bar--col">
                  <div class="table-header-bar__inner">
                    <div class="table-header-wrapper">
                      <button type="button" class="table-header" aria-label="Select first column" style="width: 200px"></button>
                    </div>
                    <div class="table-header-wrapper">
                      <button type="button" class="table-header" aria-label="Select last column" style="width: 300px"></button>
                    </div>
                  </div>
                </div>
                <div class="table-insert-bar docx-col">
                  <div class="table-insert-bar-inner">
                    <button type="button" class="table-insert-hotzone docx-col" aria-label="Insert before first column" style="margin-left: 0">+</button>
                    <button type="button" class="table-insert-hotzone docx-col" aria-label="Insert between columns" style="margin-left: 185px">+</button>
                    <button type="button" class="table-insert-hotzone docx-col" aria-label="Insert after last column" style="margin-left: 285px">+</button>
                  </div>
                </div>
              </div>
            </div>`, 'editable-pane', `
              <div class="scrollable-slot">
                <div class="table-operation-bar equal-and-symbol" contenteditable="false">
                  <div class="table-menu-trigger has-drag-icon sticky">
                    <button type="button" class="hover-drag-icon-wrapper" aria-label="Drag table">⠿</button>
                  </div>
                  <div class="table-add-line-symbol vertical" style="left: 200px"></div>
                </div>
                <div class="table-header-bar table-header-bar--row" contenteditable="false">
                  <div class="table-header-wrapper"><button type="button" class="table-header" aria-label="Select row"></button></div>
                </div>
                <div class="table-insert-bar docx-row" contenteditable="false">
                  <button type="button" class="row-insert-symbol" aria-label="Insert a row">+</button>
                </div>
              </div>`), 'editable-table')}
        </div>
      </div>
    </section>`,
  nativeStyles: `
    #body { width: min(1050px, 100%); }
    #editable-pane { position: relative; overflow: visible; }
    #editable-pane .scrollable-item { position: relative; left: 275px; }
    #editable-pane .scrollable-slot { position: absolute; left: 275px; top: 0; }
    #editable-pane .content-scroller { overflow-x: hidden; position: relative; }
    .scrollable-slot > div, .header-and-insert-wrapper { position: absolute; top: 0; left: 0; visibility: hidden; z-index: 1; }
    #editable-pane:hover :is(.scrollable-slot > div, .header-and-insert-wrapper) { visibility: visible; }
    .scrollable-slot button { position: absolute; width: 22px; padding: 0; height: 20px; }
    .table-menu-trigger { position: absolute; left: -45px; }
    .table-add-line-symbol.vertical { position: absolute; top: 16px; width: 2px; height: 8px; margin-left: -1px; }
    .scrollable-slot .table-header { left: -10px; width: 10px; height: 16px; }
    .row-insert-symbol { left: -22px; top: 18px; }
    .column-resizer { position: absolute; top: 0; left: 0; display: flex; }
    .column-resizer-item { position: relative; }
    .resizer-line-hotzone { position: absolute; right: -5px; width: 10px; height: 16px; padding: 0; }
    .header-and-insert-wrapper { top: -32px; width: 100%; }
    .table-header-bar__inner, .table-insert-bar-inner { display: flex; width: max-content; }
    .table-header-bar--col .table-header { display: block; height: 12px; }
    .table-insert-bar-inner { position: relative; left: -7.5px; }
    .table-insert-hotzone { width: 15px; min-width: 15px; padding: 0; }
  `,
};

export function fixture({
  hasDocument = true,
  lookalike = false,
  documentContent = documentMarkup,
  nativeStyles = '',
} = {}) {
  return `<!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8">
      <style>
        body { background: rgb(243, 244, 245); }
        #app-header, #app-tool, #comments { font: 14px sans-serif; color: rgb(9, 41, 87); }
        #page { background: rgb(252, 253, 254); color: rgb(15, 17, 19); }
        #page :is(.text-editor, .ace-line) { font: 14px sans-serif; color: rgb(15, 17, 19); }
        #body { width: 1050px; }
        .ccm-scope .docx-table-block .text-block .text-editor { line-height: var(--table-cell-text-line-height) !important; }
        .docx-table-block { --table-cell-text-line-height: 23px; }
        #table-control { font: 12px sans-serif; color: rgb(9, 41, 87); }
        .docx-table-inner-wrapper { border: 1px solid rgb(211, 221, 231); }
        .scrollable-wrapper { overflow-x: auto; }
        .scrollable-container { display: flex; }
        .scrollable-item { flex: none; }
        .docx-table-inner-wrapper table { table-layout: fixed; }
        .table-cell-block:first-child { box-shadow: inset 1px 0 rgb(211, 221, 231); }
        .table-cell-block.selected { box-shadow: inset 2px 0 rgb(40, 90, 160); }
        .editor-kit-code-block, .code-block-line { background-color: rgb(235, 242, 248); }
        .code-line-wrapper { font: 14px / 18px monospace; }
        .code-hljs-number { color: rgb(122, 62, 157); }
        #code-copy { font: 12px sans-serif; color: rgb(9, 41, 87); }
        ${nativeStyles}
      </style>
    </head>
    <body>
      <header id="app-header">Application toolbar <button id="app-tool">Share</button></header>
      <main id="workspace" class="ccm-scope">${hasDocument ? documentContent : ''}</main>
      <aside id="comments" contenteditable="true">A comment outside the document</aside>
      ${lookalike ? '<div id="lookalike" class="docx-page-block"><h1>Generic heading</h1><div contenteditable="true" data-slate-editor="true">Generic editor</div></div>' : ''}
    </body>
  </html>`;
}
