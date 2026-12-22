import { useState } from 'react';
import { getTourPhoto } from '../data/tourPhotos';
import { bookingLink, joinWaitlist, PHONE, PHONE_TEL, type PickerQuery, type PickerRow } from '../lib/hub';

const C = { teal: '#0A6E76', line: '#E7E5E4', soft: '#F5F5F4', text: '#292524', muted: '#57534E' };
const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const fmtDay = (ymd: string) => new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const btn = (bg: string, fg = 'white', border = bg) => ({
  padding: '7px 12px', background: bg, color: fg, border: `1px solid ${border}`, borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' as const,
});
const input = { width: '100%', padding: '7px 9px', border: `1px solid ${C.line}`, borderRadius: 6, fontSize: 14, boxSizing: 'border-box' as const };

function CallBackForm({ q, row, onDone }: { q: PickerQuery; row: PickerRow; onDone: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [hp, setHp] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const send = async () => {
    if (!name.trim() || (!phone.trim() && !email.trim())) { setState('error'); return; }
    setState('sending');
    const ok = await joinWaitlist({ day: row.day, start: row.start, item_pk: row.item_pk, availability_pk: row.availability_pk, name, phone, email, website: hp,
      party: q.adults + q.kids, note: `${q.adults} adults${q.kids ? `, ${q.kids} kids` : ''}${q.private ? ', private' : ''} (${row.action === 'waitlist' ? 'second boat' : 'call to book'})` }).catch(() => false);
    if (ok) onDone(); else setState('error');
  };
  return (
    <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <input placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} style={input} />
      <input placeholder="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} style={input} />
      <input placeholder="Email (if no phone)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={hp} onChange={(e) => setHp(e.target.value)} style={{ position: 'absolute', left: -9999, width: 1, height: 1 }} />
      {state === 'error' && <div style={{ fontSize: 12, color: '#B91C1C' }}>Please add your name and a phone or email. Or call {PHONE}.</div>}
      <button type="button" onClick={send} disabled={state === 'sending'} style={btn(C.teal)}>{state === 'sending' ? 'Sending…' : 'Call me back'}</button>
    </div>
  );
}

function Row({ q, row }: { q: PickerQuery; row: PickerRow }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState(false);
  const [sent, setSent] = useState(false);
  const photo = getTourPhoto(row.tour);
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
  const seats = row.action === 'book' && row.seats_left != null && row.seats_left <= 4 ? `${row.seats_left} left` : null;
  return (
    <div style={{ display: 'flex', gap: 10, padding: 10, borderTop: `1px solid ${C.soft}` }}>
      {photo && <img src={photo} alt="" loading="lazy" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 8, flex: 'none' }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13, color: C.text }}>{row.tour}</div>
        <div style={{ fontSize: 12, color: C.muted }}>{fmtDay(row.day)} · {fmtTime(row.start)}{seats ? ` · ${seats}` : ''}</div>
        {row.note && <div style={{ fontSize: 12, color: C.muted, marginTop: 4, lineHeight: 1.4 }}>{row.note}</div>}
        {msg && <div style={{ fontSize: 12, color: '#B45309', marginTop: 4 }}>{msg}</div>}
        {sent && <div style={{ fontSize: 12, color: C.teal, marginTop: 4, fontWeight: 600 }}>Got it. We'll call you back (8 AM to 6 PM).</div>}
        {form && !sent && <CallBackForm q={q} row={row} onDone={() => setSent(true)} />}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'stretch' }}>
        {row.action === 'book' && <button type="button" onClick={book} disabled={busy} style={btn(C.teal)}>{busy ? '…' : 'Book'}</button>}
        {row.action !== 'book' && <a href={PHONE_TEL} style={{ ...btn(C.teal), textDecoration: 'none', textAlign: 'center' }}>Call</a>}
        {row.action !== 'book' && !sent && <button type="button" onClick={() => setForm(!form)} style={btn('white', C.teal, C.teal)}>{row.action === 'waitlist' ? 'Waitlist' : 'Call me'}</button>}
      </div>
    </div>
  );
}

export function PickerResults({ q, rows }: { q: PickerQuery; rows: PickerRow[] }) {
  const [more, setMore] = useState(false);
  const main = rows.filter((r) => r.tier === 'main');
  const extra = rows.filter((r) => r.tier === 'more');
  const party = `${q.adults} ${q.adults === 1 ? 'adult' : 'adults'}${q.kids ? `, ${q.kids} ${q.kids === 1 ? 'child' : 'children'}` : ''}`;
  return (
    <div style={{ border: `1px solid ${C.line}`, borderRadius: 12, overflow: 'hidden', background: 'white' }}>
      <div style={{ padding: '10px 14px', background: C.teal, color: 'white', fontWeight: 600, fontSize: 14 }}>
        {main.length ? `Open for ${party}` : `Nothing online for ${party}`}
      </div>
      {!main.length && (
        <div style={{ padding: '10px 14px', fontSize: 13, color: C.muted, lineHeight: 1.5 }}>
          Try other dates, or call <a href={PHONE_TEL} style={{ color: C.teal, fontWeight: 600 }}>{PHONE}</a> (8 AM to 6 PM). We can often make room.
        </div>
      )}
      {main.map((r) => <Row key={`${r.day}${r.start}${r.availability_pk}`} q={q} row={r} />)}
      {extra.length > 0 && (
        <div style={{ borderTop: `1px solid ${C.line}` }}>
          <button type="button" onClick={() => setMore(!more)} style={{ width: '100%', padding: '9px 14px', background: C.soft, border: 'none', textAlign: 'left', fontSize: 13, fontWeight: 600, color: C.teal, cursor: 'pointer' }}>
            {more ? '▾' : '▸'} Want a different boat trip? {extra.length} more with a call or waitlist
          </button>
          {more && extra.map((r) => <Row key={`m${r.day}${r.start}${r.availability_pk}`} q={q} row={r} />)}
        </div>
      )}
    </div>
  );
}
