import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getTourPhoto } from '../data/tourPhotos';
import { bookingLink, joinWaitlist, PHONE, PHONE_TEL, type LinkAnswer, type NearbyDay, type OtherTrips, type PickerQuery, type PickerRow, type Rental } from '../lib/hub';

// Layout C (Ryan 2026-12-23): one clean time list for every search. The day strip shows only for
// date ranges and the Kayak/Boat switch only when both were picked. Tapping a trip opens a details
// box (bigger photo, time, seats, price for the party, where to meet, one button). No "Our pick".
// When nothing fits: nearby days, the other trip type if it has room, sold-out trips to join the
// waitlist, and a rental suggestion.
const C = { teal: '#156F8C', line: '#E0E7EA', soft: '#F7F9FA', text: '#1F2D33', muted: '#5B6B72', faint: '#8A989E', amber: '#FFF7E8', amberLine: '#F1D39A', orange: '#B45309' };
const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const dt = (ymd: string) => new Date(`${ymd}T12:00:00Z`);
const fmtDay = (ymd: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) => dt(ymd).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const addDays = (ymd: string, n: number) => new Date(dt(ymd).getTime() + n * 864e5).toISOString().slice(0, 10);
// Same clean type as the mockups, whatever font the chat window uses.
const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif';
const CSS = `.rtp{font-family:${FONT};-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;letter-spacing:0}
.rtp button,.rtp input,.rtp a{font-family:inherit}
.rtp-row{border-radius:8px;transition:background .12s}
.rtp-row:hover{background:#EAF4F7}.rtp-row:active{background:#DDEEF3}
.rtp-row:hover .rtp-go{color:${'#156F8C'};transform:translateX(2px)}
.rtp-go{display:inline-block;transition:transform .12s,color .12s}`;
const btn = (bg: string, fg = 'white', border = bg) => ({
  padding: '8px 14px', background: bg, color: fg, border: `1.5px solid ${border}`, borderRadius: 8, fontWeight: 700, fontSize: 13.5, cursor: 'pointer', whiteSpace: 'nowrap' as const, textDecoration: 'none', display: 'inline-block', textAlign: 'center' as const,
});
const input = { width: '100%', padding: '9px 10px', border: `1px solid ${C.line}`, borderRadius: 8, fontSize: 14, boxSizing: 'border-box' as const };
const statusOf = (r: PickerRow) => r.status || (r.action === 'book' ? 'open' : r.action === 'waitlist' ? 'full' : 'call');
const shortName = (t: string) => t.replace(/ Kayak Tour$| (Eco-)?Cruise$| Excursion$/, '').replace(/ and /, ' & ');
const partyText = (q: PickerQuery) => `${q.adults} ${q.adults === 1 ? 'adult' : 'adults'}${q.kids ? `, ${q.kids} ${q.kids === 1 ? 'child' : 'children'}` : ''}`;
const priceLine = (r: PickerRow) => (r.price ? (r.kind === 'kayak' && r.price_child ? `$${r.price} / $${r.price_child} child` : `$${r.price}`) : '');
const total = (q: PickerQuery, r: PickerRow) => {
  if (!r.price) return null;
  if (r.kind === 'boat' && q.private) return null; // private rates are quoted at checkout
  return q.adults * r.price + q.kids * (r.price_child ?? r.price);
};

// Tour pages on the website. "Learn more" opens in a new tab so the chat keeps its place.
const TOUR_PAGES: Record<number, string> = {
  51567: 'mangrove-tunnels-mudflats-kayak-tours', 122928: 'heart-of-the-rookery-bay-kayak-tour', 56571: 'sunset-bird-rookery-kayak-tour',
  181243: 'essence-of-the-estuary-eco-cruise', 181245: 'lifes-a-beach-boat-tour', 181246: 'high-points-ancient-island-excursion',
  209099: 'sunset-bird-rookery-boat-cruise', 196286: 'sunset-to-full-moon-cruise',
};
const tourPage = (pk: number) => (TOUR_PAGES[pk] ? `https://risingtidefl.com/activity/${TOUR_PAGES[pk]}/?utm_source=chat&utm_medium=picker` : '');

// Swipeable photos (FareHarbor's own tour photos, once the details load).
function Gallery({ photos }: { photos: string[] }) {
  const [i, setI] = useState(0);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  if (!photos.length) return <div style={{ width: '100%', height: 180, borderRadius: 12, background: '#DCE7EA' }} />;
  const go = (n: number) => { const k = Math.max(0, Math.min(photos.length - 1, n)); el?.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' }); };
  const arrow = (side: 'l' | 'r') => (
    <button type="button" aria-label={side === 'l' ? 'Previous photo' : 'Next photo'} onClick={() => go(i + (side === 'l' ? -1 : 1))}
      style={{ position: 'absolute', top: '50%', [side === 'l' ? 'left' : 'right']: 8, transform: 'translateY(-50%)', width: 30, height: 30, borderRadius: 30, border: 'none', background: 'rgba(255,255,255,.85)', color: C.text, fontSize: 18, lineHeight: '30px', cursor: 'pointer', padding: 0, boxShadow: '0 1px 4px rgba(0,0,0,.2)' }}>{side === 'l' ? '‹' : '›'}</button>
  );
  return (
    <div style={{ position: 'relative' }}>
      <div ref={setEl} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', borderRadius: 12, scrollbarWidth: 'none', background: '#DCE7EA' }}>
        {photos.map((u, k) => <img key={u} src={u} alt="" loading={k ? 'lazy' : 'eager'} style={{ flex: '0 0 100%', width: '100%', height: 180, objectFit: 'cover', scrollSnapAlign: 'start', display: 'block' }} />)}
      </div>
      {photos.length > 1 && <>
        {i > 0 && arrow('l')}{i < photos.length - 1 && arrow('r')}
        <div style={{ position: 'absolute', bottom: 8, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 5 }}>
          {photos.map((u, k) => <span key={u} style={{ width: 6, height: 6, borderRadius: 6, background: k === i ? 'white' : 'rgba(255,255,255,.55)', boxShadow: '0 0 2px rgba(0,0,0,.4)' }} />)}
        </div>
      </>}
    </div>
  );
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
      style={{ flex: 1, padding: '9px 6px', fontSize: 13.5, fontWeight: 700, borderRadius: 8, cursor: 'pointer', border: `1.5px solid ${how === v ? C.teal : C.line}`, background: how === v ? '#EEF6F8' : 'white', color: how === v ? C.teal : C.muted }}>{text}</button>
  );
  return (
    <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 7 }}>
      <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} style={input} />
      <input placeholder="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={input} />
      <input placeholder="Email (if no phone)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
      {waitlist && (
        <>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: C.text, marginTop: 2 }}>{add ? 'When it opens, how should we tell you?' : 'If a seat opens, how should we tell you?'}</div>
          <div style={{ display: 'flex', gap: 6 }}>{pill('sms', 'Text me')}{pill('email', 'Email me')}</div>
          <label style={{ display: 'flex', gap: 7, alignItems: 'flex-start', fontSize: 11.5, color: '#36505A', lineHeight: 1.35, cursor: 'pointer' }}>
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} style={{ marginTop: 2 }} />
            <span>Yes, {how === 'sms' ? 'text' : 'email'} me a booking link if {add ? 'this trip opens online' : 'a seat opens on this trip'}. {how === 'sms' ? 'Msg & data rates may apply. Reply STOP to opt out.' : 'Only about this trip.'}</span>
          </label>
        </>
      )}
      {state === 'error' && <div style={{ fontSize: 12, color: '#B91C1C' }}>{err}</div>}
      <button type="button" onClick={send} disabled={state === 'sending'} style={{ ...btn(C.teal), padding: '11px 14px', fontSize: 15 }}>{state === 'sending' ? 'Sending…' : label}</button>
    </div>
  );
}

const doneText = (row: PickerRow, sent: string) => {
  const add = statusOf(row) === 'add_boat';
  if (sent === 'callback') return "Got it. We'll call you back (8 AM to 6 PM).";
  const via = sent === 'sms' ? 'text you a booking link' : sent === 'email' ? 'email you a booking link' : 'let you know';
  return add ? `You're on the list. We'll ${via} when it opens online.` : `You're on the waitlist. We'll ${via} if a seat opens.`;
};

// The details box: opens on any row tap. Re-checks the trip live on FareHarbor, so the
// Book button is a plain link (no pop-up blocking) and the seats are current.
function Details({ q, row, onClose }: { q: PickerQuery; row: PickerRow; onClose: () => void }) {
  const s0 = statusOf(row);
  const [live, setLive] = useState<LinkAnswer | null>(null);
  const [form, setForm] = useState<false | 'waitlist' | 'callback'>(s0 === 'full' ? 'waitlist' : false);
  // A seat opened since the list loaded: offer the booking instead of the waitlist.
  const s = s0 === 'full' && live?.ok && live.url ? 'open' : s0;
  if (s !== s0 && form === 'waitlist') setForm(false);
  const [sent, setSent] = useState<string | false>(false);
  useEffect(() => {
    let on = true;
    bookingLink(q, row).then((r) => on && setLive(r)).catch(() => on && setLive({ ok: false, reason: 'fareharbor_unreachable' }));
    return () => { on = false; };
  }, [q, row]);
  const d = live?.details;
  const photo = getTourPhoto(row.tour);
  const seats = live?.seats_left ?? row.seats_left;
  const sum = total(q, row);
  const filled = (s === 'going' || s === 'open') && live && !live.ok && live.reason === 'no_longer_fits';
  const sub = row.kind === 'kayak' ? `Guided paddle${row.length ? ` · about ${row.length}` : ''}` : `Covered boat${row.length ? ` · ${row.length}` : ''} · up to 6 guests`;
  const line = (k: string, v: ReactNode, color = C.text) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '9px 0', borderTop: `1px solid ${C.line}`, fontSize: 14 }}>
      <span style={{ color: C.muted }}>{k}</span><span style={{ fontWeight: 700, color, textAlign: 'right' }}>{v}</span>
    </div>
  );
  return (
    <div role="dialog" aria-modal="true" aria-label={row.tour} onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 2147483000, background: 'rgba(20,35,40,.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ background: 'white', width: '100%', maxWidth: 460, maxHeight: '90%', overflowY: 'auto', borderRadius: '18px 18px 0 0', padding: '10px 16px 18px', boxShadow: '0 -6px 24px rgba(0,0,0,.18)', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', marginBottom: 8 }}>
          <div style={{ width: 40, height: 4, borderRadius: 4, background: '#D5DDE0' }} />
          <button type="button" onClick={onClose} aria-label="Close" style={{ position: 'absolute', right: -6, top: -6, background: 'none', border: 'none', fontSize: 22, color: C.muted, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>
        <Gallery photos={d?.photos?.length ? d.photos : photo ? [photo] : []} />
        <div style={{ fontSize: 18, fontWeight: 800, color: C.text, marginTop: 10, lineHeight: 1.2 }}>{row.tour}</div>
        <div style={{ fontSize: 13, color: C.muted, margin: '2px 0 8px' }}>{sub}{tourPage(row.item_pk) && <> · <a href={tourPage(row.item_pk)} target="_blank" rel="noopener" style={{ color: C.teal, fontWeight: 700, textDecoration: 'none' }}>Learn more ›</a></>}</div>
        {line('When', `${fmtDay(row.day)} · ${fmtTime(row.start)}`)}
        {s === 'add_boat' ? line('Seats', 'Opens when booked by phone', '#92400E')
          : line('Seats left', s === 'full' || filled ? (seats ? `${seats} (not enough for ${q.adults + q.kids})` : 'Sold out') : seats ?? '', s === 'full' || filled ? C.faint : seats != null && seats <= 3 ? C.orange : C.text)}
        {row.price ? (sum != null && s !== 'full' ? line(partyText(q), <>${sum}<span style={{ display: 'block', fontSize: 11, fontWeight: 400, color: C.muted }}>{row.kind === 'kayak' ? `$${row.price} adult · $${row.price_child ?? row.price} child` : `$${row.price} per person`}</span></>)
          : line('Price', row.kind === 'boat' && q.private ? 'Private rate at checkout' : `$${row.price} per person`)) : null}
        {line('Meet at', d ? (d.place ? (d.directions ? <a href={d.directions} target="_blank" rel="noopener noreferrer" style={{ color: C.teal }}>{d.place}</a> : d.place) : '—') : <span style={{ color: C.faint, fontWeight: 400 }}>Loading…</span>)}
        {d?.arrive && <div style={{ fontSize: 12, color: C.muted, textAlign: 'right', marginTop: -4 }}>{d.arrive}</div>}
        {s === 'add_boat' && <div style={{ background: C.amber, border: `1px solid ${C.amberLine}`, color: '#92400E', borderRadius: 10, padding: '9px 11px', fontSize: 13, lineHeight: 1.4, marginTop: 10 }}>This trip runs on our second boat, which isn't open for online booking yet. Call and we can book it for your group.</div>}
        {(s === 'going' || s === 'open' || s === 'call') && row.note && !filled && <div style={{ fontSize: 12.5, color: '#36505A', background: '#EEF6F8', borderRadius: 10, padding: '8px 10px', marginTop: 10, lineHeight: 1.4 }}>{row.note}</div>}
        {filled && <div style={{ fontSize: 13, color: C.orange, marginTop: 10 }}>That time just filled up. Join the waitlist below, or call us and we will find you a spot.</div>}

        <div style={{ marginTop: 14 }}>
          {sent ? <div style={{ fontSize: 14, color: C.teal, fontWeight: 700, textAlign: 'center', padding: '8px 0' }}>{doneText(row, sent)}</div>
            : (s === 'going' || s === 'open') && !filled ? (
              live?.ok && live.url ? <a href={live.url} target="_blank" rel="noopener" style={{ ...btn(C.teal), display: 'block', padding: '13px', fontSize: 16 }}>Book now</a>
                : live && !live.ok ? <a href={PHONE_TEL} style={{ ...btn(C.teal), display: 'block', padding: '13px', fontSize: 16 }}>Call {PHONE} to book</a>
                : <button type="button" disabled style={{ ...btn('#7FB0C1'), display: 'block', width: '100%', padding: '13px', fontSize: 16 }}>Checking seats…</button>
            ) : s === 'call' || s === 'add_boat' ? (
              <>
                <a href={PHONE_TEL} style={{ ...btn(C.teal), display: 'block', padding: '13px', fontSize: 16 }}>Call {PHONE}</a>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  {s === 'add_boat' && <button type="button" aria-pressed={form === 'waitlist'} onClick={() => setForm(form === 'waitlist' ? false : 'waitlist')} style={{ ...btn('white', C.text, C.line), flex: 1 }}>Notify me when open</button>}
                  <button type="button" aria-pressed={form === 'callback'} onClick={() => setForm(form === 'callback' ? false : 'callback')} style={{ ...btn('white', C.text, C.line), flex: 1 }}>Call me back</button>
                </div>
              </>
            ) : null}
          {!sent && (form || filled) && <ContactForm q={q} row={row} mode={form === 'callback' ? 'callback' : 'waitlist'} label={form === 'callback' ? 'Call me back' : 'Join waitlist'} onDone={(how) => setSent(form === 'callback' ? 'callback' : how || 'yes')} />}
        </div>
      </div>
    </div>
  );
}

function Row({ q, row, icon, onOpen, first }: { q: PickerQuery; row: PickerRow; icon: boolean; onOpen: () => void; first: boolean }) {
  const s = statusOf(row);
  const dim = s === 'full';
  const [t, ap] = fmtTime(row.start).split(' ');
  const party = q.adults + q.kids;
  const sub = s === 'add_boat' ? <span style={{ color: '#9A5B00', fontWeight: 700 }}>Second boat · not online yet</span>
    : s === 'full' ? <span>{row.seats_left ? `${row.seats_left} left · not enough for ${party}` : 'Sold out'}</span>
    : <span style={{ color: row.seats_left != null && row.seats_left <= 3 ? C.orange : C.muted, fontWeight: 700 }}>
        {[row.seats_left != null ? `${row.seats_left} left` : '', s === 'call' ? (row.same_day ? 'same day, call to book' : 'call to book') : '', priceLine(row)].filter(Boolean).join(' · ')}
      </span>;
  const action = s === 'going' || s === 'open' ? <span style={btn(C.teal)}>Book</span>
    : s === 'full' ? <span style={btn('white', C.faint, '#C9D2D6')}>Waitlist</span>
    : <span style={btn('white', '#9A5B00', '#F0A73A')}>Call</span>;
  return (
    <div style={{ borderTop: first ? 'none' : `1px solid ${C.line}`, padding: '3px 0' }}>
    <button type="button" onClick={onOpen} className="rtp-row" aria-label={`${row.tour}, ${fmtTime(row.start)}: details`}
      style={{ display: 'flex', alignItems: 'center', gap: 8, width: 'calc(100% + 12px)', margin: '0 -6px', background: 'none', border: 'none', padding: '8px 6px', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}>
      <div style={{ flex: 'none', width: 54, color: dim ? '#9DB9C3' : C.teal }}>
        <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1 }}>{t}</div>
        <div style={{ fontSize: 11, fontWeight: 700, marginTop: 2 }}>{ap}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14.5, color: dim ? C.faint : C.text, lineHeight: 1.25 }}>{icon ? (row.kind === 'kayak' ? '🛶 ' : '⛴ ') : ''}{shortName(row.tour)}</div>
        <div style={{ fontSize: 12.5, marginTop: 2, color: C.faint }}>{sub}</div>
      </div>
      <span className="rtp-go" aria-hidden="true" style={{ color: '#B3C0C5', fontSize: 20, fontWeight: 400, lineHeight: 1, flex: 'none', marginRight: -2 }}>›</span>
      {action}
    </button>
    </div>
  );
}

const RANK: Record<string, number> = { going: 0, open: 0, call: 1, add_boat: 2, full: 3 };
const byTime = (x: PickerRow, y: PickerRow) => x.start.localeCompare(y.start) || (RANK[statusOf(x)] ?? 1) - (RANK[statusOf(y)] ?? 1) || (x.kind === y.kind ? 0 : x.kind === 'kayak' ? -1 : 1);
const card = { background: 'white', border: `1px solid ${C.line}`, borderRadius: 12, padding: '2px 12px', margin: '10px 0 0' };
const suggest = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left' as const, background: 'white', border: `1px solid ${C.line}`, borderRadius: 10, padding: '10px 12px', fontSize: 13.5, margin: '7px 0 0', cursor: 'pointer', color: C.text, font: 'inherit' };

export function PickerResults({ q, rows, nearby = [], others = [], rental = null, onDay, onBack, onEdit }: {
  q: PickerQuery; rows: PickerRow[]; nearby?: NearbyDay[]; others?: OtherTrips[]; rental?: Rental | null;
  onDay?: (day: string, type?: PickerQuery['type']) => void; onBack?: () => void; onEdit?: () => void;
}) {
  const range = q.from !== q.to;
  const days = useMemo(() => { const out: string[] = []; for (let d = q.from; d <= q.to && out.length < 7; d = addDays(d, 1)) out.push(d); return out; }, [q.from, q.to]);
  const openOn = (d: string) => rows.some((r) => r.day === d && r.action === 'book');
  const [day, setDay] = useState(() => days.find(openOn) || days[0]);
  const bookable = rows.some((r) => r.action === 'book');
  const [showFull, setShowFull] = useState(!bookable);
  const [only, setOnly] = useState<'all' | 'kayak' | 'boat'>('all');
  const [open, setOpen] = useState<PickerRow | null>(null);
  const dayRows = rows.filter((r) => r.day === day);
  const visible = (r: PickerRow) => showFull || statusOf(r) !== 'full';
  const nOf = (k: string) => dayRows.filter((r) => r.kind === k && visible(r)).length;
  const both = q.type === 'both' && nOf('kayak') > 0 && nOf('boat') > 0;
  const list = dayRows.filter((r) => visible(r) && (!both || only === 'all' || r.kind === only)).sort(byTime);
  const fullCount = dayRows.filter((r) => statusOf(r) === 'full').length;
  const kinds = q.type === 'both' ? 'Kayak + Boat' : q.type === 'kayak' ? 'Kayak' : 'Boat';
  const when = range ? `${fmtDay(q.from, { month: 'short', day: 'numeric' })}–${fmtDay(q.to, { day: 'numeric' })}` : fmtDay(q.from);
  const tab = (v: 'all' | 'kayak' | 'boat', text: string) => (
    <button type="button" aria-pressed={only === v} onClick={() => setOnly(v)}
      style={{ flex: 1, padding: '8px 4px', fontSize: 13, fontWeight: 700, borderRadius: 8, cursor: 'pointer', border: `1px solid ${only === v ? C.teal : C.line}`, background: only === v ? C.teal : 'white', color: only === v ? 'white' : C.teal }}>{text}</button>
  );
  const dayBookable = dayRows.some((r) => r.action === 'book');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const fullTitle = (d: string) => (d === today && !rows.some((r) => r.day === d) ? "No more trips today" : `${fmtDay(d)} is full online`);
  return (
    <div className="rtp" style={{ background: C.soft, border: `1px solid ${C.line}`, borderRadius: 14, padding: '10px 12px 12px' }}>
      <style>{CSS}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {onBack && <button type="button" onClick={onBack} aria-label="Back" style={{ background: 'white', border: `1px solid ${C.line}`, borderRadius: 8, padding: '5px 10px', fontSize: 13, fontWeight: 700, color: C.teal, cursor: 'pointer', flex: 'none' }}>‹ Back</button>}
        <div style={{ flex: 1, fontSize: 13, color: C.muted, lineHeight: 1.3 }}>{when} · {partyText(q)} · {kinds}{q.private ? ' · private' : ''}</div>
        {onEdit && <button type="button" onClick={onEdit} style={{ background: 'none', border: 'none', color: C.teal, fontWeight: 700, fontSize: 13, textDecoration: 'underline', cursor: 'pointer', flex: 'none', padding: 0 }}>Edit search</button>}
      </div>

      {range && (
        <div style={{ display: 'flex', gap: 6, margin: '10px 0 0', overflowX: 'auto' }}>
          {days.map((d) => {
            const sel = d === day, has = openOn(d);
            return (
              <button key={d} type="button" aria-pressed={sel} onClick={() => setDay(d)}
                style={{ flex: '1 0 52px', padding: '6px 2px 5px', borderRadius: 10, cursor: 'pointer', border: `1px solid ${sel ? C.teal : C.line}`, background: sel ? C.teal : 'white', color: sel ? 'white' : C.text, textAlign: 'center' }}>
                <div style={{ fontSize: 11, opacity: .85 }}>{fmtDay(d, { weekday: 'short' })}</div>
                <div style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.1 }}>{fmtDay(d, { day: 'numeric' })}</div>
                <div style={{ height: 6, display: 'flex', justifyContent: 'center', marginTop: 2 }}>{has && <span style={{ width: 6, height: 6, borderRadius: 6, background: sel ? 'white' : '#2E9D6B' }} />}</div>
              </button>
            );
          })}
        </div>
      )}

      {both && <div style={{ display: 'flex', gap: 6, margin: '10px 0 0' }}>{tab('all', 'All')}{tab('kayak', `🛶 Kayak (${nOf('kayak')})`)}{tab('boat', `⛴ Boat (${nOf('boat')})`)}</div>}

      {!dayBookable && (
        <div style={{ ...card, padding: '10px 12px 12px' }}>
          <div style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{range ? fullTitle(day) : !bookable ? fullTitle(q.from) : 'Nothing open online'}</div>
          {others.filter((o) => !range || o.day === day).map((o) => (
            <button key={o.kind + o.day} type="button" onClick={() => onDay && onDay(o.day, o.kind)} style={{ ...suggest, borderColor: '#9CC2D0', background: '#F2F9FB' }}>
              <span>{o.kind === 'kayak' ? '🛶 Kayak tours' : '⛴ Boat tours'} have room {o.day === q.from && !range ? 'that day' : `on ${fmtDay(o.day)}`}: <b>{o.trips} {o.trips === 1 ? 'trip' : 'trips'}</b>, up to {o.seats} {o.seats === 1 ? 'seat' : 'seats'}</span>
              <span style={{ color: C.teal, fontWeight: 700, flex: 'none' }}>See them ›</span>
            </button>
          ))}
          {!range && nearby.length > 0 && <div style={{ fontSize: 12.5, color: C.muted, margin: '8px 0 0' }}>These nearby days have room:</div>}
          {!range && nearby.map((d) => (
            <button key={d.day} type="button" onClick={() => onDay && onDay(d.day)} style={suggest}>
              <span><b>{fmtDay(d.day)}</b> · {[d.kayak ? `${d.kayak} kayak` : '', d.boat ? `${d.boat} boat` : ''].filter(Boolean).join(', ')} {d.kayak + d.boat === 1 ? 'trip' : 'trips'}</span>
              <span style={{ color: C.teal, fontWeight: 700, flex: 'none' }}>Show ›</span>
            </button>
          ))}
          {range && days.some(openOn) && <div style={{ fontSize: 12.5, color: C.muted, marginTop: 6 }}>Days with a green dot above still have room.</div>}
          {!others.length && !nearby.length && !days.some(openOn) && <div style={{ fontSize: 12.5, color: C.muted, marginTop: 4 }}>Try other dates, or call us. We can often make room.</div>}
        </div>
      )}

      {fullCount > 0 && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: C.text, margin: '10px 0 0', cursor: 'pointer' }}>
          <input type="checkbox" checked={showFull} onChange={(e) => setShowFull(e.target.checked)} />
          Show sold-out trips ({fullCount}) to join the waitlist
        </label>
      )}

      {list.length > 0 && (
        <div style={card}>
          <div style={{ fontSize: 11.5, color: C.faint, padding: '7px 0 1px' }}>Tap a trip for photos, total price and where to meet</div>
          {list.map((r, i) => <Row key={r.availability_pk} q={q} row={r} icon={q.type === 'both' && only === 'all'} first={i === 0} onOpen={() => setOpen(r)} />)}
        </div>
      )}

      {!dayBookable && rental && (
        <a href={rental.url} target="_blank" rel="noopener" style={{ ...card, display: 'flex', gap: 10, alignItems: 'center', padding: '10px 12px', textDecoration: 'none', color: C.text }}>
          <span style={{ fontSize: 24 }}>🛶</span>
          <span style={{ flex: 1 }}><b style={{ display: 'block', fontSize: 14 }}>{rental.title}</b><span style={{ fontSize: 12.5, color: C.muted }}>{rental.text}</span></span>
          <span style={{ color: C.teal, fontWeight: 700, fontSize: 13, flex: 'none' }}>Rentals ›</span>
        </a>
      )}

      <div style={{ fontSize: 12.5, color: C.muted, textAlign: 'center', marginTop: 10, lineHeight: 1.4 }}>
        Bigger group or a different time? Call <a href={PHONE_TEL} style={{ color: C.teal, fontWeight: 700 }}>{PHONE}</a>.
        {rows.some((r) => r.price) && <><br /><span style={{ fontSize: 11.5 }}>Prices are per person; the final price is shown at checkout.</span></>}
      </div>
      {open && <Details q={q} row={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
