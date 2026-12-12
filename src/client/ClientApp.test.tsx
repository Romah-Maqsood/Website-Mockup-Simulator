import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisitReply } from '../../shared/shareLinks';
import { App } from '../App';
import './ClientApp'; // Loaded up front, so tests don't wait for it.

const TOKEN = '1b4e28ba-2fa1-4d3b-8f5c-9a7e6d5c4b3a';
const GRANTED: VisitReply = {
  status: 'granted',
  name: 'Shop redesign',
  concepts: [
    { projectId: 'a', name: 'Concept A' },
    { projectId: 'b', name: 'Concept B' },
  ],
};

// A stand-in for the server, which has its own tests.
let password: string | null;
let ended: boolean;
let offline: boolean;
let reply: VisitReply;
let requests: string[];

const denied = () => Response.json({ status: 'denied' }, { status: 403 });

async function answer(address: string, { body }: RequestInit) {
  requests.push(address);
  if (offline) throw new TypeError('Failed to fetch');
  if (ended) return denied();
  if (address === '/api/visit/check') return new Response(null, { status: 204 });
  if (address === '/api/visit/ticket') return Response.json({ ticket: `t${requests.length}` });
  const given = (JSON.parse(body as string) as { password?: string }).password;
  if (password !== null && given === undefined) {
    return Response.json({ status: 'password-required' });
  }
  return password === null || given === password ? Response.json(reply) : denied();
}

const opened = () => requests.filter((request) => request === '/api/visit').length;
const frame = (name: string) => screen.findByTitle<HTMLIFrameElement>(`Preview of ${name}`);

beforeEach(() => {
  localStorage.clear();
  password = null;
  ended = false;
  offline = false;
  reply = GRANTED;
  requests = [];
  vi.stubGlobal('fetch', vi.fn(answer));
  window.history.replaceState(null, '', `/preview?token=${TOKEN}`);
  return () => {
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  };
});

describe('client page', () => {
  it('shows the first concept, and switches between them without a new view', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Shop redesign' })).toBeInTheDocument();
    const first = await frame('Concept A');
    expect(first.src).toMatch(/^http:\/\/localhost:5174\/enter\?ticket=t\d+&project=a$/);
    expect(first.getAttribute('sandbox')).not.toContain('allow-top-navigation');

    fireEvent.click(screen.getByRole('radio', { name: 'Concept B' }));
    const second = await frame('Concept B');
    expect(second.src).toContain('project=b');
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    await waitFor(async () => expect((await frame('Concept B')).src).not.toBe(second.src));
    expect(opened()).toBe(1);
  });

  it('counts one view, even when React starts everything twice', async () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await frame('Concept A');
    expect(opened()).toBe(1);
  });

  it('asks for the password, and shows nothing until it’s right', async () => {
    password = 'secret-1';
    render(<App />);
    const input = await screen.findByLabelText('Password');
    expect(screen.queryByText('Shop redesign')).not.toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'wrong' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Access denied/);

    fireEvent.change(input, { target: { value: 'secret-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(await frame('Concept A')).toBeInTheDocument();
  });

  it.each(['', '?token=', '?token=nonsense'])('refuses "/preview%s" by itself', async (query) => {
    window.history.replaceState(null, '', `/preview${query}`);
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it('refuses a link that has ended', async () => {
    ended = true;
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });

  it('closes an open page when the link ends, but not when the connection drops', async () => {
    render(<App />);
    await frame('Concept A');
    const lookAgain = () => act(() => void document.dispatchEvent(new Event('visibilitychange')));

    offline = true;
    lookAgain();
    await waitFor(() => expect(requests.at(-1)).toBe('/api/visit/check'));
    expect(await frame('Concept A')).toBeInTheDocument();

    offline = false;
    ended = true;
    lookAgain();
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.queryByTitle('Preview of Concept A')).not.toBeInTheDocument();
    expect(opened()).toBe(1);
  });

  it('can try again after a connection problem', async () => {
    offline = true;
    render(<App />);
    expect(await screen.findByText('Couldn’t open the page')).toBeInTheDocument();
    offline = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await frame('Concept A')).toBeInTheDocument();
  });

  it('explains when there is nothing to show', async () => {
    reply = { status: 'granted', name: 'Shop', concepts: [] };
    render(<App />);
    expect(await screen.findByText('Nothing to show right now')).toBeInTheDocument();
  });
});
