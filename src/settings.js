const Storage = (() => {
  const memory = new Map();
  const localListeners = new Set();
  const REV_KEY = 'reader.__rev';

  const hasGMGet = typeof GM_getValue === 'function';
  const hasGMSet = typeof GM_setValue === 'function';
  const hasGMDelete = typeof GM_deleteValue === 'function';
  const hasGMListen = typeof GM_addValueChangeListener === 'function';

  function get(key, fallback = undefined) {
    if (hasGMGet) return GM_getValue(key, fallback);
    return memory.has(key) ? memory.get(key) : fallback;
  }

  function set(key, value) {
    if (hasGMSet) GM_setValue(key, value);
    else memory.set(key, value);
  }

  function remove(key) {
    if (hasGMDelete) GM_deleteValue(key);
    else memory.delete(key);
  }

  function notify() {
    for (const listener of localListeners) {
      try {
        listener();
      } catch (error) {
        console.error('[OFD] Storage listener error', error);
      }
    }
  }

  function touch() {
    set(REV_KEY, `${Date.now()}:${Math.random()}`);
    notify();
  }

  function onChange(listener) {
    localListeners.add(listener);
    return () => localListeners.delete(listener);
  }

  if (hasGMListen) {
    GM_addValueChangeListener(REV_KEY, (_name, _oldValue, _newValue, remote) => {
      if (remote) notify();
    });
  }

  return { get, set, remove, touch, onChange };
})();

const ENABLED_KEY = 'reader.__enabled';

const OFDSettings = (() => {
  const fields = [];
  let group = '正文';

  function numeric(key, label, token, unit, min, max, step = 'any') {
    fields.push({ key, label, token: '--ofd-' + token, group, type: 'number', unit, min, max, step });
  }
  function font(key, label, token) {
    fields.push({ key, label, token: '--ofd-' + token, group, type: 'font' });
  }
  function select(key, label, token, choices) {
    fields.push({ key, label, token: '--ofd-' + token, group, type: 'select', choices });
  }

  font('bodyFont', '正文字体', 'font-text');
  numeric('bodySize', '正文字号', 'font-text-size', 'px', 8, 64);
  numeric('bodyLineHeight', '正文行高', 'line-height-normal', '倍', 0.8, 4);
  numeric('lineWidth', '正文最大宽度', 'line-width', 'px', 240, 2400);
  numeric('paragraphSpacing', '段落间距', 'p-spacing', 'px', 0, 160);

  select('readingStyle', '阅读主题', 'reading-style', [
    ['baseline', 'Baseline'], ['obzz', 'Obsidian 长文'],
  ]);

  group = '标题层级';
  font('headingFont', '章节标题字体', 'font-heading');
  numeric('headingLineHeight', '章节标题行高', 'heading-line-height', '倍', 0.8, 4);
  numeric('headingSpacing', '标题间距', 'heading-spacing', 'px', 0, 160);
  for (let level = 1; level <= 6; level++) {
    numeric('h' + level + 'Size', 'H' + level + ' 字号', 'h' + level + '-size', 'px', 8, 120);
    numeric('h' + level + 'Weight', 'H' + level + ' 字重', 'h' + level + '-weight', '', 1, 1000, 1);
  }

  group = '文档标题';
  font('titleFont', '文档标题字体', 'inline-title-font');
  numeric('titleSize', '文档标题字号', 'inline-title-size', 'px', 8, 120);
  numeric('titleWeight', '文档标题字重', 'inline-title-weight', '', 1, 1000, 1);
  numeric('titleLineHeight', '文档标题行高', 'inline-title-line-height', '倍', 0.8, 4);
  select('titleAlign', '文档标题对齐', 'inline-title-align', [['left', '左对齐'], ['center', '居中'], ['right', '右对齐']]);
  numeric('titleBorderWidth', '标题分隔线粗细', 'inline-title-border-width', 'px', 0, 10);
  numeric('titlePadding', '标题到分隔线', 'inline-title-padding-bottom', 'px', 0, 120);
  numeric('titleMargin', '分隔线下方间距', 'inline-title-margin-bottom', 'px', 0, 160);

  group = '表格';
  select('tableWidthMode', '整表宽度', 'table-mode', [
    ['auto', '按表格自身宽度居中'], ['content', '与正文同宽'],
    ['page', '铺满阅读区'], ['custom', '指定宽度'],
  ]);
  numeric('tableCustomWidth', '自定义表宽', 'table-custom-width', 'px', 120, 4000);
  font('tableFont', '表格字体', 'table-font');
  numeric('tableSize', '表格字号', 'table-text-size', 'px', 8, 64);
  numeric('tableLineHeight', '表格行高', 'table-line-height', '倍', 0.8, 4);
  numeric('tableHeaderWeight', '表头字重', 'table-header-weight', '', 1, 1000, 1);
  numeric('tablePaddingX', '单元格左右留白', 'table-cell-padding-inline', 'px', 0, 64);
  numeric('tablePaddingY', '单元格上下留白', 'table-cell-padding-block', 'px', 0, 64);
  numeric('tableBorderWidth', '单元格边线粗细', 'table-border-width', 'px', 0, 10);
  select('tableCellAlign', '单元格文字对齐', 'table-cell-align', [['start', '靠左'], ['center', '居中'], ['end', '靠右']]);

  group = '代码';
  font('codeFont', '等宽字体', 'font-monospace');
  numeric('codeScale', '代码字号相对正文', 'code-scale', '倍', 0.5, 2);

  const prefix = 'reader.';
  const storageKeys = fields.map(field => prefix + field.key);

  function validate(field, raw) {
    if (raw == null || String(raw).trim() === '') return null;
    if (field.type === 'number') {
      if (typeof raw !== 'number' && typeof raw !== 'string') throw new Error(field.label + '需要填写数字');
      const number = Number(raw);
      if (!Number.isFinite(number) || number < field.min || number > field.max ||
          (field.step === 1 && !Number.isInteger(number))) {
        throw new Error(field.label + '的范围为 ' + field.min + ' 至 ' + field.max);
      }
      return number;
    }
    if (typeof raw !== 'string') throw new Error(field.label + '格式无效');
    const value = raw.trim();
    if (field.type === 'select') {
      if (!field.choices.some(([option]) => value === option)) throw new Error(field.label + '选项无效');
    } else if (value.length > 1024 || /[;{}()]/.test(value) ||
               /^(initial|inherit|unset|revert|revert-layer)$/i.test(value) ||
               !CSS.supports('font-family', value)) {
      throw new Error(field.label + '请填写以英文逗号分隔的字体名称');
    }
    return value;
  }

  async function read() {
    const result = {};
    for (const field of fields) {
      try {
        const value = validate(field, Storage.get(prefix + field.key, undefined));
        if (value !== null) result[field.key] = value;
      } catch {
        // Retired settings or invalid stored values inherit the theme default.
      }
    }
    return result;
  }

  async function update(changes) {
    let wrote = false;
    for (const field of fields) {
      if (!Object.hasOwn(changes, field.key)) continue;
      const value = validate(field, changes[field.key]);
      if (value === null) Storage.remove(prefix + field.key);
      else Storage.set(prefix + field.key, value);
      wrote = true;
    }
    if (wrote) Storage.touch();
    return read();
  }

  async function reset() {
    for (const key of storageKeys) Storage.remove(key);
    Storage.touch();
    return read();
  }

  function isEnabled() {
    return Storage.get(ENABLED_KEY, true) !== false;
  }

  function setEnabled(enabled) {
    Storage.set(ENABLED_KEY, Boolean(enabled));
    Storage.touch();
  }

  // Apply the preset beneath individual settings. Do not write defaults into GM storage.
  const mono = '"iA Writer Mono V", "iA Writer Duo V", "iA Writer Quattro V", "Paper Mono", "Work Sans", HYBaoSongJ, "LXGW Neo ZhiSong Screen Full", "LiSong Pro", "LXGW Neo ZhiSong Plus", Inter, system-ui, sans-serif';
  const obzz = {
    bodyFont: '"iA Writer Quattro V", ' + mono, bodySize: 17, bodyLineHeight: 1.78,
    lineWidth: 640, paragraphSpacing: 16, headingLineHeight: 1.35, headingSpacing: 16,
    headingFont: '"Google Sans Flex", "Google Sans", Avenir, system-ui, sans-serif',
    h1Size: 25.84, h2Size: 21.76, h3Size: 19.04, h4Size: 17, h5Size: 16.32, h6Size: 15.98,
    h1Weight: 550, h2Weight: 550, h3Weight: 550, h4Weight: 550, h5Weight: 500, h6Weight: 500,
    titleWeight: 550, tableFont: mono,
  };

  function apply(target, overrides) {
    const preset = overrides.readingStyle === 'obzz' ? obzz : {};
    for (const field of fields) {
      const raw = overrides[field.key] ?? preset[field.key];
      const value = validate(field, raw);
      if (value === null) target.style.removeProperty(field.token);
      else target.style.setProperty(field.token, String(value) + (field.unit === 'px' ? 'px' : ''));
    }
    // Only opt in when Quattro is the first family. Respect custom body fonts.
    const family = (overrides.bodyFont ?? preset.bodyFont ?? '').split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (overrides.readingStyle === 'obzz' && family.toLowerCase() === 'ia writer quattro v') {
      target.style.setProperty('--ofd-quattro-emphasis', 'on');
    } else target.style.removeProperty('--ofd-quattro-emphasis');
    // A custom code scale still controls both inline and fenced code.
    if (overrides.readingStyle === 'obzz' && overrides.codeScale == null) {
      target.style.setProperty('--ofd-inline-code-scale', '0.88');
    } else target.style.removeProperty('--ofd-inline-code-scale');
    if (overrides.titleAlign) {
      const aligns = { left: 'flex-start', center: 'center', right: 'flex-end' };
      target.style.setProperty('--ofd-inline-title-justify', aligns[overrides.titleAlign]);
    } else target.style.removeProperty('--ofd-inline-title-justify');
  }

  function defaults(target) {
    const values = {};
    // Resolve the theme's calc() expressions against the same base as the preview.
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
    target.append(probe);
    try {
      const computed = getComputedStyle(target);
      for (const field of fields) {
        if (field.unit === 'px') {
          probe.style.marginLeft = 'var(' + field.token + ')';
          values[field.key] = parseFloat(getComputedStyle(probe).marginLeft);
        } else {
          const value = computed.getPropertyValue(field.token).trim().replace(/\s+/g, ' ');
          values[field.key] = field.type === 'number' ? Number(value) : value;
        }
      }
    } finally {
      probe.remove();
    }
    return values;
  }

  return {
    fields, validate, read, update, reset,
    isEnabled, setEnabled,
    apply, defaults, storageKeys,
  };
})();
