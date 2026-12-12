// The way from the simulator to the link form in the admin panel.

const PARAMETER = 'project';

/** Opens the admin panel with a project already chosen. Asks for the passphrase if needed. */
export function openLinkForm(projectId: string): void {
  window.location.assign(`/admin?${new URLSearchParams({ [PARAMETER]: projectId })}`);
}

/** The project the link form was opened for, if any. */
export function chosenProjectId(): string | null {
  return new URLSearchParams(window.location.search).get(PARAMETER);
}

/** Once the link exists, reloading the page shouldn't choose the project again. */
export function forgetChosenProject(): void {
  window.history.replaceState(null, '', window.location.pathname);
}
