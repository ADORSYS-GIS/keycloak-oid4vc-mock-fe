import { describe, expect, it } from 'vitest';
import { findNewMatchingCredential, snapshotCredentialIds } from '../hooks/issuanceSuccessPoll';
import type { IssuedCredentialStatusEntry } from '../services/oid4vc.service';

const entry = (
  overrides: Partial<IssuedCredentialStatusEntry> &
    Pick<IssuedCredentialStatusEntry, 'credentialId'>
): IssuedCredentialStatusEntry => ({
  status: 'VALID',
  credentialType: 'IdentityCredential',
  ...overrides,
});

describe('issuanceSuccessPoll matching', () => {
  it('snapshots ids and matches only a new credential of the configured type', () => {
    expect(
      snapshotCredentialIds([
        entry({ credentialId: 'a' }),
        entry({ credentialId: 'b' }),
        entry({ credentialId: '' }),
      ])
    ).toEqual(new Set(['a', 'b']));

    const baseline = new Set(['existing']);
    expect(
      findNewMatchingCredential(
        baseline,
        [
          entry({ credentialId: 'existing' }),
          entry({ credentialId: 'other', credentialType: 'OtherCredential' }),
          entry({ credentialId: 'bad', status: 'INVALID' }),
          entry({ credentialId: 'paused', status: 'SUSPENDED' }),
          entry({ credentialId: 'fresh', status: 'UNKNOWN' }),
        ],
        'IdentityCredential'
      )?.credentialId
    ).toBe('fresh');
  });
});
