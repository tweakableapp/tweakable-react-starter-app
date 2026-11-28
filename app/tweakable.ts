//==============================================================================
// tweakable.ts - safe accessor for the app's own main-process bridge.
//
// electron/preload.cjs exposes window.tweakable (window controls, persisted
// zoom, theme, tray, the About channel, the Assistant summon, lifecycle +
// review signals). It is absent in a plain-browser `npm run dev` run (no
// Electron), so ALWAYS go through this and guard every call (e.g.
// `tw()?.win?.minimize()`).
//==============================================================================

export const tw = () => (typeof window !== 'undefined' ? window.tweakable : undefined);
