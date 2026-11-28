//==============================================================================
// globals.d.ts - ambient declarations shared across the app's TypeScript
// sources.
//
// window.tweakable is the app's own main-process bridge, injected by
// electron/preload.cjs at runtime (window controls, persisted zoom, theme,
// tray, the About channel, the Assistant summon, lifecycle + review signals).
// It is absent in a plain-browser `npm run dev` run, so it is declared optional
// here and every access goes through tw() in tweakable.ts, which guards it. Its
// surface is broad and lives in the preload (plain JS), so it is typed `any` on
// purpose - the app stays malleable and the bridge shape can change without
// fighting the type-checker.
//==============================================================================

declare global {
  interface Window {
    tweakable?: any;
  }
}

export {};
