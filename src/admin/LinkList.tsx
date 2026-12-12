import { useState } from 'react';
import { Ban, Copy, History, Lock, RefreshCw } from 'lucide-react';
import { statusOf, type AccessLogEntry, type ShareLink } from '../../shared/shareLinks';
import { messageFor } from '../errors';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { EmptyState } from '../ui/EmptyState';
import { toast } from '../ui/toastStore';
import { useAdminStore } from './adminStore';
import { ConfirmDialog } from './ConfirmDialog';
import { copyText } from './copyText';
import { addressOf, formatDate, formatRelative, formatViews, STATUS_LABELS } from './linkText';
import { Panel } from './Panel';
import { useNow } from './useNow';
import styles from './LinkList.module.css';

export function LinkList() {
  const links = useAdminStore((state) => state.links);
  const load = useAdminStore((state) => state.load);
  const revokeLink = useAdminStore((state) => state.revokeLink);
  const [revoking, setRevoking] = useState<ShareLink | null>(null);
  const now = useNow();

  return (
    <Panel
      title="Your links"
      action={
        <Button size="sm" variant="ghost" icon={<RefreshCw />} onClick={() => void load()}>
          Refresh
        </Button>
      }
    >
      {links.length === 0 ? (
        <EmptyState
          title="No links yet"
          description="Create one to show a client the concepts you choose."
        />
      ) : (
        <ul>
          {links.map((link) => (
            <LinkItem key={link.token} link={link} now={now} onRevoke={() => setRevoking(link)} />
          ))}
        </ul>
      )}
      <ConfirmDialog
        target={revoking}
        title="Revoke this link?"
        action="Revoke link"
        success="Link revoked"
        failure="Couldn’t revoke the link"
        onConfirm={(link) => revokeLink(link.token)}
        onClose={() => setRevoking(null)}
      >
        {(link) =>
          `“${link.name}” stops working straight away, also for anyone who has it open. You can’t undo this, but you can create a new link.`
        }
      </ConfirmDialog>
    </Panel>
  );
}

interface LinkItemProps {
  link: ShareLink;
  now: number;
  onRevoke: () => void;
}

function LinkItem({ link, now, onRevoke }: LinkItemProps) {
  const listLog = useAdminStore((state) => state.listLog);
  const [log, setLog] = useState<AccessLogEntry[] | null>(null);
  const status = statusOf(link, now);
  // Visits that started before the limit was reached can still be going on.
  const canRevoke = status === 'active' || status === 'used-up';

  async function toggleLog() {
    if (log) {
      setLog(null);
      return;
    }
    try {
      setLog(await listLog(link.token));
    } catch (error) {
      toast.error('Couldn’t load the activity', messageFor(error, 'Try again.'));
    }
  }

  return (
    <li className={styles.item}>
      <div className={styles.top}>
        <h3 className={styles.name}>{link.name}</h3>
        <span className={cx(styles.status, styles[status])}>{STATUS_LABELS[status]}</span>
        {link.hasPassword && (
          <span className={styles.password}>
            <Lock size={12} aria-hidden="true" />
            Password
          </span>
        )}
      </div>
      <p className={styles.concepts}>
        {link.allowedConcepts.map((concept) => concept.name).join(', ')}
      </p>
      <dl className={styles.facts}>
        <div>
          <dt>Views</dt>
          <dd>{formatViews(link)}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>{formatDate(link.createdAt)}</dd>
        </div>
        {!link.revoked && (
          <div>
            <dt>{link.expiresAt > now ? 'Expires' : 'Expired'}</dt>
            <dd title={formatDate(link.expiresAt)}>{formatRelative(link.expiresAt, now)}</dd>
          </div>
        )}
        <div>
          <dt>Last opened</dt>
          <dd>
            {/* The clock here only moves every few seconds, so it can be slightly behind. */}
            {link.lastAccessedAt
              ? formatRelative(Math.min(link.lastAccessedAt, now), now)
              : 'Never'}
          </dd>
        </div>
      </dl>
      <div className={styles.actions}>
        {status === 'active' && (
          <Button
            size="sm"
            icon={<Copy />}
            aria-label={`Copy link for ${link.name}`}
            onClick={() => void copyText(addressOf(link.token), 'Link')}
          >
            Copy link
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          icon={<History />}
          aria-expanded={log !== null}
          aria-label={`Activity of ${link.name}`}
          onClick={() => void toggleLog()}
        >
          Activity
        </Button>
        {canRevoke && (
          <Button
            size="sm"
            variant="ghost"
            className={styles.revoke}
            icon={<Ban />}
            aria-label={`Revoke ${link.name}`}
            onClick={onRevoke}
          >
            Revoke
          </Button>
        )}
      </div>
      {log && <ActivityLog entries={log} />}
    </li>
  );
}

function ActivityLog({ entries }: { entries: AccessLogEntry[] }) {
  if (entries.length === 0) return <p className={styles.noLog}>Nobody has opened this link yet.</p>;
  return (
    <div className={styles.log}>
      <table>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">What happened</th>
            <th scope="col">IP address</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <tr key={index}>
              <td>{formatDate(entry.at)}</td>
              <td className={entry.outcome === 'wrong-password' ? styles.wrong : undefined}>
                {entry.outcome === 'granted' ? 'Opened' : 'Wrong password'}
              </td>
              <td>{entry.ip ?? 'Unknown'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
