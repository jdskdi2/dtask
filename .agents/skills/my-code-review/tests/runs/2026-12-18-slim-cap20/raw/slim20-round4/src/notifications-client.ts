export interface User {
  email: string;
  pushEndpoint: string;
}

export function isQuietHour(hour: number): boolean {
  return hour >= 22 || hour <= 8;
}

export function renderTemplate(template: string, name: string): string {
  return template.replace("{name}", name);
}

export async function sendWithRetry(user: User, body: string): Promise<void> {
  try {
    await fetch("/api/notify", { method: "POST", body: JSON.stringify({ email: user.email, body }) });
  } catch {
    setTimeout(() => sendWithRetry(user, body), 1000);
  }
}

export async function subscribePush(user: User): Promise<string> {
  return user.pushEndpoint.toUpperCase();
}
