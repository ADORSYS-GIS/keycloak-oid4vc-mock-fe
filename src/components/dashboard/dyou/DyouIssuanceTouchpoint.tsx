import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CREDENTIAL_CONFIGURATION_ID,
  type IssuedCredentialLimit,
} from '../../../services/oid4vc.service';
import {
  DEFAULT_ISSUANCE_SUCCESS_WATCH_MS,
  useIssuanceSuccessPoll,
} from '../../../hooks/useIssuanceSuccessPoll';
import { WarningState } from '../States';
import { formatIssuanceLimitWarning } from '../credentialViewState';
import { DyouAddButton } from './DyouAddButton';
import { DyouIssuanceModal } from './DyouIssuanceModal';
import { getDyouIssuanceCopy, resolveDyouLocale } from './copy';
import './dyou.css';

export function DyouIssuanceTouchpoint({
  isLoading,
  error,
  offerDeeplink,
  offerDeeplinkVal,
  limitWarning,
  targetUser,
  onStartIssuance,
  onRenewOffer,
  onCancelIssuance,
  onIssuanceSuccess,
}: {
  isLoading: boolean;
  error: string | null;
  offerDeeplink: string | null;
  offerDeeplinkVal: string | null;
  limitWarning: IssuedCredentialLimit | null;
  targetUser?: string;
  onStartIssuance: () => void;
  onRenewOffer: () => void;
  onCancelIssuance: () => void;
  onIssuanceSuccess?: () => void;
}) {
  const locale = resolveDyouLocale();
  const copy = getDyouIssuanceCopy(locale);
  const [open, setOpen] = useState(false);
  const entryButtonRef = useRef<HTMLButtonElement>(null);

  const offerReady = Boolean(offerDeeplink || offerDeeplinkVal);
  // Watch session while the modal is open with a ready offer; ends on Success,
  // close/renew, or maxWatchMs expiry (stop ≠ success).
  const pollEnabled = open && !isLoading && !error && offerReady;

  const { status: pollStatus } = useIssuanceSuccessPoll({
    enabled: pollEnabled,
    targetUser,
    credentialConfigurationId: DEFAULT_CREDENTIAL_CONFIGURATION_ID,
    maxWatchMs: DEFAULT_ISSUANCE_SUCCESS_WATCH_MS,
    onSuccess: onIssuanceSuccess,
  });
  const issuanceSucceeded = pollStatus === 'success';

  // Guide "redirected automatically" → close the modal after Success.
  useEffect(() => {
    if (!issuanceSucceeded || !open) return;
    const timer = window.setTimeout(() => {
      setOpen(false);
      entryButtonRef.current?.focus();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [issuanceSucceeded, open]);

  const openModal = () => {
    setOpen(true);
    onStartIssuance();
  };

  const closeModal = () => {
    setOpen(false);
    onCancelIssuance();
    entryButtonRef.current?.focus();
  };

  return (
    <div className="dyou-touchpoint">
      <p className="dyou-touchpoint__hint">{copy.walletRequiredBeforeStart}</p>

      {limitWarning && (
        <div className="dyou-touchpoint__warning">
          <WarningState message={formatIssuanceLimitWarning(limitWarning)} />
        </div>
      )}

      <DyouAddButton
        ref={entryButtonRef}
        locale={locale}
        label={copy.buttonLabel}
        onClick={openModal}
      />

      {open && (
        <DyouIssuanceModal
          locale={locale}
          copy={copy}
          isLoading={isLoading}
          error={error}
          offerDeeplink={offerDeeplink}
          offerDeeplinkVal={offerDeeplinkVal}
          issuanceSucceeded={issuanceSucceeded}
          onClose={closeModal}
          onRenew={onRenewOffer}
        />
      )}
    </div>
  );
}
