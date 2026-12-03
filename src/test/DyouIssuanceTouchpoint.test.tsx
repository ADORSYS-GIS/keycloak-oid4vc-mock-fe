import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
    getCredentialOfferDeeplink.mockResolvedValue('openid-credential-offer://offer');
    getIssuedCredentialLimits.mockResolvedValue([]);
    getIssuedCredentials.mockResolvedValue([]);
    getIssuedCredentialStatus.mockResolvedValue([]);
    getRealmUsers.mockResolvedValue([]);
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
    expect(within(dialog).getByText(/Cannot open the wallet app/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'By reference' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'By value' })).toBeInTheDocument();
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
