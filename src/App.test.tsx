import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { useLayoutStore } from './app/layoutStore';
import { useThemeStore } from './features/theme/themeStore';
import { useToastStore } from './ui/toastStore';

function dropFiles(files: File[]) {
  const dataTransfer = { types: ['Files'], files, items: [], dropEffect: 'none' };
  act(() => {
    fireEvent.dragEnter(window, { dataTransfer });
  });
  act(() => {
    fireEvent.drop(window, { dataTransfer });
  });
}

describe('App shell', () => {
  beforeEach(() => {
    localStorage.clear();
    useLayoutStore.setState({ sidebarCollapsed: false, newProjectOpen: false });
    useThemeStore.setState({ preference: 'system', resolved: 'light' });
    useToastStore.setState({ toasts: [] });
  });

  it('shows the first-run drop zone when there are no projects', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Preview any website on any device' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose files' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose folder' })).toBeInTheDocument();
  });

  it('disables device controls until a project is open', () => {
    render(<App />);
    expect(screen.getByRole('radio', { name: 'Desktop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Rotate' })).toBeDisabled();
  });

  it('switches theme from the sidebar', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('radio', { name: 'Light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('collapses and expands the sidebar', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.queryByText('Mockup Simulator')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByText('Mockup Simulator')).toBeInTheDocument();
  });

  it('opens and closes the New project dialog', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'New project' }));
    const dialog = screen.getByRole('dialog', { name: 'New project' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'New project' })).not.toBeInTheDocument();
  });

  it('acknowledges a dropped HTML file', () => {
    render(<App />);
    dropFiles([new File(['<h1>Hi</h1>'], 'index.html', { type: 'text/html' })]);
    expect(screen.getByRole('status')).toHaveTextContent('Received “index”');
  });

  it('explains why an unsupported drop was rejected', () => {
    render(<App />);
    dropFiles([new File(['x'], 'notes.pdf')]);
    expect(screen.getByRole('alert')).toHaveTextContent('“notes.pdf” can’t be previewed');
  });

  it('handles files chosen with the file picker', () => {
    render(<App />);
    const input = screen.getAllByTestId('file-input')[0]!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'site.zip')] } });
    expect(screen.getByRole('status')).toHaveTextContent('Received “site”');
  });
});
