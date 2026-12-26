'use strict'
const Rowpair = (() => {
  function delimiter(text) {
    const counts = new Map([
      [',', 0],
      ['\t', 0],
      [';', 0],
    ])
    let quoted = false
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (c === '"') {
        if (quoted && text[i + 1] === '"') i++
        else quoted = !quoted
      } else if (!quoted) {
        if (c === '\r' || c === '\n') break
        if (counts.has(c)) counts.set(c, counts.get(c) + 1)
      }
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0]
  }
  function parse(text, sep) {
    text = text.replace(/^\uFEFF/, '')
    sep = sep || delimiter(text)
    if (![',', ';', '\t'].includes(sep)) throw Error('Use a comma, semicolon or tab separator')
    let header = null,
      row = [],
      value = '',
      quoted = false,
      closed = false,
      started = false,
      line = 1,
      start = 1
    const rows = []
    function field() {
      row.push(value)
      value = ''
      closed = false
    }
    function record() {
      field()
      if (started || row.length !== 1 || row[0] !== '') {
        if (!header) {
          if (row.some((v) => !v.trim()) || new Set(row).size !== row.length)
            throw Error('Column names must be nonempty and unique.')
          header = row
        } else {
          if (row.length !== header.length)
            throw Error(`Line ${start}: expected ${header.length} columns, got ${row.length}.`)
          rows.push({ line: start, values: row })
        }
      }
      row = []
      started = false
    }
    for (let i = 0; i < text.length; i++) {
      const c = text[i]
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            value += '"'
            i++
          } else {
            quoted = false
            closed = true
          }
        } else {
          if (c === '\n' || (c === '\r' && text[i + 1] !== '\n')) line++
          value += c
        }
        continue
      }
      if (c === sep) {
        started = true
        field()
      } else if (c === '\r' || c === '\n') {
        record()
        if (c === '\r' && text[i + 1] === '\n') i++
        start = ++line
      } else if (closed) throw Error(`Unexpected character after closing quote at line ${line}.`)
      else if (c === '"') {
        if (value) throw Error(`Unexpected quote at line ${line}.`)
        quoted = true
        started = true
      } else {
        value += c
        started = true
      }
    }
    if (quoted) throw Error(`Unclosed quoted field beginning in record at line ${start}.`)
    if (started || row.length || closed) record()
    if (!header) throw Error('No header row found.')
    return { header, rows, sep }
  }
  function compare(a, b, keys, { trim = false, ignore = [] } = {}) {
    const left = new Map(a.header.map((v, i) => [v, i])),
      right = new Map(b.header.map((v, i) => [v, i]))
    if (
      !keys.length ||
      new Set(keys).size !== keys.length ||
      keys.some((k) => !left.has(k) || !right.has(k))
    )
      throw Error('Select one or more distinct key columns that appear in both files.')
    const common = a.header.filter((x) => right.has(x))
    if (ignore.some((x) => !common.includes(x) || keys.includes(x)))
      throw Error('Ignored columns must be shared, non-key columns.')
    const compareCols = common.filter((c) => !keys.includes(c) && !ignore.includes(c))
    const addedCols = b.header.filter((k) => !left.has(k)),
      removedCols = a.header.filter((k) => !right.has(k))
    const groups = new Map()
    const rows = [],
      totals = { changed: 0, added: 0, removed: 0, conflict: 0, same: 0, cells: 0 }
    function index(input, cols, side) {
      for (const row of input.rows) {
        const key = keys.map((k) => row.values[cols.get(k)]).map((x) => (trim ? x.trim() : x))
        const blank = key.some((x) => !x.trim())
        const id = blank ? side + ':' + row.line : JSON.stringify(key)
        if (!groups.has(id)) groups.set(id, { key, blank, before: [], after: [] })
        groups.get(id)[side].push(row)
      }
    }
    index(a, left, 'before')
    index(b, right, 'after')
    for (const { key, blank, before, after } of groups.values()) {
      const x = before[0],
        y = after[0],
        fields = []
      let state = 'same',
        why = ''
      if (blank || before.length > 1 || after.length > 1) {
        state = 'conflict'
        why = blank ? 'empty key' : 'duplicate key'
      } else if (!x) state = 'added'
      else if (!y) state = 'removed'
      else {
        for (const column of compareCols) {
          const from = x.values[left.get(column)],
            to = y.values[right.get(column)]
          if (from !== to) fields.push({ column, from, to })
        }
        if (fields.length) {
          state = 'changed'
          totals.cells += fields.length
        }
      }
      totals[state]++
      if (state !== 'same') rows.push({ key, state, why, fields, before, after })
    }
    return {
      keys,
      trim,
      ignore,
      columns: { added: addedCols, removed: removedCols, before: a.header, after: b.header },
      totals,
      rows,
    }
  }
  function changed(r) {
    return !!(r.rows.length || r.columns.added.length || r.columns.removed.length)
  }
  // Spreadsheet programs may interpret text as formulas. JSON keeps original strings.
  function escapeCell(value) {
    const s = String(value)
    const prefix = /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\n\r]/u.test(s) ? "'" : ''
    return '"' + prefix + s.replace(/"/g, '""') + '"'
  }
  function audit(r) {
    const lines = [
      ['kind', 'key_json', 'before_line', 'after_line', 'column', 'before', 'after', 'note'],
    ]
    for (const col of r.columns.added) lines.push(['column added', '', '', '', col, '', '', ''])
    for (const col of r.columns.removed) lines.push(['column removed', '', '', '', col, '', '', ''])
    for (const row of r.rows) {
      const key = JSON.stringify(row.key)
      if (row.state === 'changed') {
        for (const f of row.fields)
          lines.push([
            row.state,
            key,
            row.before[0].line,
            row.after[0].line,
            f.column,
            f.from,
            f.to,
            '',
          ])
        continue
      }
      for (const side of ['before', 'after']) {
        for (const value of row[side]) {
          const obj = Object.fromEntries(r.columns[side].map((c, i) => [c, value.values[i]]))
          const data = JSON.stringify(obj),
            left = side === 'before'
          lines.push([
            row.state,
            key,
            left ? value.line : '',
            left ? '' : value.line,
            '',
            left ? data : '',
            left ? '' : data,
            row.why,
          ])
        }
      }
    }
    return lines.map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n'
  }
  const exampleA =
    'order,sku,item,qty,status\n001,P2,Notebook,3,packed\n002,B1,"Pen, blue",2,packed\n003,T3,Tape,1,held\n004,D5,Diary,1,packed\n005,K1,Clip,6,packed\n005,K1,Clip,4,held\n006,T4,Label,2,held\n'
  const exampleB =
    'order,sku,item,qty,status\n004,D5,Diary,1,packed\n002,B1,"Pen, blue",5,shipped\n001,P2,Notebook,3,shipped\n005,K1,Clip,4,held\n007,R7,Ruler,4,packed\n006,T4,Label,2,held\n'
  return { delimiter, parse, compare, changed, audit, escapeCell, exampleA, exampleB }
})()
if (typeof module !== 'undefined') module.exports = Rowpair
