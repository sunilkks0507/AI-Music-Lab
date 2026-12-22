// Shared HTTP helpers for the audio services.

export class ProviderError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const REASONS = {
  401: 'rejected the key. Check it on the Tools page.',
  402: 'says the account is out of credit.',
  403: 'refused the request. The key may lack permission, or the account may need billing turned on.',
  429: 'says you have reached its limit. Wait a minute, or check your plan.',
};

export async function call(service, url, options = {}, fetcher = fetch) {
  let res;
  try {
    res = await fetcher(url, { signal: AbortSignal.timeout(290_000), ...options });
  } catch (err) {
    throw new ProviderError(err.name === 'TimeoutError' ? `${service} took longer than five minutes to answer.` : `Could not reach ${service}. Check your internet connection.`);
  }
  if (!res.ok) {
    const detail = describe(await res.text().catch(() => ''));
    const reason = REASONS[res.status] ?? 'could not make this audio.';
    throw new ProviderError(`${service} ${reason}${detail ? ` It said: ${detail}` : ''}`, res.status);
  }
  return res;
}

function describe(body) {
  try {
    const j = JSON.parse(body);
    const d = j.detail ?? j.error ?? j.message ?? j;
    const text = typeof d === 'string' ? d : Array.isArray(d) ? d.map((x) => x.msg ?? x.message).filter(Boolean).join('; ') : d.message ?? '';
    return String(text).slice(0, 300);
  } catch {
    return body.startsWith('<') ? '' : body.slice(0, 200);
  }
}

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
