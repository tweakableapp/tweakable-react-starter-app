//==============================================================================
// The title bar's display preferences (Settings > Appearance), shared by every
// component showing what they control: "Show zoom control" (EVERY - / % / +
// cluster on the page: the title bar's window zoom and the board's), "Show app
// version" (the app's own version after its name) and "Show Tweakable versions"
// (the official version it is based on + the Core's). The main process owns
// the saved values (app-prefs.json, window.tweakable.win.get/set...);
// AppSettings announces a change with the matching event so everything follows
// it live. Ctrl/Cmd + wheel zooms either way.
//==============================================================================

import { useEffect, useState } from 'react';

export const ZOOM_CONTROL_EVENT = 'tweakable:zoom-control-changed';
export const APP_VERSION_SHOWN_EVENT = 'tweakable:app-version-shown-changed';
export const TWEAKABLE_VERSIONS_SHOWN_EVENT = 'tweakable:tweakable-versions-shown-changed';

/**
 * One preference kept in step: the main process's saved value, then every
 * change Settings announces. `fallback` is its default (until the saved value
 * arrives, and when there is none).
 */
function usePref(
  getter: 'getZoomControl' | 'getAppVersionShown' | 'getTweakableVersionsShown',
  event: string,
  fallback = true,
): boolean {
  const [on, setOn] = useState(fallback);
  useEffect(() => {
    let alive = true;
    void (window as any).tweakable?.win?.[getter]?.().then((v: unknown) => {
      if (alive) setOn(typeof v === 'boolean' ? v : fallback);
    });
    const onChange = (e: Event) => setOn(!!(e as CustomEvent).detail);
    window.addEventListener(event, onChange);
    return () => {
      alive = false;
      window.removeEventListener(event, onChange);
    };
  }, [getter, event, fallback]);
  return on;
}

/**
 * Whether the zoom clusters are shown.
 */
export const useZoomControlVisible = (): boolean => usePref('getZoomControl', ZOOM_CONTROL_EVENT);
/**
 * Whether the title bar shows the app's own version.
 */
export const useAppVersionShown = (): boolean =>
  usePref('getAppVersionShown', APP_VERSION_SHOWN_EVENT);
/**
 * Whether the title bar shows the Tweakable versions (official + Core); off by
 * default.
 */
export const useTweakableVersionsShown = (): boolean =>
  usePref('getTweakableVersionsShown', TWEAKABLE_VERSIONS_SHOWN_EVENT, false);
