(() => {
  const TABLE = '[data-ofd-root] [data-ofd-block="table"]';
  const CHANGE = 'ofd-table-layout-change';
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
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

  function layoutRules(block, layout) {
    const body = block.querySelector('.table-content-padding > table.table') ?? block.querySelector('table');
    const pane = block.querySelector('.scrollable-wrapper');
    const item = pane?.querySelector('.scrollable-container > .scrollable-item');
    const sticky = item?.querySelector('.sticky-row-wrapper');
    const header = sticky?.querySelector('.sticky-row');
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
    mark(layout, 'header', native ? header : null);
    mark(layout, 'sticky', native ? sticky : null);
    const scroller = native ? item.querySelector('.content-scroller') : block.querySelector('.docx-table-inner-wrapper') ?? block;
    mark(layout, 'viewport', scroller);
    if (!body) return '';

    const root = block.closest('[data-ofd-root]');
    const styles = getComputedStyle(root);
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
    }

    if (customScroll) {
      const width = pixels(visibleWidth);
      css += `${scrollerSelector}{width:${width} !important;max-width:${width} !important;overflow-x:auto !important;}`;
      if (header) {
        css += `[data-ofd-table-sticky="${id}"]{display:block;width:${width};max-width:${width};}`;
        css += `[data-ofd-table-header="${id}"]{transform:translateX(${pixels(-scroller.scrollLeft)}) !important;}`;
      }
    }

    if (itemWidth <= viewport.width + 0.5) {
      const currentMargin = Number.parseFloat(getComputedStyle(item).marginLeft) || 0;
      const nativeLeft = item.getBoundingClientRect().left - currentMargin;
      const centered = rail.left + (rail.width - visibleWidth) / 2;
      const left = mode === 'page' ? viewport.left
        : Math.max(viewport.left, Math.min(centered, viewport.right - visibleWidth));
      css += `[data-ofd-table-item="${id}"]{margin-left:${pixels(left - nativeLeft)} !important;}`;
    }
    return css;
  }

  function update() {
    frame = undefined;
    const active = new Set(document.querySelectorAll(TABLE));
    for (const [block, layout] of layouts) {
      if (active.has(block)) continue;
      resize.unobserve(block);
      if (layout.pane) resize.unobserve(layout.pane);
      for (const name of ['body', 'item', 'header', 'sticky', 'viewport']) mark(layout, name, null);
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

  const observer = new MutationObserver(records => {
    if (records.some(({ target, attributeName }) => {
      if (attributeName === 'style') return target.matches('.scrollable-wrapper, .scrollable-item, col') && target.closest(TABLE);
      if (attributeName === 'width') return target.matches('col') && target.closest(TABLE);
      if (attributeName === 'data-ofd-block') return target.getAttribute('data-ofd-block') === 'table' || layouts.has(target);
      if (attributeName === 'data-ofd-root') return true;
      return target instanceof Element && target.closest('[data-ofd-root]');
    }) || [...layouts.keys()].some(block => !block.isConnected)) schedule();
  });
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-ofd-root', 'data-ofd-block', 'style', 'width'],
  });
  document.addEventListener(CHANGE, schedule);
  document.addEventListener('scroll', event => {
    const target = event.target;
    if (target instanceof Element && target.hasAttribute('data-ofd-table-viewport')
      && target.closest('[data-ofd-table-layout="native"]')) schedule();
  }, { capture: true, passive: true });
  schedule();
})();
