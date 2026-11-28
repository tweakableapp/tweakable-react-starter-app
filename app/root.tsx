//==============================================================================
// root.tsx - the React Router root route: the document shell + the app frame.
//
// It is both the app's layout and its server-side layout data:
//   - `Layout` is the <html> document shell React Router renders every page
//     (and the error page) into - <Meta/> <Links/> <Scripts/>
//     <ScrollRestoration/>, the spellcheck-off body, and the production
//     Content-Security-Policy.
//   - `loader` runs on the server and seeds the app's OWN language, so the very
//     first paint is already localized (no flash, no client round-trip).
//   - the default `App` is the frame: it provides the shared language context,
//     mounts the app's own custom titlebar (Titlebar - the window is frameless,
//     electron/main.cjs) and Settings modal (AppSettings), renders the current
//     page through <Outlet/>, and wires the app-window zoom.
//
// ONE RULE carried from the titlebar: the Assistant button it renders must
// NEVER be removed - it is how the app stays reshapeable.
//==============================================================================

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
  useLoaderData,
  useNavigation,
  useRouteError,
  useRouteLoaderData,
} from 'react-router';

import { ContextServer } from './database/context';
import { getLang } from './database/settings/settingsService';
import { LangProvider, useLang } from './lang';
import { tw } from './tweakable';
import Titlebar from './components/Titlebar';
import AppSettings from './components/AppSettings';
import ReactRibbon from './components/ReactRibbon';
import './app.css';
// The app's shared look (color tokens + buttons/inputs), applied to every page.
import './ui.css';

/**
 * Server loader: the app's own interface language, read from its database.
 * Seeds the client LangProvider below so the first render is already in the
 * right language.
 */
export async function loader() {
  const context = ContextServer.createBasic();
  return { lang: await getLang(context) };
}

/**
 * The document shell React Router renders every route into. Keep <Meta/> +
 * <Links/> in <head> and <ScrollRestoration/> + <Scripts/> at the end of
 * <body> - React Router needs them there to inject per-route tags and the
 * hydration scripts.
 */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/*
         * The Content-Security-Policy is NOT a <meta> here: it is set as a
         * response header by the production server (server.js), which is the
         * stable-mode runtime only - so it is applied in prod and absent in
         * edit-mode (`vite dev`, where a strict CSP would break Vite's HMR). A
         * meta gated on `import.meta.env.PROD` does not work: React Router
         * dead-code-eliminates that gate out of the SSR bundle, so the tag
         * never ships. See server.js for the policy + its two 'unsafe-inline'
         * relaxations.
         */}
        <title>Tweakable React starter app</title>
        <Meta />
        <Links />
      </head>
      {/* spellcheck="false" disables the red squiggle on EVERY input/textarea in the app (inherited
          by all descendants) - one place, and future fields are covered too. */}
      <body spellCheck="false">
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const { lang } = useLoaderData<typeof loader>();
  return (
    <LangProvider initialLang={lang}>
      <Frame />
    </LangProvider>
  );
}

/**
 * The frame proper. Split out so it sits INSIDE LangProvider and can call
 * useLang(); it also owns the apply/reload loading line and the Ctrl/Cmd+wheel
 * window-zoom wiring.
 */
function Frame() {
  const { t, lang } = useLang();
  const navigation = useNavigation();
  // True while an apply is in progress: the core signals the start the moment
  // the user confirms Apply (before the rebuild), so the slim loading line
  // appears immediately; on success the page reloads (clearing it), on failure
  // onApplyAborted clears it.
  const [reloading, setReloading] = useState(false);
  // Also show the line during a route navigation/revalidation (e.g. after a
  // mutation revalidates the home loader), so slow data refreshes read as
  // "working" rather than a frozen UI.
  const busy = reloading || navigation.state !== 'idle';

  useEffect(() => {
    const t0 = tw();
    // Tell the main process the app has mounted/hydrated, so its "never became
    // ready" watchdog knows the page actually came up (a load that finishes but
    // never mounts is a blank screen the in-app boundary can't catch).
    // Best-effort - standalone runs have no bridge.
    t0?.recovery?.ready?.();
    t0?.lifecycle?.onReloading(() => setReloading(true));
    t0?.lifecycle?.onApplyAborted(() => setReloading(false));

    // Ctrl/Cmd + wheel zooms the whole app window. A pane that wants its own
    // zoom (the home page's bottom pane) handles the event in the CAPTURE phase
    // and stops propagation, so this bubble handler only fires for the rest of
    // the window. preventDefault stops Chromium's own ctrl+wheel zoom - we
    // apply a persisted factor in the main process instead (survives
    // relaunches).
    const win = t0?.win;
    if (!win?.zoomBy) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      void win.zoomBy(e.deltaY < 0 ? 0.1 : -0.1);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Report the app's language to its main process, for the native strings it
  // draws (tray menu, application menu, recovery dialog): at load and on every
  // change (Settings > General).
  useEffect(() => {
    tw()?.setLang?.(lang);
  }, [lang]);

  return (
    <>
      <div className="app-frame">
        <Titlebar />
        <div className="app-content">
          <Outlet />
          {/*
           * The "React version" corner ribbon (this starter vs the Kit's Svelte
           * one). Remove freely.
           */}
          <ReactRibbon />
          {busy && (
            <div
              className="app-loading-bar"
              role="status"
              aria-live="polite"
              aria-label={t('Updating the app…', "Mise à jour de l'application…")}
            />
          )}
        </div>
      </div>
      <AppSettings />
    </>
  );
}

/**
 * React Router renders this (inside Layout) whenever a route or the root throws
 * while rendering, a loader/action throws, or a route is not found - INSTEAD of
 * crashing to a blank/raw error page. It is the app's safety net when reshaping
 * goes wrong: a bad edit that breaks a page lands here, not on a dead screen.
 * It renders INSTEAD of the frame, so outside the frame's LangProvider: it gets
 * its own, seeded with the app's language from the root loader. When that data
 * is missing (a page not found, the loader itself failed) the card starts in
 * the browser language and asks the app's settings API.
 *
 * The core's own crash-recovery dialog only fires when the app PROCESS exits; a
 * render error like this keeps the process alive, so the core never sees it -
 * this boundary is how the user gets help.
 */
export function ErrorBoundary() {
  const error = useRouteError();
  const rootData = useRouteLoaderData('root') as { lang?: string } | undefined;
  const browserLang =
    typeof navigator !== 'undefined' && String(navigator.language).toLowerCase().startsWith('fr')
      ? 'fr'
      : 'en';

  let detail: string;
  if (isRouteErrorResponse(error)) {
    detail = `${error.status} ${error.statusText}${error.data ? `\n${error.data}` : ''}`;
  } else if (error instanceof Error) {
    detail = error.stack || error.message;
  } else {
    detail = String(error);
  }

  return (
    <LangProvider initialLang={rootData?.lang ?? browserLang}>
      <RecoveryCard detail={detail} langKnown={!!rootData?.lang} />
    </LangProvider>
  );
}

/**
 * The recovery card itself: the error, Reload / Ask the assistant / Copy, in
 * the app's language.
 */
function RecoveryCard({ detail, langKnown }: { detail: string; langKnown: boolean }) {
  const { t, setLang } = useLang();

  // No language from the root loader: read the app's saved one (best-effort -
  // the backend may be the thing that failed, then the browser language stays).
  useEffect(() => {
    if (langKnown) return;
    fetch('/api/settings/lang')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.lang) setLang(d.lang);
      })
      .catch(() => {});
  }, [langKnown, setLang]);

  // Report to the app's own main process (it prints it on the output the core
  // watches). Best-effort.
  useEffect(() => {
    try {
      tw()?.recovery?.report({ message: detail });
    } catch {
      /*
       * the bridge may be unavailable in some contexts - the on-screen card is
       * the fallback
       */
    }
  }, [detail]);

  const reload = () => window.location.reload();
  const copy = () => {
    try {
      void navigator.clipboard?.writeText(detail);
    } catch {
      /* ignore - the error is shown selectable below */
    }
  };
  // One click to the fix path: copy the error to the clipboard AND open the
  // assistant beside the app, where the user can paste it ("please fix this")
  // or use History to restore the last working version.
  const askAssistant = () => {
    copy();
    try {
      tw()?.assistant?.summon();
    } catch {
      /*
       * standalone (no core): the assistant isn't available; Reload + Copy
       * still work
       */
    }
  };

  return (
    <div className="tw-recover">
      <style>{`
        .tw-recover { min-height: 100vh; display: flex; align-items: center; justify-content: center;
          padding: 24px; box-sizing: border-box; background: #f6f7f9; color: #1a1a1a;
          font-family: system-ui, -apple-system, sans-serif; }
        .tw-recover-card { max-width: 560px; width: 100%; background: #fff; border: 1px solid #e2e4e8;
          border-radius: 12px; padding: 28px; box-shadow: 0 8px 30px rgba(0,0,0,.08); }
        .tw-recover h1 { font-size: 20px; margin: 0 0 8px; }
        .tw-recover p { margin: 0 0 16px; line-height: 1.5; color: #444; }
        .tw-recover pre { background: #f2f3f5; border: 1px solid #e2e4e8; border-radius: 8px;
          padding: 12px; font-size: 12px; overflow: auto; max-height: 180px; white-space: pre-wrap;
          word-break: break-word; color: #333; margin: 0 0 4px; }
        .tw-recover-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: 18px 0 12px; }
        .tw-recover-actions button { font: inherit; font-size: 14px; padding: 9px 16px;
          border-radius: 8px; border: 1px solid transparent; cursor: pointer; }
        .tw-recover-actions .primary { background: #2563eb; color: #fff; }
        .tw-recover-actions .secondary { background: #fff; color: #1a1a1a; border-color: #cdd0d6; }
        .tw-recover-hint { font-size: 13px; color: #666; margin: 0; }
        @media (prefers-color-scheme: dark) {
          .tw-recover { background: #1b1d21; color: #e8e8e8; }
          .tw-recover-card { background: #24262b; border-color: #34373d; box-shadow: 0 8px 30px rgba(0,0,0,.4); }
          .tw-recover p { color: #b9bcc2; }
          .tw-recover pre { background: #1b1d21; border-color: #34373d; color: #cfd2d8; }
          .tw-recover-actions .secondary { background: #2b2e34; color: #e8e8e8; border-color: #40444b; }
          .tw-recover-hint { color: #9498a0; }
        }
      `}</style>
      <div className="tw-recover-card">
        <h1>{t('This app ran into an error', 'Cette application a rencontré une erreur')}</h1>
        <p>
          {t(
            'Something in the app broke while showing this page. Your data is safe. You can reload, or open the assistant to fix it or restore the last working version.',
            "Une erreur s'est produite pendant l'affichage de cette page. Vos données sont intactes. Vous pouvez recharger, ou ouvrir l'assistant pour corriger le problème ou restaurer la dernière version fonctionnelle.",
          )}
        </p>
        <pre>{detail}</pre>
        <div className="tw-recover-actions">
          <button type="button" className="primary" onClick={reload}>
            {t('Reload', 'Recharger')}
          </button>
          <button type="button" className="secondary" onClick={askAssistant}>
            {t('Ask the assistant to fix it', "Demander à l'assistant de corriger")}
          </button>
          <button type="button" className="secondary" onClick={copy}>
            {t('Copy error', "Copier l'erreur")}
          </button>
        </div>
        <p className="tw-recover-hint">
          {t(
            'Opening the assistant copies the error to your clipboard - paste it and ask for a fix, or use its History to restore a working version.',
            "Ouvrir l'assistant copie l'erreur dans le presse-papiers - collez-la et demandez une correction, ou utilisez son Historique pour restaurer une version fonctionnelle.",
          )}
        </p>
      </div>
    </div>
  );
}
