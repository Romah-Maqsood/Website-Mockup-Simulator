// Client links: what the app and the server both need to know about them.

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const SHARE_LIMITS = {
  nameLength: 80,
  passwordMin: 6,
  passwordMax: 128,
  concepts: 50,
  views: 100_000,
  expiryMs: 365 * DAY_MS,
} as const;

/** One project a client may see. */
export interface SharedConcept {
  projectId: string;
  /** The name shown to the client, as it was when the link was made. */
  name: string;
}

/** The copy of a project that clients can be shown. */
export interface SharedProject {
  projectId: string;
  contentId: string;
  entryPath: string;
  fileCount: number;
  totalBytes: number;
  uploadedAt: number;
}

/** The server's answer when someone opens a link. Never says why they were refused. */
export type VisitReply =
  | { status: 'denied' }
  | { status: 'password-required' }
  | { status: 'granted'; name: string; concepts: SharedConcept[] };

/**
 * Opens "/enter" on the preview origin, once and within a minute. Every time a
 * concept is opened it needs a new one.
 */
export interface TicketReply {
  ticket: string;
}

/** What the admin fills in to create a link. */
export interface ShareLinkInput {
  name: string;
  /** Null for a link that opens without a password. */
  password: string | null;
  /** When the link stops working, in milliseconds since 1970. */
  expiresAt: number;
  allowedConcepts: SharedConcept[];
  /** Null for no limit. */
  maxViews: number | null;
}

export type AccessOutcome = 'granted' | 'wrong-password';

export interface AccessLogEntry {
  at: number;
  ip: string | null;
  outcome: AccessOutcome;
}

/** A link as the admin sees it. Never contains the password or its hash. */
export interface ShareLink {
  token: string;
  name: string;
  hasPassword: boolean;
  expiresAt: number;
  allowedConcepts: SharedConcept[];
  maxViews: number | null;
  currentViews: number;
  revoked: boolean;
  createdAt: number;
  lastAccessedAt: number | null;
}

export type ShareLinkStatus = 'active' | 'expired' | 'used-up' | 'revoked';

export function statusOf(
  link: Pick<ShareLink, 'revoked' | 'expiresAt' | 'maxViews' | 'currentViews'>,
  now: number,
): ShareLinkStatus {
  if (link.revoked) return 'revoked';
  if (link.expiresAt <= now) return 'expired';
  if (link.maxViews !== null && link.currentViews >= link.maxViews) return 'used-up';
  return 'active';
}

/** The moment a link ends when it should last the given time from now. */
export function expiryAfter(amount: number, unit: 'hours' | 'days', now: number): number {
  return now + amount * (unit === 'hours' ? HOUR_MS : DAY_MS);
}

const TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Whether text looks like a token. Says nothing about whether the link exists. */
export function isToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

/** Whether a value is safe to use as the id of a project or of its contents. */
export function isProjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
}

export type InputCheck = { ok: true; input: ShareLinkInput } | { ok: false; reason: string };

const isName = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= SHARE_LIMITS.nameLength;

const isConcept = (value: unknown): value is SharedConcept => {
  const concept = value as Partial<SharedConcept> | null;
  return isProjectId(concept?.projectId) && isName(concept?.name);
};

/**
 * Checks and tidies the details of a new link. The form uses it for messages;
 * the server runs it again, because anything can be sent to a server.
 */
export function checkShareLinkInput(value: unknown, now: number): InputCheck {
  const fail = (reason: string): InputCheck => ({ ok: false, reason });
  if (typeof value !== 'object' || value === null) return fail('The link details are missing.');
  const { name, password, expiresAt, allowedConcepts, maxViews } = value as Record<string, unknown>;

  if (!isName(name)) {
    return fail(`Enter a project name of at most ${SHARE_LIMITS.nameLength} characters.`);
  }
  if (
    password !== null &&
    (typeof password !== 'string' ||
      password.length < SHARE_LIMITS.passwordMin ||
      password.length > SHARE_LIMITS.passwordMax)
  ) {
    return fail(
      `Use a password of ${SHARE_LIMITS.passwordMin} to ${SHARE_LIMITS.passwordMax} characters, or none.`,
    );
  }
  if (typeof expiresAt !== 'number' || !Number.isSafeInteger(expiresAt) || expiresAt <= now) {
    return fail('Choose an expiry time in the future.');
  }
  if (expiresAt > now + SHARE_LIMITS.expiryMs) return fail('A link can last for one year at most.');
  if (!Array.isArray(allowedConcepts) || allowedConcepts.length === 0) {
    return fail('Choose at least one concept to share.');
  }
  if (allowedConcepts.length > SHARE_LIMITS.concepts) {
    return fail(`A link can include ${SHARE_LIMITS.concepts} concepts at most.`);
  }
  if (
    !allowedConcepts.every(isConcept) ||
    new Set(allowedConcepts.map((concept) => concept.projectId)).size !== allowedConcepts.length
  ) {
    return fail('One of the concepts isn’t valid.');
  }
  if (
    maxViews !== null &&
    (typeof maxViews !== 'number' ||
      !Number.isInteger(maxViews) ||
      maxViews < 1 ||
      maxViews > SHARE_LIMITS.views)
  ) {
    return fail('The access limit must be a whole number of 1 or more, or empty.');
  }

  return {
    ok: true,
    input: {
      name: name.trim(),
      password,
      expiresAt,
      // Copied field by field, so nothing unexpected is passed on.
      allowedConcepts: allowedConcepts.map((concept) => ({
        projectId: concept.projectId,
        name: concept.name.trim(),
      })),
      maxViews,
    },
  };
}
