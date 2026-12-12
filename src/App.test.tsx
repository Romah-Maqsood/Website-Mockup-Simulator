import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { useLayoutStore } from './app/layoutStore';
import { sanitizeDeviceState, useDeviceStore } from './features/devices/deviceStore';
import { UserError } from './errors';
import { prepareSite } from './features/preview/previewBridge';
import { useProjectStore } from './features/projects/projectStore';
import { useThemeStore } from './features/theme/themeStore';
import { openLinkForm } from './linkFormPage';
import { projectRepository } from './storage/projectRepository';
import { useToastStore } from './ui/toastStore';

// jsdom has no Web Workers, so extract ZIPs directly.
vi.mock('./features/ingest/zipWorkerClient', async () => ({
  readZipInWorker: (await import('./features/ingest/readZip')).readZip,
}));

// jsdom can't run the preview host either; its parts have their own tests.
vi.mock('./features/preview/previewBridge', () => ({
  prepareSite: vi.fn(async () => {}),
  pruneSites: vi.fn(async () => {}),
}));

vi.mock('./linkFormPage', () => ({ openLinkForm: vi.fn() }));

function dropFiles(files: File[]) {
  const dataTransfer = { types: ['Files'], files, items: [], dropEffect: 'none' };
  act(() => {
    fireEvent.dragEnter(window, { dataTransfer });
  });
  act(() => {
    fireEvent.drop(window, { dataTransfer });
  });
}

/** Renders the app and waits until saved projects have been read. */
async function renderApp() {
  const view = render(<App />);
  await waitFor(() => expect(useProjectStore.getState().status).toBe('ready'));
  return view;
}

/** Picks an action from a project's menu in the sidebar. */
function chooseAction(projectName: string, action: string) {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${projectName}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: action }));
}

const findPreview = (name: string) => screen.findByTitle(`Preview of ${name}`);

const page = (name: string) => new File(['<h1>Hi</h1>'], `${name}.html`);

async function addPage(name: string) {
  dropFiles([page(name)]);
  await findPreview(name);
}

describe('App shell', () => {
  beforeEach(async () => {
    localStorage.clear();
    useLayoutStore.setState({ sidebarCollapsed: false, dialog: null });
    useThemeStore.setState({ preference: 'system', resolved: 'light' });
    useToastStore.setState({ toasts: [] });
    for (const { id } of await projectRepository.list()) await projectRepository.remove(id);
    useProjectStore.setState({ status: 'loading', projects: [], activeId: null });
    useDeviceStore.setState(sanitizeDeviceState(undefined));
  });

  it('shows the first-run drop zone when there are no projects', async () => {
    await renderApp();
    expect(
      screen.getByRole('heading', { name: 'Preview any website on any device' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose files' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose folder' })).toBeInTheDocument();
  });

  it('disables device controls until a project is open', async () => {
    await renderApp();
    expect(screen.getByRole('radio', { name: 'Desktop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^Rotate/ })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Viewport width' })).toBeDisabled();
  });

  it('switches theme from the sidebar', async () => {
    await renderApp();
    fireEvent.click(screen.getByRole('radio', { name: 'Dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    fireEvent.click(screen.getByRole('radio', { name: 'Light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('collapses and expands the sidebar', async () => {
    await renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.queryByText('Mockup Simulator')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByText('Mockup Simulator')).toBeInTheDocument();
  });

  it('opens and closes the New project dialog', async () => {
    await renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'New project' }));
    const dialog = screen.getByRole('dialog', { name: 'New project' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'New project' })).not.toBeInTheDocument();
  });

  it('opens a dropped HTML file', async () => {
    await renderApp();
    dropFiles([new File(['<h1>Hi</h1>'], 'landing.html', { type: 'text/html' })]);
    const frame = await findPreview('landing');
    expect(frame.getAttribute('src')).toMatch(
      /^http:\/\/localhost:5174\/p\/[\w-]+\/landing\.html$/,
    );
    expect(frame.getAttribute('sandbox')).not.toContain('allow-top-navigation');
    expect(screen.getByRole('radio', { name: 'Mobile' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Open in a new tab' })).toBeEnabled();
  });

  it('explains when an upload can’t be shown, and can try again', async () => {
    vi.mocked(prepareSite).mockRejectedValueOnce(new UserError('The server isn’t running.'));
    await renderApp();
    dropFiles([page('landing')]);
    expect(await screen.findByText('The server isn’t running.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open in a new tab' })).toBeDisabled();
    // By text: without layout in jsdom, the device frame counts as hidden.
    fireEvent.click(screen.getByText('Try again'));
    expect(await findPreview('landing')).toBeInTheDocument();
  });

  it('refuses a dropped ZIP without a page, keeping the open website', async () => {
    await renderApp();
    dropFiles([new File(['<h1>Hi</h1>'], 'landing.html')]);
    await findPreview('landing');
    dropFiles([new File([zipSync({ 'app.css': strToU8('a{}') })], 'styles.zip')]);
    expect(await screen.findByRole('alert')).toHaveTextContent('“styles” has no HTML page');
    expect(screen.getByTitle('Preview of landing')).toBeInTheDocument();
  });

  it('explains why an unsupported drop was rejected', async () => {
    await renderApp();
    dropFiles([new File(['x'], 'notes.pdf')]);
    expect(screen.getByRole('alert')).toHaveTextContent('“notes.pdf” can’t be previewed');
  });

  describe('going on to create a client link', () => {
    const openDialog = (createLink: boolean) => {
      fireEvent.click(screen.getByRole('button', { name: 'New project' }));
      const option = screen.getByRole('checkbox', { name: /^Also generate client link/ });
      expect(option).not.toBeChecked();
      if (createLink) fireEvent.click(option);
    };
    beforeEach(() => void vi.mocked(openLinkForm).mockClear());

    it('opens the link form for the new project, only when asked to', async () => {
      await renderApp();
      openDialog(true);
      await addPage('shared');
      const [project] = await projectRepository.list();
      await waitFor(() => expect(openLinkForm).toHaveBeenCalledWith(project!.id));

      openDialog(false);
      await addPage('private');
      expect(openLinkForm).toHaveBeenCalledTimes(1);
    });

    it('stays here first when the start page isn’t clear', async () => {
      await renderApp();
      openDialog(true);
      const zip = zipSync({ 'a.html': strToU8('A'), 'b.html': strToU8('B') });
      dropFiles([new File([zip as Uint8Array<ArrayBuffer>], 'two.zip')]);
      expect(await screen.findByText(/then choose “Create client link”/)).toBeInTheDocument();
      expect(openLinkForm).not.toHaveBeenCalled();
    });

    it('is also in the menu of uploaded projects', async () => {
      await renderApp();
      await addPage('later');
      chooseAction('later', 'Create client link');
      expect(openLinkForm).toHaveBeenCalledOnce();
    });
  });

  describe('website address preview', () => {
    async function openAddress(address: string, expectPreview = true) {
      fireEvent.click(screen.getByRole('button', { name: 'New project' }));
      const dialog = screen.getByRole('dialog', { name: 'New project' });
      fireEvent.change(within(dialog).getByRole('textbox', { name: 'Website address' }), {
        target: { value: address },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Preview' }));
      if (expectPreview) await screen.findByTitle(/^Preview of /);
    }

    const iframe = () => screen.getByTitle(/^Preview of /) as HTMLIFrameElement;

    it('renders the website in a sandboxed frame at the selected viewport', async () => {
      await renderApp();
      await openAddress('example.com');

      expect(screen.queryByRole('dialog', { name: 'New project' })).not.toBeInTheDocument();
      expect(iframe()).toHaveAttribute('src', 'https://example.com/');
      expect(iframe().getAttribute('sandbox')).toContain('allow-scripts');
      expect(iframe().getAttribute('sandbox')).not.toContain('allow-top-navigation');
      expect(screen.getByRole('textbox', { name: 'Viewport width' })).toHaveValue('1440');
      expect(screen.getByLabelText('Viewport')).toHaveTextContent('1440 × 900');
    });

    it('shows an inline error for an invalid address', async () => {
      await renderApp();
      await openAddress('javascript:alert(1)', false);
      expect(screen.getByRole('alert')).toHaveTextContent('Only http:// and https://');
      expect(screen.queryByTitle(/^Preview of /)).not.toBeInTheDocument();
    });

    it('switches device, rotates and resets without reloading the site', async () => {
      await renderApp();
      await openAddress('example.com');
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

    it('applies a custom width on Enter and limits it to the allowed range', async () => {
      await renderApp();
      await openAddress('example.com');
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

    it('opens the existing project when the same address is added again', async () => {
      await renderApp();
      await openAddress('example.com');
      await addPage('landing');
      await openAddress('https://example.com/');
      expect(screen.getAllByRole('button', { name: /^Actions for/ })).toHaveLength(2);
    });
  });

  describe('projects', () => {
    it('brings everything back after a refresh, including the open project', async () => {
      const view = await renderApp();
      await addPage('first');
      await addPage('second');
      fireEvent.click(screen.getByRole('button', { name: /^first/ }));
      view.unmount();

      // A fresh start: empty memory, with only what the browser kept.
      const remembered = localStorage.getItem('wms-projects')!;
      useProjectStore.setState({ status: 'loading', projects: [], activeId: null });
      localStorage.setItem('wms-projects', remembered);
      await useProjectStore.persist.rehydrate();

      await renderApp();
      expect(await findPreview('first')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^second/ })).toBeInTheDocument();
    });

    it('numbers projects that would have the same name', async () => {
      await renderApp();
      await addPage('index');
      dropFiles([page('index')]);
      expect(await findPreview('index 2')).toBeInTheDocument();
    });

    it('renames a project', async () => {
      await renderApp();
      await addPage('landing');
      chooseAction('landing', 'Rename');
      const dialog = screen.getByRole('dialog', { name: 'Rename project' });
      const input = within(dialog).getByRole('textbox', { name: 'Project name' });

      fireEvent.change(input, { target: { value: '  ' } });
      fireEvent.submit(input);
      expect(within(dialog).getByRole('alert')).toHaveTextContent('Enter a name');

      fireEvent.change(input, { target: { value: ' Client A ' } });
      fireEvent.submit(input);
      expect(await findPreview('Client A')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('deletes a project only after confirmation, then opens another one', async () => {
      await renderApp();
      await addPage('first');
      await addPage('second');

      chooseAction('second', 'Delete');
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(await projectRepository.list()).toHaveLength(2);

      chooseAction('second', 'Delete');
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(await findPreview('first')).toBeInTheDocument();

      chooseAction('first', 'Delete');
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(await screen.findByRole('button', { name: 'Choose files' })).toBeInTheDocument();
    });

    it('replaces files dropped while the dialog is open, keeping the name', async () => {
      await renderApp();
      await addPage('landing');
      chooseAction('landing', 'Replace files');
      dropFiles([page('index'), new File(['a{}'], 'app.css')]);
      await waitFor(async () =>
        expect(await projectRepository.list()).toEqual([
          expect.objectContaining({ name: 'landing', fileCount: 2, entryPath: 'index.html' }),
        ]),
      );
    });

    it('explains when the browser blocks storage, and can try again', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      const list = vi.spyOn(projectRepository, 'list').mockRejectedValue(new Error('denied'));
      render(<App />);
      expect(
        await screen.findByRole('heading', { name: 'Saved projects can’t be opened' }),
      ).toBeInTheDocument();
      list.mockRestore();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('button', { name: 'Choose files' })).toBeInTheDocument();
      log.mockRestore();
    });
  });

  it('opens a ZIP from the file picker and lets the start page be changed', async () => {
    await renderApp();
    const html = strToU8('<h1>Hi</h1>');
    const zip = new File([zipSync({ 'site/a.html': html, 'site/b.html': html })], 'site.zip');
    fireEvent.change(screen.getAllByTestId('file-input')[0]!, { target: { files: [zip] } });

    expect((await findPreview('site')).getAttribute('src')).toMatch(/\/a\.html$/);
    expect(screen.getByText('Opened a.html')).toBeInTheDocument();

    chooseAction('site', 'Start page and files');
    fireEvent.change(screen.getByRole('combobox', { name: 'Start page' }), {
      target: { value: 'b.html' },
    });
    await waitFor(() =>
      expect(screen.getByTitle('Preview of site').getAttribute('src')).toMatch(/\/b\.html$/),
    );
  });
});
