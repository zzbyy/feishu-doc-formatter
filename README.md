# 飞书文档的 Obsidian 阅读样式

在 Chrome 打开飞书新版文档，或在知识库里切到一篇文档时，扩展会自动套用 Obzz 仓库的阅读样式。正文沿用 Obsidian 实际生效的字体顺序和 17px 字号，文档标题沿用 Obzz 的右对齐和底部分隔线。正文行高为 1.625 倍，顶层文字块最宽 800px。改动只在安装扩展的浏览器里生效，协作者看到的仍是原来的飞书文档。

## 安装

1. 在 Chrome 123 或更新版本的地址栏输入 `chrome://extensions`，打开右上角的「开发者模式」。
2. 点「加载已解压的扩展程序」，选择本仓库里的 **extension** 文件夹。选中的文件夹里应当直接包含 `manifest.json`。
3. 刷新已经打开的飞书文档。以后打开文档会自动生效。

安装扩展无需 Node.js 或构建步骤。修改扩展文件后，在扩展管理页点该扩展的刷新按钮，再刷新飞书页面。要恢复飞书原来的排版，可以停用扩展后刷新页面。

## 技术方案

扩展使用 Chrome Manifest V3。Chrome 在飞书和 Lark 域名注入本地脚本和样式，这样从云空间进入文档时，即使飞书没有整页刷新，脚本也已就绪。扩展只对识别出的文档正文启用排版。知识库节点也可能是表格或多维表格，所以仅凭 `/wiki/` 地址不足以判定它是文档。

- `extension/theme.css` 保存 Baseline 4.1.0 在 Obzz 中的字号、字体、颜色等参数。浅色和深色随系统切换。字体按本机安装情况回退。
- `extension/content.js` 在 `/docx/` 和 `/wiki/` 页面识别飞书的文档根节点和内容块。它负责跟随知识库切页和正文的延迟加载。
- `extension/reader.css` 把主题参数用到已识别的正文元素上。飞书继续处理输入、选区、评论和协作。扩展没有后台服务，也不调用飞书 API。

主题取值、字号实测和深色样式的来源记录在[主题说明](docs/theme.md)中。主题参数来自开发时打开的 Obzz，是一份快照。之后在 Obsidian 换主题或字体，需要同步更新扩展里的参数。飞书也可能改动编辑器结构，届时需更新正文识别规则。旧版 `/docs/` 和独立电子表格不在当前适配范围内。

静态注入的行为见 [Chrome 内容脚本文档](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts#static-declarative)

## 开发验证

开发验证需要 Node.js 20 或更新版本。在仓库根目录运行以下命令。测试在独立的 Chromium 配置中加载同一个扩展目录，用模拟飞书页面检查实际字号、深浅色、知识库切页、输入与退格。

```sh
npm ci
npx playwright install chromium
npm test
```
