const PBKDF2_ITERATIONS = 100_000;
export const MAX_UNLOCK_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 24 * 60 * 60 * 1000;

export interface HashedSecret {
  saltHex: string;
  hashHex: string;
}

export interface AdultLockVault {
  pin: HashedSecret;
  pattern: HashedSecret;
  password: HashedSecret;
  failedAttempts: number;
  lockoutUntilEpochMs: number;
}

const DEFAULT_BLOCKED_DOMAINS = [
  'pornhub.com',
  'xvideos.com',
  'xnxx.com',
  'xhamster.com',
  'redtube.com',
  'youporn.com',
  'tube8.com',
  'spankbang.com',
  'eporner.com',
  'chaturbate.com',
  'onlyfans.com',
  'stripchat.com',
  'cam4.com',
  'bongacams.com',
  'livejasmin.com',
  'brazzers.com',
  'naughtyamerica.com',
  'beeg.com',
  'tnaflix.com',
  'hqporner.com',
  'rule34.xxx',
  'hentaihaven.xxx',
];

const BLOCKED_KEYWORDS = [
  'porn',
  'xxx',
  'hentai',
  'nsfw',
  'xvideos',
  'xnxx',
  'xhamster',
  'redtube',
  'youporn',
  'chaturbate',
  'stripchat',
  'camgirl',
  'adultvideo',
  'escort',
  'fetish',
  'erotic',
];

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(secret: string, salt: Uint8Array): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  const safeSalt = Uint8Array.from(salt);
  const bits = await crypto.subtle.deriveBits(
    {name: 'PBKDF2', hash: 'SHA-256', salt: safeSalt, iterations: PBKDF2_ITERATIONS},
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function hashSecret(secret: string): Promise<HashedSecret> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePbkdf2Hex(secret, salt);
  return {saltHex: bytesToHex(salt), hashHex};
}

export async function verifySecret(secret: string, stored: HashedSecret): Promise<boolean> {
  if (!stored.saltHex || !stored.hashHex) return false;
  const computed = await derivePbkdf2Hex(secret, hexToBytes(stored.saltHex));
  return timingSafeEqualHex(computed, stored.hashHex);
}

export function isValidPin(pin: string): boolean {
  return /^\d{4,8}$/.test(pin);
}

export function isValidPattern(pattern: number[]): boolean {
  return pattern.length >= 4 && new Set(pattern).size === pattern.length;
}

export function isValidPassword(password: string): boolean {
  return password.length >= 6;
}

export async function createAdultLockVault(
  pin: string,
  pattern: number[],
  password: string
): Promise<AdultLockVault> {
  const [pinHash, patternHash, passwordHash] = await Promise.all([
    hashSecret(pin),
    hashSecret(pattern.join('-')),
    hashSecret(password),
  ]);
  return {
    pin: pinHash,
    pattern: patternHash,
    password: passwordHash,
    failedAttempts: 0,
    lockoutUntilEpochMs: 0,
  };
}

export async function verifyAdultLockVault(
  vault: AdultLockVault,
  pin: string,
  pattern: number[],
  password: string
): Promise<boolean> {
  const [pinOk, patternOk, passwordOk] = await Promise.all([
    verifySecret(pin, vault.pin),
    verifySecret(pattern.join('-'), vault.pattern),
    verifySecret(password, vault.password),
  ]);
  return pinOk && patternOk && passwordOk;
}

export function normalizeDomain(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .replace(/^www\./, '')
    .replace(/^\.+|\.+$/g, '');

  if (cleaned.length < 4 || cleaned.length > 253) return null;
  const domainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
  return domainRegex.test(cleaned) ? cleaned : null;
}

export function testAdultUrl(rawInput: string, customDomains: string[]): {blocked: boolean; reason: string} {
  const lower = rawInput.trim().toLowerCase();
  if (!lower) return {blocked: false, reason: ''};
  const host = normalizeDomain(lower);
  const allDomains = [...DEFAULT_BLOCKED_DOMAINS, ...customDomains.map((d) => d.toLowerCase())];

  if (host) {
    const matchedDomain = allDomains.find((d) => host === d || host.endsWith(`.${d}`));
    if (matchedDomain) {
      return {blocked: true, reason: `Matched blocked domain: ${matchedDomain}`};
    }
  }
  const containedDomain = allDomains.find((d) => lower.includes(d));
  if (containedDomain) {
    return {blocked: true, reason: `Matched blocked domain: ${containedDomain}`};
  }
  const matchedKw = BLOCKED_KEYWORDS.find((kw) => lower.includes(kw));
  if (matchedKw) {
    return {blocked: true, reason: `Matched restricted keyword: ${matchedKw}`};
  }
  return {blocked: false, reason: 'Allowed by Safe Web filter.'};
}

export const DEFAULT_BLOCKED_COUNT = DEFAULT_BLOCKED_DOMAINS.length;
