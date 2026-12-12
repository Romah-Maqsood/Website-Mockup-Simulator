/** Makes sure the Service Worker is registered and running. */
export async function registerWorker(): Promise<void> {
  // Previewed websites can unregister it (some do so on purpose, to remove their
  // own), so this runs before every preview. Registering again is harmless.
  const registration = await navigator.serviceWorker.register('/preview-sw.js', {
    type: 'module',
    scope: '/',
  });
  if (registration.active) return;
  const starting = registration.installing ?? registration.waiting;
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      if (registration.active) resolve();
      else if (starting?.state === 'redundant') reject(new Error('The Service Worker stopped'));
    };
    starting?.addEventListener('statechange', check);
    check();
  });
}
