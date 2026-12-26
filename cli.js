#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const { parseArgs } = require('node:util')
const R = require('./docs/core')
try {
  const { values: o, positionals: args } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      key: { type: 'string', multiple: true },
      ignore: { type: 'string', multiple: true },
      format: { type: 'string', default: 'text' },
      trim: { type: 'boolean' },
      check: { type: 'boolean' },
    },
  })
  const help =
    'node cli.js before.csv after.csv --key id [--key sku] [--ignore updated] [--trim] [--format text|csv|json] [--check]'
  if (o.help) console.log(help)
  else {
    if (!o.key?.length || args.length !== 2 || !['text', 'json', 'csv'].includes(o.format))
      throw Error(help)
    const [a, b] = args.map((p) =>
      R.parse(new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(p))),
    )
    const r = R.compare(a, b, o.key, { trim: o.trim, ignore: o.ignore }),
      t = r.totals
    if (o.format === 'csv') process.stdout.write(R.audit(r))
    else if (o.format === 'json') console.log(JSON.stringify(r, null, 2))
    else {
      console.log(
        `${t.changed} changed (${t.cells} cells) · ${t.added} added · ${t.removed} removed · ${t.conflict} unresolved · ${t.same} same`,
      )
      console.log(
        'Added columns',
        JSON.stringify(r.columns.added),
        'Removed columns',
        JSON.stringify(r.columns.removed),
      )
      for (const x of r.rows)
        console.log(x.state, JSON.stringify(x.key), x.why || JSON.stringify(x.fields))
    }
    if (o.check && R.changed(r)) process.exitCode = 1
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 2
}
