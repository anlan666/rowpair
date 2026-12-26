# Rowpair · 两份表格按主键对账

[在线比较](https://anlan666.github.io/rowpair/?lang=zh) · [English](README.md) · [差异明细](examples/audit.csv)

页面右上角可切换中英文。文中的英文按钮名对应英文界面。

订单导出顺序变了，按行对比容易整片标红。把两份文件分别拖入 A、B，勾选能唯一确定一条记录的字段。示例使用订单号和 SKU 两列。工具逐格显示旧值、新值，并把新增、删除、重复键和空键单独列出。

示例中订单 005 的 K1 在旧表有两行，新表只有一行。工具不会擅自配对。展开冲突可查看三条原始记录和来源行号。按字符串匹配，保留前导零。勾选 **Trim key whitespace** 只去掉主键两边的空格。

解压源码后双击 `docs/index.html` 可离线使用。支持 UTF-8、逗号、分号或制表符、引号内换行。浏览器每个文件上限 20 MiB。表头必须唯一且非空，列数异常会停止比较。

命令行使用 Node.js 20+。复合键重复使用 `--key`，排除某列可用 `--ignore status`。

```sh
node cli.js examples/monday.csv examples/friday.csv --key order --key sku
node cli.js examples/monday.csv examples/friday.csv --key order --key sku --format csv > review.csv
node --test
```

加 `--check` 后，发现差异或冲突返回 1，输入无效返回 2。屏幕筛选不影响导出。JSON 保留完整原值，受影响记录可能含忽略列。CSV 对形似公式的单元格添加英文单引号，但不同表格软件导入和重新保存行为有差异。请将陌生文件按文本处理，精确保留数据时选 JSON。

<!-- portable -->

## 打包为单个网页

在仓库根目录用 Node.js 20 或更新版本运行下面的命令。生成的 `rowpair.html` 自带脚本、样式、图标和 MIT 许可证。可以复制到另一台机器离线使用，外部文档链接仍需要联网。

```sh
node scripts/standalone.js > rowpair.html
node --test
```

<!-- related -->

## 相关工具

[用 Locale Stencil 用 JSON 语言文件检查翻译变量](https://github.com/anlan666/locale-stencil) · [浏览全部十款工具](https://anlan666.github.io/anlan3422/?lang=zh)
