const baseSheet = new CSSStyleSheet();
baseSheet.replaceSync(`${THEME_CSS}\n${isCoScene ? COSCENE_CSS : READER_CSS + '\n' + TABLE_LAYOUT_CSS}`);

const overrideSheet = new CSSStyleSheet();
overrideSheet.insertRule('[data-ofd-root][data-ofd-root] {}');
const overrideRule = overrideSheet.cssRules[0];

function attachSheet(target, sheet, beforeSheet = null) {
  if (target.adoptedStyleSheets.includes(sheet)) return;
  if (beforeSheet && target.adoptedStyleSheets.includes(beforeSheet)) {
    const next = [...target.adoptedStyleSheets];
    next.splice(next.indexOf(beforeSheet), 0, sheet);
    target.adoptedStyleSheets = next;
  } else {
    target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
  }
}

function detachSheet(target, sheet) {
  if (!target.adoptedStyleSheets.includes(sheet)) return;
  target.adoptedStyleSheets = target.adoptedStyleSheets.filter(item => item !== sheet);
}

const DocumentFormatter = isCoScene ? createCoSceneFormatter() : createFeishuFormatter();
const documentTableLayout = isCoScene ? null : createTableLayoutController(document);

let revision = 0;
async function refreshAll() {
  const requested = ++revision;
  const enabled = OFDSettings.isEnabled();
  const overrides = await OFDSettings.read();
  if (requested !== revision) return;

  if (enabled) {
    attachSheet(document, baseSheet, documentTableLayout?.sheet);
    OFDSettings.apply(overrideRule, overrides);
    if (Object.keys(overrides).length) {
      attachSheet(document, overrideSheet, documentTableLayout?.sheet);
    } else {
      detachSheet(document, overrideSheet);
    }
  } else {
    detachSheet(document, baseSheet);
    detachSheet(document, overrideSheet);
  }

  DocumentFormatter.reconcile();
  documentTableLayout?.schedule();
  SettingsUI.syncFabVisibility();
  MenuManager.rebuild();
}

DocumentFormatter.onRouteChange((state) => {
  SettingsUI.updateRouteState(state);
});

Storage.onChange(() => {
  void refreshAll();
});

void refreshAll();
