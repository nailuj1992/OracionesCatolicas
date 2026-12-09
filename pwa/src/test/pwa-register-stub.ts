// Test stand-in for vite-plugin-pwa's virtual module (no service worker in jsdom).
import { useState } from 'react';

export function useRegisterSW() {
  return {
    needRefresh: useState(false),
    offlineReady: useState(false),
    updateServiceWorker: async () => {},
  };
}
