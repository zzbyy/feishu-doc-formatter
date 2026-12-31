# 飞书与 CoScene 文档 · Obsidian 阅读样式

用 Tampermonkey 在本机为飞书、Lark 和 `page.coscene.io` 的文档应用 Obzz 的 Obsidian Baseline 阅读排版。打开文档即可生效。排版设置由 Tampermonkey 在当前浏览器保存，文档作者和协作者看到的原文不受影响。

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/)。Chrome 138 或更新版本在 Tampermonkey 的扩展详情中打开「允许用户脚本」。其他受支持的 Chrome 版本可按[官方说明](https://www.tampermonkey.net/faq.php?q=Q209)开启开发者模式。
2. 点击 **[安装用户脚本](https://raw.githubusercontent.com/zzbyy/feishu-doc-formatter/main/feishu-doc-formatter.user.js)**，在 Tampermonkey 确认页点「安装」。如果浏览器只显示源码，在 Tampermonkey 管理面板的「实用工具」里用「从 URL 安装」粘贴同一链接。
3. 如果安装过旧的「飞书文档 · Obsidian 阅读样式」Chrome 扩展，请先停用旧扩展，然后刷新已经打开的文档。两种安装方式的个人设置分开保存，脚本初次使用时采用 Obzz 默认值。已安装 0.4.2 用户脚本的人直接更新即可，字体偏好和启停状态会保留。

## 阅读和配置

- **飞书和 Lark**：支持新版 `/docx/` 以及知识库 `/wiki/` 中的文档，跟随切页和延迟加载。独立电子表格和多维表格沿用原有界面。
- **CoScene Pages**：在 `https://page.coscene.io/*` 下识别渲染后的 Markdown 或具有正文结构的文章，适配文档标题、各级标题、段落、列表、引用、代码和表格。不同模板的可用宽度受其阅读窗格限制。
- **设置**：按 `Alt+Shift+O`，或在 Tampermonkey 菜单选择「阅读样式设置」。菜单中也可以停用或重新启用排版。输入时可以预览，点「保存设置」会更新已打开的文档。清空单项即可重新跟随主题，「恢复默认」清除整套自定义值。

在「正文」的「阅读主题」里可选择 **Obsidian 长文**。正文优先使用 iA Writer Quattro V 和汉仪报宋简，字号 17px，行高 1.78，栏宽 640px。飞书和 Lark 会按标题级别区分上下留白，恢复系统字体平滑，保留宽表格和图片的空间。单项设置优先，清空对应输入框即可跟随主题。更新后原有设置保持不变。

Baseline 正文默认 17px，行高 1.625，最大宽度 800px。文档标题右对齐并带底线。表格字号默认为正文的 0.833 倍，可选自动居中、与正文同宽、铺满阅读区或指定宽度。表头和数据之间的分隔线独立于普通网格。

![阅读样式设置与预览](docs/userscript-settings.png)

## 换电脑时的字体

脚本优先使用本机安装的字体。Tampermonkey 安装或更新脚本时会校验并缓存 iA Writer Mono V 2.000 正体和斜体。霞鹜新致宋「屏幕阅读版补全」1.057 约 21 MiB。本机缺少它时，脚本才会从 `raw.githubusercontent.com` 请求这个固定的字体文件，校验 SHA-256 后按站点缓存在浏览器中。下载失败时按本机字体栈继续显示。其余字体按目标电脑的可用字体回退。字体资源来自固定版本的公开仓库，脚本不向该仓库发送文档内容。

iA 字体的版权属于 Information Architects Inc. 和 IBM Corp.，见 [SIL OFL 1.1](assets/fonts/iA-OFL.md) 和 [上游源码](https://github.com/iaolo/iA-Fonts/tree/c6588670c71e9ac628acc27b72cde4bf12726b7f/iA%20Writer%20Mono)。霞鹜字体的版权属于 LXGW 和 Information-technology Promotion Agency, Japan，见 [IPA Font License 1.0](assets/fonts/IPA-LICENSE.txt)、[其他字形声明](assets/fonts/LXGW-NOTICES.txt)、[Apache 2.0](assets/fonts/Apache-2.0.txt) 和 [上游版本](https://github.com/lxgw/LxgwNeoXiZhi-Screen/releases/tag/26.01.02)。

如要换回原始 IPA 字体，请下载并安装 [IPAexMincho](https://moji.or.jp/ipafont/ipafontdownload/) 或 [IPAmjMincho](https://moji.or.jp/mojikiban/font/)。在「正文字体」填入 `"iA Writer Mono V", IPAexMincho, serif`，或将 IPAexMincho 换成 IPAmjMincho 后保存。表格等单独设置过字体的字段也可这样替换。

## 开发

需要 Node.js 20+。编辑 `src/` 下的站点适配、主题、设置或菜单入口后，重新生成并提交 [安装文件](feishu-doc-formatter.user.js)。发布更新前在 `package.json` 递增版本号，Tampermonkey 使用脚本元数据检查更新。[Obzz 主题取值依据](docs/theme.md)

```sh
npm ci
npx playwright install chromium
npm run build
npm test
```
