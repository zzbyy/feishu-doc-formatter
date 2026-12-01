// ==UserScript==
// @name         飞书文档 · Obsidian 阅读样式
// @namespace    https://github.com/zzbyy/feishu-doc-formatter
// @version      0.4.2
// @description  打开飞书文档时，在本机应用可配置的 Obsidian Baseline 阅读样式。
// @author       zzbyy
// @homepageURL  https://github.com/zzbyy/feishu-doc-formatter
// @supportURL   https://github.com/zzbyy/feishu-doc-formatter/issues
// @match        https://*.feishu.cn/*
// @match        https://*.larksuite.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-idle
// ==/UserScript==

(() => {
  'use strict';

  if (window.__OFD_USERSCRIPT_LOADED__) return;
  window.__OFD_USERSCRIPT_LOADED__ = true;

  // ============================================================================
  // 1. Stylesheets (mirrors extension/theme.css, reader.css, table-layout.css)
  // ============================================================================

  const THEME_CSS = /* css */ `
/* Obzz · Baseline 4.1.0. Values are scoped to the Feishu document reader. */
[data-ofd-root],
.page-main:has(.page-block.root-block[data-ofd-root]) {
  color-scheme: light dark;
  --ofd-background-primary: light-dark(#fff, #262626);
}

[data-ofd-root] {
  --ofd-background-secondary: light-dark(#f5f5f5, #212121);
  --ofd-background-modifier-border: light-dark(#e6e6e6, #363636);
  --ofd-text-normal: light-dark(#333338, #fff);
  --ofd-text-muted: light-dark(#757575, #999);
  --ofd-text-faint: light-dark(#b5b5b5, #595959);
  --ofd-text-accent: light-dark(oklch(0.65 0.15 283), #ad514c);
  --ofd-text-accent-hover: light-dark(oklch(0.75 0.15 283), #e07575);
  --ofd-selection-background: light-dark(oklch(0.7 0.15 283 / 20%), #353a42);
  --ofd-text-highlight: light-dark(#4c6284, #c2daf7);
  --ofd-text-highlight-bg: light-dark(#c2daf7, #ad514c44);
  --ofd-bold-color: var(--ofd-text-normal);
  --ofd-bold-weight: 600;
  --ofd-italic-color: var(--ofd-text-normal);
  --ofd-link-color: var(--ofd-text-accent);
  --ofd-link-color-hover: var(--ofd-text-accent-hover);
  --ofd-link-decoration: none;
  --ofd-link-external-color: var(--ofd-link-color);
  --ofd-link-external-color-hover: var(--ofd-link-color-hover);
  --ofd-link-external-decoration: var(--ofd-link-decoration);

  --ofd-font-text:
    "iA Writer Mono V", "iA Writer Duo V", "iA Writer Quattro V", "Paper Mono",
    "Work Sans", "LXGW Neo ZhiSong Screen Full", HYBaoSongJ, "LiSong Pro",
    "LXGW Neo ZhiSong Plus", Inter, ui-sans-serif, -apple-system, system-ui,
    "Segoe UI", "Google Sans Flex", Roboto, "Inter Variable",
    "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif;
  --ofd-font-monospace:
    "SF Mono", "Paper Mono", "Maple Mono NF CN", "Google Sans Code", ui-monospace,
    SFMono-Regular, "Cascadia Mono", "Roboto Mono", "DejaVu Sans Mono",
    "Liberation Mono", Menlo, Monaco, Consolas, "Source Code Pro", monospace;
  --ofd-font-heading: Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro;
  --ofd-font-text-size: 17px;
  --ofd-line-height-normal: 1.625;
  --ofd-line-width: 800px;
  --ofd-p-spacing: var(--ofd-font-text-size);
  --ofd-heading-spacing: var(--ofd-font-text-size);
  --ofd-heading-line-height: var(--ofd-line-height-normal);

  --ofd-inline-title-font: system-ui;
  --ofd-inline-title-size: calc(var(--ofd-font-text-size) * 1.375);
  --ofd-inline-title-weight: 600;
  --ofd-inline-title-line-height: 1.3;
  --ofd-inline-title-color: light-dark(#202020, #eee);
  --ofd-inline-title-align: right;
  --ofd-inline-title-justify: flex-end;
  --ofd-inline-title-border-width: 1px;
  --ofd-inline-title-padding-bottom: calc(var(--ofd-font-text-size) * 0.5);
  --ofd-inline-title-margin-bottom: calc(var(--ofd-font-text-size) * 0.75);

  --ofd-h1-font: var(--ofd-font-heading);
  --ofd-h1-size: calc(var(--ofd-font-text-size) * 1.125);
  --ofd-h1-weight: 600;
  --ofd-h1-line-height: var(--ofd-heading-line-height);
  --ofd-h1-variant: normal;
  --ofd-h1-letter-spacing: normal;
  --ofd-h1-color: light-dark(color(srgb 0.153907 0.153919 0.15392), #fff);
  --ofd-h1-border-width: 1px;
  --ofd-h1-padding-bottom: var(--ofd-p-spacing);
  --ofd-h2-font: var(--ofd-font-heading);
  --ofd-h2-size: calc(var(--ofd-font-text-size) * 1.05);
  --ofd-h2-weight: 800;
  --ofd-h2-line-height: var(--ofd-heading-line-height);
  --ofd-h2-variant: normal;
  --ofd-h2-letter-spacing: normal;
  --ofd-h2-color: var(--ofd-h1-color);
  --ofd-h3-font: var(--ofd-font-heading);
  --ofd-h3-size: var(--ofd-font-text-size);
  --ofd-h3-weight: 500;
  --ofd-h3-line-height: var(--ofd-heading-line-height);
  --ofd-h3-variant: normal;
  --ofd-h3-letter-spacing: normal;
  --ofd-h3-color: var(--ofd-h1-color);
  --ofd-h4-font: var(--ofd-font-heading);
  --ofd-h4-size: calc(var(--ofd-font-text-size) * 0.9);
  --ofd-h4-weight: 500;
  --ofd-h4-line-height: var(--ofd-heading-line-height);
  --ofd-h4-variant: normal;
  --ofd-h4-letter-spacing: normal;
  --ofd-h4-color: var(--ofd-h1-color);
  --ofd-h5-font: var(--ofd-font-heading);
  --ofd-h5-size: calc(var(--ofd-font-text-size) * 0.85);
  --ofd-h5-weight: 500;
  --ofd-h5-line-height: var(--ofd-heading-line-height);
  --ofd-h5-variant: small-caps;
  --ofd-h5-letter-spacing: normal;
  --ofd-h5-color: light-dark(color(srgb 0.377436 0.509802 0.609803), #fff);
  --ofd-h6-font: var(--ofd-font-heading);
  --ofd-h6-size: calc(var(--ofd-font-text-size) * 0.85);
  --ofd-h6-weight: 400;
  --ofd-h6-line-height: var(--ofd-heading-line-height);
  --ofd-h6-variant: small-caps;
  --ofd-h6-letter-spacing: normal;
  --ofd-h6-color: light-dark(color(srgb 0.403907 0.403919 0.40392), #fff);

  --ofd-blockquote-background-color: transparent;
  --ofd-blockquote-border-color: light-dark(#d6d6d6, #8c8c8c1f);
  --ofd-blockquote-border-thickness: 1px;
  --ofd-blockquote-font-style: normal;
  --ofd-blockquote-padding: 8px 16px 8px 17px;
  --ofd-code-background: var(--ofd-background-secondary);
  --ofd-code-normal: light-dark(#1f2328, #c9d1d9);
  --ofd-code-scale: 0.8;
  --ofd-code-size: calc(var(--ofd-font-text-size) * var(--ofd-code-scale));
  --ofd-code-radius: 4px;
  --ofd-code-inline-padding: 2px 4px;
  --ofd-code-block-padding: 12px 16px;
  --ofd-list-spacing: 2.975px;
  --ofd-list-marker-color: var(--ofd-text-faint);
  --ofd-hr-color: light-dark(#e6e6e6, #2e2e32);
  --ofd-hr-thickness: 2.5px;
  --ofd-hr-margin: calc(var(--ofd-font-text-size) * 2);
  --ofd-table-mode: auto;
  --ofd-table-custom-width: 960px;
  --ofd-table-font: var(--ofd-font-text);
  --ofd-table-text-size: calc(var(--ofd-font-text-size) * 0.833);
  --ofd-table-line-height: 1.3;
  --ofd-table-text-color: var(--ofd-text-normal);
  --ofd-table-text-weight: 400;
  --ofd-table-header-color: light-dark(#0f0f0f, #d4d4d4);
  --ofd-table-header-weight: 600;
  --ofd-table-header-background: transparent;
  --ofd-table-body-background: var(--ofd-background-secondary);
  --ofd-table-row-alt-background: var(--ofd-background-primary);
  --ofd-table-border-color: var(--ofd-background-modifier-border);
  --ofd-table-border-width: 1px;
  --ofd-table-border-radius: 4px;
  --ofd-table-border-spacing: 0;
  --ofd-table-cell-padding-block: 8px;
  --ofd-table-cell-padding-inline: 8px;
  --ofd-table-cell-align: start;
  --ofd-table-cell-vertical-align: top;
}
`;

  const READER_CSS = /* css */ `
.page-main:has(.page-block.root-block[data-ofd-root]),
[data-ofd-root] {
  background-color: var(--ofd-background-primary) !important;
}

/* Keep the native page width available to tables, images, and block controls. */
[data-ofd-root] [data-ofd-top-level]:is(
  [data-ofd-block="paragraph"], [data-ofd-block^="heading-"],
  [data-ofd-block="bullet-list"], [data-ofd-block="ordered-list"], [data-ofd-block="todo"],
  [data-ofd-block="quote"], [data-ofd-block="code"], [data-ofd-block="divider"]
) {
  max-inline-size: var(--ofd-line-width, 100%);
}

[data-ofd-root] :is(
  [data-ofd-block="paragraph"], [data-ofd-block="bullet-list"],
  [data-ofd-block="ordered-list"], [data-ofd-block="todo"], [data-ofd-block="quote"],
  [data-ofd-block="callout"], [data-ofd-block="cell"], [data-ofd-block="header-cell"]
) {
  --ofd-block-font: var(--ofd-font-text, inherit);
  --ofd-block-color: var(--ofd-text-normal, inherit);
  --ofd-block-size: var(--ofd-font-text-size, inherit);
  --ofd-block-height: var(--ofd-line-height-normal, inherit);
}

[data-ofd-root] [data-ofd-block="title"] {
  --ofd-block-font: var(--ofd-inline-title-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-inline-title-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-inline-title-size, var(--ofd-h1-size, inherit));
  --ofd-block-height: var(--ofd-inline-title-line-height, var(--ofd-h1-line-height, inherit));
  --ofd-block-weight: var(--ofd-inline-title-weight, var(--ofd-h1-weight, 700));
  margin-block-end: var(--ofd-inline-title-margin-bottom, 0);
  padding-block-end: var(--ofd-inline-title-padding-bottom, 0);
  border-block-end: var(--ofd-inline-title-border-width, 0) solid var(--ofd-background-modifier-border);
}

[data-ofd-root] [data-ofd-block="heading-1"] {
  --ofd-block-font: var(--ofd-h1-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h1-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h1-size, inherit);
  --ofd-block-height: var(--ofd-h1-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h1-weight, 700);
  --ofd-block-variant: var(--ofd-h1-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h1-letter-spacing, normal);
  padding-block-end: var(--ofd-h1-padding-bottom, 0);
  border-block-end: var(--ofd-h1-border-width, 0) solid var(--ofd-background-modifier-border);
}

[data-ofd-root] [data-ofd-block="heading-2"] {
  --ofd-block-font: var(--ofd-h2-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h2-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h2-size, inherit);
  --ofd-block-height: var(--ofd-h2-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h2-weight, 700);
  --ofd-block-variant: var(--ofd-h2-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h2-letter-spacing, normal);
}

[data-ofd-root] [data-ofd-block="heading-3"] {
  --ofd-block-font: var(--ofd-h3-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h3-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h3-size, inherit);
  --ofd-block-height: var(--ofd-h3-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h3-weight, 700);
  --ofd-block-variant: var(--ofd-h3-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h3-letter-spacing, normal);
}

[data-ofd-root] [data-ofd-block="heading-4"] {
  --ofd-block-font: var(--ofd-h4-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h4-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h4-size, inherit);
  --ofd-block-height: var(--ofd-h4-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h4-weight, 700);
  --ofd-block-variant: var(--ofd-h4-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h4-letter-spacing, normal);
}

[data-ofd-root] [data-ofd-block="heading-5"] {
  --ofd-block-font: var(--ofd-h5-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h5-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h5-size, inherit);
  --ofd-block-height: var(--ofd-h5-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h5-weight, 700);
  --ofd-block-variant: var(--ofd-h5-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h5-letter-spacing, normal);
}

[data-ofd-root] :is(
  [data-ofd-block="heading-6"], [data-ofd-block="heading-7"],
  [data-ofd-block="heading-8"], [data-ofd-block="heading-9"]
) {
  --ofd-block-font: var(--ofd-h6-font, var(--ofd-font-text, inherit));
  --ofd-block-color: var(--ofd-h6-color, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-h6-size, inherit);
  --ofd-block-height: var(--ofd-h6-line-height, var(--ofd-line-height-normal, inherit));
  --ofd-block-weight: var(--ofd-h6-weight, 700);
  --ofd-block-variant: var(--ofd-h6-variant, normal);
  --ofd-block-letter-spacing: var(--ofd-h6-letter-spacing, normal);
}

[data-ofd-root] [data-ofd-body] > [data-ofd-top-level] + [data-ofd-block^="heading-"],
[data-ofd-root] [data-ofd-body] > .root-render-unit-container > .render-unit-wrapper
  + .render-unit-wrapper > [data-ofd-top-level][data-ofd-block^="heading-"] {
  margin-block-start: var(--ofd-heading-spacing, initial);
}

[data-ofd-root] [data-ofd-body] > [data-ofd-block^="heading-"] + [data-ofd-top-level]:not([data-ofd-block^="heading-"]),
[data-ofd-root] [data-ofd-body] > .root-render-unit-container
  > .render-unit-wrapper:has(> [data-ofd-block^="heading-"])
  + .render-unit-wrapper > [data-ofd-top-level]:not([data-ofd-block^="heading-"]) {
  margin-block-start: var(--ofd-heading-spacing, initial);
}

[data-ofd-root] [data-ofd-body] > [data-ofd-block="paragraph"] + [data-ofd-block="paragraph"],
[data-ofd-root] [data-ofd-body] > .root-render-unit-container
  > .render-unit-wrapper:has(> [data-ofd-block="paragraph"])
  + .render-unit-wrapper > [data-ofd-top-level][data-ofd-block="paragraph"] {
  margin-block-start: var(--ofd-p-spacing, initial);
}

[data-ofd-root] [data-ofd-text] {
  font-family: var(--ofd-block-font, var(--ofd-font-text, inherit)) !important;
  font-size: var(--ofd-block-size, var(--ofd-font-text-size, inherit)) !important;
  line-height: var(--ofd-block-height, var(--ofd-line-height-normal, inherit)) !important;
  color: var(--ofd-block-color, var(--ofd-text-normal, inherit)) !important;
}

[data-ofd-root] [data-ofd-text] .ace-line {
  font: inherit !important;
  color: inherit !important;
  letter-spacing: inherit;
}

[data-ofd-root] [data-ofd-block^="heading-"] [data-ofd-text] {
  font-weight: var(--ofd-block-weight, inherit) !important;
  font-variant: var(--ofd-block-variant, normal);
  letter-spacing: var(--ofd-block-letter-spacing, normal);
}

[data-ofd-root] [data-ofd-block="title"] {
  font-family: var(--ofd-block-font) !important;
  font-size: var(--ofd-block-size) !important;
  line-height: var(--ofd-block-height) !important;
  color: var(--ofd-block-color) !important;
  font-weight: var(--ofd-block-weight) !important;
  text-align: var(--ofd-inline-title-align, start) !important;
}

[data-ofd-root] [data-ofd-block="title"] :is([data-ofd-text], .ace-line) {
  font: inherit !important;
  color: inherit !important;
  text-align: inherit !important;
}

[data-ofd-root] [data-ofd-block="title"]:has(> :is(.page-block-title-icon, .custom-icon)) {
  align-items: center;
  justify-content: var(--ofd-inline-title-justify, flex-end) !important;
}

[data-ofd-root] [data-ofd-block="title"] > :is(.page-block-title-icon, .custom-icon) {
  flex: none;
  inline-size: 1em;
  block-size: 1em;
  font: inherit !important;
}

[data-ofd-root] [data-ofd-block="title"] > :is(.page-block-title-icon, .custom-icon) .gpf-biz-suite-custom-icon__icon-emoji {
  font: inherit !important;
}

[data-ofd-root] [data-ofd-block="title"]:has(> :is(.page-block-title-icon, .custom-icon)) > [data-ofd-text] {
  flex: 0 1 auto !important;
  inline-size: fit-content !important;
  min-inline-size: 4ch;
}

[data-ofd-root] .page-block-header :is(.doc-info-time-item, .doc-info-num-item, .ssr-doc-info-time-item, .ssr-doc-info-num-item) {
  color: var(--ofd-text-muted) !important;
}

[data-ofd-root] [data-ofd-text] :is(strong, b) {
  color: var(--ofd-bold-color, inherit);
  font-weight: var(--ofd-bold-weight, bolder);
}

[data-ofd-root] [data-ofd-text] span:is([style*="font-weight: bold"], [style*="font-weight:bold"]) {
  font-weight: var(--ofd-bold-weight, bolder) !important;
}

[data-ofd-root] [data-ofd-text] :is(em, i) {
  color: var(--ofd-italic-color, inherit);
}

[data-ofd-root] [data-ofd-text] mark {
  color: var(--ofd-text-highlight, inherit);
  background-color: var(--ofd-text-highlight-bg, transparent);
}

[data-ofd-root] [data-ofd-list-marker] {
  color: var(--ofd-list-marker-color, var(--ofd-text-muted, inherit));
}

[data-ofd-root] :is([data-ofd-block="bullet-list"], [data-ofd-block="ordered-list"]) .list-wrapper {
  padding-block: var(--ofd-list-spacing, initial);
}

[data-ofd-root] [data-ofd-block="quote"]:not(:has(.quote-container-block)),
[data-ofd-root] [data-ofd-block="quote"] .quote-container-block {
  background-color: var(--ofd-blockquote-background-color, transparent);
  border-inline-start: var(--ofd-blockquote-border-thickness, 2px) solid var(--ofd-blockquote-border-color, var(--ofd-text-accent));
  padding: var(--ofd-blockquote-padding, 0 0 0 1em);
}

[data-ofd-root] [data-ofd-block="quote"] :is([data-ofd-text], [data-ofd-text] .ace-line) {
  font-style: var(--ofd-blockquote-font-style, inherit);
}

[data-ofd-root] [data-ofd-block="callout"] .callout-block {
  background-color: var(--ofd-background-secondary) !important;
}

[data-ofd-root] [data-ofd-block="code"] {
  --ofd-block-font: var(--ofd-font-monospace, monospace);
  --ofd-block-color: var(--ofd-code-normal, var(--ofd-text-normal, inherit));
  --ofd-block-size: var(--ofd-code-size, inherit);
  --ofd-block-height: var(--ofd-line-height-normal, inherit);
  background-color: var(--ofd-code-background, var(--ofd-background-secondary));
  border-color: var(--ofd-background-modifier-border);
  border-radius: var(--ofd-code-radius, initial);
}

[data-ofd-root] [data-ofd-code-frame] {
  background-color: var(--ofd-code-background) !important;
  border-color: var(--ofd-background-modifier-border);
  border-radius: var(--ofd-code-radius);
}

[data-ofd-root] [data-ofd-code-frame] .code-block-line {
  background-color: var(--ofd-code-background) !important;
}

[data-ofd-root] :is([data-ofd-code-text], [data-ofd-code-text] .ace-line) {
  font-family: var(--ofd-block-font) !important;
  font-size: var(--ofd-block-size) !important;
  line-height: var(--ofd-block-height) !important;
  color: var(--ofd-block-color);
}

[data-ofd-root] [data-ofd-code-text] .code-line-wrapper {
  font: inherit;
}

[data-ofd-root] [data-ofd-code-text] .code-line-wrapper[data-line-num]::before {
  font: inherit;
  color: var(--ofd-text-muted);
}

[data-ofd-root] [data-ofd-block="code"] pre {
  font-family: var(--ofd-block-font);
  font-size: var(--ofd-block-size);
  line-height: var(--ofd-block-height);
  color: var(--ofd-block-color);
  padding: var(--ofd-code-block-padding, initial);
}

[data-ofd-root] :is([data-ofd-block="inline-code"], [data-ofd-text] code:not(pre code)) {
  background-color: var(--ofd-code-background, var(--ofd-background-secondary));
  color: var(--ofd-code-normal, inherit);
  font-family: var(--ofd-font-monospace, monospace);
  font-size: calc(var(--ofd-block-size, var(--ofd-font-text-size)) * var(--ofd-code-scale, 0.8));
  border-radius: var(--ofd-code-radius, initial);
  border: 1px solid var(--ofd-background-modifier-border, transparent);
  padding: var(--ofd-code-inline-padding, initial);
}

[data-ofd-root] [data-ofd-block="link"]:not(.mention-doc) {
  --ofd-current-link-color: var(--ofd-link-color, var(--ofd-text-accent, inherit));
  --ofd-current-link-hover: var(--ofd-link-color-hover, var(--ofd-text-accent-hover, inherit));
  --ofd-current-link-decoration: var(--ofd-link-decoration, underline);
  color: var(--ofd-current-link-color) !important;
  text-decoration-line: var(--ofd-current-link-decoration) !important;
}

[data-ofd-root] [data-ofd-block="link"]:not(.mention-doc):hover {
  color: var(--ofd-current-link-hover) !important;
}

[data-ofd-root] [data-ofd-block="link"]:not(.mention-doc):is([target="_blank"], [rel~="external"]) {
  --ofd-current-link-color: var(--ofd-link-external-color, var(--ofd-link-color, var(--ofd-text-accent, inherit)));
  --ofd-current-link-hover: var(--ofd-link-external-color-hover, var(--ofd-link-color-hover, var(--ofd-text-accent-hover, inherit)));
  --ofd-current-link-decoration: var(--ofd-link-external-decoration, var(--ofd-link-decoration, underline));
}

[data-ofd-root] a[data-ofd-block="link"]:not(.mention-doc) > span {
  color: inherit !important;
  text-decoration-line: inherit !important;
}

[data-ofd-root] [data-ofd-block="table"] {
  --ofd-table-stroke: var(--ofd-table-border-width, 1px) solid
    var(--ofd-table-border-color, var(--ofd-background-modifier-border));
  --ofd-table-header-rule: max(1px, var(--ofd-table-border-width, 1px)) solid
    color-mix(in srgb, var(--ofd-text-muted) 80%, var(--ofd-background-primary));
  --ofd-table-body-surface: var(--ofd-table-body-background, var(--ofd-background-primary));
}

[data-ofd-root] [data-ofd-block="table"] :is(table, .docx-table-inner-wrapper) {
  border: 0;
  border-radius: var(--ofd-table-border-radius, 0);
}

[data-ofd-root] [data-ofd-block="table"] table {
  border-spacing: var(--ofd-table-border-spacing, 0);
}

[data-ofd-root] [data-ofd-block="table"] :is([data-ofd-block="cell"], [data-ofd-block="header-cell"]) {
  --ofd-table-cell-color: var(--ofd-table-text-color, var(--ofd-text-normal, inherit));
  --ofd-table-cell-weight: var(--ofd-table-text-weight, 400);
  padding-block: var(--ofd-table-cell-padding-block, var(--ofd-table-cell-padding, 8px)) !important;
  padding-inline: var(--ofd-table-cell-padding-inline, var(--ofd-table-cell-padding, 8px)) !important;
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-table-edges] {
  border: 0;
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-table-edges~="inline-end"] {
  border-inline-end: var(--ofd-table-stroke);
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-table-edges~="block-end"] {
  border-block-end: var(--ofd-table-stroke);
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-table-edges~="header-end"] {
  border-block-end: var(--ofd-table-header-rule);
}

/* Feishu uses an inset shadow for the first cell's outside edge. Keep selection outlines. */
[data-ofd-root] [data-ofd-block="table"] .table-cell-block[data-ofd-table-edges]:first-child:not(
  .selected, .vc-hover, :focus-visible, :is(.table.selected, .table-selected, .table-selected-from-equal, .sync-selected) *
) {
  box-shadow: none;
}

[data-ofd-root] [data-ofd-block="table"] .scrollable-wrapper :is(.left-shadow, .right-shadow):not(
  :is(.table-selected, .table-selected-from-equal, .sync-selected) *
) {
  border-inline-width: 0;
}

[data-ofd-root] [data-ofd-block="table"] :is([data-ofd-block="cell"], [data-ofd-block="header-cell"]):is(
  :not([style*="vertical-align"]), [style*="vertical-align: top"], [style*="vertical-align:top"]
) {
  vertical-align: var(--ofd-table-cell-vertical-align, top) !important;
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-block="cell"] {
  background-color: var(--ofd-table-body-surface);
}

[data-ofd-root] [data-ofd-block="table"] tr:nth-child(odd) > [data-ofd-block="cell"] {
  background-color: var(--ofd-table-row-alt-background, var(--ofd-table-body-surface));
}

[data-ofd-root] [data-ofd-block="table"] [data-ofd-block="header-cell"] {
  --ofd-table-cell-color: var(--ofd-table-header-color, var(--ofd-table-text-color, var(--ofd-text-normal, inherit)));
  --ofd-table-cell-weight: var(--ofd-table-header-weight, 600);
  background-color: var(--ofd-table-header-background, transparent) !important;
}

/* The sticky row needs an opaque layer even when its header cells are transparent. */
[data-ofd-root] [data-ofd-block="table"] .sticky-row-wrapper {
  background-color: var(--ofd-background-primary);
}

[data-ofd-root] [data-ofd-block="table"] :is([data-ofd-block="cell"], [data-ofd-block="header-cell"])
  [data-ofd-text]:not([data-ofd-block^="heading-"] *) {
  --ofd-block-font: var(--ofd-table-font, var(--ofd-font-text, inherit));
  --ofd-block-size: var(--ofd-table-text-size, var(--ofd-font-text-size, inherit));
  --ofd-block-color: var(--ofd-table-cell-color);
  --ofd-block-height: var(--ofd-table-line-height, var(--ofd-line-height-normal, inherit));
  font-weight: var(--ofd-table-cell-weight) !important;
  line-height: var(--ofd-block-height) !important;
}

[data-ofd-root] [data-ofd-block="table"] :is([data-ofd-block="cell"], [data-ofd-block="header-cell"])
  [data-ofd-text]:not([data-ofd-block^="heading-"] *) .ace-line {
  line-height: inherit !important;
}

[data-ofd-root] [data-ofd-block="table"] :is([data-ofd-block="cell"], [data-ofd-block="header-cell"])
  [data-ofd-text]:not([data-ofd-block^="heading-"] *):is(
    :not([style*="text-align"]), [style*="text-align: left"], [style*="text-align:left"],
    [style*="text-align: start"], [style*="text-align:start"]
  ) {
  text-align: var(--ofd-table-cell-align, start) !important;
}

[data-ofd-root] [data-ofd-block="divider"] {
  --ofd-divider-color: var(--ofd-hr-color, var(--ofd-background-modifier-border));
  --ofd-divider-thickness: var(--ofd-hr-thickness, 1px);
  margin-block: var(--ofd-hr-margin, initial);
}

[data-ofd-root] :is(hr[data-ofd-block="divider"], [data-ofd-block="divider"] hr) {
  border: 0;
  border-block-start: var(--ofd-divider-thickness) solid var(--ofd-divider-color);
}

[data-ofd-root] [data-ofd-text]::selection,
[data-ofd-root] [data-ofd-text] ::selection {
  background-color: var(--ofd-selection-background);
}
`;

  const TABLE_LAYOUT_CSS = /* css */ `
[data-ofd-root] [data-ofd-table-layout="simple"]:not(:has(.docx-table-inner-wrapper)),
[data-ofd-root] [data-ofd-table-layout="simple"] .docx-table-inner-wrapper {
  overflow-x: auto;
}

[data-ofd-root] [data-ofd-table-layout="simple"] table[data-ofd-table-body] {
  margin-inline: auto;
}

[data-ofd-root] [data-ofd-table-slot] :is(
  .table-header-bar--row,
  .table-insert-bar.docx-row,
  .table-add-line-symbol.horizontal,
  .table-operation-bar.equal-and-symbol > .table-menu-trigger.has-drag-icon
) {
  translate: var(--ofd-table-control-shift, none);
}
`;

  const UI_CSS = /* css */ `
:host {
  all: initial;
  color-scheme: light dark;
  font: 14px / 1.5 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  --surface: light-dark(#fff, #252629);
  --canvas: light-dark(#f5f5f8, #1d1d20);
  --border: light-dark(#dddde6, #44444d);
  --text: light-dark(#242334, #f0eff4);
  --muted: light-dark(#616174, #b5b4c2);
  --accent: light-dark(#5637a0, #cfbeff);
  --action: light-dark(#5637a0, #cfbeff);
  --on-action: light-dark(#fff, #282039);
  --focus: light-dark(#7752c8, #d7caff);
  --error: light-dark(#a72d3a, #ffafb8);
}

*, *::before, *::after {
  box-sizing: border-box;
}

button, input, select {
  font: inherit;
}

:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}

h1, h2, p, pre {
  margin: 0;
}

/* Floating launcher button */
.ofd-fab {
  position: fixed;
  inset-inline-end: 20px;
  inset-block-end: 76px;
  z-index: 2147483640;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: 38px;
  block-size: 38px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface);
  box-shadow: 0 4px 14px rgb(0 0 0 / 14%);
  cursor: pointer;
  opacity: 0.78;
  transition: opacity 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}

.ofd-fab:hover,
.ofd-fab:focus-visible {
  opacity: 1;
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgb(0 0 0 / 20%), 0 0 0 1px var(--accent);
}

.ofd-fab[data-enabled="false"] {
  filter: grayscale(0.85);
  opacity: 0.52;
}

.ofd-fab[hidden] {
  display: none;
}

.ofd-fab svg {
  inline-size: 22px;
  block-size: 22px;
  display: block;
}

/* Modal backdrop & dialog */
.ofd-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483645;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(10px, 2.4vw, 28px);
  background: rgb(15 15 24 / 46%);
  backdrop-filter: blur(2px);
}

.ofd-backdrop[hidden] {
  display: none;
}

.ofd-dialog {
  display: flex;
  flex-direction: column;
  inline-size: min(100%, 1240px);
  max-block-size: min(92vh, 920px);
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--canvas);
  color: var(--text);
  box-shadow: 0 22px 60px rgb(0 0 0 / 32%);
  overflow: hidden;
}

.page-header {
  flex: none;
  background: var(--surface);
  border-block-end: 1px solid var(--border);
}

.page-header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  padding: 15px 24px;
}

.page-header h1 {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -.025em;
}

.page-header p, .field-help {
  color: var(--muted);
  font-size: 13px;
}

.actions, .buttons {
  display: flex;
  align-items: center;
  gap: 10px;
}

.actions {
  gap: 14px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.toggle-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid var(--border);
  border-radius: 7px;
  background: var(--canvas);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  user-select: none;
}

.toggle-label input {
  margin: 0;
  accent-color: var(--action);
  cursor: pointer;
}

.status {
  text-align: end;
  font-size: 13px;
  color: var(--muted);
}

.status[data-state="error"] {
  color: var(--error);
}

.status[data-state="success"] {
  color: var(--accent);
}

.ofd-dialog button {
  border: 1px solid var(--border);
  border-radius: 7px;
  padding: 7px 12px;
  background: var(--surface);
  color: var(--text);
  white-space: nowrap;
  cursor: pointer;
}

.ofd-dialog .primary-button {
  border-color: var(--action);
  background: var(--action);
  color: var(--on-action);
  font-weight: 650;
}

.ofd-dialog .close-button {
  padding: 5px 10px;
  font-size: 16px;
  line-height: 1.2;
}

.ofd-dialog button:not(:disabled):hover {
  box-shadow: 0 0 0 1px var(--accent);
}

.ofd-dialog button:disabled {
  opacity: .55;
  cursor: default;
}

.modal-scroll {
  flex: 1 1 auto;
  overflow: auto;
  padding: 20px 24px 28px;
}

.workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 0.92fr);
  gap: 24px;
  align-items: start;
}

#settings, #controls, .setting-field, .preview-panel {
  min-inline-size: 0;
}

#controls {
  border: 0;
  margin: 0;
  padding: 0;
}

.field-help {
  margin-block-end: 14px;
}

.section-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-block: 0 8px;
}

.section-nav a {
  color: var(--accent);
  font-size: 13px;
  text-underline-offset: 3px;
  cursor: pointer;
}

.sections {
  display: grid;
  gap: 16px;
}

.settings-section {
  scroll-margin-block-start: 16px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 18px;
}

.settings-section h2, .preview-panel > h2 {
  font-size: 15px;
  font-weight: 700;
}

.settings-section > h2 {
  margin-block-end: 14px;
}

.section-fields, .heading-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px 16px;
}

.heading-rows {
  display: grid;
  row-gap: 11px;
}

.section-fields + .heading-rows {
  margin-block-start: 15px;
}

.heading-row {
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  border-block-end: 1px solid var(--border);
  padding-block-end: 11px;
}

.heading-row:last-child {
  border-block-end: 0;
  padding-block-end: 0;
}

.heading-row h3 {
  margin: 2px 0 0;
  color: var(--accent);
  font: 650 13px / 1.5 ui-monospace, monospace;
}

.setting-field {
  display: grid;
  gap: 5px;
  align-content: start;
}

.setting-field:has(input[type="text"]) {
  grid-column: 1 / -1;
}

.setting-field label {
  font-size: 13px;
}

.input-wrap {
  position: relative;
}

.input-wrap input, .input-wrap select {
  min-inline-size: 0;
  inline-size: 100%;
  block-size: 35px;
  padding-inline: 9px;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  background: var(--surface);
}

.input-wrap input::placeholder {
  color: var(--muted);
  opacity: 1;
  text-overflow: ellipsis;
}

.input-wrap input:invalid {
  border-color: var(--error);
}

.input-wrap:has(.unit) input {
  appearance: textfield;
  padding-inline-end: 36px;
}

.input-wrap:has(.unit) input::-webkit-inner-spin-button,
.input-wrap:has(.unit) input::-webkit-outer-spin-button {
  appearance: none;
}

.unit {
  position: absolute;
  inset-inline-end: 9px;
  inset-block-start: 50%;
  transform: translateY(-50%);
  color: var(--muted);
  font-size: 12px;
  pointer-events: none;
}

.preview-panel {
  position: sticky;
  inset-block-start: 0;
  border: 1px solid var(--border);
  border-radius: 12px;
  overflow: clip;
  background: var(--surface);
}

.preview-panel > h2 {
  padding: 13px 17px;
  border-block-end: 1px solid var(--border);
}

#preview {
  max-block-size: calc(84vh - 180px);
  padding: clamp(16px, 2.4vw, 28px);
  overflow: auto;
  overflow-wrap: anywhere;
}

:where(#preview h3, #preview h4, #preview h5, #preview h6, #preview p) {
  margin-block: 0;
}

#preview [data-ofd-body] {
  display: flow-root;
}

.preview-code, .preview-table, .heading-preview {
  margin-block-start: var(--ofd-p-spacing);
}

.preview-code {
  border: 1px solid;
}

.preview-code pre {
  margin: 0;
  overflow: auto;
}

/* Document and preview tables share border and sizing rules. */
.preview-table .docx-table-inner-wrapper { overflow-x: auto; }
.preview-table table { border-collapse: separate; }

.heading-preview {
  color: var(--ofd-text-muted);
  font-family: system-ui, sans-serif;
  font-size: 12px;
}

.heading-preview summary {
  inline-size: fit-content;
  cursor: pointer;
}

.heading-samples {
  margin-block-start: var(--ofd-heading-spacing);
}

.modal-footer {
  margin-block-start: 20px;
  padding-block-start: 14px;
  border-block-start: 1px solid var(--border);
  color: var(--muted);
  font-size: 12px;
  line-height: 1.6;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 16px;
}

.modal-footer a {
  color: var(--accent);
}

.visually-hidden {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-width: 840px) {
  .workspace {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .preview-panel {
    position: static;
    grid-row: 1;
  }

  #preview {
    max-block-size: none;
  }
}

@media (max-width: 660px) {
  .page-header-inner {
    flex-wrap: wrap;
    padding: 12px 16px;
  }

  .modal-scroll {
    padding: 16px;
  }

  .actions {
    flex: 1 0 100%;
    justify-content: space-between;
    gap: 6px 12px;
  }

  .status {
    text-align: start;
  }

  .status:empty {
    display: none;
  }
}
`;

  // ============================================================================
  // 2. Storage Adapter (GM_* with fallback for test environments)
  // ============================================================================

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

  // ============================================================================
  // 3. Settings Model (mirrors extension/settings.js)
  // ============================================================================

  const ENABLED_KEY = 'reader.__enabled';
  const SHOW_BUTTON_KEY = 'reader.__showButton';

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

    function isButtonVisible() {
      return Storage.get(SHOW_BUTTON_KEY, true) !== false;
    }

    function setButtonVisible(visible) {
      Storage.set(SHOW_BUTTON_KEY, Boolean(visible));
      Storage.touch();
    }

    function apply(target, overrides) {
      for (const field of fields) {
        const raw = overrides[field.key];
        const value = validate(field, raw);
        if (value === null) target.style.removeProperty(field.token);
        else target.style.setProperty(field.token, String(value) + (field.unit === 'px' ? 'px' : ''));
      }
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
      isEnabled, setEnabled, isButtonVisible, setButtonVisible,
      apply, defaults, storageKeys,
    };
  })();

  // ============================================================================
  // 4. Local-First Font Registration (no external network requests)
  // ============================================================================

  let fontsRegistered = false;
  function registerReaderFonts() {
    if (fontsRegistered || typeof FontFace !== 'function' || !document.fonts) return;
    fontsRegistered = true;
    const faces = [
      ['iA Writer Mono V', ['iAWriterMonoV-Regular', 'iA Writer Mono V'], 'normal', '400 700'],
      ['iA Writer Mono V', ['iAWriterMonoV-Italic', 'iA Writer Mono V Italic'], 'italic', '400 700'],
      ['LXGW Neo ZhiSong Screen Full', ['LXGWNeoZhiSongScreenFull', 'LXGW Neo ZhiSong Screen Full'], 'normal', '400'],
    ];
    for (const [family, names, style, weight] of faces) {
      try {
        const sources = names.map(name => 'local("' + name + '")');
        document.fonts.add(new FontFace(family, sources.join(', '), { style, weight, display: 'swap' }));
      } catch {
        // Ignore if FontFace construction fails in restricted environments.
      }
    }
  }

  // ============================================================================
  // 5. Stylesheet Injection & Override Application (mirrors apply-settings.js)
  // ============================================================================

  const baseSheet = new CSSStyleSheet();
  baseSheet.replaceSync(`${THEME_CSS}\n${READER_CSS}\n${TABLE_LAYOUT_CSS}`);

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

  // ============================================================================
  // 6. Table Layout Controller (mirrors extension/table-layout.js, root-scoped)
  // ============================================================================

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

  // ============================================================================
  // 7. Document Annotator (mirrors extension/content.js)
  // ============================================================================

  const DocumentFormatter = (() => {
    const PAGE = '.docx-page-block[data-block-type="page"]';
    const EDITOR = '.page-block.root-block[data-content-editable-root]';
    const BODY = '.page-block-children';
    const TITLE = '.page-block-header .page-block-content';
    const BLOCK = '[data-block-type][data-block-id]';
    const TEXT = '.zone-container.text-editor[data-zone-container]';
    const INLINE = 'a[href], [role="link"], .ace-line .link, code, .inline-code';
    const TABLE_HEADER_ROW = [
      'thead > tr', '.sticky-row-wrapper .sticky-row', 'table.header-row > tbody > tr.first-row',
    ].join(', ');
    const TABLE_HEADER = [
      'th', '[role="columnheader"]', '[role="rowheader"]',
      `:is(${TABLE_HEADER_ROW}) > td`,
      'table.header-column > tbody > tr > td:first-child',
    ].join(', ');
    const CHROME = [
      'nav', 'aside', '[role="navigation"]', '[role="toolbar"]', '[role="dialog"]',
      '.navigation-bar', '.doc-meta-entry-container', '.task-list-sider-bar-container',
      '.comment-sidebar', '.comment-input', '.comment-editor',
    ].join(', ');

    const blockTypes = new Map([
      ['text', 'paragraph'], ['bullet', 'bullet-list'], ['ordered', 'ordered-list'],
      ['todo', 'todo'], ['quote', 'quote'], ['quote_container', 'quote'],
      ['code', 'code'], ['table', 'table'], ['table_cell', 'cell'],
      ['divider', 'divider'], ['callout', 'callout'], ['image', 'image'],
    ]);

    let activePath;
    let editor;
    let page;
    let pendingFrame;
    let annotations = new Map();
    const routeCallbacks = new Set();

    function documentPath() {
      const match = location.pathname.match(/^\/(docx|wiki)\/[^/]+\/?$/);
      if (!match) return null;

      if (match[1] === 'wiki') {
        const params = new URLSearchParams(location.search);
        if (params.has('table') || params.has('sheet')) return null;
      }
      return location.pathname;
    }

    function findDocument() {
      for (const candidate of document.querySelectorAll(`${PAGE} ${EDITOR}`)) {
        if (candidate.closest(`${CHROME}, [hidden], [aria-hidden="true"]`)) continue;
        const body = candidate.querySelector(BODY);
        if (body?.closest(EDITOR) === candidate) return { candidate, body };
      }
      return null;
    }

    function blockType(element) {
      const nativeType = element.getAttribute('data-block-type');
      const heading = nativeType.match(/^heading([1-9])$/);
      if (heading) return `heading-${heading[1]}`;

      if (nativeType === 'table_cell' && element.matches(TABLE_HEADER)) return 'header-cell';

      return blockTypes.get(nativeType);
    }

    function markTableEdges(block, mark) {
      const tables = Array.from(block.querySelectorAll('table'));
      const frozenFirst = (table) => Number(!table.matches('.sticky-row-wrapper'));
      tables.sort((left, right) => frozenFirst(left) - frozenFirst(right));
      const rows = tables.flatMap((table) => Array.from(table.rows))
        .filter((row) => row.closest(BLOCK) === block && !row.closest(CHROME));
      const lastRowInSection = new Map(rows.map((row, index) => [row.parentElement, index]));
      const headerEnds = new Set();
      const occupiedUntil = [];
      const placements = [];
      let columnCount = 0;

      for (const [rowIndex, row] of rows.entries()) {
        if (rowIndex > 0 && !row.matches(TABLE_HEADER_ROW) && rows[rowIndex - 1].matches(TABLE_HEADER_ROW)) {
          headerEnds.add(rowIndex);
        }
        let column = 0;
        const sectionEnd = lastRowInSection.get(row.parentElement) + 1;
        for (const cell of row.cells) {
          while (occupiedUntil[column] > rowIndex) column += 1;
          const columnEnd = column + cell.colSpan;
          const rowEnd = cell.rowSpan === 0 ? sectionEnd : Math.min(rowIndex + cell.rowSpan, sectionEnd);
          placements.push({ cell, columnEnd, rowEnd });
          columnCount = Math.max(columnCount, columnEnd);
          for (; column < columnEnd; column += 1) occupiedUntil[column] = rowEnd;
        }
      }

      for (const { cell, columnEnd, rowEnd } of placements) {
        if (!cell.matches(BLOCK)) mark(cell, 'block', cell.matches(TABLE_HEADER) ? 'header-cell' : 'cell');
        const edges = [];
        if (columnEnd < columnCount) edges.push('inline-end');
        if (rowEnd < rows.length) edges.push('block-end');
        if (headerEnds.has(rowEnd)) edges.push('header-end');
        mark(cell, 'table-edges', edges.join(' '));
      }
    }

    function collect(candidate, body) {
      const next = new Map();
      const mark = (element, name, value = '') => {
        if (!next.has(element)) next.set(element, new Map());
        next.get(element).set(`data-ofd-${name}`, value);
      };
      const belongsToDocument = (element) => element.closest(EDITOR) === candidate
        && !element.closest(CHROME);

      mark(candidate, 'root');
      mark(body, 'body');
      const title = candidate.querySelector(TITLE);
      if (title && belongsToDocument(title)) {
        mark(title, 'block', 'title');
        mark(title.querySelector(TEXT) ?? title, 'text');
      }

      for (const block of body.querySelectorAll(BLOCK)) {
        const kind = blockType(block);
        if (!kind || !belongsToDocument(block)) continue;

        mark(block, 'block', kind);
        const parentBlock = block.parentElement.closest(BLOCK);
        if (!body.contains(parentBlock)) mark(block, 'top-level');

        if (kind === 'table') markTableEdges(block, mark);
        if (kind === 'code') {
          const frame = block.querySelector('.editor-kit-code-block.code-block');
          if (frame) mark(frame, 'code-frame');
        }
      }

      for (const zone of body.querySelectorAll(TEXT)) {
        const kind = next.get(zone.closest(BLOCK))?.get('data-ofd-block');
        if (!kind || !belongsToDocument(zone)) continue;

        if (kind !== 'code') mark(zone, 'text');
        else if (zone.matches('.code-block-content .code-block-zone-container')) mark(zone, 'code-text');
      }

      for (const marker of body.querySelectorAll('.list-wrapper :is(.bullet, .order)')) {
        const kind = next.get(marker.closest(BLOCK))?.get('data-ofd-block');
        if ((kind === 'bullet-list' || kind === 'ordered-list') && belongsToDocument(marker)) {
          mark(marker, 'list-marker');
        }
      }

      for (const inline of body.querySelectorAll(INLINE)) {
        const zone = inline.closest(TEXT);
        if (!next.get(zone)?.has('data-ofd-text') || !belongsToDocument(inline)) continue;
        if (inline.closest('pre, [role="button"]')) continue;
        const kind = inline.matches('code, .inline-code') ? 'inline-code' : 'link';
        mark(inline, 'block', kind);
      }

      return next;
    }

    function reconcile() {
      pendingFrame = undefined;
      activePath = documentPath();
      const rawFound = activePath && findDocument();
      const enabled = OFDSettings.isEnabled();
      const found = enabled ? rawFound : null;

      if (found) registerReaderFonts();

      const nextEditor = found ? found.candidate : null;
      if (editor !== nextEditor) {
        tableHeaderObserver.disconnect();
        if (nextEditor) tableHeaderObserver.observe(nextEditor, { subtree: true, attributeFilter: ['class'] });
        editor = nextEditor;
      }
      page = editor?.closest(PAGE);
      const next = found ? collect(editor, found.body) : new Map();

      for (const [element, attributes] of annotations) {
        for (const name of attributes.keys()) {
          if (!next.get(element)?.has(name)) element.removeAttribute(name);
        }
      }
      for (const [element, attributes] of next) {
        for (const [name, value] of attributes) {
          if (element.getAttribute(name) !== value) element.setAttribute(name, value);
        }
      }
      annotations = next;

      for (const callback of routeCallbacks) {
        callback({ hasDocument: Boolean(rawFound), enabled });
      }
    }

    function schedule() {
      if (pendingFrame === undefined) pendingFrame = requestAnimationFrame(reconcile);
    }

    function onNavigation() {
      if (documentPath() !== activePath) schedule();
    }

    const tableHeaderObserver = new MutationObserver((records) => {
      if (records.some(({ target }) => target.matches('table, tr'))) schedule();
    });

    const observer = new MutationObserver((records) => {
      if (documentPath() !== activePath) return schedule();
      if (!activePath) return;
      if (!editor?.isConnected || !page?.isConnected) return schedule();

      const changed = records.some(({ target, type, addedNodes, removedNodes }) => {
        if (!editor.contains(target) && !target.contains(editor)) return false;
        if (type === 'attributes') return true;
        return [...addedNodes, ...removedNodes].some((node) => node.nodeType === Node.ELEMENT_NODE);
      });
      if (changed) schedule();
    });

    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-block-type', 'data-block-id', 'data-content-editable-root',
        'data-zone-container', 'rowspan', 'colspan', 'href', 'role', 'hidden', 'aria-hidden'],
    });
    window.navigation?.addEventListener('currententrychange', onNavigation);
    window.addEventListener('popstate', onNavigation);
    window.addEventListener('pageshow', onNavigation);

    return {
      reconcile,
      schedule,
      onRouteChange(cb) { routeCallbacks.add(cb); },
    };
  })();

  // ============================================================================
  // 8. Settings Modal & Floating Button (Shadow DOM isolated UI)
  // ============================================================================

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
      fab.title = '飞书阅读样式设置 (Alt+Shift+O)';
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

      // Stop keyboard & clipboard events from leaking into Feishu's editor.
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
      headingGroup.append(h1, el('p', '', '设置保存在浏览器 Tampermonkey 存储中，保存后实时应用到飞书文档。'));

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
      const fontNote = el('span', '', '字体优先使用本机已安装的 iA Writer Mono V 与霞鹜新致宋（无外部网络请求）。如需下载原版字体，可访问仓库 ');
      const repoLink = el('a', '', 'extension/fonts');
      repoLink.href = 'https://github.com/zzbyy/feishu-doc-formatter/tree/main/extension/fonts';
      repoLink.target = '_blank';
      repoLink.rel = 'noopener noreferrer';
      fontNote.append(repoLink, '。');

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

  // ============================================================================
  // 9. Tampermonkey Menu Commands
  // ============================================================================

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

  // ============================================================================
  // 10. Bootstrap & Reactive Sync
  // ============================================================================

  const documentTableLayout = createTableLayoutController(document);

  let revision = 0;
  async function refreshAll() {
    const requested = ++revision;
    const enabled = OFDSettings.isEnabled();
    const overrides = await OFDSettings.read();
    if (requested !== revision) return;

    if (enabled) {
      attachSheet(document, baseSheet, documentTableLayout.sheet);
      OFDSettings.apply(overrideRule, overrides);
      if (Object.keys(overrides).length) {
        attachSheet(document, overrideSheet, documentTableLayout.sheet);
      } else {
        detachSheet(document, overrideSheet);
      }
    } else {
      detachSheet(document, baseSheet);
      detachSheet(document, overrideSheet);
    }

    DocumentFormatter.reconcile();
    documentTableLayout.schedule();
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
})();
