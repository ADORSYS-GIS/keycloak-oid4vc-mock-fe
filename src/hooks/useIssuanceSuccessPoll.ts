import { useEffect, useRef, useState } from 'react';
import oid4vcService from '../services/oid4vc.service';
import {
  findNewMatchingCredential,
  snapshotCredentialIds,
  type IssuancePollStatus,
} from './issuanceSuccessPoll';

const DEFAULT_INTERVAL_MS = 2500;

/** Default watch window for poll-based Success. Expiry stops polling; it is never Success. */
export const DEFAULT_ISSUANCE_SUCCESS_WATCH_MS = 5 * 60 * 1000;

/**
 * Polls issued-credential-status while `enabled` and reports Success when a new
 * matching credential appears after the baseline snapshot. Stopping the poll
 * (disable, session change, or `maxWatchMs` expiry) is never treated as success.
 * Once Success is reached, it stays sticky until `enabled` becomes false or the
 * poll session identity changes (`targetUser` / credential configuration).
 * `onSuccess` fires once per sticky Success transition.
 */
export function useIssuanceSuccessPoll({
  enabled,
  targetUser,
  credentialConfigurationId,
  intervalMs = DEFAULT_INTERVAL_MS,
  maxWatchMs,
  onSuccess,
}: {
  enabled: boolean;
  targetUser?: string;
  credentialConfigurationId: string;
  intervalMs?: number;
  /** When set, stop watching after this duration without declaring Success. */
  maxWatchMs?: number;
  onSuccess?: () => void;
}): { status: IssuancePollStatus; matchedCredentialId: string | null } {
  const [status, setStatus] = useState<IssuancePollStatus>('idle');
  const [matchedCredentialId, setMatchedCredentialId] = useState<string | null>(null);
  const baselineRef = useRef<Set<string> | null>(null);
  const stickySuccessRef = useRef(false);
  const matchedIdRef = useRef<string | null>(null);
  const sessionKeyRef = useRef<string | null>(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (!enabled) {
      baselineRef.current = null;
      stickySuccessRef.current = false;
      matchedIdRef.current = null;
      sessionKeyRef.current = null;
      setStatus('idle');
      setMatchedCredentialId(null);
      return;
    }

    // Sticky Success is scoped to one holder + credential type. Changing either
    // starts a fresh watch so we never keep Success from a previous target.
    const sessionKey = `${targetUser ?? ''}::${credentialConfigurationId}`;
    if (sessionKeyRef.current !== sessionKey) {
      sessionKeyRef.current = sessionKey;
      stickySuccessRef.current = false;
      matchedIdRef.current = null;
      baselineRef.current = null;
      setMatchedCredentialId(null);
    }

    if (stickySuccessRef.current) {
      setStatus('success');
      setMatchedCredentialId(matchedIdRef.current);
      return;
    }

    // Effect may also restart on intervalMs / maxWatchMs. Drop any prior baseline
    // so we never match against a set from an interrupted poll cycle.
    baselineRef.current = null;
    setStatus('watching');
    setMatchedCredentialId(null);

    let cancelled = false;
    let timer: number | undefined;
    let watchTimer: number | undefined;

    const stopWatching = () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
      if (watchTimer !== undefined) window.clearTimeout(watchTimer);
    };

    const scheduleNext = () => {
      timer = window.setTimeout(() => {
        void tick();
      }, intervalMs);
    };

    const tick = async () => {
      try {
        const entries = await oid4vcService.getIssuedCredentialStatus(targetUser || undefined);
        if (cancelled) return;

        if (!baselineRef.current) {
          baselineRef.current = snapshotCredentialIds(entries);
          setStatus('watching');
          scheduleNext();
          return;
        }

        const match = findNewMatchingCredential(
          baselineRef.current,
          entries,
          credentialConfigurationId
        );
        // Re-check after the await so a just-expired watch cannot still flip to Success.
        if (match && !cancelled) {
          if (watchTimer !== undefined) window.clearTimeout(watchTimer);
          stickySuccessRef.current = true;
          matchedIdRef.current = match.credentialId;
          setMatchedCredentialId(match.credentialId);
          setStatus('success');
          onSuccessRef.current?.();
          return;
        }
      } catch (error) {
        console.warn('Issuance success poll failed', error);
      }

      if (!cancelled) scheduleNext();
    };

    if (maxWatchMs !== undefined) {
      watchTimer = window.setTimeout(() => {
        // Watch window ended with no match — stop polling; never Success.
        if (stickySuccessRef.current || cancelled) return;
        stopWatching();
        baselineRef.current = null;
        setStatus('idle');
        setMatchedCredentialId(null);
      }, maxWatchMs);
    }

    void tick();

    return () => {
      stopWatching();
    };
  }, [enabled, targetUser, credentialConfigurationId, intervalMs, maxWatchMs]);

  return { status, matchedCredentialId };
}
