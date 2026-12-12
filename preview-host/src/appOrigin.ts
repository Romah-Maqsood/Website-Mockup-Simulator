const DEV_APP_ORIGIN = 'http://localhost:5173';

function resolveAppOrigin(): string {
  const raw =
    import.meta.env.VITE_APP_ORIGIN?.trim() || (import.meta.env.DEV ? DEV_APP_ORIGIN : '');
  if (!raw) throw new Error('VITE_APP_ORIGIN is not set. See .env.example.');
  return new URL(raw).origin;
}

/** The only origin the bridge takes instructions from. */
export const appOrigin = resolveAppOrigin();
