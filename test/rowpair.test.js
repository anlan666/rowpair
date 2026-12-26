const test = require('node:test')
const assert = require('node:assert/strict')
const R = require('..')
const cmp = (a, b, keys = ['id'], options) => R.compare(R.parse(a), R.parse(b), keys, options)
test('sample distinguishes duplicate and removed groups', () => {
  const r = cmp(R.exampleA, R.exampleB, ['order', 'sku'])
  assert.deepEqual(r.totals, { changed: 2, cells: 3, added: 1, removed: 1, conflict: 1, same: 2 })
  assert.equal(r.rows.find((x) => x.state === 'conflict').before.length, 2)
})
test('BOM, embedded comma, doubled quotes and CRLF', () => {
  const r = R.parse('\uFEFFid,note\r\n01,"Hello, ""there""\r\nnext"\r\n02,yes')
  assert.equal(r.rows[0].values[1], 'Hello, "there"\r\nnext')
  assert.equal(r.rows[1].line, 4)
})
test('quoted delimiters in header do not fool delimiter detection', () => {
  const r = R.parse('"a,b,c";x\n1;2')
  assert.equal(r.sep, ';')
  assert.equal(R.parse('a\tb\n1\t2').sep, '\t')
})
test('one-column explicit quoted empty cell survives blank lines', () => {
  const a = R.parse('ID\n\n""\nA\n')
  assert.equal(a.rows.length, 2)
  assert.equal(a.rows[0].values[0], '')
})
test('missing and duplicate headers rejected', () => {
  assert.throws(() => R.parse('id,id\n1,2'))
  assert.throws(() => R.parse('id, \n1,2'))
})
test('width errors include correct source line', () => {
  assert.throws(() => R.parse('id,val\n1,"a\nb"\n2'), /Line 4/)
})
test('malformed quotes', () => {
  for (const a of ['id,x\n1,"no', 'id,x\n1,"x"z', 'id,x\n1,x"y']) assert.throws(() => R.parse(a))
})
test('column and row order are irrelevant, leading zeros significant', () => {
  const a = 'id,v\n01,a\n1,b',
    b = 'v,id\nb,1\na,01'
  assert.equal(R.changed(cmp(a, b)), false)
})
test('composite tuples cannot collide on joining characters', () => {
  const a = 'x,y,z\na|b,c,1\na,b|c,2'
  assert.equal(cmp(a, a, ['x', 'y']).totals.same, 2)
})
test('blanks stay unresolved individually', () => {
  const a = 'id,v\n,x\n ,y'
  assert.equal(cmp(a, a).totals.conflict, 4)
})
test('duplicates never arbitrarily match', () => {
  const r = cmp('id,v\nx,1\nx,2', 'id,v\nx,1\nx,2')
  assert.equal(r.totals.conflict, 1)
  assert.equal(r.totals.same, 0)
  assert.equal(r.rows[0].after.length, 2)
})
test('trim is explicit and does not affect values', () => {
  const a = 'id,x\n a, x',
    b = 'id,x\na,x'
  assert.equal(cmp(a, b).totals.added, 1)
  assert.equal(cmp(a, b, ['id'], { trim: true }).totals.changed, 1)
})
test('ignored fields and errors', () => {
  const a = 'id,x\n1,a',
    b = 'id,x\n1,b'
  assert.equal(R.changed(cmp(a, b, ['id'], { ignore: ['x'] })), false)
  assert.throws(() => cmp(a, b, ['id'], { ignore: ['id'] }))
  assert.throws(() => cmp(a, b, ['other']))
})
test('schema-only changes count even without row differences', () => {
  const r = cmp('id,n\n1,a', 'id,m\n1,b')
  assert.deepEqual(r.columns.added, ['m'])
  assert.deepEqual(r.columns.removed, ['n'])
  assert.ok(R.changed(r))
  assert.equal(r.totals.same, 1)
})
test('audit CSV escapes formula-like prefixes and preserves multiline values', () => {
  const r = cmp('id,x\n1,"=1+1"', 'id,x\n1,"alpha\nbeta"')
  const row = R.parse(R.audit(r)).rows[0].values
  assert.equal(row[5], "'=1+1")
  assert.equal(row[6], 'alpha\nbeta')
  for (const x of [' +foo', '@example', '-42', '＝hello', '\t0'])
    assert.ok(R.escapeCell(x).startsWith('"' + String.fromCharCode(39)))
  assert.equal(r.rows[0].fields[0].from, '=1+1')
})
test('unusual keys and headers are plain data', () => {
  const r = cmp('id,__proto__\nconstructor,a', 'id,__proto__\nconstructor,b')
  assert.equal(r.totals.changed, 1)
  assert.equal(r.rows[0].fields[0].column, '__proto__')
})
test('audit rows contain every side of a conflict', () => {
  const r = cmp('id,x\nA,1\nA,2', 'id,x\nA,3')
  assert.deepEqual(
    R.parse(R.audit(r)).rows.map((row) => row.values[0]),
    ['conflict', 'conflict', 'conflict'],
  )
})
test('unchanged result under deterministic shuffle of ten thousand rows', () => {
  const lines = Array.from({ length: 10000 }, (_, i) => i + ',item ' + (i % 11))
  const a = 'id,v\n' + lines.join('\n'),
    b =
      'v,id\n' +
      lines
        .reverse()
        .map((x) => x.split(',').reverse().join(','))
        .join('\n')
  assert.equal(cmp(a, b).totals.same, 10000)
})
