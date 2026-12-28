import { describe, expect, it } from 'vitest';
import { MAX_RECENT_PROJECTS } from '../../../src/shared/index.js';
import {
  recordRecentProject,
  removeRecentProject,
} from '../../../src/domain/documents/recentProjects.js';

describe('domain recent projects list', () => {
  it('deduplicates by documentId, places newest first, and caps length', () => {
    let list = recordRecentProject([], {
      documentId: 'd1',
      title: 'First',
      displayName: 'first.doodlair',
      openedAt: '2026-12-28T00:00:00.000Z',
      width: 1920,
      height: 1080,
    });
    for (let i = 2; i <= MAX_RECENT_PROJECTS + 3; i++) {
      list = recordRecentProject(list, {
        documentId: `d${i}`,
        title: `Sketch ${i}`,
        displayName: `sketch-${i}.doodlair`,
        openedAt: `2026-12-28T00:0${i % 10}:00.000Z`,
        width: 1920,
        height: 1080,
      });
    }
    expect(list).toHaveLength(MAX_RECENT_PROJECTS);
    expect(list[0]?.documentId).toBe(`d${MAX_RECENT_PROJECTS + 3}`);

    // Re-recording an existing documentId moves it to the top without duplicating
    list = recordRecentProject(list, {
      documentId: 'd5',
      title: 'Sketch 5 Updated',
      displayName: 'sketch-5.doodlair',
      openedAt: '2026-12-28T01:00:00.000Z',
      width: 1920,
      height: 1080,
    });
    expect(list).toHaveLength(MAX_RECENT_PROJECTS);
    expect(list[0]?.documentId).toBe('d5');

    list = removeRecentProject(list, 'd5');
    expect(list.some((x) => x.documentId === 'd5')).toBe(false);
  });
});
