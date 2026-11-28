//==============================================================================
// routes/home.tsx - the app's root page route.
//
// Its `loader` runs on the server and returns everything the first paint needs
// from the app's own node:sqlite database: the notes, the overview numbers, the
// saved UI layout (pane sizes + zoom) and whether the welcome dialog was
// already seen. Because this is SSR, the page arrives already populated - no
// fetch-on-mount, no flash. The visible UI lives in the HomePage component,
// which reads this data via useLoaderData().
//==============================================================================

import { ContextServer } from '../database/context';
import { getNotes, getStats, seedSampleNotesOnce } from '../database/notes/notesService';
import { getLang, getLayout, getWelcomeSeen } from '../database/settings/settingsService';
import HomePage from '../components/HomePage';

export async function loader() {
  // A brand-new app gets a few sample notes, written in its language (once -
  // see the service).
  const context = ContextServer.createBasic(await getLang(ContextServer.createBasic()));
  await seedSampleNotesOnce(context);
  return {
    notes: await getNotes(context),
    stats: await getStats(context),
    layout: await getLayout(context),
    welcomeSeen: await getWelcomeSeen(context),
  };
}

export default function Home() {
  return <HomePage />;
}
