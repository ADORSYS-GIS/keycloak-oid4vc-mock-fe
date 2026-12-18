import { useEffect, useId, useRef, useState } from 'react';
import QRCode from 'react-qr-code';
import { DyouAddButton } from './DyouAddButton';
import type { DyouIssuanceCopy, DyouLocale } from './copy';
import './dyou.css';

type OfferMode = 'reference' | 'value';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.getAttribute('aria-hidden') !== 'true'
  );
}

export function DyouIssuanceModal({
  locale,
  copy,
  isLoading,
  error,
  offerDeeplink,
  offerDeeplinkVal,
  issuanceSucceeded,
  onClose,
  onRenew,
}: {
  locale: DyouLocale;
  copy: DyouIssuanceCopy;
  isLoading: boolean;
  error: string | null;
  offerDeeplink: string | null;
  offerDeeplinkVal: string | null;
  issuanceSucceeded: boolean;
  onClose: () => void;
  onRenew: () => void;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [offerMode, setOfferMode] = useState<OfferMode>('reference');
  const [copyState, setCopyState] = useState<{
    offer: string;
    status: 'copied' | 'failed';
  } | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);
  const offerLinkInputRef = useRef<HTMLInputElement>(null);

  const selectedMode =
    offerMode === 'value' && offerDeeplinkVal
      ? 'value'
      : offerDeeplink
        ? 'reference'
        : offerDeeplinkVal
          ? 'value'
          : 'reference';
  const selectedOffer = selectedMode === 'value' ? offerDeeplinkVal : offerDeeplink;
  const copyStatus: 'idle' | 'copied' | 'failed' =
    copyState && copyState.offer === selectedOffer ? copyState.status : 'idle';

  const clearCopyResetTimer = () => {
    if (copyResetTimerRef.current !== null) {
      window.clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
  };

  useEffect(() => clearCopyResetTimer, []);

  const focusDialogFallback = () => {
    const dialog = dialogRef.current;
    const focusable = dialog ? getFocusableElements(dialog) : [];
    (focusable[0] ?? closeRef.current)?.focus();
  };

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // When renew/loading/error/success remounts controls, focus can escape to <body>.
  // Pull it back so keyboard users stay inside the dialog across transitions.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const active = document.activeElement;
    if (!active || !dialog.contains(active)) {
      focusDialogFallback();
    }
  }, [isLoading, error, selectedOffer, issuanceSucceeded]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusableElements(dialog);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      const focusInside = Boolean(active && dialog.contains(active));

      if (!focusInside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectMode = (mode: OfferMode) => {
    clearCopyResetTimer();
    setCopyState(null);
    setOfferMode(mode);
  };

  const handleRenew = () => {
    clearCopyResetTimer();
    setCopyState(null);
    onRenew();
  };

  const copyOfferLink = async () => {
    if (!selectedOffer) return;
    const offerToCopy = selectedOffer;
    clearCopyResetTimer();
    try {
      await navigator.clipboard.writeText(offerToCopy);
      setCopyState({ offer: offerToCopy, status: 'copied' });
      copyResetTimerRef.current = window.setTimeout(() => {
        setCopyState(null);
        copyResetTimerRef.current = null;
      }, 2000);
    } catch {
      setCopyState({ offer: offerToCopy, status: 'failed' });
      window.setTimeout(() => {
        offerLinkInputRef.current?.focus();
        offerLinkInputRef.current?.select();
      }, 0);
    }
  };

  return (
    <div className="dyou-modal-backdrop">
      <div
        ref={dialogRef}
        className="dyou-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <button
          ref={closeRef}
          type="button"
          className="dyou-modal__close"
          aria-label={copy.closeLabel}
          onClick={onClose}
        >
          ×
        </button>

        <div role="status" aria-live="polite" aria-atomic="true">
          {issuanceSucceeded && (
            <div className="dyou-modal__success">
              <h2 id={titleId} className="dyou-modal__title">
                {copy.successTitle}
              </h2>
              <p className="dyou-modal__text">{copy.successText}</p>
              <div className="dyou-modal__success-icon" aria-hidden="true">
                <svg viewBox="0 0 64 64" width="64" height="64" focusable="false">
                  <circle cx="32" cy="32" r="30" fill="#2e7d32" />
                  <path
                    d="M18 33.5 27.5 43 46 22.5"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          )}
        </div>

        {!issuanceSucceeded && (
          <>
            <h2 id={titleId} className="dyou-modal__title">
              {copy.title}
            </h2>

            <div role="status" aria-live="polite" aria-atomic="true">
              {isLoading && <div className="dyou-modal__loading">{copy.preparingOfferLabel}</div>}
            </div>

            {!isLoading && error && (
              <div className="dyou-modal__error" role="alert">
                <p>{copy.offerLoadError}</p>
                <div className="dyou-modal__actions">
                  <button type="button" className="dyou-modal__secondary" onClick={handleRenew}>
                    {copy.renewOfferLabel}
                  </button>
                </div>
              </div>
            )}

            {!isLoading && !error && !selectedOffer && (
              <div className="dyou-modal__actions">
                <button type="button" className="dyou-modal__secondary" onClick={handleRenew}>
                  {copy.renewOfferLabel}
                </button>
              </div>
            )}

            {!isLoading && !error && selectedOffer && (
              <>
                <p className="dyou-modal__text">{copy.otherDevicePrompt}</p>

                <div
                  className="dyou-modal__mode-toggle"
                  role="group"
                  aria-label={copy.offerFormatLabel}
                >
                  <button
                    type="button"
                    aria-pressed={selectedMode === 'reference'}
                    disabled={!offerDeeplink}
                    onClick={() => handleSelectMode('reference')}
                  >
                    {copy.byReference}
                  </button>
                  <button
                    type="button"
                    aria-pressed={selectedMode === 'value'}
                    disabled={!offerDeeplinkVal}
                    onClick={() => handleSelectMode('value')}
                  >
                    {copy.byValue}
                  </button>
                </div>

                <div className="dyou-modal__qr">
                  <QRCode
                    value={selectedOffer}
                    size={240}
                    role="img"
                    aria-label={copy.qrAccessibleName}
                  />
                </div>

                <p className="dyou-modal__divider">{copy.divider}</p>
                <p className="dyou-modal__text">{copy.sameDevicePrompt}</p>

                <DyouAddButton locale={locale} label={copy.buttonLabel} href={selectedOffer} />

                <p className="dyou-modal__hint">{copy.walletUnavailableHint}</p>

                <div className="dyou-modal__actions">
                  <button type="button" className="dyou-modal__secondary" onClick={copyOfferLink}>
                    {copyStatus === 'copied' ? copy.copyOfferLinkCopied : copy.copyOfferLinkLabel}
                  </button>
                  <button type="button" className="dyou-modal__secondary" onClick={handleRenew}>
                    {copy.renewOfferLabel}
                  </button>
                </div>

                <p className="dyou-modal__copy-status" aria-live="polite">
                  {copyStatus === 'copied'
                    ? copy.copyOfferLinkCopied
                    : copyStatus === 'failed'
                      ? copy.copyOfferLinkFailed
                      : ''}
                </p>

                {copyStatus === 'failed' && (
                  <input
                    ref={offerLinkInputRef}
                    className="dyou-modal__offer-link"
                    type="text"
                    readOnly
                    value={selectedOffer}
                    aria-label={copy.offerLinkInputLabel}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                )}

                <a
                  className="dyou-modal__info"
                  href={copy.infoLinkHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.infoLinkLabel}
                </a>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
