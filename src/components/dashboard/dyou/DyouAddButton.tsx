import { forwardRef } from 'react';
import addButtonDe from '../../../assets/dyou/d-you-wallet_button_add_to_de.svg';
import addButtonEn from '../../../assets/dyou/d-you-wallet_button_add_to_en.svg';
import type { DyouLocale } from './copy';

const BUTTON_ASSETS: Record<DyouLocale, string> = {
  en: addButtonEn,
  de: addButtonDe,
};

type DyouAddButtonProps = {
  locale: DyouLocale;
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  /** When set, renders as a link that opens the wallet deeplink on this device. */
  href?: string;
};

export const DyouAddButton = forwardRef<HTMLButtonElement, DyouAddButtonProps>(
  function DyouAddButton({ locale, label, onClick, disabled = false, href }, ref) {
    const image = <img src={BUTTON_ASSETS[locale]} alt="" aria-hidden="true" draggable={false} />;

    if (href) {
      return (
        <a
          className="dyou-add-button"
          href={href}
          aria-label={label}
          aria-disabled={disabled || undefined}
          onClick={(event) => {
            if (disabled) {
              event.preventDefault();
              return;
            }
            onClick?.();
          }}
        >
          {image}
        </a>
      );
    }

    return (
      <button
        ref={ref}
        type="button"
        className="dyou-add-button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
      >
        {image}
      </button>
    );
  }
);
