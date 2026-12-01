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
          <div class="docx-table-inner-wrapper">
            <table id="native-table" class="table">
              <tbody>
                <tr class="first-row">
                  ${tableCell('column-heading', paragraph('column-heading-text', 'Column title'))}
                  ${tableCell('other-heading', paragraph('other-heading-text', 'Another title'))}
                </tr>
                <tr>
                  ${tableCell('cell', paragraph('cell-text', 'A table cell'))}
                  ${tableCell('cell-alt', paragraph('cell-alt-text', 'See <a id="table-link" data-link-node href="/docx/synthetic-link">details</a>', 'style="text-align: right"') +
                    block('heading2', zone('A nested heading'), 'table-heading'), 'style="vertical-align: middle"')}
                </tr>
              </tbody>
            </table>
          </div>`)}
        ${block('divider', '<hr>')}
        ${paragraph('inline', 'See <a id="inline-link" data-link-node href="/docx/another-synthetic-document">another page</a> or use <code id="inline-code">sample</code>.')}
        ${paragraph('input', 'Editable text')}
      </div>
    </div>
  </section>
`;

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
        #native-table { width: 850px; }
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
