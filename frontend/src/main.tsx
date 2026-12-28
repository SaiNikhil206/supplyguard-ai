import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from '@/app/Providers';
import { config } from '@/config';
import { createAppRouter } from '@/router';
import { rewriteLegacyPathUrl } from '@/routes/hashBootstrap';
import '@fontsource-variable/outfit';
import '@fontsource-variable/jetbrains-mono';
import './index.css';

/**
 * On a brand-new tab the service worker is registered and active but does not control the page yet, so the first
 * API call would fall through to the dev proxy (502 "Bad Gateway"). Wait for control before rendering; if it never
 * arrives, reload once (sessionStorage guard) because a reload is always controlled.
 */
async function waitForWorkerControl(timeoutMs = 2000): Promise<void> {
  const sw = navigator.serviceWorker;
  if (!sw || sw.controller) return;
  await new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      sw.removeEventListener('controllerchange', done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    sw.addEventListener('controllerchange', done);
  });
  if (!sw.controller && sessionStorage.getItem('sg-mock-reloaded') !== '1') {
    sessionStorage.setItem('sg-mock-reloaded', '1');
    location.reload();
    await new Promise<never>(() => {}); // never render the half-working page
  }
}

async function bootstrap() {
  rewriteLegacyPathUrl(); // old path URLs -> /#/... before the router reads the location
  if (config.apiMock) {
    const { worker } = await import('@/mocks/browser');
    try {
      await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
      await waitForWorkerControl();
    } catch (error) {
      // e.g. a browser that blocks service workers: still render, API calls then hit the real backend/proxy.
      console.warn('[mock] service worker unavailable, continuing without API mocks', error);
    }
  }

  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Providers>
        <RouterProvider router={createAppRouter()} />
      </Providers>
    </React.StrictMode>,
  );
}

void bootstrap();
