/** An expected problem. The message is written for the user and can be shown as is. */
export class UserError extends Error {
  override name = 'UserError';
}

/** The message to show for any error; unexpected ones are logged and get the fallback. */
export function messageFor(error: unknown, fallback: string): string {
  if (error instanceof UserError) return error.message;
  console.error(error);
  return fallback;
}
