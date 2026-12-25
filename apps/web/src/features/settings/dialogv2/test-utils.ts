import { vi } from 'vitest';
import * as setup from '../test-utils';

// Register the retained dialog before the shared setup imports App and its routes.
vi.mock(import('../dialog/index'), () => import('./index'));

export const { minimumWindowWidth, mockSettings, mockLanguages, mount } = setup;
