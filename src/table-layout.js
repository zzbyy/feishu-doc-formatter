function createTableLayoutController(root) {
  const TABLE = '[data-ofd-root] [data-ofd-block="table"]';
  const CHANGE = 'ofd-table-layout-change';
  const sheet = new CSSStyleSheet();
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  const layouts = new Map();
  let nextId = 0;
  let frame;
  let rules = '';

  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(update);
  }

  const resize = new ResizeObserver(schedule);
  function mark(layout, name, node) {
    const previous = layout[name];
    if (previous === node) return;
    previous?.removeAttribute(`data-ofd-table-${name}`);
    if (node) node.setAttribute(`data-ofd-table-${name}`, layout.id);
    layout[name] = node;
  }

  function length(styles, property, fallback) {
    const value = styles.getPropertyValue(property).trim();
    const amount = value.endsWith('px') ? Number.parseFloat(value) : NaN;
    return Number.isFinite(amount) && amount > 0 ? amount : fallback;
  }

  function pixels(value) {
    return `${Math.round(value * 1000) / 1000}px`;
  }

  function requestedWidth(mode, rootStyles, railWidth, paneWidth) {
    if (mode === 'content') return Math.min(paneWidth, railWidth, length(rootStyles, '--ofd-line-width', railWidth));
    if (mode === 'page') return paneWidth;
    if (mode === 'custom') return Math.min(paneWidth, length(rootStyles, '--ofd-table-custom-width', 960));
    return null;
  }

  function columnControls(id, item, slot, resizer, widths, scale) {
    const header = '.table-header-bar--col > .table-header-bar__inner';
    const insert = '.table-insert-bar.docx-col > .table-insert-bar-inner';
    const headers = (item.querySelector(header) ?? slot?.querySelector(header))?.children;
    const hotzones = (item.querySelector(insert) ?? slot?.querySelector(insert))?.children;
    const roots = `:is([data-ofd-table-item="${id}"],[data-ofd-table-slot="${id}"])`;
    let css = '';
    for (const [index, width] of widths.entries()) {
      const scaled = width * scale;
      const delta = scaled - width;
      if (resizer) css += `[data-ofd-table-resizer="${id}"]>:nth-child(${index + 1} of .column-resizer-item){min-width:${pixels(scaled)} !important;}`;

      const headerWidth = Number.parseFloat(headers?.[index]?.querySelector('.table-header')?.style.width);
      if (Number.isFinite(headerWidth)) {
        css += `${roots} ${header} > :nth-child(${index + 1}) > .table-header{width:${pixels(headerWidth + delta)} !important;}`;
      }
      const insertMargin = Number.parseFloat(hotzones?.[index + 1]?.style.marginLeft);
      if (Number.isFinite(insertMargin)) {
        css += `${roots} ${insert} > .table-insert-hotzone.docx-col:nth-child(${index + 2}){margin-left:${pixels(insertMargin + delta)} !important;}`;
      }
    }
    return css;
  }

  function columnSymbol(id, slot, scroller, widths, scale, shift) {
    const selector = '.table-operation-bar.equal-and-symbol > .table-add-line-symbol.vertical';
    const left = Number.parseFloat(slot?.querySelector(selector)?.style.left);
    if (!Number.isFinite(left)) return '';
    const origin = left + (scroller?.scrollLeft ?? 0);
    let boundary = 0;
    for (const width of [0, ...widths]) {
      boundary += width;
      if (Math.abs(origin - boundary) <= 2) {
        return `[data-ofd-table-slot="${id}"] ${selector}{translate:${pixels(shift + boundary * (scale - 1))};}`;
      }
    }
    return '';
  }

  function layoutRules(block, layout) {
    const body = block.querySelector('.table-content-padding > table.table') ?? block.querySelector('table');
    const pane = block.querySelector('.scrollable-wrapper');
    const item = pane?.querySelector('.scrollable-container > .scrollable-item');
    const slot = pane?.querySelector(':scope > .scrollable-slot');
    const sticky = item?.querySelector('.sticky-row-wrapper');
    const header = sticky?.querySelector('.sticky-row');
    const resizer = item?.querySelector('.column-resizer');
    if (pane !== layout.pane) {
      if (layout.pane) resize.unobserve(layout.pane);
      if (pane) resize.observe(pane);
      layout.pane = pane;
    }

    const native = Boolean(item && body?.matches('table.table'));
    const shape = native ? 'native' : 'simple';
    if (block.getAttribute('data-ofd-table-layout') !== shape) block.setAttribute('data-ofd-table-layout', shape);
    mark(layout, 'body', body);
    mark(layout, 'item', native ? item : null);
    mark(layout, 'slot', native ? slot : null);
    mark(layout, 'header', native ? header : null);
    mark(layout, 'sticky', native ? sticky : null);
    mark(layout, 'resizer', native ? resizer : null);
    const scroller = native ? item.querySelector('.content-scroller') : block.querySelector('.docx-table-inner-wrapper') ?? block;
    mark(layout, 'viewport', scroller);
    if (!body) return '';

    const docRoot = block.closest('[data-ofd-root]');
    const styles = getComputedStyle(docRoot);
    const mode = styles.getPropertyValue('--ofd-table-mode').trim();
    const id = layout.id;
    const bodySelector = `table[data-ofd-table-body="${id}"]`;
    const scrollerSelector = `[data-ofd-table-viewport="${id}"]`;
    const rail = block.getBoundingClientRect();
    if (rail.width < 1) return '';

    if (!native) {
      let room = rail.width;
      if (scroller === block && block.parentElement) {
        const parentStyles = getComputedStyle(block.parentElement);
        room = block.parentElement.clientWidth - (Number.parseFloat(parentStyles.paddingLeft) || 0)
          - (Number.parseFloat(parentStyles.paddingRight) || 0);
      }
      const width = requestedWidth(mode, styles, room > 0 ? room : rail.width, room > 0 ? room : rail.width);
      return width === null ? '' : `${bodySelector}{width:${pixels(width)} !important;}`
        + `${scrollerSelector}{width:${pixels(width)};max-width:100%;margin-inline:auto;}`;
    }

    // Feishu stores authored widths on the body colgroup and uses a separate grid for the sticky header.
    const cols = [...body.querySelectorAll(':scope > colgroup > col')];
    const widths = cols.map(col => {
      const styleWidth = col.style.width;
      return (styleWidth.endsWith('px') ? Number.parseFloat(styleWidth) : 0) || Number(col.getAttribute('width'));
    });
    const viewport = pane.getBoundingClientRect();
    if (!widths.length || !widths.every(width => width > 0) || viewport.width < 1) return '';

    const originalWidth = widths.reduce((sum, width) => sum + width, 0);
    const padding = getComputedStyle(body.parentElement);
    const inset = (Number.parseFloat(padding.paddingLeft) || 0) + (Number.parseFloat(padding.paddingRight) || 0);
    const target = requestedWidth(mode, styles, rail.width, Math.max(1, viewport.width - inset));
    const cell = body.tBodies[0]?.rows[0]?.cells[0];
    const cellStyle = cell ? getComputedStyle(cell) : null;
    const minimumColumn = cellStyle ? Math.max(Number.parseFloat(cellStyle.minWidth) || 0,
      ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth']
        .reduce((sum, value) => sum + (Number.parseFloat(cellStyle[value]) || 0), 0)) : 0;
    const scale = target === null ? 1 : Math.max(target / originalWidth, minimumColumn / Math.min(...widths));
    const renderedWidth = originalWidth * scale;
    const customScroll = target !== null && renderedWidth > target + 0.5 && target + inset < viewport.width - 0.5 && scroller;
    const visibleWidth = customScroll ? target : renderedWidth;
    const itemWidth = visibleWidth + (customScroll ? 0 : inset);
    let css = '';

    if (target !== null) {
      const columns = widths.map(width => pixels(width * scale));
      css += `${bodySelector}{width:${pixels(renderedWidth)} !important;}`;
      for (const [index, width] of columns.entries()) {
        css += `${bodySelector}>colgroup>col:nth-child(${index + 1}){width:${width} !important;}`;
      }
      if (header) css += `[data-ofd-table-header="${id}"]{grid-template-columns:${columns.join(' ')} !important;}`;
      css += columnControls(id, item, slot, resizer, widths, scale);
    }

    if (customScroll) {
      const width = pixels(visibleWidth);
      css += `${scrollerSelector}{width:${width} !important;max-width:${width} !important;overflow-x:auto !important;}`;
      if (header) {
        css += `[data-ofd-table-sticky="${id}"]{display:block;width:${width};max-width:${width};}`;
        css += `[data-ofd-table-header="${id}"]{transform:translateX(${pixels(-scroller.scrollLeft)}) !important;}`;
      }
    }

    let shift = 0;
    if (itemWidth <= viewport.width + 0.5) {
      const currentMargin = Number.parseFloat(getComputedStyle(item).marginLeft) || 0;
      const nativeLeft = item.getBoundingClientRect().left - currentMargin;
      const centered = rail.left + (rail.width - visibleWidth) / 2;
      const left = mode === 'page' ? viewport.left
        : Math.max(viewport.left, Math.min(centered, viewport.right - visibleWidth));
      shift = left - nativeLeft;
      css += `[data-ofd-table-item="${id}"]{margin-left:${pixels(shift)} !important;}`;
      // Row controls use the slot origin. Do not move the column rail with them.
      if (slot) css += `[data-ofd-table-slot="${id}"]{--ofd-table-control-shift:${pixels(shift)};}`;
    }
    css += columnSymbol(id, slot, scroller, widths, scale, shift);
    return css;
  }

  function update() {
    frame = undefined;
    const active = new Set(root.querySelectorAll(TABLE));
    for (const [block, layout] of layouts) {
      if (active.has(block)) continue;
      resize.unobserve(block);
      if (layout.pane) resize.unobserve(layout.pane);
      for (const name of ['body', 'item', 'slot', 'header', 'sticky', 'resizer', 'viewport']) mark(layout, name, null);
      block.removeAttribute('data-ofd-table-layout');
      layouts.delete(block);
    }

    let nextRules = '';
    for (const block of active) {
      if (!layouts.has(block)) {
        layouts.set(block, { id: String(++nextId) });
        resize.observe(block);
      }
      nextRules += layoutRules(block, layouts.get(block));
    }
    if (nextRules !== rules) {
      sheet.replaceSync(nextRules);
      rules = nextRules;
    }
  }

  const observeTarget = root instanceof Document ? root.documentElement : root;
  const observer = new MutationObserver(records => {
    if (records.some(({ target, attributeName }) => {
      if (attributeName === 'style') {
        return target.matches('.scrollable-wrapper, .scrollable-item, col, .table-header, .table-insert-hotzone.docx-col, .table-add-line-symbol')
          && target.closest(TABLE);
      }
      if (attributeName === 'width') return target.matches('col') && target.closest(TABLE);
      if (attributeName === 'data-ofd-block') return target.getAttribute('data-ofd-block') === 'table' || layouts.has(target);
      if (attributeName === 'data-ofd-root') return true;
      return target instanceof Element && target.closest('[data-ofd-root]');
    }) || [...layouts.keys()].some(block => !block.isConnected)) schedule();
  });
  observer.observe(observeTarget, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-ofd-root', 'data-ofd-block', 'style', 'width'],
  });
  root.addEventListener(CHANGE, schedule);
  root.addEventListener('scroll', event => {
    const target = event.target;
    if (target instanceof Element && target.hasAttribute('data-ofd-table-viewport')
      && target.closest('[data-ofd-table-layout="native"]')) schedule();
  }, { capture: true, passive: true });
  schedule();

  return { sheet, schedule };
}
