import type { IssuedCredentialStatusEntry } from '../services/oid4vc.service';

export type IssuancePollStatus = 'idle' | 'watching' | 'success';

/**
 * Finds a credential issued after the baseline snapshot for the open dialog.
 * Matching is by new `credentialId` + credential configuration id.
 * Does not use elapsed time.
 */
export function findNewMatchingCredential(
  baselineIds: ReadonlySet<string>,
  entries: IssuedCredentialStatusEntry[],
  credentialConfigurationId: string
): IssuedCredentialStatusEntry | undefined {
  return entries.find((entry) => {
    if (!entry.credentialId || baselineIds.has(entry.credentialId)) return false;
    if (entry.credentialType !== credentialConfigurationId) return false;
    // Newly issued rows may be VALID or briefly UNKNOWN before mapping settles.
    return entry.status !== 'INVALID' && entry.status !== 'SUSPENDED';
  });
}

export function snapshotCredentialIds(entries: IssuedCredentialStatusEntry[]): Set<string> {
  return new Set(entries.map((entry) => entry.credentialId).filter(Boolean));
}
