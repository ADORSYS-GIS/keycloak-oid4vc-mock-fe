import { useEffect, useId, useRef, useState } from 'react';
import QRCode from 'react-qr-code';
import { DyouAddButton } from './DyouAddButton';
import type { DyouIssuanceCopy, DyouLocale } from './copy';
import './dyou.css';

type OfferMode = 'reference' | 'value';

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
  const [copied, setCopied] = useState(false);

  const selectedMode =
    offerMode === 'value' && offerDeeplinkVal
      ? 'value'
      : offerDeeplink
        ? 'reference'
        : offerDeeplinkVal
          ? 'value'
          : 'reference';
  const selectedOffer = selectedMode === 'value' ? offerDeeplinkVal : offerDeeplink;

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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const copyOfferLink = async () => {
    if (!selectedOffer) return;
    try {
      await navigator.clipboard.writeText(selectedOffer);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (copyError) {
      console.warn('Failed to copy offer link', copyError);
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

        {issuanceSucceeded ? (
          <div className="dyou-modal__success" aria-live="polite">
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
        ) : (
          <>
            <h2 id={titleId} className="dyou-modal__title">
              {copy.title}
            </h2>

            {isLoading && (
              <div className="dyou-modal__loading" aria-live="polite">
                {copy.preparingOfferLabel}
              </div>
            )}

            {!isLoading && error && (
              <div className="dyou-modal__error" role="alert">
                <p>{error}</p>
                <div className="dyou-modal__actions">
                  <button type="button" className="dyou-modal__secondary" onClick={onRenew}>
                    {copy.renewOfferLabel}
                  </button>
                </div>
              </div>
            )}

            {!isLoading && !error && !selectedOffer && (
              <div className="dyou-modal__actions">
                <button type="button" className="dyou-modal__secondary" onClick={onRenew}>
                  {copy.renewOfferLabel}
                </button>
              </div>
            )}

            {!isLoading && !error && selectedOffer && (
              <>
                <p className="dyou-modal__text">{copy.otherDevicePrompt}</p>

                <div className="dyou-modal__mode-toggle" role="group" aria-label="Offer format">
                  <button
                    type="button"
                    aria-pressed={selectedMode === 'reference'}
                    disabled={!offerDeeplink}
                    onClick={() => setOfferMode('reference')}
                  >
                    {copy.byReference}
                  </button>
                  <button
                    type="button"
                    aria-pressed={selectedMode === 'value'}
                    disabled={!offerDeeplinkVal}
                    onClick={() => setOfferMode('value')}
                  >
                    {copy.byValue}
                  </button>
                </div>

                <div className="dyou-modal__qr">
                  <QRCode value={selectedOffer} size={240} aria-label={copy.qrAccessibleName} />
                </div>

                <p className="dyou-modal__divider">{copy.divider}</p>
                <p className="dyou-modal__text">{copy.sameDevicePrompt}</p>

                <DyouAddButton locale={locale} label={copy.buttonLabel} href={selectedOffer} />

                <p className="dyou-modal__hint">{copy.walletUnavailableHint}</p>

                <div className="dyou-modal__actions">
                  <button type="button" className="dyou-modal__secondary" onClick={copyOfferLink}>
                    {copied ? 'Copied' : 'Copy offer link'}
                  </button>
                  <button type="button" className="dyou-modal__secondary" onClick={onRenew}>
                    {copy.renewOfferLabel}
                  </button>
                </div>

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
