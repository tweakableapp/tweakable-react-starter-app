import { reactRouter } from '@react-router/dev/vite';
import { defineConfig } from 'vite';

// Full-stack React Router v8 app config.
//
// React Router's Vite plugin owns the whole build: `react-router build` (the
// manifest's `build.command`) drives Vite twice - once for the browser bundle
// (-> build/client) and once for the SSR server bundle (->
// build/server/index.js). The app's custom Express server (server.js, the
// manifest's `server.entry`) then imports that SSR bundle and serves it. React
// bundles its own runtime through this plugin, so there is
// NO @vitejs/plugin-react here (adding it double-registers React and breaks the
// build). The manifest's `dev.command` (`vite dev`) runs this same config for
// edit-mode (HMR).
export default defineConfig({
  plugins: [reactRouter()],
  // Pre-bundle the client's third-party deps in Vite's FIRST dep-optimize pass
  // (edit-mode / `vite dev` only; ignored by the production build). React
  // Router's browser entry + route modules are generated/virtual, so Vite's
  // initial scan can't walk into them to find these - it discovers them only
  // when the browser first imports them, triggering a SECOND optimize pass with
  // a new `?v=` hash and a full reload.
  //
  // A page loaded across that second pass breaks as a WHOLE, not just where the
  // new dep is used.
  // Vite re-bundles the ENTIRE optimized set under a new `?v=` hash -
  // `react-dom/client` included - but `react` is already loaded at the OLD
  // hash, so react-dom binds its hook dispatcher to one React instance while
  // `<Meta>`/`<Links>` read hooks from the other: `useContext` sees a null
  // dispatcher and the page dies with "Cannot read properties of null (reading
  // 'useContext')". Vite's own "optimized dependencies changed. reloading"
  // races that crash in the Electron window.
  //
  // electron/main.cjs absorbs it in edit-mode: it loads the page in a hidden
  // window first, so the re-optimize + reload happen off-screen, and reloads
  // the window behind its loading overlay after a later re-optimize
  // (warmDevServer / onDevReoptimizeSteady). So a missing entry costs a slower
  // switch into edit-mode, not a crash. Listing EVERY package the browser
  // imports here keeps it to ONE first pass - no second pass, no reload. When
  // the agent adds a client-imported dependency it adds it here too (see
  // AGENTS.md).
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
    ],
  },
});
