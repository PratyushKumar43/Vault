import { getServerAuthStatus } from '../../server/drive-api.mjs';

export async function GET() {
  return Response.json(getServerAuthStatus(process.env));
}
