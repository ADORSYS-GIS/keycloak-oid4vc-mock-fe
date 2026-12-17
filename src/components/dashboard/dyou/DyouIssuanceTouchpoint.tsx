import { useRef, useState } from 'react';
import type { IssuedCredentialLimit } from '../../../services/oid4vc.service';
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
  onStartIssuance,
  onRenewOffer,
  onCancelIssuance,
}: {
  isLoading: boolean;
  error: string | null;
  offerDeeplink: string | null;
  offerDeeplinkVal: string | null;
  limitWarning: IssuedCredentialLimit | null;
  onStartIssuance: () => void;
  onRenewOffer: () => void;
  onCancelIssuance: () => void;
}) {
  const locale = resolveDyouLocale();
  const copy = getDyouIssuanceCopy(locale);
  const [open, setOpen] = useState(false);
  const entryButtonRef = useRef<HTMLButtonElement>(null);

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
          onClose={closeModal}
          onRenew={onRenewOffer}
        />
      )}
    </div>
  );
}
