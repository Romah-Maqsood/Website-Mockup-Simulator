import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { useLayoutStore } from './app/layoutStore';
import { sanitizeDeviceState, useDeviceStore } from './features/devices/deviceStore';
import { usePreviewStore } from './features/preview/previewStore';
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
    usePreviewStore.setState({ source: null, reloadToken: 0 });
    useDeviceStore.setState(sanitizeDeviceState(undefined));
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
    expect(screen.getByRole('button', { name: /^Rotate/ })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Viewport width' })).toBeDisabled();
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

  describe('website address preview', () => {
    function openAddress(address: string) {
      fireEvent.click(screen.getByRole('button', { name: 'New project' }));
      const dialog = screen.getByRole('dialog', { name: 'New project' });
      fireEvent.change(within(dialog).getByRole('textbox', { name: 'Website address' }), {
        target: { value: address },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Preview' }));
    }

    const iframe = () => screen.getByTitle(/^Preview of /) as HTMLIFrameElement;

    it('renders the website in a sandboxed frame at the selected viewport', () => {
      render(<App />);
      openAddress('example.com');

      expect(screen.queryByRole('dialog', { name: 'New project' })).not.toBeInTheDocument();
      expect(iframe()).toHaveAttribute('src', 'https://example.com/');
      expect(iframe().getAttribute('sandbox')).toContain('allow-scripts');
      expect(iframe().getAttribute('sandbox')).not.toContain('allow-top-navigation');
      expect(screen.getByRole('textbox', { name: 'Viewport width' })).toHaveValue('1440');
      expect(screen.getByLabelText('Viewport')).toHaveTextContent('1440 × 900');
    });

    it('shows an inline error for an invalid address', () => {
      render(<App />);
      openAddress('javascript:alert(1)');
      expect(screen.getByRole('alert')).toHaveTextContent('Only http:// and https://');
      expect(screen.queryByTitle(/^Preview of /)).not.toBeInTheDocument();
    });

    it('switches device, rotates and resets without reloading the site', () => {
      render(<App />);
      openAddress('example.com');
      const frame = iframe();

      fireEvent.click(screen.getByRole('radio', { name: 'Mobile' }));
      expect(screen.getByRole('textbox', { name: 'Viewport width' })).toHaveValue('390');

      fireEvent.click(screen.getByRole('button', { name: 'Rotate to landscape' }));
      expect(screen.getByRole('textbox', { name: 'Viewport width' })).toHaveValue('844');
      expect(screen.getByLabelText('Viewport')).toHaveTextContent('Landscape');

      fireEvent.click(screen.getByRole('button', { name: 'Reset to preset size' }));
      expect(screen.getByRole('textbox', { name: 'Viewport width' })).toHaveValue('390');

      // Same iframe element throughout: the website was not reloaded.
      expect(iframe()).toBe(frame);
    });

    it('applies a custom width on Enter and limits it to the allowed range', () => {
      render(<App />);
      openAddress('example.com');
      const width = screen.getByRole('textbox', { name: 'Viewport width' });

      fireEvent.change(width, { target: { value: '1000' } });
      fireEvent.keyDown(width, { key: 'Enter' });
      expect(screen.getByRole('combobox', { name: 'Device preset' })).toHaveValue('custom');
      expect(screen.getByLabelText('Viewport')).toHaveTextContent('1000 × 900');

      const widthAgain = screen.getByRole('textbox', { name: 'Viewport width' });
      fireEvent.change(widthAgain, { target: { value: '50' } });
      fireEvent.keyDown(widthAgain, { key: 'Enter' });
      expect(screen.getByLabelText('Viewport')).toHaveTextContent('200 × 900');
    });

    it('closes the preview and returns to the drop zone', () => {
      render(<App />);
      openAddress('example.com');
      fireEvent.click(screen.getByRole('button', { name: 'Close preview' }));
      expect(
        screen.getByRole('heading', { name: 'Preview any website on any device' }),
      ).toBeInTheDocument();
    });
  });

  it('handles files chosen with the file picker', () => {
    render(<App />);
    const input = screen.getAllByTestId('file-input')[0]!;
    fireEvent.change(input, { target: { files: [new File(['x'], 'site.zip')] } });
    expect(screen.getByRole('status')).toHaveTextContent('Received “site”');
  });
});
