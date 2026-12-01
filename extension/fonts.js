// FontFace sources are resolved on first use, in the order listed.
function registerReaderFonts() {
  const faces = [
    ['iA Writer Mono V', ['iAWriterMonoV-Regular', 'iA Writer Mono V'], 'iAWriterMonoV.ttf', 'normal', '400 700'],
    ['iA Writer Mono V', ['iAWriterMonoV-Italic', 'iA Writer Mono V Italic'], 'iAWriterMonoV-Italic.ttf', 'italic', '400 700'],
    ['LXGW Neo ZhiSong Screen Full', ['LXGWNeoZhiSongScreenFull', 'LXGW Neo ZhiSong Screen Full'],
      'LXGWNeoZhiSongScreenFull.ttf', 'normal', '400'],
  ];
  for (const [family, names, file, style, weight] of faces) {
    const sources = names.map(name => 'local("' + name + '")');
    sources.push('url("' + chrome.runtime.getURL('fonts/' + file) + '") format("truetype")');
    document.fonts.add(new FontFace(family, sources.join(', '), { style, weight, display: 'swap' }));
  }
}
