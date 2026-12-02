import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import oid4vcService, {
  DEFAULT_CREDENTIAL_CONFIGURATION_ID,
  IS_DYOU_ISSUANCE_UI,
  type IssuedCredentialLimit,
} from '../services/oid4vc.service';
import type { UserProfile } from '../types';
import { CredentialOfferView } from './dashboard/CredentialOfferView';
import { CredentialsView } from './dashboard/CredentialsView';
import { DashboardHeader } from './dashboard/DashboardHeader';
import { DashboardTabs } from './dashboard/DashboardTabs';
import { RevocationDialog } from './dashboard/RevocationDialog';
import {
  buildDisplayCredentials,
  getCredentialLimitWarning,
  purgeLegacyCredentialViewState,
} from './dashboard/credentialViewState';
import { DyouIssuanceTouchpoint } from './dashboard/dyou/DyouIssuanceTouchpoint';
import { isRevocable, type DashboardTab, type DisplayIssuedCredential } from './dashboard/types';

// Dropdown labels read "First Last (username)"; users without a stored name fall
// back to their bare username.
const formatUserLabel = (user: UserProfile): string => {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return name ? `${name} (${user.username})` : `${user.username}`;
};

const Dashboard = () => {
  const { userProfile, logout, hasRole } = useAuth();
  const isAdmin = hasRole('credential-offer-create');
  // Applied admin target ('' = current user). Only set by the admin target selector.
  const [adminTargetUser, setAdminTargetUser] = useState('');
  const [realmUsers, setRealmUsers] = useState<UserProfile[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('offer');
  const [offerDeeplink, setOfferDeeplink] = useState<string | null>(null);
  const [offerDeeplinkVal, setOfferDeeplinkVal] = useState<string | null>(null);
  // Default UI prepares an offer on load (loading starts true). d-you UI waits for user action.
  const [isLoading, setIsLoading] = useState(!IS_DYOU_ISSUANCE_UI);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<DisplayIssuedCredential[]>([]);
  const [credentialsLoading, setCredentialsLoading] = useState(false);
  const [credentialsError, setCredentialsError] = useState<string | null>(null);
  const [revokingCredentialId, setRevokingCredentialId] = useState<string | null>(null);
  const [credentialToRevoke, setCredentialToRevoke] = useState<DisplayIssuedCredential | null>(
    null
  );
  const [revocationReason, setRevocationReason] = useState('');
  const [revocationReasonError, setRevocationReasonError] = useState<string | null>(null);
  const [importantNotesExpanded, setImportantNotesExpanded] = useState(true);
  const [credentialLimits, setCredentialLimits] = useState<IssuedCredentialLimit[]>([]);
  // Guards against out-of-order responses when the admin target changes, or a newer
  // load starts, while a request is still in flight. Only the latest request may update state.
  const offerRequestId = useRef(0);
  // Every credential load is numbered, and only the newest number may update the screen.
  // Each load's requests also share an AbortController, so an older load is cancelled
  // the moment a newer one starts — a load that started before a revocation must not
  // finish afterwards and mark the just-revoked credential Valid again.
  const credentialsRequestId = useRef(0);
  const credentialsAbortRef = useRef<AbortController | null>(null);

  // Older versions of this app saved revoked credentials in localStorage; delete that
  // leftover data once when the dashboard loads.
  useEffect(() => {
    purgeLegacyCredentialViewState();
  }, []);

  const getActiveTargetUser = useCallback((): string | undefined => {
    // applyAdminTarget trims on write, so the stored value needs no re-trim here.
    return adminTargetUser || undefined;
  }, [adminTargetUser]);

  const applyAdminTarget = (target: string) => {
    setAdminTargetUser(target.trim());
  };

  // Only admins need the realm user list; it backs the target-user dropdown.
  useEffect(() => {
    if (!isAdmin) return;

    let cancelled = false;
    setUsersLoading(true);
    setUsersError(null);

    oid4vcService
      .getRealmUsers()
      .then((users) => {
        if (!cancelled) setRealmUsers(users);
      })
      .catch((error) => {
        console.error('Failed to retrieve realm users', error);
        if (!cancelled) {
          setUsersError('Failed to load users. Please check your permissions and refresh.');
        }
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // The limits payload is advisory: if the plugin does not expose it, the
  // dashboard keeps working exactly as before (no warning shown).
  const loadCredentialLimits = useCallback(async () => {
    try {
      setCredentialLimits(await oid4vcService.getIssuedCredentialLimits(getActiveTargetUser()));
    } catch (error) {
      console.warn('Failed to retrieve credential issuance limits', error);
      setCredentialLimits([]);
    }
  }, [getActiveTargetUser]);

  const prepareQr = useCallback(async () => {
    const requestId = ++offerRequestId.current;
    setIsLoading(true);
    setError(null);
    void loadCredentialLimits();

    try {
      const targetUser = getActiveTargetUser();
      const [offerLink, offerLinkVal] = await Promise.all([
        oid4vcService.getCredentialOfferDeeplink(true, undefined, targetUser),
        oid4vcService.getCredentialOfferDeeplink(false, undefined, targetUser),
      ]);

      if (requestId !== offerRequestId.current) return;
      setOfferDeeplink(offerLink);
      setOfferDeeplinkVal(offerLinkVal);
    } catch (error) {
      if (requestId !== offerRequestId.current) return;
      console.error('Failed to retrieve credential offer', error);
      setError('Failed to retrieve credential offer. Please try again.');
    } finally {
      if (requestId === offerRequestId.current) setIsLoading(false);
    }
  }, [getActiveTargetUser, loadCredentialLimits]);

  // d-you UI creates/refreshes the offer only when the user starts issuance.
  // Default UI keeps preparing the offer when the dashboard (or admin target) loads.
  const startDyouIssuance = useCallback(() => {
    setOfferDeeplink(null);
    setOfferDeeplinkVal(null);
    void prepareQr();
  }, [prepareQr]);

  // Closing the d-you modal abandons the client flow: ignore in-flight offer responses
  // and clear local offer state. Server-created offers are not revoked here.
  const cancelDyouIssuance = useCallback(() => {
    offerRequestId.current += 1;
    setIsLoading(false);
    setError(null);
    setOfferDeeplink(null);
    setOfferDeeplinkVal(null);
  }, []);

  // Cancels any credential load that is still running, then hands out the number and
  // cancellation signal the next load will use.
  const beginCredentialsLoad = useCallback((): { requestId: number; signal: AbortSignal } => {
    credentialsAbortRef.current?.abort();
    const abortController = new AbortController();
    credentialsAbortRef.current = abortController;
    return { requestId: ++credentialsRequestId.current, signal: abortController.signal };
  }, []);

  const loadIssuedCredentials = useCallback(async () => {
    // Cancel any load still running, then number this one. From here on, only this
    // newest load is allowed to update the list, the error message, or the spinner.
    const { requestId, signal } = beginCredentialsLoad();
    setCredentialsLoading(true);
    setCredentialsError(null);

    try {
      const targetUser = getActiveTargetUser();

      // One plugin call returns each credential with metadata, status, and mapping fields.
      // A failed call leaves nothing to render. Leftover notice is derived in CredentialsView.
      const issuedCredentials = targetUser
        ? await oid4vcService.getIssuedCredentialsFor(targetUser, signal)
        : await oid4vcService.getIssuedCredentials(signal);
      if (requestId !== credentialsRequestId.current) return;
      setCredentials(buildDisplayCredentials(issuedCredentials));
    } catch (error) {
      if (requestId !== credentialsRequestId.current) return;
      console.error('Failed to retrieve issued credentials', error);
      setCredentialsError('Failed to retrieve issued credentials. Please try again.');
    } finally {
      if (requestId === credentialsRequestId.current) {
        setCredentialsLoading(false);
      }
    }
  }, [beginCredentialsLoad, getActiveTargetUser]);

  useEffect(() => {
    if (IS_DYOU_ISSUANCE_UI) {
      // Still load quota warnings for the entry screen; do not create an offer yet.
      void loadCredentialLimits();
      return;
    }
    prepareQr();
  }, [prepareQr, loadCredentialLimits]);

  useEffect(() => {
    if (activeTab === 'credentials') {
      loadIssuedCredentials();
    }
  }, [activeTab, loadIssuedCredentials]);

  // After poll-based Success: refresh quota warning and warm the credentials list.
  const handleIssuanceSuccess = useCallback(() => {
    void loadCredentialLimits();
    void loadIssuedCredentials();
  }, [loadCredentialLimits, loadIssuedCredentials]);

  const openRevocationDialog = (credential: DisplayIssuedCredential) => {
    if (!credential.id) {
      setCredentialsError(
        'This credential cannot be revoked because it has no issued credential id.'
      );
      return;
    }
    if (!isRevocable(credential.status)) {
      return;
    }

    setCredentialToRevoke(credential);
    setRevocationReason('');
    setRevocationReasonError(null);
    setImportantNotesExpanded(true);
  };

  const resetRevocationDialog = () => {
    setCredentialToRevoke(null);
    setRevocationReason('');
    setRevocationReasonError(null);
  };

  const closeRevocationDialog = () => {
    // Cancel must not clear dialog state while a revoke request is in flight.
    if (revokingCredentialId) return;
    resetRevocationDialog();
  };

  const confirmRevocation = async () => {
    if (!credentialToRevoke?.id) return;
    if (!isRevocable(credentialToRevoke.status)) return;

    const reason = revocationReason.trim();
    if (!reason) {
      setRevocationReasonError('Reason for revocation is required.');
      return;
    }

    setRevokingCredentialId(credentialToRevoke.id);
    setCredentialsError(null);
    setRevocationReasonError(null);

    try {
      await oid4vcService.revokeIssuedCredential(credentialToRevoke.id, reason);
      // Optimistic UI: keep the row visible as Revoked without waiting for a refresh.
      // Revoking frees a quota slot, so refresh limits to clear the warning.
      loadCredentialLimits();
      setCredentials((currentCredentials) =>
        currentCredentials.map((issuedCredential) =>
          issuedCredential.id === credentialToRevoke.id
            ? {
                ...issuedCredential,
                status: 'revoked',
                revoked: true,
                serverStatus: 'INVALID',
              }
            : issuedCredential
        )
      );
      resetRevocationDialog();
      // Reload the list from the server. The reload replaces the temporary Revoked badge
      // with what the server now says, and cancels any older load still running so it
      // cannot mark the credential Valid again.
      void loadIssuedCredentials();
    } catch (error) {
      console.error('Failed to revoke issued credential', error);
      setCredentialsError('Failed to revoke issued credential. Please try again.');
    } finally {
      setRevokingCredentialId(null);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--color-bg)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <DashboardHeader userProfile={userProfile} onLogout={logout} />

      <main
        style={{
          flex: 1,
          padding: '32px 24px',
          display: 'flex',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '880px',
          }}
        >
          {isAdmin && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                marginBottom: '16px',
                padding: '14px 16px',
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
              }}
            >
              <label
                htmlFor="admin-target-user"
                style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text)' }}
              >
                On behalf of user
              </label>
              <select
                id="admin-target-user"
                value={adminTargetUser}
                disabled={usersLoading || realmUsers.length === 0}
                onChange={(event) => applyAdminTarget(event.target.value)}
                style={{
                  flex: '1',
                  minWidth: '220px',
                  padding: '9px 12px',
                  fontSize: '0.9rem',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-surface)',
                  color: 'var(--color-text)',
                  cursor: usersLoading ? 'wait' : 'pointer',
                }}
              >
                <option value="">{userProfile ? formatUserLabel(userProfile) : 'me'}</option>
                {/* The first option is the logged-in user themselves, so they are not
                    rendered again as a second entry in the list. */}
                {realmUsers
                  .filter(
                    (user) => user.username?.toLowerCase() !== userProfile?.username?.toLowerCase()
                  )
                  .map((user) => (
                    <option key={user.id ?? user.username} value={user.username}>
                      {formatUserLabel(user)}
                    </option>
                  ))}
              </select>
              {usersError && (
                <span style={{ fontSize: '0.85rem', color: 'var(--color-danger)' }}>
                  {usersError}
                </span>
              )}
              {adminTargetUser && (
                <span style={{ fontSize: '0.85rem', color: 'var(--color-muted)' }}>
                  Managing credentials for <strong>{adminTargetUser}</strong>
                </span>
              )}
            </div>
          )}

          <DashboardTabs activeTab={activeTab} onTabChange={setActiveTab} />

          {activeTab === 'offer' ? (
            IS_DYOU_ISSUANCE_UI ? (
              <DyouIssuanceTouchpoint
                isLoading={isLoading}
                error={error}
                offerDeeplink={offerDeeplink}
                offerDeeplinkVal={offerDeeplinkVal}
                limitWarning={getCredentialLimitWarning(
                  credentialLimits,
                  DEFAULT_CREDENTIAL_CONFIGURATION_ID
                )}
                targetUser={getActiveTargetUser()}
                onStartIssuance={startDyouIssuance}
                onRenewOffer={prepareQr}
                onCancelIssuance={cancelDyouIssuance}
                onIssuanceSuccess={handleIssuanceSuccess}
              />
            ) : (
              <CredentialOfferView
                isLoading={isLoading}
                error={error}
                offerDeeplink={offerDeeplink}
                offerDeeplinkVal={offerDeeplinkVal}
                limitWarning={getCredentialLimitWarning(
                  credentialLimits,
                  DEFAULT_CREDENTIAL_CONFIGURATION_ID
                )}
                targetUser={getActiveTargetUser()}
                onRetry={prepareQr}
                onIssuanceSuccess={handleIssuanceSuccess}
              />
            )
          ) : (
            <CredentialsView
              credentials={credentials}
              credentialsLoading={credentialsLoading}
              credentialsError={credentialsError}
              revokingCredentialId={revokingCredentialId}
              forUser={getActiveTargetUser()}
              onRefresh={loadIssuedCredentials}
              onRevoke={openRevocationDialog}
            />
          )}
        </div>
      </main>

      {credentialToRevoke && (
        <RevocationDialog
          credential={credentialToRevoke}
          reason={revocationReason}
          reasonError={revocationReasonError}
          importantNotesExpanded={importantNotesExpanded}
          isRevoking={revokingCredentialId === credentialToRevoke.id}
          onReasonChange={(value) => {
            setRevocationReason(value);
            if (value.trim()) setRevocationReasonError(null);
          }}
          onToggleImportantNotes={() => setImportantNotesExpanded((expanded) => !expanded)}
          onCancel={closeRevocationDialog}
          onConfirm={confirmRevocation}
        />
      )}
    </div>
  );
};

export default Dashboard;
