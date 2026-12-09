import { afterEach } from 'vitest';

// React Testing Library cleanup, only where a DOM exists (component tests opt into jsdom).
afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
  if (typeof localStorage !== 'undefined') localStorage.clear();
});
