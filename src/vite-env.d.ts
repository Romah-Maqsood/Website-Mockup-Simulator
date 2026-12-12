/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PREVIEW_ORIGIN?: string;
  readonly VITE_APP_ORIGIN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
