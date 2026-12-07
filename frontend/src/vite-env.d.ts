/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_MOCK?: string;
  readonly VITE_DEMO_BANNER?: string;
  readonly VITE_TOUR_AUTOSTART?: string;
  readonly VITE_SIDEBAR_V2?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __APP_VERSION__: string;
