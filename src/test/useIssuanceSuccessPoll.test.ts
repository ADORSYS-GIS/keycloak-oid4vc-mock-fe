import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIssuanceSuccessPoll } from '../hooks/useIssuanceSuccessPoll';

const getIssuedCredentialStatus = vi.fn();

vi.mock('../services/oid4vc.service', () => ({
  default: {
    getIssuedCredentialStatus: (...args: unknown[]) => getIssuedCredentialStatus(...args),
  },
}));

describe('useIssuanceSuccessPoll', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('baselines per targetUser, reports Success on a new id, and clears sticky Success on switch', async () => {
    getIssuedCredentialStatus.mockImplementation(async (targetUser?: string) => {
      if (targetUser === 'alice') {
        return [{ credentialId: 'alice-1', credentialType: 'IdentityCredential', status: 'VALID' }];
      }
      return [{ credentialId: 'bob-1', credentialType: 'IdentityCredential', status: 'VALID' }];
    });

    const { result, rerender } = renderHook(
      ({ targetUser }) =>
        useIssuanceSuccessPoll({
          enabled: true,
          targetUser,
          credentialConfigurationId: 'IdentityCredential',
          intervalMs: 2500,
        }),
      { initialProps: { targetUser: 'alice' } }
    );

    await waitFor(() => expect(result.current.status).toBe('watching'));

    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'alice-1', credentialType: 'IdentityCredential', status: 'VALID' },
      { credentialId: 'alice-new', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600);
    });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.matchedCredentialId).toBe('alice-new');

    // Switching holder must drop sticky Success and not treat bob's existing id as a match.
    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'bob-1', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);
    rerender({ targetUser: 'bob' });
    await waitFor(() => expect(result.current.status).toBe('watching'));
    expect(result.current.matchedCredentialId).toBeNull();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600);
    });
    expect(result.current.status).toBe('watching');

    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'bob-1', credentialType: 'IdentityCredential', status: 'VALID' },
      { credentialId: 'bob-2', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2600);
    });
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.matchedCredentialId).toBe('bob-2');
  });

  it('does not treat elapsed time or disabling the poll as success', async () => {
    const onSuccess = vi.fn();
    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'existing', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);

    const { result, rerender } = renderHook(
      ({ enabled }) =>
        useIssuanceSuccessPoll({
          enabled,
          credentialConfigurationId: 'IdentityCredential',
          intervalMs: 2500,
          onSuccess,
        }),
      { initialProps: { enabled: true } }
    );

    await waitFor(() => expect(result.current.status).toBe('watching'));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500 * 5);
    });
    expect(result.current.status).toBe('watching');
    expect(result.current.matchedCredentialId).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();

    rerender({ enabled: false });
    await waitFor(() => expect(result.current.status).toBe('idle'));
    expect(result.current.matchedCredentialId).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('stops the watch after maxWatchMs without declaring Success', async () => {
    const onSuccess = vi.fn();
    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'existing', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);

    const { result } = renderHook(() =>
      useIssuanceSuccessPoll({
        enabled: true,
        credentialConfigurationId: 'IdentityCredential',
        intervalMs: 2500,
        maxWatchMs: 8000,
        onSuccess,
      })
    );

    await waitFor(() => expect(result.current.status).toBe('watching'));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    await waitFor(() => expect(result.current.status).toBe('idle'));
    expect(result.current.matchedCredentialId).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();
    const callsAfterStop = getIssuedCredentialStatus.mock.calls.length;

    // A credential appearing after the window must not revive Success.
    getIssuedCredentialStatus.mockResolvedValue([
      { credentialId: 'existing', credentialType: 'IdentityCredential', status: 'VALID' },
      { credentialId: 'too-late', credentialType: 'IdentityCredential', status: 'VALID' },
    ]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(result.current.status).toBe('idle');
    expect(onSuccess).not.toHaveBeenCalled();
    expect(getIssuedCredentialStatus.mock.calls.length).toBe(callsAfterStop);
  });
});
