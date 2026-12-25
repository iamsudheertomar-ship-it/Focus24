import {Lock, Plus, ShieldAlert, ShieldCheck, X} from 'lucide-react';
import {useState} from 'react';
import type {GuardianState} from '../types';
import {
  BLOCKED_TLD_COUNT,
  DEFAULT_BLOCKED_COUNT,
  LOCKOUT_DURATION_MS,
  MAX_UNLOCK_ATTEMPTS,
  createAdultLockVault,
  isValidPassword,
  isValidPattern,
  isValidPin,
  normalizeDomain,
  testAdultUrl,
  verifyAdultLockVault,
  type AdultLockVault,
} from '../utils/cryptoVault';
import {formatCountdownHms} from '../utils/format';
import {PatternPad} from './PatternPad';

interface AdultBlockerPanelProps {
  state: GuardianState;
  nowMs: number;
  onEnableWithVault: (vault: AdultLockVault) => void;
  onUpdateVault: (vault: AdultLockVault) => void;
  onDisableAfterUnlock: () => void;
  onAddBlockedDomain: (domain: string) => void;
  onRemoveBlockedDomainAfterUnlock: (domain: string) => void;
}

type ModalMode = 'setup' | 'disable' | 'remove-domain';

export function AdultBlockerPanel({
  state,
  nowMs,
  onEnableWithVault,
  onUpdateVault,
  onDisableAfterUnlock,
  onAddBlockedDomain,
  onRemoveBlockedDomainAfterUnlock,
}: AdultBlockerPanelProps) {
  const [modalMode, setModalMode] = useState<ModalMode | null>(null);
  const [pendingDomainRemoval, setPendingDomainRemoval] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [pattern, setPattern] = useState<number[]>([]);
  const [password, setPassword] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [domainInput, setDomainInput] = useState('');
  const [domainMessage, setDomainMessage] = useState<string | null>(null);
  const [testUrlInput, setTestUrlInput] = useState('');

  const vault = state.adultLockVault;
  const lockoutRemainingMs = vault?.lockoutUntilEpochMs
    ? Math.max(0, vault.lockoutUntilEpochMs - nowMs)
    : 0;
  const isLockedOut = lockoutRemainingMs > 0;
  const attemptsLeft = vault ? Math.max(0, MAX_UNLOCK_ATTEMPTS - vault.failedAttempts) : MAX_UNLOCK_ATTEMPTS;

  const testResult = testUrlInput.trim()
    ? testAdultUrl(testUrlInput, state.customBlockedDomains)
    : null;

  const openModal = (mode: ModalMode, domainToRemove?: string) => {
    setPin('');
    setPattern([]);
    setPassword('');
    setModalError(null);
    setPendingDomainRemoval(domainToRemove ?? null);
    setModalMode(mode);
  };

  const closeModal = () => {
    setModalMode(null);
    setPin('');
    setPattern([]);
    setPassword('');
    setModalError(null);
    setPendingDomainRemoval(null);
  };

  const handleEnableSubmit = async () => {
    if (!isValidPin(pin)) {
      setModalError('PIN must be 4 to 8 digits.');
      return;
    }
    if (!isValidPattern(pattern)) {
      setModalError('Select a pattern connecting at least 4 dots.');
      return;
    }
    if (!isValidPassword(password)) {
      setModalError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const created = await createAdultLockVault(pin, pattern, password);
      onEnableWithVault(created);
      closeModal();
    } catch {
      setModalError('Could not initialize secure hash lock in this browser.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSubmit = async () => {
    if (!vault) return;
    if (isLockedOut) {
      setModalError(`Locked out for ${formatCountdownHms(lockoutRemainingMs)}.`);
      return;
    }
    setBusy(true);
    try {
      const ok = await verifyAdultLockVault(vault, pin, pattern, password);
      if (ok) {
        if (modalMode === 'remove-domain' && pendingDomainRemoval) {
          onRemoveBlockedDomainAfterUnlock(pendingDomainRemoval);
          onUpdateVault({...vault, failedAttempts: 0, lockoutUntilEpochMs: 0});
        } else {
          onDisableAfterUnlock();
        }
        closeModal();
        return;
      }

      const nextFailed = vault.failedAttempts + 1;
      if (nextFailed >= MAX_UNLOCK_ATTEMPTS) {
        onUpdateVault({
          ...vault,
          failedAttempts: MAX_UNLOCK_ATTEMPTS,
          lockoutUntilEpochMs: Date.now() + LOCKOUT_DURATION_MS,
        });
        setModalError('Maximum 5 failed attempts reached. Reset is now locked for 24 hours.');
      } else {
        onUpdateVault({...vault, failedAttempts: nextFailed});
        const left = MAX_UNLOCK_ATTEMPTS - nextFailed;
        setModalError(`PIN, pattern, or password did not match. ${left} of 5 attempt${left === 1 ? '' : 's'} remaining.`);
      }
      setPin('');
      setPattern([]);
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const handleAddDomain = () => {
    const clean = normalizeDomain(domainInput);
    if (!clean) {
      setDomainMessage('Enter a valid hostname such as example.com.');
      return;
    }
    if (state.customBlockedDomains.includes(clean)) {
      setDomainMessage(`${clean} is already blocked.`);
      return;
    }
    onAddBlockedDomain(clean);
    setDomainInput('');
    setDomainMessage(`Added ${clean} to the blocked domain list.`);
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {state.adultBlockerEnabled ? (
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-slate-500" />
            )}
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Adult Website Blocker &amp; 3-Factor Reset Lock
            </h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            Blocks pornography and explicit websites across Android via local Family DNS VPN (1.1.1.3 with 1.0.0.3 fallback + Firefox DoH canary opt-out) plus browser address-bar inspection ({DEFAULT_BLOCKED_COUNT}+ curated domains, {BLOCKED_TLD_COUNT} adult TLDs, boundary-safe keyword rules, and your custom blocklist). Once enabled, disabling or resetting requires entering your <strong>PIN + Pattern + Password</strong> (maximum 5 attempts before a 24-hour lockout).
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal(state.adultBlockerEnabled ? 'disable' : 'setup')}
          className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            state.adultBlockerEnabled
              ? 'border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50'
              : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white'
          }`}
        >
          {state.adultBlockerEnabled ? 'Unlock & Disable' : 'Enable & Set 3-Factor Lock'}
        </button>
      </div>

      {/* Status summary */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
        <span className={state.adultBlockerEnabled ? 'font-semibold text-teal-700 dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'}>
          Status: {state.adultBlockerEnabled ? 'Enabled & Protected' : 'Not enabled'}
        </span>
        {state.adultBlockerEnabled && (
          <>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              {isLockedOut
                ? `Reset locked for ${formatCountdownHms(lockoutRemainingMs)}`
                : `Unlock attempts remaining: ${attemptsLeft} / ${MAX_UNLOCK_ATTEMPTS}`}
            </span>
          </>
        )}
        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
        <span className="text-slate-500 dark:text-slate-400 tabular-nums">
          {DEFAULT_BLOCKED_COUNT + state.customBlockedDomains.length} domains + {BLOCKED_TLD_COUNT} adult TLDs blocked
        </span>
      </div>

      {/* Test URL & Add Custom Domain */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <label htmlFor="custom-block-domain" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Add Custom Blocked Domain
          </label>
          <div className="flex items-center gap-2">
            <input
              id="custom-block-domain"
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. distracting-site.com"
              className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="button"
              onClick={handleAddDomain}
              className="inline-flex items-center gap-1 min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Block
            </button>
          </div>
          {domainMessage && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{domainMessage}</p>
          )}
          {state.customBlockedDomains.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 mt-2">
              {state.customBlockedDomains.map((domain) => (
                <li key={domain} className="py-2 flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-700 dark:text-slate-300">{domain}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (state.adultBlockerEnabled) {
                        openModal('remove-domain', domain);
                      } else {
                        onRemoveBlockedDomainAfterUnlock(domain);
                      }
                    }}
                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                    aria-label={`Remove ${domain}`}
                  >
                    {state.adultBlockerEnabled ? <Lock className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-2.5">
          <label htmlFor="url-filter-test" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Test Website Filter
          </label>
          <input
            id="url-filter-test"
            type="text"
            value={testUrlInput}
            onChange={(e) => setTestUrlInput(e.target.value)}
            placeholder="Enter a URL or domain to test"
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          {testResult && (
            <p className={`text-xs font-medium ${testResult.blocked ? 'text-red-600 dark:text-red-400' : 'text-teal-700 dark:text-teal-400'}`}>
              {testResult.blocked ? `Blocked — ${testResult.reason}` : testResult.reason}
            </p>
          )}
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            Extra phone-wide layer: set Android Private DNS to <span className="font-mono">family.cloudflare-dns.com</span> (or <span className="font-mono">adult-filter-dns.cleanbrowsing.org</span>) and turn off custom Secure DNS inside browsers. Credentials are stored strictly as salted PBKDF2-SHA256 hashes.
          </p>
        </div>
      </div>

      {/* 3-Factor Lock Setup / Unlock Modal */}
      {modalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                  {modalMode === 'setup'
                    ? 'Configure 3-Factor Lock'
                    : modalMode === 'remove-domain'
                      ? `Remove ${pendingDomainRemoval}`
                      : 'Verify to Disable Blocker'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {modalMode === 'setup'
                    ? 'You will need all three (PIN, Pattern, and Password) to turn off or reset this setting.'
                    : isLockedOut
                      ? `Maximum 5 failed attempts reached. Locked for ${formatCountdownHms(lockoutRemainingMs)}.`
                      : `Enter all three credentials. ${attemptsLeft} of ${MAX_UNLOCK_ATTEMPTS} attempts remaining.`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!(modalMode !== 'setup' && isLockedOut) && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="vault-pin" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    1. PIN (4–8 digits)
                  </label>
                  <input
                    id="vault-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={8}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="Enter 4–8 digit PIN"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="vault-password" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    2. Password (6+ characters)
                  </label>
                  <input
                    id="vault-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <PatternPad
                  label="3. Pattern (connect 4+ dots)"
                  value={pattern}
                  onChange={setPattern}
                  disabled={busy}
                />
              </div>
            )}

            {modalError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {modalError}
              </p>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              {!(modalMode !== 'setup' && isLockedOut) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={modalMode === 'setup' ? handleEnableSubmit : handleUnlockSubmit}
                  className="flex-1 min-h-[44px] rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {busy
                    ? 'Verifying…'
                    : modalMode === 'setup'
                      ? 'Lock & Enable'
                      : modalMode === 'remove-domain'
                        ? 'Verify & Remove'
                        : 'Verify & Disable'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
