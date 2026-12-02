import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const scriptPath = new URL('../feishu-doc-formatter.user.js', import.meta.url);
const resources = {
  iaRegular: 'iAWriterMonoV.ttf',
  iaItalic: 'iAWriterMonoV-Italic.ttf',
  lxgw: 'LXGWNeoZhiSongScreenFull.ttf',
};
export const resourceOrigin = 'https://ofd-resources.invalid';

export async function launchUserscript({ gmValues = {}, ...options } = {}) {
  const script = await readFile(scriptPath, 'utf8');
  const matches = [...script.matchAll(/^\/\/\s*@match\s+(\S+)/gm)].map(([, match]) => match
    .split('*').map(literal => literal.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')).join('.*'));
  if (!matches.length) throw new Error('The built userscript has no @match entries.');
  const browser = await chromium.launch({ channel: 'chromium' });
  try {
    const context = await browser.newContext({
      colorScheme: 'light',
      viewport: { width: 1320, height: 900 },
      ...options,
    });
    context.setDefaultTimeout(5000);
    await context.route(/^https?:\/\//, route => route.abort());
    await context.route(`${resourceOrigin}/**`, route => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!Object.hasOwn(resources, name)) return route.abort();
      return route.fulfill({
        path: fileURLToPath(new URL(`../assets/fonts/${resources[name]}`, import.meta.url)),
        contentType: 'font/ttf',
        headers: { 'access-control-allow-origin': '*', 'cache-control': 'no-store' },
      });
    });

    const storedValues = new Map(Object.entries(gmValues));
    await context.exposeBinding('__testGMRead', () => [...storedValues]);
    await context.exposeBinding('__testGMWrite', async ({ page }, key, value, removed) => {
      if (removed) storedValues.delete(key);
      else storedValues.set(key, value);
      await Promise.all(context.pages().filter(other => other !== page).map(async other => {
        if (!other.isClosed()) {
          // A tab may navigate or close while a cross-tab change is in flight.
          await other.evaluate(change => window.__testGMRemoteChange?.(change), { key, value, removed })
            .catch(() => {});
        }
      }));
    });

    await context.addInitScript({ content: `
      addEventListener('DOMContentLoaded', async () => {
        const matches = ${JSON.stringify(matches)};
        if (!matches.some(pattern => new RegExp('^' + pattern + '$').test(location.href))) return;
        const values = new Map(await window.__testGMRead());
        const listeners = new Map();
        const commands = new Map();
        let listenerId = 0;
        let commandId = 0;

        function notify({ key, value, removed }, remote) {
          const oldValue = values.get(key);
          if (removed) values.delete(key);
          else values.set(key, value);
          for (const entry of listeners.values()) {
            if (entry.key === key) entry.callback(key, oldValue, removed ? undefined : value, remote);
          }
        }

        Object.assign(window, {
          __testGMCommands: commands,
          __testGMRemoteChange: change => notify(change, true),
          GM_getValue: (key, fallback) => values.has(key) ? values.get(key) : fallback,
          GM_setValue: (key, value) => {
            notify({ key, value }, false);
            void window.__testGMWrite(key, value, false);
          },
          GM_deleteValue: key => {
            notify({ key, removed: true }, false);
            void window.__testGMWrite(key, null, true);
          },
          GM_addValueChangeListener: (key, callback) => {
            listeners.set(++listenerId, { key, callback });
            return listenerId;
          },
          GM_removeValueChangeListener: id => listeners.delete(id),
          GM_getResourceURL: name => ${JSON.stringify(resourceOrigin)} + '/' + name,
          GM_registerMenuCommand: (caption, callback) => {
            commands.set(++commandId, { caption, callback });
            return commandId;
          },
          GM_unregisterMenuCommand: id => commands.delete(id),
        });

        ${script}
      }, { once: true });
    ` });
    return { browser, context };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

export async function invokeMenu(page, label) {
  await page.waitForFunction(label => [...(window.__testGMCommands?.values() ?? [])]
    .some(entry => entry.caption.includes(label)), label);
  await page.evaluate(label => {
    [...window.__testGMCommands.values()].find(entry => entry.caption.includes(label)).callback();
  }, label);
}

export async function showSettings(page) {
  await invokeMenu(page, '阅读样式设置');
  await page.locator('#controls:enabled').waitFor({ state: 'attached' });
}
