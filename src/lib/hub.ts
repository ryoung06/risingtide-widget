// The Rising Tide hub's tour picker (FareHarbor live seats + the team's rules).
export const HUB = 'https://rte-webhook-gateway-staging.ryoung-f9b.workers.dev';
export const PHONE = '(239) 734-3231';
export const PHONE_TEL = 'tel:+12397343231';

export type PickerQuery = { from: string; to: string; type: 'kayak' | 'boat' | 'both'; adults: number; kids: number; private: boolean };
export type PickerRow = {
  day: string; kind: 'kayak' | 'boat'; item_pk: number; tour: string; start: string; end: string; availability_pk: number;
  seats_left: number | null; action: 'book' | 'call' | 'waitlist'; tier: 'main' | 'more'; note: string | null;
  status?: 'going' | 'open' | 'call' | 'add_boat' | 'full'; pick?: boolean;
  length?: string; price?: number; price_child?: number; same_day?: boolean;
};
export type NearbyDay = { day: string; kayak: number; boat: number };
export type OtherTrips = { day: string; kind: 'kayak' | 'boat'; trips: number; seats: number };
export type Rental = { title: string; text: string; url: string; phone: string };
export type PickerAnswer = { rows: PickerRow[]; nearby: NearbyDay[]; others: OtherTrips[]; rental: Rental | null };
export type TripDetails = { place: string; address: string; directions: string; length: string; arrive: string; photos?: string[] };
export type LinkAnswer = { ok: boolean; url?: string; reason?: string; seats_left?: number; details?: TripDetails };

const qs = (q: PickerQuery) =>
  `from=${q.from}&to=${q.to}&type=${q.type}&adults=${q.adults}&kids=${q.kids}${q.private ? '&private=1' : ''}`;

export async function searchTours(q: PickerQuery): Promise<PickerAnswer> {
  const r = await fetch(`${HUB}/picker/v1?${qs(q)}`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('picker ' + r.status);
  const j = await r.json();
  return { rows: Array.isArray(j.results) ? j.results : [], nearby: Array.isArray(j.nearby) ? j.nearby : [],
    others: Array.isArray(j.others) ? j.others : [], rental: j.rental && typeof j.rental.url === 'string' && j.rental.url.startsWith('https://') ? j.rental : null };
}

export async function bookingLink(q: PickerQuery, row: PickerRow): Promise<LinkAnswer> {
  const r = await fetch(`${HUB}/picker/v1/link?${qs(q)}&item=${row.item_pk}&pk=${row.availability_pk}`, { signal: AbortSignal.timeout(12000) });
  return r.json();
}

export async function joinWaitlist(body: Record<string, unknown>): Promise<boolean> {
  const r = await fetch(`${HUB}/picker/v1/waitlist`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
  });
  return r.ok;
}
