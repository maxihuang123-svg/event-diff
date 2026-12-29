# Event Diff

I curate a local events calendar. The same workshop often arrives twice, once from the organizer and once in a newsletter. Sometimes the second listing has a different date. Event Diff puts those two records side by side before I decide what to publish.

**[Try the example](https://maxihuang123-svg.github.io/event-diff/)** · [Download for offline use](https://github.com/maxihuang123-svg/event-diff/archive/refs/heads/main.zip)

[![Five incoming events with two new listings, a changed date and two duplicates](docs/preview.png)](https://maxihuang123-svg.github.io/event-diff/)

## Try it

Select **Review** and open **Mini maker fair**. The calendar says March 28. The incoming listing says March 29. Both point to the same URL. The organizer might have moved the date or added a second session.

Choose **Compare my files** to load two JSON arrays. The first is your calendar, the second is the incoming batch. Matching runs in the browser. The page never writes to the original files or sends them to a server. Selecting a source link opens the external site. **Export JSON** saves the full comparison, including the original row numbers, titles and normalized URLs. Keep that file private if your inputs include private links.

For offline use, extract the ZIP and open `index.html`. The browser accepts up to 3,000 rows and 5 MB per file.

## Input format

```json
[
  {
    "title": "Night Shift: print lab",
    "start": "2027-03-26T17:00:00Z",
    "place": "Studio 2",
    "link": "https://example.org/print"
  }
]
```

- Supply a title and an HTTP or HTTPS link. The aliases `url`, `startAt` and `location` work too.
- Use a day like `2027-03-26`, or a timestamp including its UTC offset. Missing dates go to review. Invalid timestamps stop the comparison and identify the row.
- Optional fields include `alternateLinks` (an array of URLs) and `status` (`cancelled` or `postponed`).
- The comparison ignores end times, prices, capacity and descriptions. It does not infer cancellations from missing listings.

## How matching works

| Result | Reason |
| --- | --- |
| New | No matching link or same-day title so far |
| Review | A shared link has a changed time, name or venue, the date is missing, the status needs checking, or a similar title appears on the same local day |
| Duplicate | A link, normalized title, time and venue agree with a scheduled event on the calendar or earlier in this batch |

Links are compared after sorting parameters, removing common tracking tags, and treating `lu.ma` and `luma.com` as aliases. Matching ignores capitalization, accents and punctuation. A trailing event year can trigger a review across different links. The strongest match is shown. Repeated series can share a URL, so review uncertain pairs before making changes.

## Command line

Node.js 20 or newer. No packages to install.

```sh
node cli.cjs --demo
node cli.cjs calendar.json incoming.json --zone Europe/Berlin --from 2027-03-01
node cli.cjs calendar.json incoming.json --json > report.json
node --test
```

The default time zone is Europe/Berlin. The optional starting date filters incoming rows only. Undated rows stay visible. The same comparison is available to other Node programs via `const { compare } = require('./event-diff.js')`. See [the example inputs](example.js) and [the matching tests](test/compare.test.cjs).

[MIT license](LICENSE)
