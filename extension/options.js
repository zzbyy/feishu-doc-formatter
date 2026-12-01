"use strict";

const settings = OFDSettings;
const form = document.querySelector("#settings");
const controls = document.querySelector("#controls");
const sections = document.querySelector("#sections");
const sectionNav = document.querySelector("#section-nav");
const preview = document.querySelector("#preview");
const headingPreview = document.querySelector("#heading-preview");
const status = document.querySelector("#status");
const saveButton = document.querySelector('button[form="settings"]');
const resetButton = document.querySelector("#reset");
const retryButton = document.querySelector("#retry");

const inputs = new Map();
const fields = new Map(settings.fields.map((field) => [field.key, field]));
let saved = {};
let loaded = false;
let busy = false;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function createField(field, heading) {
  const wrapper = element("div", "setting-field");
  const label = element("label", "", heading ? field.label.slice(heading.length).trim() : field.label);
  label.htmlFor = field.key;
  if (heading) label.prepend(element("span", "visually-hidden", `${heading} `));

  const input = element(field.type === "select" ? "select" : "input");
  input.id = field.key;
  input.name = field.key;

  if (field.type === "select") {
    input.add(new Option("默认", ""));
    for (const [value, text] of field.choices) input.add(new Option(text, value));
  } else if (field.type === "number") {
    input.type = "number";
    input.step = field.step ?? "any";
    if (field.min !== undefined) input.min = field.min;
    if (field.max !== undefined) input.max = field.max;
  } else {
    input.type = "text";
    input.spellcheck = false;
    input.autocomplete = "off";
  }

  const inputWrap = element("div", "input-wrap");
  inputWrap.append(input);
  if (field.unit) {
    const unit = element("span", "unit", field.unit);
    unit.id = `${field.key}-unit`;
    input.setAttribute("aria-describedby", unit.id);
    inputWrap.append(unit);
  }
  wrapper.append(label, inputWrap);
  inputs.set(field.key, input);
  return wrapper;
}

function buildControls() {
  const groups = new Map();
  for (const field of settings.fields) {
    if (!groups.has(field.group)) groups.set(field.group, []);
    groups.get(field.group).push(field);
  }

  for (const [title, fields] of groups) {
    const section = element("section", "settings-section");
    section.id = `section-${fields[0].key}`;
    const heading = element("h2", "", title);
    heading.id = `${section.id}-heading`;
    section.setAttribute("aria-labelledby", heading.id);
    const general = element("div", "section-fields");
    const rows = element("div", "heading-rows");
    const levels = new Map();

    for (const field of fields) {
      const level = field.label.match(/^H[1-6](?=\s)/)?.[0];
      if (!level) {
        general.append(createField(field));
        continue;
      }

      if (!levels.has(level)) {
        const row = element("div", "heading-row");
        const levelFields = element("div", "heading-fields");
        row.append(element("h3", "", level), levelFields);
        rows.append(row);
        levels.set(level, levelFields);
      }
      levels.get(level).append(createField(field, level));
    }

    section.append(heading);
    if (general.children.length) section.append(general);
    if (rows.children.length) section.append(rows);
    sections.append(section);
    const link = element("a", "", title);
    link.href = `#${section.id}`;
    sectionNav.append(link);
  }
}

function readDraft() {
  const changes = {};
  const overrides = { ...saved };

  for (const field of settings.fields) {
    const input = inputs.get(field.key);
    if (input.disabled || !input.validity.valid) continue;
    const text = input.value.trim();
    const value = text === "" ? null : field.type === "number" ? input.valueAsNumber : text;
    if (value === (saved[field.key] ?? null)) continue;

    changes[field.key] = value;
    if (value === null) {
      delete overrides[field.key];
    } else {
      overrides[field.key] = value;
    }
  }
  return { changes, overrides };
}

function setStatus(message = "", state = "") {
  status.textContent = message;
  status.dataset.state = state;
}

function updateButtons() {
  const invalid = [...inputs.values()].some((input) => !input.disabled && !input.validity.valid);
  const changed = Object.keys(readDraft().changes).length > 0;
  controls.disabled = busy || !loaded;
  resetButton.disabled = busy || !loaded;
  saveButton.disabled = busy || !loaded || (!changed && !invalid);
  retryButton.disabled = busy;
}

function updatePreview(overrides) {
  settings.apply(preview, overrides);
  document.dispatchEvent(new Event("ofd-table-layout-change"));
  const defaults = settings.defaults(preview);
  inputs.get("tableCustomWidth").disabled = defaults.tableWidthMode !== "custom";

  for (const field of settings.fields) {
    if (Object.hasOwn(overrides, field.key)) continue;
    const input = inputs.get(field.key);
    const value = defaults[field.key];
    if (field.type === "select") {
      const choice = field.choices.find(([candidate]) => String(candidate) === String(value));
      input.options[0].text = choice ? `默认（${choice[1]}）` : "默认";
    } else {
      input.placeholder = value ?? "";
    }
  }
}

function showSaved(overrides) {
  saved = overrides;
  for (const [key, input] of inputs) {
    input.value = overrides[key] ?? "";
    input.setCustomValidity("");
  }
  updatePreview(saved);
}

async function load() {
  busy = true;
  retryButton.hidden = true;
  setStatus("正在读取设置…");
  updateButtons();
  try {
    showSaved(await settings.read());
    loaded = true;
    setStatus();
  } catch (error) {
    console.error("Failed to load reading settings", error);
    setStatus("读取失败，请重试。", "error");
    retryButton.hidden = false;
  } finally {
    busy = false;
    updateButtons();
  }
}

function refreshDraft(event) {
  const input = event.target;
  const field = fields.get(input.id);
  if (!field) return;
  input.setCustomValidity("");
  if (input.validity.valid) {
    try {
      settings.validate(field, input.value);
    } catch (error) {
      input.setCustomValidity(error.message);
    }
  }
  const { changes, overrides } = readDraft();
  const invalid = [...inputs.values()].some((input) => !input.disabled && !input.validity.valid);
  setStatus(Object.keys(changes).length || invalid ? "有未保存的修改" : "");
  updatePreview(overrides);
  updateButtons();
  if (/^h[2-6](?:Size|Weight)$/.test(input.id)) headingPreview.open = true;
}

form.addEventListener("input", refreshDraft);

async function persist(write, successMessage) {
  busy = true;
  updateButtons();
  setStatus("正在保存…");
  try {
    showSaved(await write());
    setStatus(successMessage, "success");
  } catch (error) {
    console.error("Failed to save reading settings", error);
    setStatus("保存失败，请重试。", "error");
  } finally {
    busy = false;
    updateButtons();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!loaded || busy) return;
  if (!form.reportValidity()) {
    setStatus("请检查标出的字段。", "error");
    return;
  }

  const { changes } = readDraft();
  if (Object.keys(changes).length) {
    void persist(() => settings.update(changes), "设置已保存");
  }
});

resetButton.addEventListener("click", () => {
  if (loaded && !busy) void persist(() => settings.reset(), "已恢复默认");
});
retryButton.addEventListener("click", load);

registerReaderFonts();
buildControls();
updatePreview({});
void load();
