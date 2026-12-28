// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ShortcutsDialog } from '../../../src/features/settings/ShortcutsDialog.js';

describe('UI ShortcutsDialog', () => {
  it('renders keyboard shortcut reference groups and closes on action', () => {
    const onClose = vi.fn();
    render(<ShortcutsDialog open={true} onClose={onClose} />);

    expect(screen.getByText('Brush tool')).toBeInTheDocument();
    expect(screen.getByText('Pause / resume air drawing')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+Z')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
