'use strict';
function safeUrl(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}
function canonicalUrl(value) {
  const valid = safeUrl(value);
  if (!valid) return null;
  const url = new URL(valid);
  // Hash routes can identify individual events on the same calendar.
  for (const key of [...url.searchParams.keys()])
    if (/^(utm_|ref$|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  if (url.hostname === 'lu.ma') url.hostname = 'luma.com';
  url.pathname = url.pathname.replace(/\/$/, '') || '/';
  url.searchParams.sort();
  return url.href;
}

const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss');
function key(text) {
  return normalizeText(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function startTime(input) {
  if (input == null || input === '') return null;
  const match =
    /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/.exec(
      input,
    );
  const day = match && new Date(match[1] + 'T00:00:00Z');
  if (!day || !Number.isFinite(+day) || day.toISOString().slice(0, 10) !== match[1]) return false;
  if (input.length === 10) return input;
  const stamp = new Date(input);
  return Number.isFinite(+stamp) ? stamp.toISOString() : false;
}

function readEvent(row, i, calendar, formatter) {
  const title = typeof row?.title === 'string' ? row.title.trim() : '';
  const link = row?.url ?? row?.link;
  const url = typeof link === 'string' ? canonicalUrl(link) : null;
  const start = row?.startAt ?? row?.start;
  const time = typeof start === 'string' || start == null ? startTime(start) : false;
  const location = String(row?.place ?? row?.location ?? '').trim();
  const status = ['cancelled', 'postponed'].includes(row?.status) ? row.status : 'scheduled';
  const issue = !title
    ? 'Missing title'
    : !url
      ? 'Missing or invalid event URL'
      : time === false
        ? 'Use a valid date or timestamp with an offset'
        : null;
  const item = { title, url, start: start ?? null, location, status };
  const source = calendar ? 'calendar' : 'incoming';
  if (issue) throw new Error(source + ' row ' + (i + 1) + ': ' + issue);
  const day = time && (time.length === 10 ? time : formatter.format(new Date(time)));
  const aliases = Array.isArray(row.alternateLinks)
    ? row.alternateLinks
        .filter((a) => typeof a === 'string')
        .map(canonicalUrl)
        .filter(Boolean)
    : [];
  return { item, source, row: i + 1, links: new Set([url, ...aliases]), day, time, name: key(title) };
}

function compare(calendar, incoming, { zone = 'Europe/Berlin', from } = {}) {
  if (!Array.isArray(calendar) || !Array.isArray(incoming))
    throw new Error('Both inputs must be JSON arrays');
  if (from != null && (typeof from !== 'string' || from.length !== 10 || !startTime(from)))
    throw new Error('Use YYYY-MM-DD for the starting day');
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  // Only an overlapping URL or the same local day can produce a match.
  const index = new Map();
  function keys(event) {
    return event.day ? [...event.links, event.day] : [...event.links];
  }
  function remember(event) {
    for (const id of keys(event)) {
      if (!index.has(id)) index.set(id, []);
      index.get(id).push(event);
    }
  }
  calendar.forEach((row, i) => remember(readEvent(row, i, true, formatter)));
  const results = [];
  for (const [i, raw] of incoming.entries()) {
    const current = readEvent(raw, i, false, formatter);
    if (from && current.day && current.day < from) continue;
    // Prefer a specific occurrence over another meeting on a shared series URL.
    let best = null,
      score = 0,
      sameUrl = false;
    const candidates = new Set(keys(current).flatMap((id) => index.get(id) || []));
    for (const other of candidates) {
      const linked = [...current.links].some((u) => other.links.has(u));
      const sameName = !!current.name && current.name === other.name;
      const sameDay = !!current.day && current.day === other.day;
      const sameTime = sameDay && current.time === other.time;
      const nearName =
        sameDay &&
        !!current.name &&
        !!other.name &&
        (current.name === other.name + ' ' + current.day.slice(0, 4) ||
          other.name === current.name + ' ' + current.day.slice(0, 4));
      const rank = linked
        ? 4 + Number(sameDay) + Number(sameTime) + Number(sameName) * 0.5
        : (sameName || nearName) && sameDay
          ? 1 + Number(sameTime)
          : 0;
      if (rank > score) {
        best = other;
        score = rank;
        sameUrl = linked;
      }
    }
    const a = current.item,
      b = best?.item;
    let kind = 'new',
      reason = 'No matching listing';
    if (!current.time) {
      kind = 'review';
      reason = 'Date to be confirmed';
    } else if (a.status !== 'scheduled' || (b && b.status !== a.status)) {
      kind = 'review';
      reason = 'Check event status';
    } else if (best) {
      kind = 'review';
      if (!sameUrl) reason = 'Similar title on the same local day';
      else if (!best.time) reason = 'A date was added';
      else if (best.time !== current.time) reason = 'Time changed or recurring event';
      else if (!best.name || best.name !== current.name) reason = 'Title changed';
      else if (key(a.location) !== key(b.location)) reason = 'Check venue';
      else {
        kind = 'duplicate';
        reason = best.source === 'calendar' ? 'Already on calendar' : 'Repeated in this batch';
      }
    }
    results.push({
      kind,
      reason,
      row: current.row,
      event: a,
      match: best ? { source: best.source, row: best.row, event: b } : null,
    });
    // A repeat may refer to a review item. Preserve a direct calendar match
    // when it exists instead of silently clearing a conflicting date.
    if (!best || !sameUrl) remember(current);
  }
  return results;
}

if (typeof module !== 'undefined') module.exports = { compare, canonicalUrl };
