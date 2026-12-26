# Rowpair

**Two exports. Different order. Which records actually changed?** Match CSV and TSV rows by one or more columns. Compare values as strings, keep leading zeros, and isolate duplicate or blank keys.

[Try the comparison](https://anlan666.github.io/rowpair/) · [中文说明](README.zh-CN.md) · [Monday](examples/monday.csv) → [Friday](examples/friday.csv) · [Audit CSV](examples/audit.csv) · [MIT](LICENSE)

| Key (order + SKU) | Finding | Before | After |
|---|---|---|---|
| `001` + `P2` | Status | packed | shipped |
| `002` + `B1` | Quantity | 2 | 5 |
| `002` + `B1` | Status | packed | shipped |
| `005` + `K1` | **Conflict** | Two records | One record |

The last order could be paired in two ways. Rowpair leaves all three rows in the audit instead of silently choosing one. The sample also contains an addition, a removal and two unchanged records.

## Drop two files

Open the [live demo](https://anlan666.github.io/rowpair/) or extract the [archive](https://github.com/anlan666/rowpair/archive/refs/heads/main.zip) and open `docs/index.html`. Drop files on A and B, then select shared header names under **Match by**. Exclude volatile columns such as a refresh timestamp if needed. Filter for conflicts and expand the source rows to see original line numbers.

## Automate a check

Node.js 20+, no packages to install. Repeat `--key` for a composite identifier.

```sh
node cli.js examples/monday.csv examples/friday.csv --key order --key sku
node cli.js examples/monday.csv examples/friday.csv --key order --key sku --format csv > review.csv
node cli.js examples/monday.csv examples/friday.csv --key order --key sku --ignore status --format json --check
node --test
```

By default the CLI exits 0 after producing a report. `--check` returns 1 on any difference, including changed headers or unresolved keys. Invalid input returns 2. `--trim` affects key values only.

## Matching rules

- UTF-8, one unique nonempty header per column. Comma, semicolon or tab detected from the first record. Supports [quoted fields](https://www.rfc-editor.org/rfc/rfc4180) with embedded delimiters, escaped double quotes, CRLF or LF. Empty physical lines are skipped. Ragged rows stop the comparison.
- Exact key tuples, case-sensitive, no numeric or date conversion. Row and column order do not matter. A blank component marks its row unresolved. Repeated keys on either side form one conflict per key. Shared columns are compared by name. Added and removed headers are reported separately.
- Browser input is capped at 20 MiB per file. The comparison runs in memory. The test suite includes a 10,000-row permutation. For large or sensitive data, inspect and run the code locally.

## Export carefully

Filters affect the screen only. Reports contain **all** finding groups. JSON preserves original strings and full records for affected rows, including ignored columns. Audit CSV uses one row per changed cell, with JSON records for additions, removals and conflicts. It prefixes formula-like cells with an apostrophe. Spreadsheet import and re-save behavior varies. Treat untrusted CSV as text, review [formula injection risks](https://owasp.org/www-community/attacks/CSV_Injection), and use JSON for exact values.

For a parser report please include a tiny synthetic two-file example, the chosen keys and your expected result.

<!-- portable -->

## Carry a single HTML file

Open the demo in [English](https://anlan666.github.io/rowpair/?lang=en) or [简体中文](https://anlan666.github.io/rowpair/?lang=zh). Switch languages from the header. With Node.js 20+ you can also turn a reviewed checkout into one self-contained file. Keep it on a USB drive or use it on a machine without internet access.

```sh
node scripts/standalone.js > rowpair.html
node --test
```

Open `rowpair.html` in a modern desktop browser. Each script, the stylesheet, the icon and the MIT license are included. The builder reads the checked-in files only. It has no access to a browser session. Documentation links still need a network connection.

<!-- related -->

## Related tools

Use [Locale Stencil](https://github.com/anlan666/locale-stencil) to check variables after exporting strings to JSON. [Browse all ten demos](https://anlan666.github.io/anlan3422/).
