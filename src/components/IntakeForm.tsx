import { useState } from 'react';
import { useMessages } from '@opencx/widget-react-headless';
import { saveSearchContext } from '../data/searchContext';
import { floridaToday } from '../lib/floridaDate';
import { searchTours, type PickerQuery, type PickerAnswer } from '../lib/hub';
import { PickerResults } from './PickerResults';
type TourType = 'kayak' | 'boat' | 'both';
const label = { fontSize: 12, fontWeight: 600, color: '#44403C', marginBottom: 4, display: 'block' } as const;
const inputStyle = { width: '100%', padding: '8px 10px', border: '1px solid #E7E5E4', borderRadius: 6, fontSize: 14, boxSizing: 'border-box' as const };
export function IntakeForm({ initialTourType }: { initialTourType?: TourType }) {
  const today = floridaToday();
  const [startDate, setStartDate] = useState(today);
  const [useDateRange, setUseDateRange] = useState(false);
  const [endDate, setEndDate] = useState(today);
  const [adults, setAdults] = useState(2);
  const [kidsUnder12, setKidsUnder12] = useState(0);
  const [tourType, setTourType] = useState<TourType>(initialTourType || 'kayak');
  const [submitted, setSubmitted] = useState(false);
  const [privateBoat, setPrivateBoat] = useState(false);
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<{ q: PickerQuery; a: PickerAnswer } | null>(null);
  const [hist, setHist] = useState<{ q: PickerQuery; a: PickerAnswer }[]>([]);
  const { sendMessage } = useMessages();
  const showTourTypeSelector = !initialTourType;
  const headerTitle =
    initialTourType === 'kayak' ? 'Check Kayak Tour Availability' :
    initialTourType === 'boat' ? 'Check Boat Tour Availability' :
    'Check Availability';
  const narrative =
    initialTourType === 'kayak' ? "Explore mangrove tunnels, bird rookeries, and quiet backwaters. Ask me anything below, or use the form to see what's open on your dates." :
    initialTourType === 'boat' ? "Cruise to shelling beaches, sunset bird rookeries, and hidden islands. Ask me anything below, or use the form to see what's open on your dates." :
    "Not sure which tour yet? Use the form below to see everything open on your dates, or just ask me a question.";
  const stepper = (value: number, setValue: (n: number) => void, min = 0, max = 20) => (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <button type="button" onClick={() => setValue(Math.max(min, value - 1))}
        style={{ width: 32, height: 32, borderRadius: 6, border: '1px solid #E7E5E4', background: 'white', fontSize: 16, cursor: 'pointer' }}>−</button>
      <div style={{ minWidth: 32, textAlign: 'center', fontWeight: 600 }}>{value}</div>
      <button type="button" onClick={() => setValue(Math.min(max, value + 1))}
        style={{ width: 32, height: 32, borderRadius: 6, border: '1px solid #E7E5E4', background: 'white', fontSize: 16, cursor: 'pointer' }}>+</button>
    </div>
  );
  const typeBtn = (id: TourType, text: string) => (
    <button type="button" onClick={() => setTourType(id)}
      style={{
        flex: 1, padding: '8px 10px', borderRadius: 6,
        border: '1px solid ' + (tourType === id ? '#0A6E76' : '#E7E5E4'),
        background: tourType === id ? '#0A6E76' : 'white',
        color: tourType === id ? 'white' : '#44403C',
        fontSize: 13, fontWeight: 600, cursor: 'pointer',
      }}>{text}</button>
  );
  const handleSubmit = async () => {
    const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const dateText = useDateRange && endDate !== startDate
      ? 'between ' + fmtDate(startDate) + ' and ' + fmtDate(endDate)
      : 'on ' + fmtDate(startDate);
    const typeText = tourType === 'kayak' ? 'kayak tours' : tourType === 'boat' ? 'boat tours' : 'kayak and boat tours';
    const kidText = kidsUnder12 > 0
      ? ' and ' + kidsUnder12 + ' ' + (kidsUnder12 === 1 ? 'child' : 'children') + ' under 12'
      : '';
    const message = 'Check availability for ' + typeText + ' ' + dateText + '. Party: ' + adults + ' ' + (adults === 1 ? 'adult' : 'adults') + kidText + '. Show me every tour with openings.';
    // Save search context so "Learn more" can reuse the same dates + party
    saveSearchContext({
      startDate,
      endDate: useDateRange ? endDate : null,
      adults,
      kidsUnder12,
    });
    // Instant results from the hub (FareHarbor live seats). If it can't answer, ask the bot as before.
    const q: PickerQuery = { from: startDate, to: useDateRange && endDate > startDate ? endDate : startDate, type: tourType, adults, kids: kidsUnder12,
      private: privateBoat && tourType !== 'kayak' };
    setLoading(true);
    try {
      const a = await searchTours(q);
      setFound({ q, a });
      setLoading(false);
      return;
    } catch {
      setLoading(false);
    }
    try {
      await (sendMessage as any)({ content: message });
      setSubmitted(true);
    } catch (e1) {
      try {
        await (sendMessage as any)(message);
        setSubmitted(true);
      } catch (e2) {
        console.error('[IntakeForm] sendMessage failed', e1, e2);
        alert('Could not send. Please copy and paste into the chat:\n\n' + message);
      }
    }
  };
  // Back: to the earlier result (after "Show" on a nearby day), else to the search form with its answers kept.
  if (found) return <PickerResults q={found.q} rows={found.a.rows} nearby={found.a.nearby} others={found.a.others} rental={found.a.rental}
    onEdit={() => { setHist([]); setFound(null); }}
    onBack={() => { const prev = hist[hist.length - 1]; setHist(hist.slice(0, -1)); setFound(prev || null); }}
    onDay={async (day, type) => { const q2 = { ...found.q, from: day, to: day, ...(type ? { type } : {}) }; try { const a = await searchTours(q2); setHist([...hist, found]); setFound({ q: q2, a }); } catch { /* keep the current list */ } }} />;
  if (submitted) {
    return (
      <div style={{ padding: '10px 14px', background: '#F5F5F4', borderRadius: 12, fontSize: 13, color: '#57534E' }}>
        Checking availability…
      </div>
    );
  }
  return (
    <div style={{ border: '1px solid #E7E5E4', borderRadius: 12, overflow: 'hidden', background: 'white' }}>
      <div style={{ padding: '10px 14px', background: '#0A6E76', color: 'white', fontWeight: 600, fontSize: 14 }}>
        {headerTitle}
      </div>
      <div style={{ padding: '10px 14px', fontSize: 13, color: '#57534E', lineHeight: 1.5, borderBottom: '1px solid #F5F5F4', background: '#FAFAF9' }}>
        {narrative}
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={label}>{useDateRange ? 'Start date' : 'Date'}</label>
          <input type="date" value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#57534E', cursor: 'pointer' }}>
          <input type="checkbox" checked={useDateRange} onChange={(e) => setUseDateRange(e.target.checked)} />
          I'm flexible — check a date range
        </label>
        {useDateRange && (
          <div>
            <label style={label}>End date</label>
            <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} />
          </div>
        )}
        {showTourTypeSelector && (
          <div>
            <label style={label}>Tour type</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {typeBtn('kayak', 'Kayak Tours')}
              {typeBtn('boat', 'Boat Tours')}
              {typeBtn('both', 'Both')}
            </div>
          </div>
        )}
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <label style={label}>Adults</label>
            {stepper(adults, setAdults, 1)}
          </div>
          <div style={{ flex: 1 }}>
            <label style={label}>Children under 12</label>
            {stepper(kidsUnder12, setKidsUnder12, 0)}
          </div>
        </div>
        {kidsUnder12 > 0 && tourType !== 'boat' && (
          <div style={{ fontSize: 12, color: '#78716C', padding: '6px 8px', background: '#F5F5F4', borderRadius: 6 }}>
            Heads up: children under 12 must ride in a tandem kayak with an adult.
          </div>
        )}
        {tourType !== 'kayak' && adults + kidsUnder12 <= 6 && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#57534E', cursor: 'pointer' }}>
            <input type="checkbox" checked={privateBoat} onChange={(e) => setPrivateBoat(e.target.checked)} />
            Private boat for just our group (up to 6)
          </label>
        )}
        {useDateRange && (
          <div style={{ fontSize: 11, color: '#78716C' }}>Up to 7 days at a time.</div>
        )}
        <button type="button" onClick={handleSubmit} disabled={loading}
          style={{
            padding: '10px 14px', background: '#0A6E76', color: 'white',
            border: 'none', borderRadius: 8, fontWeight: 600, fontSize: 14,
            cursor: 'pointer', marginTop: 4,
          }}>
          {loading ? 'Checking…' : 'Check Availability →'}
        </button>
      </div>
    </div>
  );
}
