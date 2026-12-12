import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Dialog } from './Dialog';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Example" description="Some details">
        <p>Body content</p>
      </Dialog>
    </>
  );
}

const queryDialog = () => screen.queryByRole('dialog', { name: 'Example' });

describe('Dialog', () => {
  it('is closed until opened', () => {
    render(<Harness />);
    expect(queryDialog()).not.toBeInTheDocument();
  });

  it('opens with an accessible title and description', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('Open'));
    const dialog = queryDialog();
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription('Some details');
    expect(screen.getByText('Body content')).toBeVisible();
  });

  it('closes with the close button', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(queryDialog()).not.toBeInTheDocument();
  });

  it('closes when the backdrop is clicked, but not when the content is', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('Open'));
    fireEvent.click(screen.getByText('Body content'));
    expect(queryDialog()).toBeInTheDocument();
    fireEvent.click(queryDialog()!);
    expect(queryDialog()).not.toBeInTheDocument();
  });
});
