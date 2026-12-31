/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  readonly VITE_ATTENDANCE_STORAGE?: 'supabase' | 'drive';
  readonly VITE_PASS_DESIGN?: string;
  readonly VITE_PASS_DEKOR?: string;
  readonly VITE_PASS_EDITING?: string;
  readonly VITE_PASS_DOKUM?: string;
  readonly VITE_PASS_ORGANIZER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
