// The date the page goes by: the visitor's own, or to preview another, ?date=2026-12-25 (noon, going on from there), or with a time,
// ?date=2026-12-21T15:00.
const asked = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('date');
const from = asked ? new Date(asked.includes('T') ? asked : `${asked}T12:00`).getTime() : NaN;
const off = Number.isNaN(from) ? 0 : from - Date.now();

/** Now, as the page has it. */
export const today = () => new Date(Date.now() + off);
