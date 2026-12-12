import type { ShareLink, ShareLinkStatus } from '../../shared/shareLinks';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'always' });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The full address to send to the client. */
export function addressOf(token: string): string {
  return `${window.location.origin}/preview?token=${token}`;
}

export const formatDate = (time: number) => dateTime.format(time);

/** For example "in 6 days" or "3 hours ago". */
export function formatRelative(time: number, now: number): string {
  const difference = time - now;
  const size = Math.abs(difference);
  if (size < MINUTE) return difference > 0 ? 'in less than a minute' : 'just now';
  const [unit, length] =
    size < HOUR
      ? (['minute', MINUTE] as const)
      : size < 2 * DAY
        ? (['hour', HOUR] as const)
        : (['day', DAY] as const);
  return relative.format(Math.trunc(difference / length), unit);
}

export const STATUS_LABELS: Record<ShareLinkStatus, string> = {
  active: 'Active',
  expired: 'Expired',
  'used-up': 'View limit reached',
  revoked: 'Revoked',
};

export function formatViews({ currentViews, maxViews }: ShareLink): string {
  if (maxViews !== null) return `${currentViews} of ${maxViews} views`;
  return `${currentViews} ${currentViews === 1 ? 'view' : 'views'}`;
}

/** Letters and digits that can't be mistaken for each other when read aloud or copied by hand. */
const PASSWORD_CHARACTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const PASSWORD_LENGTH = 12;

export function generatePassword(): string {
  const limit = 256 - (256 % PASSWORD_CHARACTERS.length);
  let password = '';
  while (password.length < PASSWORD_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    // Skips the last few values, which would make some characters likelier.
    if (byte! < limit) password += PASSWORD_CHARACTERS[byte! % PASSWORD_CHARACTERS.length];
  }
  return password;
}
