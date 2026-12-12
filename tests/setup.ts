import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto'; // jsdom has no IndexedDB.
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Unmount rendered components after every test so tests stay independent.
afterEach(() => {
  cleanup();
});
