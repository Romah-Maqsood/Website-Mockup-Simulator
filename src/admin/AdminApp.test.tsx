import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SharedProject, ShareLink } from '../../shared/shareLinks';
import { App } from '../App';
import { useProjectStore } from '../features/projects/projectStore';
import { projectRepository } from '../storage/projectRepository';
import type { UploadProject } from '../storage/types';
import { useToastStore } from '../ui/toastStore';
import './AdminApp'; // Loaded up front, so tests don't wait for it.
import { useAdminStore } from './adminStore';

// A stand-in for the server, which has its own tests.
let server: {
  loggedIn: boolean;
  links: ShareLink[];
  shared: SharedProject[];
  files: string[];
  requests: string[];
  /** Answers some requests differently. */
  override: (method: string, path: string) => Response | undefined;
};

const reply = (body: unknown, status = 200) => Response.json(body, { status });
const done = () => new Response(null, { status: 204 });

async function answer(address: string, { method = 'GET', body }: RequestInit = {}) {
  const path = address.replace('/api/admin/', '');
  server.requests.push(`${method} ${path}`);
  const special = server.override(method, path);
  if (special) return special;
  const json = typeof body === 'string' ? JSON.parse(body) : undefined;

  if (path === 'login') {
    if (json.passphrase !== 'open sesame')
      return reply({ error: 'That passphrase isn’t right.' }, 401);
    server.loggedIn = true;
    return done();
  }
  if (!server.loggedIn) return reply({ error: 'Log in to continue.' }, 401);
  if (path === 'logout') {
    server.loggedIn = false;
    return done();
  }
  if (path === 'projects') return reply(server.shared);
  if (path === 'links' && method === 'GET') return reply(server.links);
  if (path === 'links') {
    const { password, ...details } = json;
    const link: ShareLink = {
      ...details,
      token: crypto.randomUUID(),
      hasPassword: password !== null,
      currentViews: 0,
      revoked: false,
      createdAt: Date.now(),
      lastAccessedAt: null,
    };
    server.links.unshift(link);
    return reply(link, 201);
  }
  if (path.endsWith('/log'))
    return reply([{ at: Date.now(), ip: '203.0.113.7', outcome: 'wrong-password' }]);
  if (path.endsWith('/revoke')) return done();
  const [, projectId, contentId, action] = path.split('/') as [string, string, string, string];
  if (method === 'PUT') {
    server.files.push(path.split('/files/')[1]!);
    return done();
  }
  if (action === 'publish') {
    const shared = { projectId, contentId, totalBytes: 5, uploadedAt: Date.now(), ...json };
    server.shared = [shared];
    return reply(shared);
  }
  if (method === 'DELETE') {
    server.shared = server.shared.filter((item) => item.projectId !== projectId);
    return done();
  }
  return reply({ error: 'That doesn’t exist.' }, 404);
}

const addProject = (name: string): Promise<UploadProject> =>
  projectRepository.addUpload(name, {
    name,
    files: ['index.html', 'css/ü.css'].map((path) => ({
      path,
      blob: new Blob(['x']),
      size: 1,
      mime: 'text/html',
    })),
    totalBytes: 2,
    entryPath: 'index.html',
    entryCandidates: ['index.html'],
    warnings: [],
  });

async function openPanel() {
  render(<App />);
  await screen.findByRole('heading', { name: 'New link' });
  await waitFor(() => expect(useProjectStore.getState().status).toBe('ready'));
}

const fill = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(async () => {
  window.history.replaceState(null, '', '/admin');
  server = {
    loggedIn: true,
    links: [],
    shared: [],
    files: [],
    requests: [],
    override: () => undefined,
  };
  vi.stubGlobal('fetch', vi.fn(answer));
  for (const { id } of await projectRepository.list()) await projectRepository.remove(id);
  useProjectStore.setState({ status: 'loading', projects: [], activeId: null });
  useAdminStore.setState(useAdminStore.getInitialState());
  useToastStore.setState({ toasts: [] });
  return () => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  };
});

describe('admin login', () => {
  it('asks for the passphrase before showing anything', async () => {
    server.loggedIn = false;
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Passphrase'), { target: { value: 'wrong' } });
    expect(screen.queryByText('New link')).not.toBeInTheDocument();
    click('Log in');
    expect(await screen.findByRole('alert')).toHaveTextContent('That passphrase isn’t right.');

    fill('Passphrase', 'open sesame');
    click('Log in');
    expect(await screen.findByRole('heading', { name: 'New link' })).toBeInTheDocument();

    click('Log out');
    expect(await screen.findByLabelText('Passphrase')).toBeInTheDocument();
  });

  it('returns to the login screen when the session has ended', async () => {
    server.links = [];
    await openPanel();
    server.loggedIn = false;
    click('Refresh');
    expect(await screen.findByLabelText('Passphrase')).toBeInTheDocument();
  });

  it('explains when the server isn’t there, and can try again', async () => {
    server.override = () => new Response('<!doctype html>', { status: 200 });
    render(<App />);
    expect(await screen.findByText('Client links aren’t available')).toBeInTheDocument();
    server.override = () => undefined;
    click('Try again');
    expect(await screen.findByRole('heading', { name: 'New link' })).toBeInTheDocument();
  });
});

describe('creating a link', () => {
  it('uploads the chosen concept, then shows the address and the password once', async () => {
    await addProject('Concept A');
    await addProject('Concept B');
    await openPanel();
    fill('Project name', 'Shop');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Concept A/ }));
    fill(/^Password/, 'secret-1');
    fill(/^Access limit/, '3');
    click('Create link');

    const dialog = await screen.findByRole('dialog', { name: 'Your link is ready' });
    const [link] = server.links;
    expect(within(dialog).getByLabelText('Link')).toHaveValue(
      `${window.location.origin}/preview?token=${link!.token}`,
    );
    expect(within(dialog).getByLabelText('Password')).toHaveValue('secret-1');
    expect(link).toMatchObject({ name: 'Shop', maxViews: 3, hasPassword: true });
    expect(link!.allowedConcepts.map((concept) => concept.name)).toEqual(['Concept A']);
    expect(link!.expiresAt).toBeGreaterThan(Date.now() + 6.9 * 86_400_000);
    expect(server.files.sort()).toEqual(['css/%C3%BC.css', 'index.html']);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByDisplayValue('secret-1')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Shop' })).toBeInTheDocument();
    expect(screen.getByText('0 of 3 views')).toBeInTheDocument();
  });

  it('fills in the project it was opened for', async () => {
    await addProject('Concept A');
    const { id } = await addProject('Concept B');
    window.history.replaceState(null, '', `/admin?project=${id}`);
    await openPanel();
    expect(await screen.findByRole('checkbox', { name: /Concept B/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Concept A/ })).not.toBeChecked();
    expect(screen.getByLabelText('Project name')).toHaveValue('Concept B');
    fill('Project name', '');
    expect(screen.getByLabelText('Project name')).toHaveValue('');
    fill('Project name', 'Spring campaign');
    click('Create link');
    await screen.findByRole('dialog', { name: 'Your link is ready' });
    expect(server.links[0]).toMatchObject({ name: 'Spring campaign' });
    expect(window.location.search).toBe('');
  });

  it('reports mistakes before uploading anything', async () => {
    await addProject('Concept A');
    await openPanel();
    const submit = async (message: RegExp) => {
      click('Create link');
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
    };
    await submit(/project name/);
    fill('Project name', 'Shop');
    await submit(/at least one concept/);
    fireEvent.click(await screen.findByRole('checkbox', { name: /Concept A/ }));
    fill('Expires', '');
    await submit(/expiry time in the future/);
    fill('Expires', '2');
    fill(/^Access limit/, '0');
    await submit(/access limit/);
    expect(server.requests.filter((request) => !request.startsWith('GET'))).toEqual([]);
  });

  it('doesn’t upload again what the server already has', async () => {
    const { id, contentId } = await addProject('Concept A');
    server.shared = [
      {
        projectId: id,
        contentId,
        entryPath: 'index.html',
        fileCount: 2,
        totalBytes: 2,
        uploadedAt: 1,
      },
    ];
    await openPanel();
    fill('Project name', 'Shop');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Concept A/ }));
    click('Create link');
    await screen.findByRole('dialog', { name: 'Your link is ready' });
    expect(server.files).toEqual([]);
  });

  it('keeps the form and cleans up when the upload fails', async () => {
    const { id } = await addProject('Concept A');
    server.override = (method) =>
      method === 'PUT' ? reply({ error: 'The storage is full.' }, 507) : undefined;
    await openPanel();
    fill('Project name', 'Shop');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Concept A/ }));
    click('Create link');
    expect(await screen.findByRole('alert')).toHaveTextContent('The storage is full.');
    expect(screen.getByLabelText('Project name')).toHaveValue('Shop');
    expect(server.requests).toContain(`DELETE projects/${id}`);
    expect(server.links).toEqual([]);
  });
});

describe('managing links', () => {
  const link = (changes: Partial<ShareLink>): ShareLink => ({
    token: crypto.randomUUID(),
    name: 'Shop',
    hasPassword: false,
    expiresAt: Date.now() + 86_400_000,
    allowedConcepts: [{ projectId: 'gone', name: 'Old concept' }],
    maxViews: null,
    currentViews: 1,
    revoked: false,
    createdAt: Date.now(),
    lastAccessedAt: null,
    ...changes,
  });

  it('shows each status, with only the actions that make sense', async () => {
    server.links = [
      link({ name: 'One' }),
      link({ name: 'Two', expiresAt: Date.now() - 1 }),
      link({ name: 'Three', maxViews: 1 }),
      link({ name: 'Four', revoked: true }),
    ];
    await openPanel();
    for (const label of ['Active', 'Expired', 'View limit reached', 'Revoked']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByRole('button', { name: /^Copy link/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Revoke (One|Three)$/ })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Revoke (Two|Four)$/ })).not.toBeInTheDocument();
  });

  it('copies, shows activity, and revokes after asking', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal(
      'navigator',
      Object.assign(Object.create(navigator), { clipboard: { writeText } }),
    );
    server.links = [link({ name: 'Shop', token: 'token-1' })];
    await openPanel();
    click('Copy link for Shop');
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/preview?token=token-1`),
    );
    click('Activity of Shop');
    expect(await screen.findByText('203.0.113.7')).toBeInTheDocument();
    expect(screen.getByText('Wrong password')).toBeInTheDocument();

    click('Revoke Shop');
    expect(server.requests).not.toContain('POST links/token-1/revoke');
    click('Revoke link');
    expect(await screen.findByText('Revoked')).toBeInTheDocument();
    expect(server.requests).toContain('POST links/token-1/revoke');
  });

  it('offers to update or remove what’s on the server', async () => {
    const { id } = await addProject('Concept A');
    const old = { entryPath: 'index.html', fileCount: 1, totalBytes: 1, uploadedAt: 1 };
    server.shared = [{ projectId: id, contentId: 'older', ...old }];
    await openPanel();
    expect(await screen.findByText(/changed this project since/)).toBeInTheDocument();
    click('Update Concept A');
    await waitFor(() => expect(screen.queryByText(/changed this project/)).not.toBeInTheDocument());
    expect(server.files).toHaveLength(2);

    click('Remove Concept A from the server');
    click('Remove');
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Shared designs' })).not.toBeInTheDocument(),
    );
    expect(await projectRepository.list()).toHaveLength(1);
  });
});
