const OFD_CJK_FAMILY = 'LXGW Neo ZhiSong Screen Full';
const OFD_CJK_CACHE = 'ofd-reader-fonts';
const OFD_CJK_STORE = 'font-by-digest';

function accessCjkCache(bytes) {
  return new Promise(resolve => {
    let open;
    try {
      open = indexedDB.open(OFD_CJK_CACHE, 1);
    } catch {
      resolve(null);
      return;
    }
    open.onupgradeneeded = () => open.result.createObjectStore(OFD_CJK_STORE);
    open.onerror = () => resolve(null);
    open.onblocked = () => {
      open.onsuccess = () => open.result.close();
      resolve(null);
    };
    open.onsuccess = () => {
      const db = open.result;
      const finish = value => {
        db.close();
        resolve(value);
      };
      try {
        const read = bytes === undefined;
        const transaction = db.transaction(OFD_CJK_STORE, read ? 'readonly' : 'readwrite');
        const store = transaction.objectStore(OFD_CJK_STORE);
        const request = read ? store.get(OFD_CJK_SHA256) : store.put(bytes, OFD_CJK_SHA256);
        transaction.oncomplete = () => finish(read ? request.result : null);
        transaction.onabort = transaction.onerror = () => finish(null);
      } catch {
        finish(null);
      }
    };
  });
}

function downloadCjkFont() {
  return new Promise(resolve => {
    let request;
    function finish(bytes) {
      clearTimeout(timer);
      resolve(bytes);
    }
    // Tampermonkey's anonymous fetch mode can ignore its request timeout.
    const timer = setTimeout(() => {
      finish(null);
      request?.abort?.();
    }, 60_000);
    try {
      request = GM_xmlhttpRequest({
        method: 'GET',
        url: OFD_CJK_URL,
        anonymous: true,
        headers: { Referer: '' },
        redirect: 'error',
        responseType: 'arraybuffer',
        onload: ({ status, response, finalUrl }) => finish(
          status === 200 && (!finalUrl || finalUrl === OFD_CJK_URL) ? response : null,
        ),
        onerror: () => finish(null),
        onabort: () => finish(null),
        ontimeout: () => finish(null),
      });
    } catch {
      finish(null);
    }
  });
}

async function loadTrustedCjkFace(bytes) {
  if (Object.prototype.toString.call(bytes) !== '[object ArrayBuffer]') return false;
  try {
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
    if (hex !== OFD_CJK_SHA256) return false;
    const face = new FontFace(OFD_CJK_FAMILY, bytes, { style: 'normal', weight: '400', display: 'swap' });
    document.fonts.add(await face.load());
    return true;
  } catch {
    return false;
  }
}

function localCjkRenders() {
  const canvas = document.createElement('canvas').getContext('2d');
  if (!canvas) return true;
  const sample = '霞鹜新致宋，。 I Wm Aa';
  return ['monospace', 'sans-serif'].some(fallback => {
    canvas.font = `32px ${fallback}`;
    const fallbackWidth = canvas.measureText(sample).width;
    canvas.font = `32px "${OFD_CJK_FAMILY}", ${fallback}`;
    return Math.abs(canvas.measureText(sample).width - fallbackWidth) > 0.01;
  });
}

async function registerCjkFont() {
  // Chromium can report that local() loaded even when its renderer bypasses local fonts.
  let localFace;
  try {
    const names = 'local("LXGWNeoZhiSongScreenFull"), local("LXGW Neo ZhiSong Screen Full")';
    localFace = new FontFace(OFD_CJK_FAMILY, names, { style: 'normal', weight: '400', display: 'swap' });
    document.fonts.add(await localFace.load());
    if (localCjkRenders()) return;
  } catch {
    // The pinned fallback also handles missing or disabled local faces.
  }

  if (localFace) document.fonts.delete(localFace);
  if (await loadTrustedCjkFace(await accessCjkCache())) return;
  const bytes = await downloadCjkFont();
  if (await loadTrustedCjkFace(bytes)) void accessCjkCache(bytes);
}

// FontFace sources are resolved on first use, in the order listed.
let readerFontsRegistered = false;
function registerReaderFonts() {
  if (readerFontsRegistered) return;
  readerFontsRegistered = true;
  const faces = [
    ['iA Writer Mono V', ['iAWriterMonoV-Regular', 'iA Writer Mono V'], 'iaRegular', 'normal', '400 700'],
    ['iA Writer Mono V', ['iAWriterMonoV-Italic', 'iA Writer Mono V Italic'], 'iaItalic', 'italic', '400 700'],
  ];
  for (const [family, names, resource, style, weight] of faces) {
    const sources = names.map(name => 'local("' + name + '")');
    const url = GM_getResourceURL(resource);
    if (url) sources.push('url("' + url + '") format("truetype")');
    document.fonts.add(new FontFace(family, sources.join(', '), { style, weight, display: 'swap' }));
  }
  void registerCjkFont();
}
