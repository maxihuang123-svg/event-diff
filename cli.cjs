#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { parseArgs } = require('node:util');
const { compare } = require('./event-diff.js');
const usage =
  'node cli.cjs calendar.json incoming.json [--from YYYY-MM-DD] [--zone Europe/Berlin] [--json]\nnode cli.cjs --demo';
function read(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      demo: { type: 'boolean' },
      zone: { type: 'string' },
      from: { type: 'string' },
      json: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    process.exit(0);
  }
  if (positionals.length !== (values.demo ? 0 : 2)) throw new Error(usage);
  const [calendar, incoming] = values.demo ? require('./example.js') : positionals.map(read);
  const results = compare(calendar, incoming, values);
  if (values.json) console.log(JSON.stringify(results, null, 2));
  else {
    const tidy = (s) => String(s).replace(/[\x00-\x1f\x7f-\x9f]/g, ' ');
    for (const kind of ['new', 'review', 'duplicate']) {
      const rows = results.filter((d) => d.kind === kind);
      console.log(kind.toUpperCase() + ' (' + rows.length + ')');
      for (const { row, event, reason, match } of rows) {
        console.log(
          '  #' + row + '  ' + (event.start || 'TBD') + '  ' + tidy(event.title) + '  [' + reason + ']',
        );
        if (match)
          console.log(
            '      ' +
              match.source +
              ' #' +
              match.row +
              '  ' +
              (match.event.start || 'TBD') +
              '  ' +
              tidy(match.event.title) +
              '  ' +
              tidy(match.event.location),
          );
        console.log('      ' + event.url);
      }
    }
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
