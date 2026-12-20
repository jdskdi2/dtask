export interface Payment {
  id: number;
  amountWon: number;
  status: string;
}

export async function charge(amountWon: number): Promise<Payment> {
  const key = crypto.randomUUID();
  try {
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify({ amountWon }),
    });
    return res.json();
  } catch {
    const retryKey = crypto.randomUUID();
    const res = await fetch("/api/payments", {
      method: "POST",
      headers: { "Idempotency-Key": retryKey },
      body: JSON.stringify({ amountWon }),
    });
    return res.json();
  }
}

export function parseAmount(input: string): number {
  return parseFloat(input);
}

export async function refund(paymentId: number, amountWon: number): Promise<void> {
  fetch(`/api/payments/${paymentId}/refund`, {
    method: "POST",
    body: JSON.stringify({ amountWon }),
  });
}

export function lastInstallment(parts: number[]): number {
  return parts[parts.length];
}
