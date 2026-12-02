import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Dashboard from '../components/Dashboard';
import { AuthContext } from '../context/AuthContext';
import type { AuthContextType } from '../types';

const getIssuedCredentials = vi.fn();
const getIssuedCredentialStatus = vi.fn();
const getRealmUsers = vi.fn();
const revokeIssuedCredential = vi.fn();
const getCredentialOfferDeeplink = vi.fn();
const getIssuedCredentialLimits = vi.fn();

vi.mock('../services/oid4vc.service', () => ({
  IS_PRE_AUTHORIZED_FLOW: true,
  IS_DYOU_ISSUANCE_UI: true,
  DEFAULT_CREDENTIAL_CONFIGURATION_ID: 'IdentityCredential',
  default: {
    getIssuedCredentials: (...args: unknown[]) => getIssuedCredentials(...args),
    getIssuedCredentialStatus: (...args: unknown[]) => getIssuedCredentialStatus(...args),
    getIssuedCredentialLimits: (...args: unknown[]) => getIssuedCredentialLimits(...args),
    getRealmUsers: (...args: unknown[]) => getRealmUsers(...args),
    revokeIssuedCredential: (...args: unknown[]) => revokeIssuedCredential(...args),
    getCredentialOfferDeeplink: (...args: unknown[]) => getCredentialOfferDeeplink(...args),
  },
}));

const authContext: AuthContextType = {
  isAuthenticated: true,
  isLoading: false,
  userProfile: { username: 'francis', firstName: 'Francis', lastName: 'Pouatcha', id: 'u-francis' },
  login: vi.fn(),
  logout: vi.fn(),
  getToken: () => 'test-token',
  hasRole: () => false,
};

describe('d-you issuance touchpoint (flag on)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    getCredentialOfferDeeplink.mockResolvedValue('openid-credential-offer://offer');
    getIssuedCredentialLimits.mockResolvedValue([]);
    getIssuedCredentials.mockResolvedValue([]);
    getIssuedCredentialStatus.mockResolvedValue([]);
    getRealmUsers.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not create an offer on dashboard load', async () => {
    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    expect(await screen.findByRole('button', { name: 'Add to d-you Wallet' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(getIssuedCredentialLimits).toHaveBeenCalled());
    expect(getCredentialOfferDeeplink).not.toHaveBeenCalled();
  });

  it('creates the offer when the user opens the issuance modal', async () => {
    const user = userEvent.setup();
    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Add credential now')).toBeInTheDocument();
    await waitFor(() => expect(getCredentialOfferDeeplink).toHaveBeenCalled());
    expect(getCredentialOfferDeeplink).toHaveBeenCalledWith(true, undefined, undefined);
    expect(getCredentialOfferDeeplink).toHaveBeenCalledWith(false, undefined, undefined);

    expect(
      within(dialog).getByText(/Using the d-you Wallet on another device/i)
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/Using the d-you Wallet on this device/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
      'href',
      'openid-credential-offer://offer'
    );
    expect(
      within(dialog).getByRole('link', { name: 'What is the d-you Wallet?' })
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/open this offer on another device/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'By reference' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'By value' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('img', {
        name: /Credential offer QR code/i,
      })
    ).toBeInTheDocument();
  });

  it('closes the modal with Escape and returns focus to the entry button', async () => {
    const user = userEvent.setup();
    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    const entry = await screen.findByRole('button', { name: 'Add to d-you Wallet' });
    await user.click(entry);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(entry).toHaveFocus();
  });

  it('ignores in-flight offer results after the modal is closed', async () => {
    const user = userEvent.setup();
    const pending: Array<(value: string) => void> = [];
    getCredentialOfferDeeplink.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          pending.push(resolve);
        })
    );

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    const entry = await screen.findByRole('button', { name: 'Add to d-you Wallet' });
    await user.click(entry);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(pending.length).toBeGreaterThanOrEqual(2));

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    pending.splice(0).forEach((resolve) => resolve('openid-credential-offer://stale'));
    getCredentialOfferDeeplink.mockResolvedValue('openid-credential-offer://fresh');

    await user.click(entry);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://fresh'
      )
    );
  });

  it('shows a manual copy field when clipboard write fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('denied'));

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Copy offer link' })).toBeEnabled()
    );

    await user.click(within(dialog).getByRole('button', { name: 'Copy offer link' }));

    expect(await within(dialog).findByText(/Could not copy automatically/i)).toBeInTheDocument();
    const offerInput = within(dialog).getByLabelText('Credential offer link') as HTMLInputElement;
    expect(offerInput).toHaveValue('openid-credential-offer://offer');
    await waitFor(() => expect(offerInput).toHaveFocus());
    expect(offerInput.selectionStart).toBe(0);
    expect(offerInput.selectionEnd).toBe(offerInput.value.length);
    offerInput.blur();
    fireEvent.focus(offerInput);
    expect(offerInput.selectionStart).toBe(0);
    expect(offerInput.selectionEnd).toBe(offerInput.value.length);
  });

  it('clears copy error state when the offer is renewed or format changes', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    getCredentialOfferDeeplink
      .mockResolvedValueOnce('openid-credential-offer://by-ref-1')
      .mockResolvedValueOnce('openid-credential-offer://by-val-1')
      .mockResolvedValueOnce('openid-credential-offer://by-ref-2')
      .mockResolvedValueOnce('openid-credential-offer://by-val-2');

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Copy offer link' })).toBeEnabled()
    );

    await user.click(within(dialog).getByRole('button', { name: 'Copy offer link' }));
    expect(await within(dialog).findByText(/Could not copy automatically/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Credential offer link')).toBeInTheDocument();

    // Switching format away and back clears the previous offer's copy error and manual copy input
    await user.click(within(dialog).getByRole('button', { name: 'By value' }));
    expect(within(dialog).queryByText(/Could not copy automatically/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Credential offer link')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'By reference' }));
    expect(within(dialog).queryByText(/Could not copy automatically/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Credential offer link')).not.toBeInTheDocument();

    // Trigger copy failure again, then renew the offer
    await user.click(within(dialog).getByRole('button', { name: 'By value' }));
    await user.click(within(dialog).getByRole('button', { name: 'Copy offer link' }));
    expect(await within(dialog).findByText(/Could not copy automatically/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Credential offer link')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Renew credential offer' }));
    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://by-val-2'
      )
    );
    expect(within(dialog).queryByText(/Could not copy automatically/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Credential offer link')).not.toBeInTheDocument();
  });

  it('shows an error and renews after offer creation fails', async () => {
    const user = userEvent.setup();
    getCredentialOfferDeeplink
      .mockRejectedValueOnce(new Error('offer failed'))
      .mockRejectedValueOnce(new Error('offer failed'))
      .mockResolvedValue('openid-credential-offer://recovered');

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      await within(dialog).findByText(/Failed to retrieve credential offer/i)
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Renew credential offer' }));
    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://recovered'
      )
    );
  });

  it('switches between distinct by-reference and by-value offers', async () => {
    const user = userEvent.setup();
    getCredentialOfferDeeplink.mockImplementation((byReference: boolean) =>
      Promise.resolve(
        byReference ? 'openid-credential-offer://by-ref' : 'openid-credential-offer://by-val'
      )
    );

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');

    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://by-ref'
      )
    );
    expect(within(dialog).getByRole('button', { name: 'By reference' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(within(dialog).getByRole('button', { name: 'By value' }));
    expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
      'href',
      'openid-credential-offer://by-val'
    );
    expect(within(dialog).getByRole('button', { name: 'By value' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(within(dialog).getByRole('button', { name: 'By reference' }));
    expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
      'href',
      'openid-credential-offer://by-ref'
    );
  });

  it('renders German issuance copy when the browser locale is de', async () => {
    const user = userEvent.setup();
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('de-DE');

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Hinzufügen zu d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');

    expect(within(dialog).getByText('Jetzt Nachweis hinzufügen')).toBeInTheDocument();
    await waitFor(() =>
      expect(
        within(dialog).getByRole('link', { name: 'Hinzufügen zu d-you Wallet' })
      ).toBeInTheDocument()
    );
    expect(within(dialog).getByRole('button', { name: 'Per Referenz' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Per Wert' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Offer-Link kopieren' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('link', { name: 'Was ist die d-you Wallet?' })
    ).toBeInTheDocument();
  });

  it('renders localized German error text when offer creation fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('de-DE');
    getCredentialOfferDeeplink
      .mockRejectedValueOnce(new Error('offer failed'))
      .mockRejectedValueOnce(new Error('offer failed'));

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Hinzufügen zu d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      await within(dialog).findByText(
        'Credential Offer konnte nicht geladen werden. Bitte versuche es erneut.'
      )
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText(/Failed to retrieve credential offer/i)
    ).not.toBeInTheDocument();
  });

  it('shows an issuance limit warning on the entry screen', async () => {
    getIssuedCredentialLimits.mockResolvedValue([
      {
        credentialConfigurationId: 'IdentityCredential',
        max: 1,
        remaining: 0,
        activeCount: 1,
        overflowPolicy: 'REJECT',
      },
    ]);

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    expect(await screen.findByText(/reached the issuance limit/i)).toBeInTheDocument();
  });

  it('announces a successful clipboard copy', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Copy offer link' })).toBeEnabled()
    );

    await user.click(within(dialog).getByRole('button', { name: 'Copy offer link' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(within(dialog).getByRole('button', { name: 'Copied' })).toBeInTheDocument();
    expect(
      within(dialog).getByText('Copied', { selector: '.dyou-modal__copy-status' })
    ).toBeInTheDocument();

    await waitFor(
      () =>
        expect(within(dialog).getByRole('button', { name: 'Copy offer link' })).toBeInTheDocument(),
      { timeout: 3000 }
    );
  });

  it('falls back to by-value when only that offer is available', async () => {
    const user = userEvent.setup();
    getCredentialOfferDeeplink.mockImplementation((byReference: boolean) =>
      Promise.resolve(byReference ? '' : 'openid-credential-offer://by-val-only')
    );

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://by-val-only'
      )
    );
    expect(within(dialog).getByRole('button', { name: 'By reference' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'By value' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('shows renew when the offer payload is empty', async () => {
    const user = userEvent.setup();
    getCredentialOfferDeeplink.mockResolvedValue('');

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Renew credential offer' })).toBeEnabled()
    );
    expect(
      within(dialog).queryByRole('link', { name: 'Add to d-you Wallet' })
    ).not.toBeInTheDocument();
  });

  it('keeps by-reference when by-value is unavailable', async () => {
    const user = userEvent.setup();
    getCredentialOfferDeeplink.mockImplementation((byReference: boolean) =>
      Promise.resolve(byReference ? 'openid-credential-offer://by-ref-only' : '')
    );

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('link', { name: 'Add to d-you Wallet' })).toHaveAttribute(
        'href',
        'openid-credential-offer://by-ref-only'
      )
    );
    expect(within(dialog).getByRole('button', { name: 'By value' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('wraps focus with Tab and Shift+Tab inside the modal', async () => {
    const user = userEvent.setup();
    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Copy offer link' })).toBeEnabled()
    );

    const close = within(dialog).getByRole('button', { name: 'Close' });
    close.focus();
    await user.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(within(dialog).getByRole('link', { name: 'What is the d-you Wallet?' })).toHaveFocus();

    within(dialog).getByRole('link', { name: 'What is the d-you Wallet?' }).focus();
    await user.tab();
    expect(close).toHaveFocus();

    const outside = document.createElement('button');
    outside.textContent = 'outside';
    document.body.appendChild(outside);
    outside.focus();
    expect(dialog.contains(document.activeElement)).toBe(false);
    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.tab({ shift: true });
    outside.focus();
    await user.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    const nativeQuery = dialog.querySelectorAll.bind(dialog);
    const querySpy = vi.spyOn(dialog, 'querySelectorAll').mockImplementation(((
      selectors: string
    ) => {
      if (String(selectors).includes('button:not([disabled])')) {
        return [] as unknown as NodeListOf<Element>;
      }
      return nativeQuery(selectors);
    }) as typeof dialog.querySelectorAll);
    await user.tab();
    querySpy.mockRestore();
    outside.remove();
  });

  it('keeps keyboard focus inside the modal after renew enters loading', async () => {
    const user = userEvent.setup();
    let releaseRenew: ((value: string) => void) | undefined;
    getCredentialOfferDeeplink
      .mockResolvedValueOnce('openid-credential-offer://by-ref')
      .mockResolvedValueOnce('openid-credential-offer://by-val')
      .mockImplementationOnce(
        () =>
          new Promise<string>((resolve) => {
            releaseRenew = resolve;
          })
      )
      .mockResolvedValueOnce('openid-credential-offer://by-val-renewed');

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Renew credential offer' })).toBeEnabled()
    );

    await user.click(within(dialog).getByRole('button', { name: 'Renew credential offer' }));
    expect(within(dialog).getByText(/Preparing credential offer/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });

    await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);

    releaseRenew?.('openid-credential-offer://by-ref-renewed');
    await waitFor(() =>
      expect(
        within(dialog).getByRole('button', { name: 'Renew credential offer' })
      ).toBeInTheDocument()
    );
  });

  it('shows guide Success when a new matching credential appears', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    getIssuedCredentialStatus.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        credentialId: 'cred-new',
        credentialType: 'IdentityCredential',
        status: 'VALID',
      },
    ]);

    render(
      <AuthContext.Provider value={authContext}>
        <Dashboard />
      </AuthContext.Provider>
    );

    await user.click(await screen.findByRole('button', { name: 'Add to d-you Wallet' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByText('Add credential now')).toBeInTheDocument());
    await waitFor(() => expect(getIssuedCredentialStatus).toHaveBeenCalled());

    await vi.advanceTimersByTimeAsync(2600);

    await waitFor(() =>
      expect(within(dialog).getByText('Credential added successfully!')).toBeInTheDocument()
    );
    expect(within(dialog).getByText('You will be redirected automatically.')).toBeInTheDocument();
    expect(within(dialog).queryByText('Add credential now')).not.toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(2500);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    vi.useRealTimers();
  });
});
