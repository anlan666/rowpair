function say(english, translated) {
  return LocaleUI.text(english, translated)
}

const LocaleUI = (() => {
  // Capture the original interface before app.js reads files or builds tables.
  // Never search through transcripts, file names, imported rows or editor text.
  const labels = {
    'Local processing · No uploads': '本机处理 · 文件不上传',
    Documentation: '使用说明',
    'Report an issue': '反馈问题',
    Example: '示例',
    'All findings': '全部问题',
    'Filter changes': '筛选变化',
    'Search differences': '搜索差异',
    'Key or value': '键或值',
    'New order. Same rows?': '表格换了顺序，内容变了吗？',
    'Compare CSV or TSV exports by key. Inspect changed cells and keep ambiguous matches separate.':
      '按主键对比 CSV 或 TSV 文件。查看单元格变化，将无法唯一匹配的行单独列出。',
    'Swap files': '互换文件',
    'A / Before': 'A / 变更前',
    'Open A': '打开 A',
    'B / After': 'B / 变更后',
    'Open B': '打开 B',
    'Match by': '按哪些列匹配',
    'Trim key whitespace': '忽略键两端空白',
    'Ignore values in selected columns': '忽略所选列的值',
    Differences: '差异',
    Conflicts: '冲突',
    Changed: '已修改',
    Removed: '已删除',
    Added: '已新增',
    State: '状态',
    Key: '键',
    'Column / reason': '列或原因',
    Before: '变更前',
    After: '变更后',
    'More rows': '更多行',
    'Full JSON': '完整 JSON',
    'Audit CSV': '核对 CSV',
    'Downloads include every difference, even when filtered. Full records may contain ignored fields. CSV prefixes formula-like cells with an apostrophe. Use JSON for exact text.':
      '下载包含筛选前的全部差异。完整记录可能包含被忽略的字段。CSV 会在看起来像公式的单元格前加单引号。要保留精确文本，请用 JSON。',
    'Rowpair · MIT · No telemetry': 'Rowpair · MIT · 无遥测',
    'Drop a file': '拖入文件',
    'Select the other file to compare.': '请选择另一份文件进行比较。',
    'No other shared columns.': '没有其他共有列。',
    'Choose the column or columns identifying one record.': '请选择一列或多列作为主键。',
    'No shared header names found.': '两份文件没有同名列。',
    Same: '未变',
    changed: '已修改',
    added: '已新增',
    removed: '已删除',
    conflict: '冲突',
    'empty key': '空键',
    'duplicate key': '重复键',
    'whole row': '整行',
    'No row differences in this view.': '当前筛选条件下没有差异。',
  }
  const toggle = document.getElementById('language')
  const url = new URL(location.href)
  const preference = url.searchParams.get('lang')
  let chinese =
    preference === 'zh' || (!preference && navigator.language?.toLowerCase().startsWith('zh'))
  const text = (en, zh) => (chinese ? (zh ?? (Object.hasOwn(labels, en) ? labels[en] : en)) : en)
  const slots = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (node.parentElement.closest('script,textarea,style,code,pre,noscript,svg')) continue
    const original = node.data
    const key = original.trim().replace(/\s+/g, ' ')
    if (!Object.hasOwn(labels, key)) continue
    // Preserve whitespace around inline code, labels and buttons.
    const zh =
      original.slice(0, original.indexOf(original.trim())) +
      labels[key] +
      original.slice(original.trimEnd().length)
    const target = node
    slots.push(() => {
      if (target.isConnected) target.data = chinese ? zh : original
    })
  }
  for (const el of document.querySelectorAll('[placeholder],[aria-label]')) {
    for (const attr of ['placeholder', 'aria-label']) {
      const original = el.getAttribute(attr)
      if (original && Object.hasOwn(labels, original))
        slots.push(() => el.setAttribute(attr, text(original)))
    }
  }
  function apply() {
    document.documentElement.lang = chinese ? 'zh-CN' : 'en'
    toggle.textContent = chinese ? 'English' : '中文'
    toggle.lang = chinese ? 'en' : 'zh-CN'
    for (const change of slots) change()
  }
  let refresh = () => {}
  toggle.onclick = () => {
    chinese = !chinese
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      url.searchParams.set('lang', chinese ? 'zh' : 'en')
      try {
        history.replaceState(null, '', url)
      } catch {}
    }
    apply()
    refresh()
  }
  apply()
  return {
    text,
    onChange(handler) {
      refresh = handler
    },
  }
})()
