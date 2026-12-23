import { useState, type ReactNode } from 'react';
import { getTourPhoto } from '../data/tourPhotos';
import { bookingLink, joinWaitlist, PHONE, PHONE_TEL, type NearbyDay, type PickerQuery, type PickerRow } from '../lib/hub';

// Ryan 2026-12-23: kayak and boat sections, a status tag on every trip, "Our pick" on the trip
// we most want filled, seats left on everything, second-boat offers in an amber box, full boat
// trips as "join the waitlist for cancellations", and never a dead end (nearby days + call).
const C = { teal: '#156F8C', line: '#E0E7EA', soft: '#F7F9FA', text: '#1F2D33', muted: '#5B6B72', amber: '#FFF7E8', amberLine: '#F1D39A', grey: '#F1F3F4', greyLine: '#D6DCDF' };
const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const fmtDay = (ymd: string) => new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const btn = (bg: string, fg = 'white', border = bg) => ({
  padding: '8px 13px', background: bg, color: fg, border: `1.5px solid ${border}`, borderRadius: 8, fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' as const,
});
const input = { width: '100%', padding: '7px 9px', border: `1px solid ${C.line}`, borderRadius: 6, fontSize: 14, boxSizing: 'border-box' as const };
const seatsText = (n: number | null) => (n == null ? '' : `${n} ${n === 1 ? 'seat' : 'seats'} left`);
const statusOf = (r: PickerRow) => r.status || (r.action === 'book' ? 'open' : r.action === 'waitlist' ? 'full' : 'call');

function Tag({ r }: { r: PickerRow }) {
  const s = statusOf(r);
  const [text, bg, fg] = r.pick ? ['Our pick', C.teal, 'white']
    : s === 'going' || s === 'open' ? ['Book online', '#E3F2EC', '#1F7A55']
    : s === 'call' || s === 'add_boat' ? [s === 'add_boat' ? 'Second boat' : 'Call to book', '#FFF1D6', '#9A5B00']
    : ['Waitlist', '#ECEFF1', '#55636A'];
  return <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: bg, color: fg, marginBottom: 3 }}>{text}</span>;
}

type How = 'sms' | 'email' | '';
function ContactForm({ q, row, label, mode, onDone }: { q: PickerQuery; row: PickerRow; label: string; mode: 'waitlist' | 'callback'; onDone: (how: How) => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [how, setHow] = useState<'sms' | 'email'>('sms');
  const [ok, setOk] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const [err, setErr] = useState('');
  const waitlist = mode === 'waitlist';
  const add = statusOf(row) === 'add_boat';
  const why = waitlist ? (add ? 'waitlist for the second boat, tell them when it opens' : 'waitlist for cancellations') : add ? 'second boat for the group, call back' : 'call to book';
  const send = async () => {
    if (!name.trim() || (!phone.trim() && !email.trim())) { setErr(`Please add your name and a phone or email. Or call ${PHONE}.`); setState('error'); return; }
    if (waitlist && ok && how === 'sms' && !phone.trim()) { setErr('Add a phone number so we can text you.'); setState('error'); return; }
    if (waitlist && ok && how === 'email' && !email.trim()) { setErr('Add an email so we can email you.'); setState('error'); return; }
    setState('sending');
    const notify: How = waitlist && ok ? how : '';
    const sent = await joinWaitlist({ day: row.day, start: row.start, item_pk: row.item_pk, availability_pk: row.availability_pk, name, phone, email, website: hp,
      party: q.adults + q.kids, notify, consent: Boolean(notify),
      note: `${q.adults} adults${q.kids ? `, ${q.kids} kids` : ''}${q.private ? ', private' : ''} (${why})` }).catch(() => false);
    if (sent) onDone(notify); else { setErr(`Something went wrong. Please call ${PHONE}.`); setState('error'); }
  };
  const pill = (v: 'sms' | 'email', text: string) => (
    <button type="button" aria-pressed={how === v} onClick={() => setHow(v)}
      style={{ flex: 1, padding: '7px 6px', fontSize: 13, fontWeight: 700, borderRadius: 8, cursor: 'pointer', border: `1px solid ${how === v ? C.teal : C.line}`, background: how === v ? '#EEF6F8' : 'white', color: how === v ? C.teal : C.muted }}>{text}</button>
  );
  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} style={input} />
      <input placeholder="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={input} />
      <input placeholder="Email (if no phone)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
      {waitlist && (
        <div style={{ background: '#F6FAFB', border: `1px solid ${C.line}`, borderRadius: 8, padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: C.text }}>{add ? 'When it opens, how should we tell you?' : 'If a seat opens, how should we tell you?'}</div>
          <div style={{ display: 'flex', gap: 6 }}>{pill('sms', 'Text me')}{pill('email', 'Email me')}</div>
          <label style={{ display: 'flex', gap: 6, alignItems: 'flex-start', fontSize: 11.5, color: '#36505A', lineHeight: 1.35, cursor: 'pointer' }}>
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} style={{ marginTop: 2 }} />
            <span>Yes, {how === 'sms' ? 'text' : 'email'} me a booking link if {add ? 'this trip opens online' : 'a seat opens on this trip'}. {how === 'sms' ? 'Msg & data rates may apply. Reply STOP to opt out.' : 'Only about this trip.'}</span>
          </label>
        </div>
      )}
      {state === 'error' && <div style={{ fontSize: 12, color: '#B91C1C' }}>{err}</div>}
      <button type="button" onClick={send} disabled={state === 'sending'} style={btn(C.teal)}>{state === 'sending' ? 'Sending…' : label}</button>
    </div>
  );
}

function TripRow({ q, row, first }: { q: PickerQuery; row: PickerRow; first: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const photo = getTourPhoto(row.tour);
  const isFull = statusOf(row) === 'full';
  const isAdd = statusOf(row) === 'add_boat';
  const isCall = row.action !== 'book';
  const [form, setForm] = useState<false | 'waitlist' | 'callback'>(false);
  const [sent, setSent] = useState<string | false>(false);
  const book = async () => {
    // Open the tab now (inside the tap) so phones don't block it, then point it at FareHarbor.
    const w = window.open('', '_blank');
    setBusy(true); setMsg(null);
    try {
      const r = await bookingLink(q, row);
      if (r.ok && r.url) { if (w) w.location.href = r.url; else window.location.href = r.url; }
      else { if (w) w.close(); setMsg(r.reason === 'no_longer_fits' ? 'That time just filled up. Call us and we will find you a spot.' : `Please call ${PHONE} to book this one for your group.`); }
    } catch { if (w) w.close(); setMsg(`Could not reach FareHarbor. Please call ${PHONE}.`); }
    setBusy(false);
  };
  return (
    <div style={{ padding: first ? 0 : '8px 0 0', marginTop: first ? 0 : 8, borderTop: first ? 'none' : `1px solid ${C.line}` }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {photo && <img src={photo} alt="" loading="lazy" style={{ width: 46, height: 46, objectFit: 'cover', borderRadius: 8, flex: 'none' }} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Tag r={row} />
          <div style={{ fontWeight: 700, fontSize: 14, color: C.text, lineHeight: 1.2 }}>{row.tour}</div>
          {isAdd ? <div style={{ fontSize: 12.5, marginTop: 3, fontWeight: 700, color: '#92400E' }}>Not open online yet</div>
            : isFull ? <div style={{ fontSize: 12.5, marginTop: 3, fontWeight: 700, color: C.muted }}>{row.seats_left ? `${seatsText(row.seats_left)} (not enough for your group)` : 'Sold out'}</div>
            : row.seats_left != null && <div style={{ fontSize: 12.5, marginTop: 3, fontWeight: 700, color: row.seats_left <= 3 ? '#B45309' : C.muted }}>{seatsText(row.seats_left)}</div>}
        </div>
        {isAdd ? <a href={PHONE_TEL} style={{ ...btn(C.teal), textDecoration: 'none' }}>Call</a>
          : isFull ? (!sent && <button type="button" onClick={() => setForm(form ? false : 'waitlist')} style={{ ...btn('white', '#55636A', '#9AA8AE'), padding: '6px 10px' }}>Join waitlist</button>)
          : isCall ? <a href={PHONE_TEL} style={{ ...btn(C.teal), textDecoration: 'none' }}>Call</a>
          : <button type="button" onClick={book} disabled={busy} style={btn(C.teal)}>{busy ? '…' : 'Book'}</button>}
      </div>
      {isAdd && !sent && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button type="button" onClick={() => setForm(form === 'waitlist' ? false : 'waitlist')} aria-pressed={form === 'waitlist'} style={{ ...btn('white', '#92400E', '#F59E0B'), padding: '6px 4px', flex: 1, minWidth: 0, fontSize: 12.5 }}>Notify me when open</button>
          <button type="button" onClick={() => setForm(form === 'callback' ? false : 'callback')} aria-pressed={form === 'callback'} style={{ ...btn('white', '#55636A', '#9AA8AE'), padding: '6px 4px', flex: 1, minWidth: 0, fontSize: 12.5 }}>Call me back</button>
        </div>
      )}
      {sent && <div style={{ fontSize: 12, color: C.teal, marginTop: 6, fontWeight: 700 }}>{sent === 'callback' ? "Got it. We'll call you back (8 AM to 6 PM)."
        : isAdd ? (sent === 'sms' ? "You're on the list. We'll text you a booking link when it opens online." : sent === 'email' ? "You're on the list. We'll email you a booking link when it opens online." : "You're on the list. We'll let you know when it opens.")
        : sent === 'sms' ? "You're on the waitlist. We'll text you a booking link if a seat opens." : sent === 'email' ? "You're on the waitlist. We'll email you a booking link if a seat opens." : "You're on the waitlist. We'll let you know if seats open up."}</div>}
      {form && !sent && <ContactForm q={q} row={row} mode={form} label={form === 'callback' ? 'Call me back' : 'Join waitlist'} onDone={(how) => setSent(form === 'callback' ? 'callback' : how || 'yes')} />}
      {!isFull && !isAdd && row.note && <div style={{ fontSize: 12.5, color: '#36505A', background: '#EEF6F8', borderRadius: 8, padding: '7px 9px', marginTop: 8, lineHeight: 1.4 }}>{row.note}</div>}
      {msg && <div style={{ fontSize: 12, color: '#B45309', marginTop: 6 }}>{msg}</div>}
    </div>
  );
}

// One card per launch time; every trip leaving at that time is listed inside it.
function TimeGroup({ q, rows }: { q: PickerQuery; rows: PickerRow[] }) {
  const pick = rows.some((r) => r.pick);
  const allFull = rows.every((r) => statusOf(r) === 'full');
  const allAdd = !allFull && rows.every((r) => ['full', 'add_boat'].includes(statusOf(r)));
  const [t, ap] = fmtTime(rows[0].start).split(' ');
  return (
    <div style={{ display: 'flex', gap: 10, background: allFull ? C.grey : allAdd ? C.amber : 'white', border: pick ? `2px solid ${C.teal}` : allFull ? `1px dashed ${C.greyLine}` : allAdd ? `1px solid ${C.amberLine}` : `1px solid ${C.line}`, borderRadius: 12, padding: 10, margin: '0 0 8px', boxShadow: pick ? '0 2px 8px rgba(21,111,140,.15)' : 'none' }}>
      <div style={{ flex: 'none', width: 62, alignSelf: 'flex-start', textAlign: 'center', background: '#EEF6F8', borderRadius: 8, padding: '6px 2px' }}>
        <div style={{ fontSize: 17, fontWeight: 800, color: C.teal, lineHeight: 1 }}>{t}</div>
        <div style={{ fontSize: 11, fontWeight: 700, color: C.teal, marginTop: 2 }}>{ap}</div>
        <div style={{ fontSize: 10.5, color: C.muted, marginTop: 3 }}>{fmtDay(rows[0].day).replace(',', '')}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {rows.map((r, i) => <TripRow key={`${r.availability_pk}`} q={q} row={r} first={i === 0} />)}
      </div>
    </div>
  );
}

// Compact line inside the amber (second boat) or grey (full, waitlist) box.
function BoxLine({ q, row, kind }: { q: PickerQuery; row: PickerRow; kind: 'add' | 'full' }) {
  const [form, setForm] = useState(false);
  const [sent, setSent] = useState<string | false>(false);
  return (
    <div style={{ padding: '8px 0', borderTop: '1px solid rgba(0,0,0,.07)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, color: C.text, lineHeight: 1.3 }}><b style={{ fontSize: 15, color: C.teal }}>{fmtTime(row.start)}</b> <span style={{ color: C.muted, fontSize: 12 }}>{fmtDay(row.day)}</span><br />{row.tour.replace(/ (Eco-)?Cruise$| Excursion$/, '')}{row.seats_left != null && kind === 'full' ? <span style={{ color: C.muted, fontSize: 12 }}> · {row.seats_left ? seatsText(row.seats_left) : 'sold out'}</span> : null}</span>
        {kind === 'add'
          ? <a href={PHONE_TEL} style={{ ...btn('white', C.teal, C.teal), textDecoration: 'none', padding: '6px 10px' }}>Call to book</a>
          : !sent && <button type="button" onClick={() => setForm(!form)} style={{ ...btn('white', '#55636A', '#9AA8AE'), padding: '6px 10px' }}>Join waitlist</button>}
      </div>
      {kind === 'add' && !sent && <button type="button" onClick={() => setForm(!form)} style={{ background: 'none', border: 'none', color: C.teal, fontSize: 12, textDecoration: 'underline', cursor: 'pointer', padding: '4px 0 0', float: 'right' }}>or have us call you</button>}
      <div style={{ clear: 'both' }} />
      {sent && <div style={{ fontSize: 12, color: C.teal, marginTop: 4, fontWeight: 700 }}>{kind === 'full' ? (sent === 'sms' ? "You're on the waitlist. We'll text you a booking link if a seat opens." : sent === 'email' ? "You're on the waitlist. We'll email you a booking link if a seat opens." : "You're on the waitlist. We'll let you know if seats open up.") : "Got it. We'll call you back (8 AM to 6 PM)."}</div>}
      {form && !sent && <ContactForm q={q} row={row} mode={kind === 'full' ? 'waitlist' : 'callback'} label={kind === 'full' ? 'Join waitlist' : 'Call me back'} onDone={(how) => setSent(how || 'yes')} />}
    </div>
  );
}

const Box = ({ tone, title, sub, children }: { tone: 'amber' | 'grey'; title: string; sub: string; children: ReactNode }) => (
  <div style={{ borderRadius: 12, padding: '10px 12px', margin: '2px 0 8px', background: tone === 'amber' ? C.amber : C.grey, border: `1px solid ${tone === 'amber' ? C.amberLine : C.greyLine}` }}>
    <div style={{ fontWeight: 700, fontSize: 13.5, color: C.text }}>{title}</div>
    <div style={{ fontSize: 12.5, color: C.muted, margin: '3px 0 4px', lineHeight: 1.35 }}>{sub}</div>
    {children}
  </div>
);

const RANK: Record<string, number> = { going: 0, open: 0, call: 1, add_boat: 2, full: 3 };
const byTime = (x: PickerRow, y: PickerRow) => x.day.localeCompare(y.day) || x.start.localeCompare(y.start) || (RANK[statusOf(x)] ?? 1) - (RANK[statusOf(y)] ?? 1) || (x.pick ? -1 : y.pick ? 1 : 0);

function Section({ q, kind, rows, showFull }: { q: PickerQuery; kind: 'kayak' | 'boat'; rows: PickerRow[]; showFull: boolean }) {
  // Sold-out trips sit in time order among the others (grey), so they are easy to find.
  // Everything in time order: bookable, call, second boat (amber) and, if shown, sold out (grey).
  const cards = rows.filter((r) => ['going', 'open', 'call', 'add_boat'].includes(statusOf(r)) || (showFull && statusOf(r) === 'full')).sort(byTime);
  if (!cards.length) return null;
  const groups: PickerRow[][] = [];
  for (const r of cards) {
    const g = groups[groups.length - 1];
    if (g && g[0].day === r.day && g[0].start === r.start) g.push(r); else groups.push([r]);
  }
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', margin: '12px 0 6px' }}>
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: C.teal }}>{kind === 'kayak' ? '🛶 Kayak tours' : '⛴ Boat tours'}</span>
        <span style={{ fontSize: 11.5, color: C.muted }}>{kind === 'kayak' ? 'guided paddle, about 2.5 hrs' : 'covered boat, up to 6 guests'}</span>
      </div>
      {groups.map((g) => <TimeGroup key={`${g[0].day}${g[0].start}`} q={q} rows={g} />)}
    </div>
  );
}

export function PickerResults({ q, rows, nearby = [], onDay, onBack }: { q: PickerQuery; rows: PickerRow[]; nearby?: NearbyDay[]; onDay?: (day: string) => void; onBack?: () => void }) {
  const party = `${q.adults} ${q.adults === 1 ? 'adult' : 'adults'}${q.kids ? `, ${q.kids} ${q.kids === 1 ? 'child' : 'children'}` : ''}`;
  const when = q.from === q.to ? fmtDay(q.from) : `${fmtDay(q.from)} to ${fmtDay(q.to)}`;
  const kinds = q.type === 'both' ? 'Kayak + Boat' : q.type === 'kayak' ? 'Kayak' : 'Boat';
  const bookable = rows.some((r) => r.action === 'book');
  const fullCount = rows.filter((r) => statusOf(r) === 'full').length;
  const [showFull, setShowFull] = useState(!bookable);
  const days = [...new Set(rows.map((r) => r.day))].sort();
  // Kayak / boat switch so nobody has to scroll past one to find the other.
  const [only, setOnly] = useState<'all' | 'kayak' | 'boat'>('all');
  const nOf = (k: string) => rows.filter((r) => r.kind === k && (showFull || statusOf(r) !== 'full')).length;
  const both = nOf('kayak') > 0 && nOf('boat') > 0;
  const tab = (v: 'all' | 'kayak' | 'boat', text: string) => (
    <button type="button" aria-pressed={only === v} onClick={() => setOnly(v)}
      style={{ flex: 1, padding: '8px 4px', fontSize: 13, fontWeight: 700, borderRadius: 8, cursor: 'pointer', border: `1px solid ${only === v ? C.teal : C.line}`, background: only === v ? C.teal : 'white', color: only === v ? 'white' : C.teal }}>{text}</button>
  );
  return (
    <div style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 12, padding: '10px 12px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {onBack && <button type="button" onClick={onBack} aria-label="Back" style={{ background: 'white', border: `1px solid ${C.line}`, borderRadius: 8, padding: '4px 10px', fontSize: 13, fontWeight: 700, color: C.teal, cursor: 'pointer', flex: 'none' }}>‹ Back</button>}
        <div style={{ fontSize: 13, color: C.muted }}>{when} · {party} · {kinds}{q.private ? ' · private' : ''}</div>
      </div>
      {!bookable && (
        <Box tone="grey" title={q.from === q.to ? `${fmtDay(q.from)} is full online` : 'Nothing open online for those dates'}
          sub={nearby.length ? 'These nearby days still have room:' : 'Try other dates, or call us. We can often make room.'}>
          {nearby.map((d) => (
            <button key={d.day} type="button" onClick={() => onDay && onDay(d.day)}
              style={{ display: 'block', width: '100%', textAlign: 'left', background: 'white', border: '1px dashed #9CC2D0', borderRadius: 10, padding: '9px 12px', fontSize: 13, margin: '6px 0 0', cursor: 'pointer', color: C.text }}>
              <b>{fmtDay(d.day)}</b> · {[d.kayak ? `${d.kayak} kayak` : '', d.boat ? `${d.boat} boat` : ''].filter(Boolean).join(', ')} {d.kayak + d.boat === 1 ? 'trip' : 'trips'} open <span style={{ color: C.teal, fontWeight: 700 }}>Show ›</span>
            </button>
          ))}
        </Box>
      )}
      {fullCount > 0 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.text, margin: '10px 0 0', cursor: 'pointer' }}>
          <input type="checkbox" checked={showFull} onChange={(e) => setShowFull(e.target.checked)} />
          Show sold-out trips ({fullCount}) to join the waitlist
        </label>
      )}
      {both && (
        <div style={{ display: 'flex', gap: 6, margin: '10px 0 0', position: 'sticky', top: 0, zIndex: 2, background: C.soft, padding: '4px 0' }}>
          {tab('all', 'All')}{tab('kayak', `🛶 Kayak (${nOf('kayak')})`)}{tab('boat', `⛴ Boat (${nOf('boat')})`)}
        </div>
      )}
      {days.map((day) => {
        const dayRows = rows.filter((r) => r.day === day && (only === 'all' || r.kind === only));
        const shown = dayRows.some((r) => statusOf(r) !== 'full' || showFull);
        if (!shown) return null;
        return (
          <div key={day}>
            {days.length > 1 && (
              <div style={{ margin: '16px -12px 0', padding: '7px 12px', background: C.teal, color: 'white', fontWeight: 800, fontSize: 14, letterSpacing: '.02em' }}>
                {new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
            )}
            <Section q={q} kind="kayak" rows={dayRows.filter((r) => r.kind === 'kayak')} showFull={showFull} />
            <Section q={q} kind="boat" rows={dayRows.filter((r) => r.kind === 'boat')} showFull={showFull} />
          </div>
        );
      })}
      <div style={{ fontSize: 12.5, color: C.muted, textAlign: 'center', marginTop: 10, lineHeight: 1.4 }}>
        Bigger group, or a different time? Call <a href={PHONE_TEL} style={{ color: C.teal, fontWeight: 700 }}>{PHONE}</a>.<br />We can often make room by phone.
      </div>
    </div>
  );
}
