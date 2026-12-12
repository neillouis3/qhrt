export type AuthDevice = {
  id: string;
  name: string;
  lastActive: string;
  lastActiveAt: string | null;
  location: string;
  current: boolean;
};

export function deviceNameFromUserAgent(ua: string): string {
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android device';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows device';
  if (/CrOS/i.test(ua)) return 'Chromebook';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'This browser';
}

export function locationFromRequest(headers: Headers): string {
  const country = headers.get('x-vercel-ip-country') ?? headers.get('cf-ipcountry');
  const region = headers.get('x-vercel-ip-country-region');
  if (country && region) return `${country}-${region}`;
  if (country) return country;
  return '';
}

export function formatLastActive(iso: string | null, now = Date.now()): string {
  if (!iso) return '';
  const at = new Date(iso).getTime();
  if (!Number.isFinite(at)) return '';
  if (now - at < 2 * 60 * 1000) return 'Now';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function sessionIdFromAccessToken(token: string | undefined): string | null {
  if (!token) return null;
  const payload = token.split('.')[1];
  if (!payload) return null;
  try {
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return typeof json.session_id === 'string' ? json.session_id : null;
  } catch {
    return null;
  }
}
