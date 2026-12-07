/**
 * VITE_API_MOCK: "true" / "false" wins; unset or anything else falls back to
 * `fallback` (import.meta.env.DEV: mocks on in dev, off in production builds).
 */
export function parseApiMock(value: string | undefined, fallback: boolean): boolean {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

/** VITE_DEMO_HINT: only the literal "true" shows the demo-user hint on the login page. */
export function parseDemoHint(value: string | undefined): boolean {
  return value === 'true';
}

/** VITE_DEMO_BANNER: only the literal "true" shows the sample-data banner with a tour link. */
export function parseDemoBanner(value: string | undefined): boolean {
  return value === 'true';
}

/** VITE_SIDEBAR_V2: only the literal "true" makes the new (beta) sidebar the default. Users can still switch in the user menu. */
export function parseSidebarV2(value: string | undefined): boolean {
  return value === 'true';
}

export const config = {
  sidebarV2: parseSidebarV2(import.meta.env.VITE_SIDEBAR_V2),
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  apiMock: parseApiMock(import.meta.env.VITE_API_MOCK, import.meta.env.DEV),
  version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0',
  demoHint: parseDemoHint(import.meta.env.VITE_DEMO_HINT),
  demoBanner: parseDemoBanner(import.meta.env.VITE_DEMO_BANNER),
};
