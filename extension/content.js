(() => {
  const PAGE = '.docx-page-block[data-block-type="page"]';
  const EDITOR = '.page-block.root-block[data-content-editable-root]';
  const BODY = '.page-block-children';
  const TITLE = '.page-block-header .page-block-content';
  const BLOCK = '[data-block-type][data-block-id]';
  const TEXT = '.zone-container.text-editor[data-zone-container]';
  const INLINE = 'a[href], [role="link"], .ace-line .link, code, .inline-code';
  const TABLE_HEADER_ROW = [
    'thead > tr', '.sticky-row-wrapper .sticky-row', 'table.header-row > tbody > tr.first-row',
  ].join(', ');
  const TABLE_HEADER = [
    'th', '[role="columnheader"]', '[role="rowheader"]',
    `:is(${TABLE_HEADER_ROW}) > td`,
    'table.header-column > tbody > tr > td:first-child',
  ].join(', ');
  const CHROME = [
    'nav', 'aside', '[role="navigation"]', '[role="toolbar"]', '[role="dialog"]',
    '.navigation-bar', '.doc-meta-entry-container', '.task-list-sider-bar-container',
    '.comment-sidebar', '.comment-input', '.comment-editor',
  ].join(', ');

  const blockTypes = new Map([
    ['text', 'paragraph'], ['bullet', 'bullet-list'], ['ordered', 'ordered-list'],
    ['todo', 'todo'], ['quote', 'quote'], ['quote_container', 'quote'],
    ['code', 'code'], ['table', 'table'], ['table_cell', 'cell'],
    ['divider', 'divider'], ['callout', 'callout'], ['image', 'image'],
  ]);

  let fontsRegistered = false;
  let activePath;
  let editor;
  let page;
  let pendingFrame;
  let annotations = new Map();

  function documentPath() {
    const match = location.pathname.match(/^\/(docx|wiki)\/[^/]+\/?$/);
    if (!match) return null;

    if (match[1] === 'wiki') {
      const params = new URLSearchParams(location.search);
      if (params.has('table') || params.has('sheet')) return null;
    }
    return location.pathname;
  }

  function findDocument() {
    for (const candidate of document.querySelectorAll(`${PAGE} ${EDITOR}`)) {
      if (candidate.closest(`${CHROME}, [hidden], [aria-hidden="true"]`)) continue;
      const body = candidate.querySelector(BODY);
      if (body?.closest(EDITOR) === candidate) return { candidate, body };
    }
    return null;
  }

  function blockType(element) {
    const nativeType = element.getAttribute('data-block-type');
    const heading = nativeType.match(/^heading([1-9])$/);
    if (heading) return `heading-${heading[1]}`;

    if (nativeType === 'table_cell' && element.matches(TABLE_HEADER)) return 'header-cell';

    return blockTypes.get(nativeType);
  }

  function markTableEdges(block, mark) {
    // Feishu may render a frozen header and the body as two separate tables in one block.
    const tables = Array.from(block.querySelectorAll('table'));
    const frozenFirst = (table) => Number(!table.matches('.sticky-row-wrapper'));
    tables.sort((left, right) => frozenFirst(left) - frozenFirst(right));
    const rows = tables.flatMap((table) => Array.from(table.rows))
      .filter((row) => row.closest(BLOCK) === block && !row.closest(CHROME));
    const lastRowInSection = new Map(rows.map((row, index) => [row.parentElement, index]));
    const headerEnds = new Set();
    const occupiedUntil = [];
    const placements = [];
    let columnCount = 0;

    for (const [rowIndex, row] of rows.entries()) {
      if (rowIndex > 0 && !row.matches(TABLE_HEADER_ROW) && rows[rowIndex - 1].matches(TABLE_HEADER_ROW)) {
        headerEnds.add(rowIndex);
      }
      let column = 0;
      const sectionEnd = lastRowInSection.get(row.parentElement) + 1;
      for (const cell of row.cells) {
        while (occupiedUntil[column] > rowIndex) column += 1;
        const columnEnd = column + cell.colSpan;
        const rowEnd = cell.rowSpan === 0 ? sectionEnd : Math.min(rowIndex + cell.rowSpan, sectionEnd);
        placements.push({ cell, columnEnd, rowEnd });
        columnCount = Math.max(columnCount, columnEnd);
        // A later row starts after columns occupied by earlier cells with a rowspan.
        for (; column < columnEnd; column += 1) occupiedUntil[column] = rowEnd;
      }
    }

    for (const { cell, columnEnd, rowEnd } of placements) {
      if (!cell.matches(BLOCK)) mark(cell, 'block', cell.matches(TABLE_HEADER) ? 'header-cell' : 'cell');
      const edges = [];
      if (columnEnd < columnCount) edges.push('inline-end');
      if (rowEnd < rows.length) edges.push('block-end');
      if (headerEnds.has(rowEnd)) edges.push('header-end');
      mark(cell, 'table-edges', edges.join(' '));
    }
  }

  function collect(candidate, body) {
    const next = new Map();
    const mark = (element, name, value = '') => {
      if (!next.has(element)) next.set(element, new Map());
      next.get(element).set(`data-ofd-${name}`, value);
    };
    const belongsToDocument = (element) => element.closest(EDITOR) === candidate
      && !element.closest(CHROME);

    mark(candidate, 'root');
    mark(body, 'body');
    const title = candidate.querySelector(TITLE);
    if (title && belongsToDocument(title)) {
      mark(title, 'block', 'title');
      mark(title.querySelector(TEXT) ?? title, 'text');
    }

    for (const block of body.querySelectorAll(BLOCK)) {
      const kind = blockType(block);
      if (!kind || !belongsToDocument(block)) continue;

      mark(block, 'block', kind);
      const parentBlock = block.parentElement.closest(BLOCK);
      if (!body.contains(parentBlock)) mark(block, 'top-level');

      if (kind === 'table') markTableEdges(block, mark);
      if (kind === 'code') {
        const frame = block.querySelector('.editor-kit-code-block.code-block');
        if (frame) mark(frame, 'code-frame');
      }
    }

    for (const zone of body.querySelectorAll(TEXT)) {
      const kind = next.get(zone.closest(BLOCK))?.get('data-ofd-block');
      if (!kind || !belongsToDocument(zone)) continue;

      // Preserve Feishu's syntax colors by keeping code out of the prose rules.
      if (kind !== 'code') mark(zone, 'text');
      else if (zone.matches('.code-block-content .code-block-zone-container')) mark(zone, 'code-text');
    }

    for (const marker of body.querySelectorAll('.list-wrapper :is(.bullet, .order)')) {
      const kind = next.get(marker.closest(BLOCK))?.get('data-ofd-block');
      if ((kind === 'bullet-list' || kind === 'ordered-list') && belongsToDocument(marker)) {
        mark(marker, 'list-marker');
      }
    }

    for (const inline of body.querySelectorAll(INLINE)) {
      const zone = inline.closest(TEXT);
      if (!next.get(zone)?.has('data-ofd-text') || !belongsToDocument(inline)) continue;
      if (inline.closest('pre, [role="button"]')) continue;
      const kind = inline.matches('code, .inline-code') ? 'inline-code' : 'link';
      mark(inline, 'block', kind);
    }

    return next;
  }

  function reconcile() {
    pendingFrame = undefined;
    activePath = documentPath();
    const found = activePath && findDocument();
    if (found && !fontsRegistered) {
      registerReaderFonts();
      fontsRegistered = true;
    }
    const nextEditor = found ? found.candidate : null;
    if (editor !== nextEditor) {
      tableHeaderObserver.disconnect();
      if (nextEditor) tableHeaderObserver.observe(nextEditor, { subtree: true, attributeFilter: ['class'] });
      editor = nextEditor;
    }
    page = editor?.closest(PAGE);
    const next = found ? collect(editor, found.body) : new Map();

    // Virtualized blocks can be removed, reused for another type, or moved on a route change.
    for (const [element, attributes] of annotations) {
      for (const name of attributes.keys()) {
        if (!next.get(element)?.has(name)) element.removeAttribute(name);
      }
    }
    for (const [element, attributes] of next) {
      for (const [name, value] of attributes) {
        if (element.getAttribute(name) !== value) element.setAttribute(name, value);
      }
    }
    annotations = next;
  }

  function schedule() {
    if (pendingFrame === undefined) pendingFrame = requestAnimationFrame(reconcile);
  }

  function onNavigation() {
    if (documentPath() !== activePath) schedule();
  }

  // Feishu can toggle its table header classes without replacing the existing cells.
  const tableHeaderObserver = new MutationObserver((records) => {
    if (records.some(({ target }) => target.matches('table, tr'))) schedule();
  });

  // Watch element mounts and native attributes only. Our own annotations do not trigger this observer.
  const observer = new MutationObserver((records) => {
    if (documentPath() !== activePath) return schedule();
    if (!activePath) return;
    if (!editor?.isConnected || !page?.isConnected) return schedule();

    const changed = records.some(({ target, type, addedNodes, removedNodes }) => {
      if (!editor.contains(target) && !target.contains(editor)) return false;
      if (type === 'attributes') return true;
      return [...addedNodes, ...removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE);
    });
    if (changed) schedule();
  });

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-block-type', 'data-block-id', 'data-content-editable-root',
      'data-zone-container', 'rowspan', 'colspan', 'href', 'role', 'hidden', 'aria-hidden'],
  });
  window.navigation?.addEventListener('currententrychange', onNavigation);
  window.addEventListener('popstate', onNavigation);
  window.addEventListener('pageshow', onNavigation);
  reconcile();
})();
