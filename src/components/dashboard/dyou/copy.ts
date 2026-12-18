export type DyouLocale = 'en' | 'de';

export type DyouIssuanceCopy = {
  buttonLabel: string;
  title: string;
  otherDevicePrompt: string;
  divider: string;
  sameDevicePrompt: string;
  infoLinkLabel: string;
  infoLinkHref: string;
  closeLabel: string;
  walletRequiredBeforeStart: string;
  walletUnavailableHint: string;
  qrAccessibleName: string;
  preparingOfferLabel: string;
  renewOfferLabel: string;
  byReference: string;
  byValue: string;
  offerFormatLabel: string;
  copyOfferLinkLabel: string;
  copyOfferLinkCopied: string;
  copyOfferLinkFailed: string;
  offerLinkInputLabel: string;
  offerLoadError: string;
  successTitle: string;
  successText: string;
};

const COPY: Record<DyouLocale, DyouIssuanceCopy> = {
  en: {
    buttonLabel: 'Add to d-you Wallet',
    title: 'Add credential now',
    otherDevicePrompt: 'Using the d-you Wallet on another device? Then scan this QR code.',
    divider: 'or',
    sameDevicePrompt: 'Using the d-you Wallet on this device?',
    infoLinkLabel: 'What is the d-you Wallet?',
    infoLinkHref: 'https://eudi-wallet.gov.de',
    closeLabel: 'Close',
    walletRequiredBeforeStart: 'You need the d-you Wallet app to complete this step.',
    walletUnavailableHint: 'Want to open this offer on another device? Copy the link below.',
    qrAccessibleName:
      'Credential offer QR code. Use the Add to d-you Wallet button if you cannot scan.',
    preparingOfferLabel: 'Preparing credential offer…',
    renewOfferLabel: 'Renew credential offer',
    byReference: 'By reference',
    byValue: 'By value',
    offerFormatLabel: 'Offer format',
    copyOfferLinkLabel: 'Copy offer link',
    copyOfferLinkCopied: 'Copied',
    copyOfferLinkFailed: 'Could not copy automatically. Select and copy the link below.',
    offerLinkInputLabel: 'Credential offer link',
    offerLoadError: 'Failed to retrieve credential offer. Please try again.',
    successTitle: 'Credential added successfully!',
    successText: 'You will be redirected automatically.',
  },
  de: {
    buttonLabel: 'Hinzufügen zu d-you Wallet',
    title: 'Jetzt Nachweis hinzufügen',
    otherDevicePrompt:
      'Du nutzt die d-you Wallet auf einem anderen Gerät? Dann scanne diesen QR-Code.',
    divider: 'oder',
    sameDevicePrompt: 'Du nutzt die d-you Wallet auf diesem Gerät?',
    infoLinkLabel: 'Was ist die d-you Wallet?',
    infoLinkHref: 'https://eudi-wallet.gov.de',
    closeLabel: 'Schließen',
    walletRequiredBeforeStart: 'Du brauchst die d-you Wallet App, um diesen Schritt abzuschließen.',
    walletUnavailableHint:
      'Möchtest du dieses Angebot auf einem anderen Gerät öffnen? Kopiere den Link unten.',
    qrAccessibleName:
      'QR-Code für das Credential Offer. Nutze die Schaltfläche Hinzufügen zu d-you Wallet, wenn du nicht scannen kannst.',
    preparingOfferLabel: 'Credential Offer wird vorbereitet…',
    renewOfferLabel: 'Credential Offer erneuern',
    byReference: 'Per Referenz',
    byValue: 'Per Wert',
    offerFormatLabel: 'Offer-Format',
    copyOfferLinkLabel: 'Offer-Link kopieren',
    copyOfferLinkCopied: 'Kopiert',
    copyOfferLinkFailed:
      'Automatisches Kopieren fehlgeschlagen. Link unten markieren und kopieren.',
    offerLinkInputLabel: 'Credential-Offer-Link',
    offerLoadError: 'Credential Offer konnte nicht geladen werden. Bitte versuche es erneut.',
    successTitle: 'Nachweis erfolgreich hinzugefügt!',
    successText: 'Du wirst automatisch zurückgeleitet.',
  },
};

export function resolveDyouLocale(language = navigator.language): DyouLocale {
  return language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export function getDyouIssuanceCopy(locale: DyouLocale = resolveDyouLocale()): DyouIssuanceCopy {
  return COPY[locale];
}
