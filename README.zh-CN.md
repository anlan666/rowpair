# Rowpair · 两份表格按主键对账

[在线比较](https://anlan666.github.io/rowpair/) · [English](README.md) · [差异明细](examples/audit.csv)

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
