// Remembers when each company+role lead was first seen, so the list can say which names are new
// since last week (a posting date alone cannot: an old posting can belong to a company new to the list).
// State is data/seen.json (committed by the deploy workflow). Keys are short hashes of ats:slug|role.
import fs from 'node:fs';
import crypto from 'node:crypto';

const DAY = 86400000;
export const FORGET_AFTER_DAYS = 60; // a lead unseen this long counts as new again when it returns
export const NEW_WINDOW_DAYS = 7;
const days = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
export const hashKey = (k) => crypto.createHash('sha1').update(k).digest('hex').slice(0, 12);

export function loadSeen(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

// Annotates leads in place with first_seen (YYYY-MM-DD) and is_new (boolean); returns the next state.
export function applySeen(leads, state, today) {
  const fresh = !state || !state.baseline;
  const prev = fresh ? {} : state.seen || {};
  const baseline = fresh ? today : state.baseline;
  // Boards we did not cover last time are baselined per board: a newly added job board (monthly
  // discovery) is new coverage, not a company that just started hiring.
  const knownBoards = new Set(fresh ? [] : state.boards || []);
  const boards = new Set();
  const seen = {};
  for (const [h, v] of Object.entries(prev)) if (days(v[1], today) <= FORGET_AFTER_DAYS) seen[h] = v;
  for (const l of leads) {
    const h = hashKey(l.key);
    const b = hashKey(l.key.split('|')[0]);
    boards.add(b);
    const cur = seen[h];
    const newBoard = !knownBoards.has(b);
    const first = cur ? cur[0] : today;
    // leads first seen on a board's first covered run keep a third element 1 (baseline, never "new")
    const boardBaseline = cur ? cur[2] === 1 : newBoard;
    seen[h] = boardBaseline ? [first, today, 1] : [first, today];
    l.first_seen = first;
    l.is_new = !boardBaseline && first > baseline && days(first, today) < NEW_WINDOW_DAYS;
  }
  for (const b of knownBoards) boards.add(b); // keep boards that skipped one run (timeouts)
  return { baseline, updated: today, boards: [...boards].sort(), note: 'first_seen/last_seen per company+role lead; keys are hashes. Written by scripts/build.mjs.', seen };
}

export function saveSeen(file, state) {
  fs.mkdirSync(file.replace(/\/[^/]*$/, '') || '.', { recursive: true });
  const keys = Object.keys(state.seen).sort();
  const body = keys.map((k) => `${JSON.stringify(k)}:${JSON.stringify(state.seen[k])}`).join(',\n');
  fs.writeFileSync(file, `{"baseline":${JSON.stringify(state.baseline)},"updated":${JSON.stringify(state.updated)},"boards":${JSON.stringify(state.boards)},"note":${JSON.stringify(state.note)},"seen":{\n${body}\n}}\n`);
}
