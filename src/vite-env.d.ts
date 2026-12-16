/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PASS_DESIGN?: string;
  readonly VITE_PASS_DEKOR?: string;
  readonly VITE_PASS_EDITING?: string;
  readonly VITE_PASS_DOKUM?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
