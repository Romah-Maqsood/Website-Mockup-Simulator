import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { KeyRound, Link } from 'lucide-react';
import { formatBytes } from '../../shared/limits';
import { expiryAfter, SHARE_LIMITS } from '../../shared/shareLinks';
import { messageFor } from '../errors';
import { useProjectStore } from '../features/projects/projectStore';
import { chosenProjectId, forgetChosenProject } from '../linkFormPage';
import type { UploadProject } from '../storage/types';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { ProgressBar } from '../ui/ProgressBar';
import { SegmentedControl } from '../ui/SegmentedControl';
import { useAdminStore } from './adminStore';
import { formatDate, generatePassword } from './linkText';
import type { ReadyLink } from './LinkReadyDialog';
import { Panel } from './Panel';
import { useNow } from './useNow';
import styles from './LinkForm.module.css';

type ExpiryKind = 'hours' | 'days' | 'date';

const EXPIRY_OPTIONS = [
  { value: 'hours', label: 'Hours' },
  { value: 'days', label: 'Days' },
  { value: 'date', label: 'Date' },
] as const;

const EMPTY = {
  /** Null until typed in, when the form was opened for one project: then it's that one's name. */
  name: '' as string | null,
  password: '',
  expiryKind: 'days' as ExpiryKind,
  amount: '7',
  date: '',
  maxViews: '',
  chosen: [] as string[],
};

/** Empty or unreadable text becomes NaN, which the shared checks refuse. */
const toNumber = (text: string) => (text.trim() === '' ? NaN : Number(text));

function expiryOf({ expiryKind, amount, date }: typeof EMPTY, now: number): number {
  return expiryKind === 'date'
    ? new Date(date).getTime()
    : Math.round(expiryAfter(toNumber(amount), expiryKind, now));
}

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  children: ReactNode;
}

function Field({ label, htmlFor, hint, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}

export function LinkForm({ onCreated }: { onCreated: (ready: ReadyLink) => void }) {
  const projects = useProjectStore((state) => state.projects);
  const projectsStatus = useProjectStore((state) => state.status);
  const createLink = useAdminStore((state) => state.createLink);
  const upload = useAdminStore((state) => state.upload);
  const [form, setForm] = useState(() => {
    const projectId = chosenProjectId();
    return projectId === null ? EMPTY : { ...EMPTY, name: null, chosen: [projectId] };
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();
  const now = useNow();

  const concepts = projects.filter(
    (project): project is UploadProject => project.kind === 'upload',
  );
  const chosen = concepts.filter((project) => form.chosen.includes(project.id));
  const name = form.name ?? chosen[0]?.name ?? '';
  const expiresAt = expiryOf(form, now);
  const hasDate = Math.abs(expiresAt) <= 8.64e15; // The last date JavaScript knows; false for NaN.

  function change(changes: Partial<typeof EMPTY>) {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const password = form.password === '' ? null : form.password;
    try {
      const link = await createLink({
        name,
        password,
        maxViews: form.maxViews.trim() === '' ? null : toNumber(form.maxViews),
        projects: chosen,
        expiresAt: (time) => expiryOf(form, time),
      });
      setForm(EMPTY);
      forgetChosenProject();
      onCreated({ link, password });
    } catch (problem) {
      const wasCancelled = problem instanceof DOMException && problem.name === 'AbortError';
      if (!wasCancelled) setError(messageFor(problem, 'The link couldn’t be created. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="New link">
      <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
        <fieldset className={styles.fields} disabled={busy}>
          <Field
            label="Project name"
            htmlFor={`${id}name`}
            hint="Your client sees this, and the names of the concepts."
          >
            <Input
              id={`${id}name`}
              placeholder="Shop redesign"
              maxLength={SHARE_LIMITS.nameLength}
              value={name}
              onChange={(event) => change({ name: event.target.value })}
            />
          </Field>

          <fieldset className={styles.field}>
            <legend className={styles.label}>Concepts the client may see</legend>
            {concepts.length > 0 ? (
              <ul className={styles.concepts}>
                {concepts.map((project) => (
                  <li key={project.id}>
                    <label className={styles.concept}>
                      <input
                        type="checkbox"
                        checked={form.chosen.includes(project.id)}
                        onChange={(event) =>
                          change({
                            chosen: event.target.checked
                              ? [...form.chosen, project.id]
                              : form.chosen.filter((item) => item !== project.id),
                          })
                        }
                      />
                      <span className={styles.conceptName}>{project.name}</span>
                      <span className={styles.size}>{formatBytes(project.totalBytes)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.empty}>
                {projectsStatus === 'failed'
                  ? 'Your projects couldn’t be read from this browser’s storage.'
                  : 'No uploaded projects in this browser yet. Add one in the simulator first.'}
              </p>
            )}
            {concepts.length < projects.length && (
              <p className={styles.hint}>
                Website addresses are public already, so they aren’t listed.
              </p>
            )}
          </fieldset>

          <Field
            label="Password (optional)"
            htmlFor={`${id}password`}
            hint="Send it separately from the link, for example by phone."
          >
            <div className={styles.row}>
              <Input
                id={`${id}password`}
                className={styles.grow}
                autoComplete="off"
                spellCheck={false}
                maxLength={SHARE_LIMITS.passwordMax}
                value={form.password}
                onChange={(event) => change({ password: event.target.value })}
              />
              <Button icon={<KeyRound />} onClick={() => change({ password: generatePassword() })}>
                Generate
              </Button>
            </div>
          </Field>

          <Field
            label="Expires"
            htmlFor={`${id}expiry`}
            hint={hasDate ? `Ends ${formatDate(expiresAt)}` : undefined}
          >
            <div className={styles.row}>
              <SegmentedControl
                ariaLabel="Expires after"
                options={EXPIRY_OPTIONS}
                value={form.expiryKind}
                onChange={(expiryKind) => change({ expiryKind })}
                disabled={busy}
              />
              {form.expiryKind === 'date' ? (
                <Input
                  key="date"
                  id={`${id}expiry`}
                  className={styles.fullRow}
                  type="datetime-local"
                  value={form.date}
                  onChange={(event) => change({ date: event.target.value })}
                />
              ) : (
                <Input
                  key="amount"
                  id={`${id}expiry`}
                  className={styles.grow}
                  type="number"
                  min={1}
                  value={form.amount}
                  onChange={(event) => change({ amount: event.target.value })}
                />
              )}
            </div>
          </Field>

          <Field
            label="Access limit (optional)"
            htmlFor={`${id}views`}
            hint="How many visits are allowed in total. Refreshing the page doesn’t count."
          >
            <Input
              id={`${id}views`}
              type="number"
              min={1}
              placeholder="No limit"
              value={form.maxViews}
              onChange={(event) => change({ maxViews: event.target.value })}
            />
          </Field>
        </fieldset>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {busy && upload && (
          <div className={styles.upload}>
            <div className={styles.uploadText}>
              <span>
                Uploading “{upload.projectName}” · {Math.floor(upload.fraction * 100)}%
              </span>
              <Button size="sm" variant="ghost" onClick={upload.cancel}>
                Cancel
              </Button>
            </div>
            <ProgressBar label="Uploading" fraction={upload.fraction} />
          </div>
        )}
        <Button
          type="submit"
          variant="primary"
          block
          icon={<Link />}
          loading={busy}
          disabled={upload !== null}
        >
          Create link
        </Button>
      </form>
    </Panel>
  );
}
