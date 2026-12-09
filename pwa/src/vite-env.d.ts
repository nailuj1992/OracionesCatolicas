/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "staging" for the build published under /staging/; unset for production. */
  readonly VITE_CHANNEL?: 'staging';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
