# Obzz 阅读样式

扩展沿用 Obzz 当前运行的 Obsidian Baseline 4.1.0 排版。飞书文档打开后，扩展用 `extension/theme.css` 中的变量设置阅读区样式。Obzz 的正文列最大宽度为 800 px，阅读视图四周留 32 px，正文行高为 1.625。文档标题使用系统字体、600 字重和 1.375 倍字号，右对齐，标题下方有 1 px 分隔线。

## 取值依据

- `Obzz/.obsidian/appearance.json` 记录了 Baseline、跟随系统的外观、正文和等宽字体顺序，以及启用的 `inline-title` 片段。浏览器从本机查找这些字体，缺少时按字体列表顺序回退。扩展没有打包字体。
- `Obzz/.obsidian/app.json` 开启了行宽限制。Baseline 的样式文件和 Style Settings 的 `data.json` 提供了 800 px 行宽、各级标题字重与字号、表格和引用设置。使用活动的 `inline-title.css` 片段值还原标题对齐和分隔线。
- 正在运行的 Obzz 处于浅色和实时预览模式（Live Preview）。实际可见编辑区、正文列和隐藏的阅读视图都计算出 17 px，页面根字号也为 17 px，运行时缩放为 1。磁盘和应用设置都记录了 19 px，Style Settings 里没有基础字号覆盖。扩展采用界面实际计算出的 17 px。
- 运行中的阅读视图没有可采样的正文段落。使用 Obsidian 已加载的样式表，在临时隐藏的框架中放入示例段落、标题、表格、列表、引用和代码，分别用 Baseline Light 和 Tiniri Dark 的类计算样式。测试结束后移除了该框架。深色来自该样式计算，Obzz 本身保持浅色。

## 切换外观

阅读区跟随浏览器的系统外观切换浅色和深色。扩展保存的是这次提取的样式值，Obzz 的后续外观修改需要重新提取才能反映到飞书。

## 飞书实页验证

在独立的 Chrome for Testing 中加载扩展后，普通文档的混合文本实际使用了 iA Writer Mono V 和 LXGW Neo ZhiSong Screen Full。知识库文档的正文为 17 px，行高为 27.625 px，文档标题右对齐、字号为 23.375 px。原生代码块在浅色和深色下都采用了 13.6 px 的等宽字体，语法着色由飞书负责。分隔线只有模拟页面测试，尚未单独核实真实飞书页面上的外观。
