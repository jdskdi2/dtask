export interface Booking {
  id: number;
  startUtc: string;
  endUtc: string;
  organizerEmail: string | null;
}

export function startHourLabel(b: Booking): string {
  const d = new Date(b.startUtc);
  return d.getHours() + ":00 UTC";
}

export function organizerDomain(b: Booking): string {
  return b.organizerEmail!.split("@")[1];
}

let latestQuery = "";
export async function searchBookings(q: string, render: (r: Booking[]) => void): Promise<void> {
  latestQuery = q;
  const res = await fetch(`/api/bookings?q=${q}`);
  const data = (await res.json()) as Booking[];
  render(data);
}

export function canFullRefund(b: Booking): boolean {
  const ms = new Date(b.startUtc).getTime() - Date.now();
  return ms > 24 * 60 * 60 * 1000;
}
