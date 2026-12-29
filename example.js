'use strict';
const sample = [
  [
    {
      title: 'Night Shift: print lab',
      start: '2027-03-26T17:00:00Z',
      place: 'Studio 2',
      link: 'https://lu.ma/print-night',
    },
    { title: 'Mini maker fair', start: '2027-03-28', link: 'https://example.org/fair' },
  ],
  [
    {
      title: 'Repair café',
      startAt: '2027-03-25T18:00:00+01:00',
      url: 'https://example.org/repair',
      location: 'North hall',
    },
    { title: 'Mini maker fair', startAt: '2027-03-29', url: 'https://example.org/fair' },
    {
      title: 'Night Shift — print lab',
      startAt: '2027-03-26T18:00:00+01:00',
      location: 'Studio 2',
      url: 'https://luma.com/print-night/?utm_source=email',
    },
    { title: 'Paper circuits', startAt: '2027-03-30', url: 'https://example.org/paper' },
    {
      title: 'Repair cafe',
      startAt: '2027-03-25T17:00:00Z',
      url: 'https://example.org/repair?ref=mail',
      location: 'North Hall',
    },
  ],
];
if (typeof module !== 'undefined') module.exports = sample;
