(() => {
  // A stylesheet in the isolated world covers new and remounted document roots.
  // It never changes the editor's inline styles or writes to its document model.
  const sheet = new CSSStyleSheet();
  sheet.insertRule('[data-ofd-root][data-ofd-root] {}');
  const rule = sheet.cssRules[0];
  let revision = 0;
  async function refresh() {
    const requested = ++revision;
    const overrides = await OFDSettings.read();
    if (requested !== revision) return;
    OFDSettings.apply(rule, overrides);
    if (Object.keys(overrides).length) {
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets.push(sheet);
    } else if (document.adoptedStyleSheets.includes(sheet)) {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(item => item !== sheet);
    }
    document.dispatchEvent(new Event('ofd-table-layout-change'));
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && OFDSettings.storageKeys.some(key => key in changes)) refresh();
  });
  refresh();
})();
