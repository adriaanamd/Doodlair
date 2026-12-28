// @vitest-environment jsdom
import '../../setupUi.js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createWebFallbackBridge } from '../../../src/shared/contracts/webFallbackBridge.js';
import { App } from '../../../src/app/App.js';

describe('App integration & accessibility (AT-11)', () => {
  it('launches with camera disabled, supports keyboard tool shortcuts, and switches themes', async () => {
    const bridge = createWebFallbackBridge();
    render(<App bridgeOverride={bridge} />);

    await waitFor(() => {
      expect(screen.getByText('Camera Disabled')).toBeInTheDocument();
    });
    expect(document.documentElement.dataset['theme']).toBe('graphite');

    // Keyboard shortcut 'e' activates Eraser without needing camera or mouse click
    fireEvent.keyDown(window, { key: 'e' });
    expect(screen.getByRole('button', { name: 'Eraser (E)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Switch to light theme via View menu
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Switch to Light Theme/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset['theme']).toBe('light');
    });
  });
});
