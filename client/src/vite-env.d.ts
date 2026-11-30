/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHOW_DEMO_ACCOUNTS?: string;
  readonly VITE_PUBLIC_SITE_URL?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_CONTACT_PHONE?: string;
  readonly VITE_IVR_NUMBER?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
