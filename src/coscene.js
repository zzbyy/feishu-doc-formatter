function createCoSceneFormatter() {
  const template = 'main.doc#doc';
  const markdown = '[data-markdown-body], .markdown-body, .markdown-rendered, [role="document"]';
  const documents = `${template}, ${markdown}, article, main`;
  const ui = 'nav, aside, form, dialog, button, select, textarea, [popover], [role="button"], ' +
    '[role="navigation"], [role="toolbar"], [role="tablist"], [role="grid"], [role="treegrid"], ' +
    '[hidden], [inert], [aria-hidden="true"], ' +
    '[contenteditable]:not([contenteditable="false"])';
  const text = 'p, h1, h2, h3, h4, h5, h6, ul, ol, li, dl, blockquote, pre, hr, a[href], code, strong, b, em, i, mark';
  let marks = new Map();
  const generatedScrollers = new Set();
  const routeCallbacks = new Set();
  let routeState;
  let initialized = false;
  let pendingFrame;

  function mark(next, element, name) {
    if (!next.has(element)) next.set(element, new Set());
    next.get(element).add(name);
    if (!element.hasAttribute(name)) element.setAttribute(name, '');
  }

  function inReadingArea(element, doc) {
    const excluded = element.closest(ui);
    return !excluded || !doc.contains(excluded);
  }

  function isDocument(element) {
    if (element.closest(ui)) return false;
    if (element.matches(`${template}, ${markdown}`)) return true;
    if (element.querySelector(`${template}, ${markdown}, article, canvas, form, [role="grid"], [role="treegrid"], [role="tablist"]`)) {
      return false;
    }
    return Boolean(element.querySelector(':scope > p, :scope > section > p') &&
      element.querySelector(':scope > header > h1, :scope > h1, :scope > h2, :scope > section > h2'));
  }

  function tableScroller(table) {
    const parent = table.parentElement;
    if (parent.children.length === 1 && parent.matches(
      '.scroll, .scroller, .table-responsive, [data-table-scroll]',
    )) return parent;
    if (generatedScrollers.has(parent)) return parent;

    const wrapper = document.createElement('div');
    table.before(wrapper);
    wrapper.append(table);
    generatedScrollers.add(wrapper);
    return wrapper;
  }

  function markTable(next, table) {
    if (table.matches('[role]:not([role="table"])') ||
        table.querySelector('table, button, input, select, textarea, [contenteditable]:not([contenteditable="false"])')) return;
    mark(next, tableScroller(table), 'data-ofd-coscene-scroll');
    mark(next, table, 'data-ofd-coscene-table');
  }

  function findDocuments() {
    const roots = new Set();
    for (const doc of document.querySelectorAll(documents)) {
      if (!isDocument(doc)) continue;
      if (Array.from(roots).some(root => root.contains(doc))) continue;
      roots.add(doc);
    }
    return roots;
  }

  function annotate(roots) {
    const next = new Map();
    for (const doc of roots) {
      mark(next, doc, 'data-ofd-root');
      mark(next, doc, 'data-ofd-coscene-document');

      const framed = doc.matches(template) && doc.parentElement.matches('.page[data-frame]');
      if (framed) mark(next, doc.parentElement, 'data-ofd-coscene-frame');
      const title = (framed && doc.parentElement.querySelector(':scope > .masthead > h1')) ||
        doc.querySelector(':scope > header > h1, :scope > h1');
      if (title && inReadingArea(title, doc)) {
        if (!doc.contains(title)) {
          mark(next, title.parentElement, 'data-ofd-root');
          mark(next, title.parentElement, 'data-ofd-coscene-masthead');
        }
        mark(next, title, 'data-ofd-coscene-title');
      }

      for (const table of doc.querySelectorAll('table')) {
        if (inReadingArea(table, doc)) markTable(next, table);
      }
      for (const node of doc.querySelectorAll(text)) {
        const table = node.closest('table');
        if (node !== title && inReadingArea(node, doc) &&
            (!table || next.get(table)?.has('data-ofd-coscene-table'))) {
          mark(next, node, 'data-ofd-coscene-node');
        }
      }
    }
    return next;
  }

  function reconcile() {
    initialized = true;
    if (pendingFrame !== undefined) {
      cancelAnimationFrame(pendingFrame);
      pendingFrame = undefined;
    }

    const roots = findDocuments();
    const enabled = OFDSettings.isEnabled();
    const next = enabled ? annotate(roots) : new Map();

    for (const [element, names] of marks) {
      for (const name of names) {
        if (!next.get(element)?.has(name)) element.removeAttribute(name);
      }
    }
    marks = next;
    for (const wrapper of generatedScrollers) {
      if (next.has(wrapper)) continue;
      wrapper.replaceWith(...wrapper.childNodes);
      generatedScrollers.delete(wrapper);
    }

    const hasDocument = roots.size > 0;
    if (hasDocument && enabled) registerReaderFonts();
    const path = location.pathname + location.search;
    const changed = !routeState || routeState.path !== path || routeState.enabled !== enabled ||
      routeState.roots.size !== roots.size || Array.from(roots).some(root => !routeState.roots.has(root));
    routeState = { path, enabled, roots };
    if (changed) {
      for (const callback of routeCallbacks) callback({ hasDocument, enabled });
    }
  }

  function affectsReader(record) {
    if (record.type === 'childList') {
      return [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === Node.ELEMENT_NODE);
    }
    return record.attributeName !== 'class' || record.target.matches(documents) ||
      record.target.closest('[data-ofd-coscene-document], [data-ofd-coscene-frame], [data-ofd-coscene-masthead]');
  }

  function schedule() {
    if (!initialized || pendingFrame !== undefined) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = undefined;
      reconcile();
    });
  }

  new MutationObserver(records => {
    if (records.some(affectsReader)) schedule();
  }).observe(document.documentElement, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['class', 'id', 'contenteditable', 'role', 'hidden', 'inert',
      'aria-hidden', 'data-markdown-body', 'data-frame', 'href'],
  });
  window.navigation?.addEventListener('currententrychange', schedule);
  window.addEventListener('popstate', schedule);
  window.addEventListener('pageshow', schedule);

  return { reconcile, onRouteChange(callback) { routeCallbacks.add(callback); } };
}
