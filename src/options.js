const SettingsUI = (() => {
  let host;
  let shadow;
  let fab;
  let backdrop;
  let dialog;
  let form;
  let controls;
  let sections;
  let sectionNav;
  let preview;
  let headingPreview;
  let statusEl;
  let saveButton;
  let resetButton;
  let enabledToggle;
  let previewTableLayout;
  let inputs = new Map();
  let fieldsByKey = new Map(OFDSettings.fields.map(field => [field.key, field]));
  let saved = {};
  let loaded = false;
  let busy = false;
  let isOpen = false;
  let hasDocument = false;

  function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function buildIconSvg() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 128 128');
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(ns, 'defs');
    const grad = document.createElementNS(ns, 'linearGradient');
    grad.setAttribute('id', 'ofd-icon-grad');
    grad.setAttribute('x1', '24');
    grad.setAttribute('y1', '10');
    grad.setAttribute('x2', '101');
    grad.setAttribute('y2', '118');
    grad.setAttribute('gradientUnits', 'userSpaceOnUse');
    for (const [offset, color] of [['0%', '#8663DC'], ['56%', '#6846BD'], ['100%', '#523092']]) {
      const stop = document.createElementNS(ns, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      grad.append(stop);
    }
    defs.append(grad);
    svg.append(defs);

    const addPath = (d, fill, stroke) => {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', fill);
      if (stroke) {
        path.setAttribute('stroke', stroke);
        path.setAttribute('stroke-width', '2');
      }
      svg.append(path);
    };

    addPath('M25 6 H77 L114 43 V111 Q114 122 103 122 H25 Q14 122 14 111 V17 Q14 6 25 6 Z', 'url(#ofd-icon-grad)', '#A58ADE');
    addPath('M76 6 L114 43 V49 L82 42 Q74 40 74 32 Z', '#50318E');
    addPath('M77 6 L114 43 L85 39 Q77 38 77 30 Z', '#CFBDF5');
    addPath('M26 46 H75 L77 62 H73 Q69 53 58 53 H57 V85 Q57 90 66 91 V95 H35 V91 Q44 90 44 85 V53 H43 Q32 53 29 62 H25 Z', '#FFFFFF');
    addPath('M81 64 H101 Q103 64 103 66 V69 Q103 71 101 71 H81 Q79 71 79 69 V66 Q79 64 81 64 Z', '#F2EAFE');
    addPath('M71 80 H101 Q103 80 103 82 V85 Q103 87 101 87 H71 Q69 87 69 85 V82 Q69 80 71 80 Z', '#F2EAFE');
    return svg;
  }

  function createPreviewArticle() {
    const article = el('article');
    article.id = 'preview';
    article.setAttribute('data-ofd-root', '');
    article.setAttribute('aria-label', '文档样例');

    const title = el('div', '', '阅读笔记');
    title.setAttribute('data-ofd-block', 'title');

    const body = el('div');
    body.setAttribute('data-ofd-body', '');

    const h1 = el('h3');
    h1.setAttribute('data-ofd-block', 'heading-1');
    h1.setAttribute('data-ofd-top-level', '');
    const h1Text = el('span', '', '每周回顾 · Week 01');
    h1Text.setAttribute('data-ofd-text', '');
    h1.append(h1Text);

    const p1 = el('p', '', '把本周的观察写下来，留下值得在下周继续探索的问题。');
    p1.setAttribute('data-ofd-block', 'paragraph');
    p1.setAttribute('data-ofd-top-level', '');
    p1.setAttribute('data-ofd-text', '');

    const p2 = el('p');
    p2.setAttribute('data-ofd-block', 'paragraph');
    p2.setAttribute('data-ofd-top-level', '');
    p2.setAttribute('data-ofd-text', '');
    p2.append('今天先从一条 ', el('code', '', 'note'), ' 开始。');

    const codeWrap = el('div', 'preview-code');
    codeWrap.setAttribute('data-ofd-block', 'code');
    codeWrap.setAttribute('data-ofd-top-level', '');
    codeWrap.setAttribute('data-ofd-code-frame', '');
    codeWrap.append(el('pre', '', "const next = '写下一条观察';"));

    const tableWrap = el('div', 'preview-table');
    tableWrap.setAttribute('data-ofd-block', 'table');
    const tableInner = el('div', 'docx-table-inner-wrapper');
    const table = el('table');
    table.setAttribute('aria-label', '回顾清单');

    const thead = el('thead');
    const headRow = el('tr');
    for (const [text, edges] of [['回顾事项', 'inline-end block-end header-end'], ['状态', 'block-end header-end']]) {
      const th = el('th');
      th.scope = 'col';
      th.setAttribute('data-ofd-block', 'header-cell');
      th.setAttribute('data-ofd-table-edges', edges);
      const div = el('div', '', text);
      div.setAttribute('data-ofd-text', '');
      th.append(div);
      headRow.append(th);
    }
    thead.append(headRow);

    const tbody = el('tbody');
    const rowsData = [
      [['整理笔记', 'inline-end block-end'], ['已完成', 'block-end']],
      [['记录下周的问题', 'inline-end'], ['待开始', '']],
    ];
    for (const rowCells of rowsData) {
      const tr = el('tr');
      for (const [text, edges] of rowCells) {
        const td = el('td');
        td.setAttribute('data-ofd-block', 'cell');
        td.setAttribute('data-ofd-table-edges', edges);
        const div = el('div', '', text);
        div.setAttribute('data-ofd-text', '');
        td.append(div);
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    tableInner.append(table);
    tableWrap.append(tableInner);

    headingPreview = el('details', 'heading-preview');
    headingPreview.id = 'heading-preview';
    headingPreview.append(el('summary', '', '查看 H2–H6 标题'));
    const headingSamples = el('div', 'heading-samples');
    headingSamples.setAttribute('data-ofd-body', '');
    const sampleHeadings = [
      ['h4', 'heading-2', 'H2 本周观察'],
      ['h5', 'heading-3', 'H3 阅读记录'],
      ['h6', 'heading-4', 'H4 计划安排'],
      ['p', 'heading-5', 'H5 查阅资料'],
      ['p', 'heading-6', 'H6 补充说明'],
    ];
    for (const [tag, kind, text] of sampleHeadings) {
      const h = el(tag);
      h.setAttribute('data-ofd-block', kind);
      h.setAttribute('data-ofd-top-level', '');
      const span = el('span', '', text);
      span.setAttribute('data-ofd-text', '');
      h.append(span);
      headingSamples.append(h);
    }
    headingPreview.append(headingSamples);

    body.append(h1, p1, p2, codeWrap, tableWrap, headingPreview);
    article.append(title, body);
    return article;
  }

  function createField(field, heading) {
    const wrapper = el('div', 'setting-field');
    const label = el('label', '', heading ? field.label.slice(heading.length).trim() : field.label);
    label.htmlFor = field.key;
    if (heading) label.prepend(el('span', 'visually-hidden', `${heading} `));

    const input = el(field.type === 'select' ? 'select' : 'input');
    input.id = field.key;
    input.name = field.key;

    if (field.type === 'select') {
      input.add(new Option('默认', ''));
      for (const [value, text] of field.choices) input.add(new Option(text, value));
    } else if (field.type === 'number') {
      input.type = 'number';
      input.step = field.step ?? 'any';
      if (field.min !== undefined) input.min = field.min;
      if (field.max !== undefined) input.max = field.max;
    } else {
      input.type = 'text';
      input.spellcheck = false;
      input.autocomplete = 'off';
    }

    const inputWrap = el('div', 'input-wrap');
    inputWrap.append(input);
    if (field.unit) {
      const unit = el('span', 'unit', field.unit);
      unit.id = `${field.key}-unit`;
      input.setAttribute('aria-describedby', unit.id);
      inputWrap.append(unit);
    }
    wrapper.append(label, inputWrap);
    inputs.set(field.key, input);
    return wrapper;
  }

  function buildControls() {
    const groups = new Map();
    for (const field of OFDSettings.fields) {
      if (!groups.has(field.group)) groups.set(field.group, []);
      groups.get(field.group).push(field);
    }

    for (const [title, groupFields] of groups) {
      const section = el('section', 'settings-section');
      section.id = `section-${groupFields[0].key}`;
      const heading = el('h2', '', title);
      heading.id = `${section.id}-heading`;
      section.setAttribute('aria-labelledby', heading.id);
      const general = el('div', 'section-fields');
      const rows = el('div', 'heading-rows');
      const levels = new Map();

      for (const field of groupFields) {
        const level = field.label.match(/^H[1-6](?=\s)/)?.[0];
        if (!level) {
          general.append(createField(field));
          continue;
        }

        if (!levels.has(level)) {
          const row = el('div', 'heading-row');
          const levelFields = el('div', 'heading-fields');
          row.append(el('h3', '', level), levelFields);
          rows.append(row);
          levels.set(level, levelFields);
        }
        levels.get(level).append(createField(field, level));
      }

      section.append(heading);
      if (general.children.length) section.append(general);
      if (rows.children.length) section.append(rows);
      sections.append(section);

      const link = el('a', '', title);
      link.href = `#${section.id}`;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      sectionNav.append(link);
    }
  }

  function readDraft() {
    const changes = {};
    const overrides = { ...saved };

    for (const field of OFDSettings.fields) {
      const input = inputs.get(field.key);
      if (input.disabled || !input.validity.valid) continue;
      const text = input.value.trim();
      const value = text === '' ? null : field.type === 'number' ? input.valueAsNumber : text;
      if (value === (saved[field.key] ?? null)) continue;

      changes[field.key] = value;
      if (value === null) delete overrides[field.key];
      else overrides[field.key] = value;
    }
    return { changes, overrides };
  }

  function setStatus(message = '', state = '') {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.dataset.state = state;
  }

  function updateButtons() {
    const invalid = [...inputs.values()].some(input => !input.disabled && !input.validity.valid);
    const changed = Object.keys(readDraft().changes).length > 0;
    controls.disabled = busy || !loaded;
    resetButton.disabled = busy || !loaded;
    saveButton.disabled = busy || !loaded || (!changed && !invalid);
  }

  function updatePreview(overrides) {
    OFDSettings.apply(preview, overrides);
    previewTableLayout?.schedule();
    const defaults = OFDSettings.defaults(preview);
    inputs.get('tableCustomWidth').disabled = defaults.tableWidthMode !== 'custom';

    for (const field of OFDSettings.fields) {
      if (Object.hasOwn(overrides, field.key)) continue;
      const input = inputs.get(field.key);
      const value = defaults[field.key];
      if (field.type === 'select') {
        const choice = field.choices.find(([candidate]) => String(candidate) === String(value));
        input.options[0].text = choice ? `默认（${choice[1]}）` : '默认';
      } else {
        input.placeholder = value ?? '';
      }
    }
  }

  function showSaved(overrides) {
    saved = overrides;
    for (const [key, input] of inputs) {
      input.value = overrides[key] ?? '';
      input.setCustomValidity('');
    }
    updatePreview(saved);
  }

  async function load() {
    busy = true;
    setStatus('正在读取设置…');
    updateButtons();
    try {
      enabledToggle.checked = OFDSettings.isEnabled();
      showSaved(await OFDSettings.read());
      loaded = true;
      setStatus();
    } catch (error) {
      console.error('[OFD] Failed to load reading settings', error);
      setStatus('读取失败，请重试。', 'error');
    } finally {
      busy = false;
      updateButtons();
    }
  }

  async function persist(write, successMessage) {
    busy = true;
    updateButtons();
    setStatus('正在保存…');
    try {
      showSaved(await write());
      setStatus(successMessage, 'success');
    } catch (error) {
      console.error('[OFD] Failed to save reading settings', error);
      setStatus('保存失败，请重试。', 'error');
    } finally {
      busy = false;
      updateButtons();
    }
  }

  function refreshDraft(event) {
    const input = event.target;
    const field = fieldsByKey.get(input.id);
    if (!field) return;
    input.setCustomValidity('');
    if (input.validity.valid) {
      try {
        OFDSettings.validate(field, input.value);
      } catch (error) {
        input.setCustomValidity(error.message);
      }
    }
    const { changes, overrides } = readDraft();
    const invalid = [...inputs.values()].some(item => !item.disabled && !item.validity.valid);
    setStatus(Object.keys(changes).length || invalid ? '有未保存的修改' : '');
    updatePreview(overrides);
    updateButtons();
    if (/^h[2-6](?:Size|Weight)$/.test(input.id)) headingPreview.open = true;
  }

  function ensureHost() {
    if (host) return;

    host = document.createElement('div');
    host.id = 'ofd-userscript-host';
    shadow = host.attachShadow({ mode: 'open' });

    const uiSheet = new CSSStyleSheet();
    uiSheet.replaceSync(`${THEME_CSS}\n${READER_CSS}\n${TABLE_LAYOUT_CSS}\n${UI_CSS}`);
    shadow.adoptedStyleSheets = [uiSheet];

    // Floating trigger button
    fab = el('button', 'ofd-fab');
    fab.type = 'button';
    fab.id = 'ofd-fab';
    fab.title = '阅读样式设置 (Alt+Shift+O)';
    fab.setAttribute('aria-label', '打开阅读样式设置');
    fab.append(buildIconSvg());
    fab.addEventListener('click', () => open());

    shadow.append(fab);
    document.documentElement.append(host);
    syncFabVisibility();
  }

  function ensureModal() {
    ensureHost();
    if (backdrop) return;

    // Modal backdrop & dialog
    backdrop = el('div', 'ofd-backdrop');
    backdrop.id = 'ofd-backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) close();
    });

    dialog = el('div', 'ofd-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'ofd-modal-title');

    // Keep settings keystrokes and clipboard events out of the underlying document.
    for (const evt of ['keydown', 'keyup', 'keypress', 'copy', 'cut', 'paste']) {
      dialog.addEventListener(evt, (event) => {
        event.stopPropagation();
      });
    }

    // Header
    const header = el('header', 'page-header');
    const headerInner = el('div', 'page-header-inner');
    const headingGroup = el('div');
    const h1 = el('h1', '', '阅读样式设置');
    h1.id = 'ofd-modal-title';
    headingGroup.append(h1, el('p', '', '设置保存在本机 Tampermonkey 中，保存后应用到飞书、Lark 和 CoScene Pages。'));

    const actions = el('div', 'actions');
    statusEl = el('p', 'status');
    statusEl.id = 'status';
    statusEl.setAttribute('role', 'status');

    const toggleLabel = el('label', 'toggle-label');
    enabledToggle = el('input');
    enabledToggle.type = 'checkbox';
    enabledToggle.id = 'ofd-enabled-toggle';
    enabledToggle.checked = OFDSettings.isEnabled();
    enabledToggle.addEventListener('change', () => {
      OFDSettings.setEnabled(enabledToggle.checked);
      setStatus(enabledToggle.checked ? '已启用阅读样式' : '已停用阅读样式', 'success');
    });
    toggleLabel.append(enabledToggle, el('span', '', '启用样式'));

    const buttons = el('div', 'buttons');
    resetButton = el('button', '', '恢复默认');
    resetButton.id = 'reset';
    resetButton.type = 'button';
    resetButton.disabled = true;

    saveButton = el('button', 'primary-button', '保存设置');
    saveButton.type = 'submit';
    saveButton.setAttribute('form', 'settings');
    saveButton.disabled = true;

    const closeButton = el('button', 'close-button', '×');
    closeButton.id = 'ofd-close';
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', '关闭设置');
    closeButton.addEventListener('click', () => close());

    buttons.append(toggleLabel, resetButton, saveButton, closeButton);
    actions.append(statusEl, buttons);
    headerInner.append(headingGroup, actions);
    header.append(headerInner);

    // Workspace
    const scroll = el('div', 'modal-scroll');
    const workspace = el('main', 'workspace');

    form = el('form');
    form.id = 'settings';
    form.setAttribute('aria-label', '阅读样式设置');
    form.noValidate = true;

    sectionNav = el('nav', 'section-nav');
    sectionNav.id = 'section-nav';
    sectionNav.setAttribute('aria-label', '设置分组');

    controls = el('fieldset');
    controls.id = 'controls';
    controls.setAttribute('aria-describedby', 'field-help');
    controls.disabled = true;

    const legend = el('legend', 'visually-hidden', '字体和排版');
    const help = el('p', 'field-help', '留空或选择「默认」即可沿用主题设置。多个字体用英文逗号分隔。');
    help.id = 'field-help';
    sections = el('div', 'sections');
    sections.id = 'sections';

    controls.append(legend, help, sections);
    form.append(sectionNav, controls);

    const previewPanel = el('aside', 'preview-panel');
    previewPanel.setAttribute('aria-labelledby', 'preview-heading');
    const previewHeading = el('h2', '', '实时预览');
    previewHeading.id = 'preview-heading';
    preview = createPreviewArticle();
    previewPanel.append(previewHeading, preview);

    workspace.append(form, previewPanel);

    // Footer
    const footer = el('footer', 'modal-footer');
    const fontNote = el('span', '', '优先使用本机字体。Tampermonkey 在安装或更新时缓存备用字体。');
    const repoLink = el('a', '', '字体许可与恢复原始 IPA 字体的说明');
    repoLink.href = 'https://github.com/zzbyy/feishu-doc-formatter#换电脑时的字体';
    repoLink.target = '_blank';
    repoLink.rel = 'noopener noreferrer';
    fontNote.append(' ', repoLink);

    const shortcutNote = el('span', '', '快捷键：Alt+Shift+O · 也可在 Tampermonkey 菜单中打开或隐藏悬浮按钮');
    footer.append(fontNote, shortcutNote);

    scroll.append(workspace, footer);
    dialog.append(header, scroll);
    backdrop.append(dialog);
    shadow.append(backdrop);

    buildControls();
    previewTableLayout = createTableLayoutController(shadow);

    form.addEventListener('input', refreshDraft);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!loaded || busy) return;
      if (!form.reportValidity()) {
        setStatus('请检查标出的字段。', 'error');
        return;
      }
      const { changes } = readDraft();
      if (Object.keys(changes).length) {
        void persist(() => OFDSettings.update(changes), '设置已保存');
      }
    });
    resetButton.addEventListener('click', () => {
      if (loaded && !busy) void persist(() => OFDSettings.reset(), '已恢复默认');
    });
  }

  function syncFabVisibility() {
    if (!fab) return;
    const enabled = OFDSettings.isEnabled();
    const showBtn = OFDSettings.isButtonVisible();
    fab.dataset.enabled = String(enabled);
    fab.hidden = !(hasDocument && showBtn);
  }

  async function open() {
    ensureModal();
    registerReaderFonts();
    isOpen = true;
    backdrop.hidden = false;
    await load();
    previewTableLayout?.schedule();
    dialog.querySelector('input, select, button')?.focus();
  }

  function close() {
    if (!backdrop) return;
    isOpen = false;
    backdrop.hidden = true;
  }

  function toggle() {
    if (isOpen) close();
    else void open();
  }

  function updateRouteState(state) {
    hasDocument = state.hasDocument;
    if (hasDocument && OFDSettings.isButtonVisible()) ensureHost();
    syncFabVisibility();
    if (enabledToggle && isOpen) enabledToggle.checked = state.enabled;
  }

  // Keyboard shortcuts: Alt+Shift+O to toggle, Escape to close modal.
  window.addEventListener('keydown', (event) => {
    if (isOpen && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyO') {
      event.preventDefault();
      toggle();
    }
  }, true);

  return {
    open,
    close,
    toggle,
    updateRouteState,
    syncFabVisibility,
  };
})();

const MenuManager = (() => {
  const canRegister = typeof GM_registerMenuCommand === 'function';
  const canUnregister = typeof GM_unregisterMenuCommand === 'function';
  let menuIds = [];

  function rebuild() {
    if (!canRegister) return;
    if (canUnregister) {
      for (const id of menuIds) {
        try { GM_unregisterMenuCommand(id); } catch { /* ignore */ }
      }
      menuIds = [];
    } else if (menuIds.length) {
      // Avoid duplicating menu entries if manager doesn't support unregister.
      return;
    }

    const enabled = OFDSettings.isEnabled();
    const showButton = OFDSettings.isButtonVisible();

    menuIds.push(GM_registerMenuCommand('⚙️ 阅读样式设置', () => SettingsUI.open()));
    menuIds.push(GM_registerMenuCommand(
      enabled ? '✅ 当前已启用样式（点击停用）' : '⏸️ 当前已停用样式（点击启用）',
      () => OFDSettings.setEnabled(!OFDSettings.isEnabled()),
    ));
    menuIds.push(GM_registerMenuCommand(
      showButton ? '🔘 隐藏悬浮设置按钮' : '🔘 显示悬浮设置按钮',
      () => OFDSettings.setButtonVisible(!OFDSettings.isButtonVisible()),
    ));
  }

  return { rebuild };
})();
