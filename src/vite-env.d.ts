/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DONATE_URL_UK?: string;
  readonly VITE_DONATE_URL_EN?: string;
  readonly VITE_DONATE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
