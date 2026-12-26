'use strict'
const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const metric = (title, value) => `<div><small>${esc(say(title))}</small><b>${esc(value)}</b></div>`
function notice(message = '', bad = false) {
  const banner = $('#notice')
  banner.textContent = say(message)
  banner.classList.toggle('bad', bad)
}
function save(name, data, mime = 'application/json') {
  const href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: mime }))
  const a = document.createElement('a')
  a.href = href
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 60000)
}
function pick(id, accept, handler, multiple = false) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = accept
  input.multiple = multiple
  input.hidden = true
  document.body.append(input)
  $(id).onclick = () => input.click()
  input.onchange = async () => {
    const files = Array.from(input.files)
    input.value = ''
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  }
}
function drop(zone, handler, multiple = false) {
  const target = $(zone)
  target.addEventListener('dragover', (e) => {
    e.preventDefault()
    target.classList.add('drag')
  })
  target.addEventListener('dragleave', () => target.classList.remove('drag'))
  target.addEventListener('drop', async (e) => {
    e.preventDefault()
    target.classList.remove('drag')
    const files = Array.from(e.dataTransfer.files)
    if (!files.length) return
    try {
      await handler(multiple ? files : files[0])
    } catch (error) {
      notice(error.message, true)
    }
  })
}
async function readText(file, maxMiB = 32) {
  if (file.size > maxMiB * 1048576) throw Error(`Choose a file under ${maxMiB} MiB.`)
  return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
}

const R = Rowpair
let pair = [],
  example = true,
  common = [],
  report,
  cap = 100
const checked = (selector) => $$(selector + ' input:checked').map((x) => common[Number(x.value)])
const choice = (col, i, selected) =>
  `<label><input type="checkbox" value="${i}" ${selected ? 'checked' : ''}>${esc(col)}</label>`
function setup(keys = []) {
  $('#swap').disabled = $('#pair').hidden = !(pair[0] && pair[1])
  fileLabels()
  if (!pair[0] || !pair[1]) {
    notice('Select the other file to compare.')
    return
  }
  common = pair[0].header.filter((k) => pair[1].header.includes(k))
  $('#keys').innerHTML = common.map((c, i) => choice(c, i, keys.includes(c))).join('')
  $('#ignore').innerHTML = ''
  $('#filter').value = $('#find').value = ''
  compare()
}
function compare() {
  const keys = checked('#keys'),
    ignored = checked('#ignore').filter((k) => !keys.includes(k))
  $('#ignore').innerHTML =
    common.map((c, i) => (keys.includes(c) ? '' : choice(c, i, ignored.includes(c)))).join('') ||
    `<small>${say('No other shared columns.')}</small>`
  $('#report').hidden = true
  if (!keys.length) {
    notice(
      common.length
        ? 'Choose the column or columns identifying one record.'
        : 'No shared header names found.',
      !common.length,
    )
    return
  }
  try {
    report = R.compare(pair[0], pair[1], keys, { trim: $('#trim').checked, ignore: ignored })
    summaryLabels()
    $('#report').hidden = false
    cap = 100
    notice()
    render()
  } catch (e) {
    notice(e.message, true)
  }
}
function records(row, side) {
  const list = row[side]
  if (!list.length) return '—'
  const expand = list.map((rec) => ({
    line: rec.line,
    values: Object.fromEntries(report.columns[side].map((k, i) => [k, rec.values[i]])),
  }))
  const text = JSON.stringify(expand.slice(0, 20), null, 2)
  return `<details><summary>${list.length} ${say('row(s)', '行')} · L${list[0].line}</summary><pre>${esc(text.slice(0, 5000))}${list.length > 20 || text.length > 5000 ? '…' : ''}</pre></details>`
}
function render() {
  if (!report) return
  const q = $('#find').value.toLowerCase(),
    filter = $('#filter').value
  const rows = report.rows.filter(
    (x) => (!filter || filter === x.state) && (!q || JSON.stringify(x).toLowerCase().includes(q)),
  )
  const cell = (v) => `<code>${esc(JSON.stringify(v))}</code>`
  $('#list').innerHTML =
    rows
      .slice(0, cap)
      .map((x) => {
        const header = `<td><span class="pill ${x.state}">${say(x.state)}</span></td><td>${cell(x.key)}</td>`
        if (x.state === 'changed')
          return x.fields
            .map(
              (f) =>
                `<tr>${header}<td>${esc(f.column)}</td><td class="prior">${cell(f.from)}</td><td class="next">${cell(f.to)}</td></tr>`,
            )
            .join('')
        return `<tr>${header}<td>${say(x.why || 'whole row')}</td><td>${records(x, 'before')}</td><td>${records(x, 'after')}</td></tr>`
      })
      .join('') || `<tr><td colspan="5">${say('No row differences in this view.')}</td></tr>`
  $('#more').hidden = cap >= rows.length
  $('#counts').textContent = say(
    `${Math.min(cap, rows.length)} of ${rows.length} finding groups · ${report.totals.conflict} unresolved in total`,
    `显示 ${Math.min(cap, rows.length)} / ${rows.length} 组结果 · 共 ${report.totals.conflict} 组未解决的冲突`,
  )
}
async function load(file, i) {
  const table = { name: file.name, ...R.parse(await readText(file, 20)) }
  if (example) {
    pair = []
    example = false
    $('#trim').checked = false
  }
  pair[i] = table
  setup()
}
for (const [id, zone, i] of [
  ['#openA', '#before', 0],
  ['#openB', '#after', 1],
]) {
  pick(id, '.csv,.tsv,.txt', (f) => load(f, i))
  drop(zone, (f) => load(f, i))
}
$('#keys').onchange = $('#ignore').onchange = $('#trim').onchange = compare
$('#demo').onclick = () => {
  pair = [
    { name: 'monday.csv · demo', ...R.parse(R.exampleA) },
    { name: 'friday.csv · demo', ...R.parse(R.exampleB) },
  ]
  example = true
  $('#trim').checked = false
  setup(['order', 'sku'])
}
$('#swap').onclick = () => {
  pair.reverse()
  compareSwap()
}
function compareSwap() {
  const selected = checked('#keys'),
    ignore = checked('#ignore')
  setup(selected)
  for (const box of $$('#ignore input')) box.checked = ignore.includes(common[box.value])
  compare()
}
$('#find').oninput = $('#filter').onchange = () => {
  cap = 100
  render()
}
$('#more').onclick = () => {
  cap += 100
  render()
}
$('#csv').onclick = () => save('audit.csv', '\uFEFF' + R.audit(report), 'text/csv;charset=utf-8')
$('#json').onclick = () => save('differences.json', JSON.stringify(report, null, 2))
$('#demo').click()

function fileLabels() {
  for (const [i, id] of ['A', 'B'].entries()) {
    const item = pair[i]
    $('#name' + id).textContent = item?.name || say('Drop a file')
    $('#size' + id).textContent = item
      ? say(
          `${item.rows.length} records · ${item.header.length} columns · ${item.sep === '\t' ? 'tab' : item.sep === ';' ? 'semicolon' : 'comma'}`,
          `${item.rows.length} 行 · ${item.header.length} 列 · ${item.sep === '\t' ? '制表符' : item.sep === ';' ? '分号' : '逗号'}分隔`,
        )
      : 'UTF-8 CSV / TSV'
  }
}

function summaryLabels() {
  const { totals: t, columns: c } = report
  $('#summary').innerHTML = [
    ['Changed', t.changed],
    ['Added', t.added],
    ['Removed', t.removed],
    ['Conflicts', t.conflict],
    ['Same', t.same],
  ]
    .map((x) => metric(...x))
    .join('')
  $('#columns').textContent = say(
    `${t.cells} changed cells · ${c.added.length ? 'Added columns: ' + c.added.join(', ') : 'No added columns'} · ${c.removed.length ? 'Removed columns: ' + c.removed.join(', ') : 'No removed columns'}`,
    `${t.cells} 个单元格改变 · ${c.added.length ? '新增列 ' + c.added.join('、') : '无新增列'} · ${c.removed.length ? '删除列 ' + c.removed.join('、') : '无删除列'}`,
  )
}

LocaleUI.onChange(() => {
  fileLabels()
  if (!report || $('#report').hidden || $('#pair').hidden) return
  summaryLabels()
  render()
})
