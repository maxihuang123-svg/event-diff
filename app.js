'use strict';
const byId = (id) => document.getElementById(id);
let report = [],
  filter = 'all',
  zone = 'Europe/Berlin';
const labels = { new: 'New', review: 'Review', duplicate: 'Duplicate' };
const dateOptions = { day: 'numeric', month: 'short', year: 'numeric' };
const dates = new Intl.DateTimeFormat('en-GB', { ...dateOptions, timeZone: 'UTC' });
let times;
function pretty(value) {
  if (!value) return 'Date pending';
  return (value.length === 10 ? dates : times).format(new Date(value));
}
function el(tag, content, cls) {
  const node = document.createElement(tag);
  node.textContent = content;
  if (cls) node.className = cls;
  return node;
}
function source(label, event, row) {
  const box = el('div', '', 'original');
  box.append(
    el('strong', label + ' #' + row),
    el('p', event.title),
    el('p', [pretty(event.start), event.location, event.status].filter(Boolean).join(' · ')),
  );
  const link = el('a', event.url + ' ↗');
  link.href = event.url;
  link.target = '_blank';
  link.rel = 'noreferrer noopener';
  box.append(link);
  return box;
}
function render() {
  for (const b of document.querySelectorAll('[data-filter]')) {
    const f = b.dataset.filter;
    b.setAttribute('aria-pressed', String(filter === f));
    b.querySelector('span').textContent = report.filter((r) => f === 'all' || r.kind === f).length;
  }
  const list = byId('rows');
  list.replaceChildren();
  const selected = report.filter((r) => filter === 'all' || r.kind === filter);
  byId('result').textContent = selected.length + ' listings shown';
  if (!selected.length) list.append(el('p', 'No listings in this group.', 'empty'));
  for (const r of selected) {
    const { event, kind, reason, match } = r;
    const details = el('details', ''),
      summary = el('summary', '');
    const title = el('div', '', 'name');
    title.append(el('strong', event.title), el('span', pretty(event.start)));
    const flag = el('span', labels[kind], 'tag ' + kind);
    const desc = el('span', reason, 'reason');
    if (match && match.event.start !== event.start && kind === 'review')
      desc.append(el('small', 'Previously ' + pretty(match.event.start)));
    summary.append(flag, title, desc);
    const body = el('div', '', 'pair');
    body.append(source('Incoming', event, r.row));
    if (match)
      body.append(source(match.source === 'calendar' ? 'Calendar' : 'Incoming', match.event, match.row));
    details.append(summary, body);
    list.append(details);
  }
}
function loadLists(left, right, timeZone, names) {
  const next = compare(left, right, { zone: timeZone });
  report = next;
  zone = timeZone;
  times = new Intl.DateTimeFormat('en-GB', { ...dateOptions, timeZone: zone, hour: '2-digit', minute: '2-digit' });
  filter = 'all';
  byId('label').textContent = names ? 'Files' : 'Example';
  byId('current').textContent = (names?.[0] || 'Calendar') + ' (' + left.length + ')';
  byId('incoming').textContent = (names?.[1] || 'Incoming') + ' (' + right.length + ')';
  byId('zoneLabel').textContent = 'Local time · ' + zone;
  byId('reset').hidden = !names;
  render();
}
for (const button of document.querySelectorAll('[data-filter]'))
  button.onclick = () => {
    filter = button.dataset.filter;
    render();
  };
byId('open').onclick = () => {
  byId('error').textContent = '';
  byId('dialog').showModal();
};
document.querySelector('.close').onclick = () => byId('dialog').close();
byId('reset').onclick = () => {
  byId('form').reset();
  loadLists(...sample, 'Europe/Berlin');
};
byId('form').onsubmit = async (e) => {
  e.preventDefault();
  const files = [byId('left').files[0], byId('right').files[0]];
  try {
    const [a, b] = await Promise.all(
      files.map(async (file) => {
        if (file.size > 5 * 1024 * 1024) throw new Error('Use files up to 5 MB each.');
        try {
          return JSON.parse(await file.text());
        } catch {
          throw new Error(file.name + ' is not valid JSON.');
        }
      }),
    );
    if ([a, b].some((arr) => Array.isArray(arr) && arr.length > 3000))
      throw new Error('Use the CLI for more than 3,000 rows per file.');
    loadLists(
      a,
      b,
      byId('zone').value.trim(),
      files.map((f) => f.name),
    );
    byId('dialog').close();
  } catch (error) {
    byId('error').textContent = error.message;
  }
};
byId('export').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  link.download = 'event-diff.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
};
loadLists(...sample, 'Europe/Berlin');
