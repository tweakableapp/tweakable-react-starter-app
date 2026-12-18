# Tweakable starter app (React Router)

The same starter notes app as the SvelteKit starter of the Tweakable Desktop Kit, written in **React Router v8**
(the successor of Remix): server-side rendering, loaders / actions and resource routes, on Vite. It
shows that the core does not impose a framework: an app only declares how it builds and where its
server is.

It is a full-stack app in one folder:

| Path               | What                                                                          |
| ------------------ | ----------------------------------------------------------------------------- |
| `app/root.tsx`     | The document, the app frame, the root loader and the error boundary           |
| `app/routes/`      | The home page and the `/api/*` resource routes (`app/routes.ts` lists them)   |
| `app/components/`  | The UI components (titlebar, notes list, board, editor, settings...)         |
| `app/database/`    | The backend: the database (`node:sqlite`), repositories and services          |
| `server.js`        | The Express server: serves `build/client` and hands requests to React Router  |
| `electron/`        | The app's own Electron main process and preload (identical to the SvelteKit starter's) |
| `tweakable.json`   | The manifest: identity, the Kit it targets, and how to build and run it       |
| `AGENTS.md`        | The instructions the assistant reads about this app                           |
| `LICENSE`          | The [Tweakable License](LICENSE) ([French](LICENSE.fr))                       |

The manifest tells the core how to run the app: `build.command` (`npm run build`, which runs
`react-router build`), `server.entry` (`server.js`) and `dev.command` (`vite dev`, used in edit mode so
applied changes show through hot reload). The core installs the dependencies, builds, and starts
`electron/main.cjs`, which starts the server on a free loopback port and opens the window.

The app's data (`data.db`, its preferences, its window state) is not in this folder: the core keeps it in a
folder of its own for each copy of the app and passes it as `TWEAKABLE_APP_DIR`, so the assistant that
reshapes the code never reaches the data. Run on its own, the app keeps it in the working directory.

## Getting it

A free app. Download it from
[its page on the Tweakable website](https://tweakable.app/kits/tweakable-desktop/apps/tweakable-react-starter-app):
with the Kit, or the app alone for an installed Tweakable Desktop. To install an app file, double-click it, or
use the Assistant's Settings > Global > Apps > "Import an app...".

## Run it

Through the core, from the source of the
[Tweakable Desktop](https://github.com/tweakableapp/tweakable-desktop) Kit (see its `core/README.md`), with
the Kit's repo cloned next to this one:

```sh
cd ../tweakable-desktop/core
npm install
KIT_APP_DIR=../../tweakable-react-starter-app npm start
```

For front-end work alone, `npm install` then `npm run dev` here serves the app in a browser (without
the Electron bridge: no titlebar actions, no assistant); `npm run build && npm start` runs the built
server.

## Check and test

```sh
npm run check        # react-router typegen + tsc
npm run lint         # prettier + eslint
npm test             # unit tests (vitest): the backend services
npm run test:e2e     # end-to-end (Playwright): builds the app and drives it in a browser
```

The tests of the shared Electron files (`electron/*.cjs`) live with the Kit core's tests.

## Contributing

Bug reports and ideas are welcome as issues; questions go to Discussions. Pull requests are not accepted
yet. See [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md) for a security problem.

The code was developed privately: this repository's history starts at the version it was first published
at.

## License

Source-available under the Tweakable License - see [LICENSE](LICENSE) ([LICENSE.fr](LICENSE.fr)).
