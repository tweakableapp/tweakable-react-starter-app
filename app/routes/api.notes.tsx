//==============================================================================
// routes/api.notes.tsx - the /api/notes RESOURCE route (list + create notes).
//
// A resource route has NO default component - only a loader/action - so it
// behaves like a plain HTTP endpoint. React Router calls `loader` for GET and
// `action` for the other methods. Each builds a fresh ContextServer
// (pass-context-first), reading ?lang so server-side messages localize, and
// returns a Response.json(...).
//==============================================================================

import type { Route } from './+types/api.notes';
import { ContextServer } from '../database/context';
import { addNote, getNotes } from '../database/notes/notesService';

const contextFrom = (request: Request) =>
  ContextServer.createBasic(new URL(request.url).searchParams.get('lang') ?? 'en');

export async function loader({ request }: Route.LoaderArgs) {
  return Response.json(await getNotes(contextFrom(request)));
}

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== 'POST') {
    return Response.json({ message: 'Method not allowed' }, { status: 405 });
  }
  const context = contextFrom(request);
  try {
    const body = await request.json().catch(() => ({}));
    return Response.json(await addNote(context, body), { status: 201 });
  } catch (err) {
    return Response.json(
      { message: err instanceof Error ? err.message : 'Bad request' },
      { status: 400 },
    );
  }
}
