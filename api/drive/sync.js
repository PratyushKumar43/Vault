import { syncDriveFolderOnServer } from '../../server/drive-api.mjs';

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (!body?.url) {
      return Response.json({ error: 'Missing "url" field in request body.' }, { status: 400 });
    }
    const data = await syncDriveFolderOnServer(body.url, process.env, {
      force: Boolean(body.force),
    });
    return Response.json(data);
  } catch (err) {
    const status = err.status || (err.message?.includes('not configured') ? 503 : 500);
    return Response.json({ error: err.message || 'Drive sync failed' }, { status });
  }
}
