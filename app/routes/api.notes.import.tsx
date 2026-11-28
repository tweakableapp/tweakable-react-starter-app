//==============================================================================
// routes/api.notes.import.tsx - the /api/notes/import RESOURCE route: turn the
// files the user opened WITH this app into notes (POST { paths: [...] },
// absolute paths from window.tweakable.onOpenFiles).
// Returns { notes, skipped }: the new notes (top first) and the files that did
// not become one (`.txt` / `.md` only - see database/notes/noteFiles.ts).
//==============================================================================

import type { Route } from './+types/api.notes.import';
import { ContextServer } from '../database/context';
import { importNoteFiles } from '../database/notes/notesService';

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  // This route reads files, so only the app's own page may call it: a JSON body
  // makes a browser ask first (a CORS preflight, which this server never
  // allows) before another site's page could send it.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({ message: 'Expected JSON' }, { status: 415 });
  }
  const context = ContextServer.createBasic(new URL(request.url).searchParams.get('lang') ?? 'en');
  try {
    const body = await request.json().catch(() => ({}));
    return Response.json(await importNoteFiles(context, body?.paths), { status: 201 });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
