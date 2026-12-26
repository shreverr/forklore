import { Oops } from '@/server/ai';
import { reply, signedIn, spend } from '@/server/session';

/** Calls to Twig, a Sarvam Voice Agent. The agent is made in Sarvam's dashboard, so calls are off until its ids and key are set. */
export const GET = (req: Request, { params }: { params: Promise<{ path?: string[] }> }) => reply(async () => {
  const user = await signedIn(req), { path } = await params;
  const { SARVAM_AGENT_KEY: key, SARVAM_AGENT_ORG: org, SARVAM_AGENT_WORKSPACE: space, SARVAM_AGENT_APP: app } = process.env, on = !!(key && org && space && app);
  if (!path) return Response.json({ on });
  // The SDK asks for a signed address at orgs/…/url. Which agent it reaches is decided here, whatever ids the page sent.
  if (path.at(-1) !== 'url') throw new Oops(404, 'Not found.');
  if (!on) throw new Oops(503, 'Calls to Twig are not set up on this server.');
  spend(user.id, 150);   // billed by the minute, so about twenty calls a day
  const r = await fetch(`${process.env.SARVAM_CALLS_URL || 'https://apps.sarvam.ai/api/app-runtime'}/orgs/${org}/workspaces/${space}/apps/${app}/url?interaction_type=call`, { headers: { 'x-api-key': key! }, cache: 'no-store', signal: AbortSignal.timeout(15000) })
    .catch((e: Error) => { console.error('call', e.message); throw new Oops(502, 'Twig could not be reached. Please try again.'); });
  if (!r.ok) { console.error('call', r.status, (await r.text()).slice(0, 300)); throw new Oops(502, 'Twig could not pick up. Please try again.'); }
  const { url, reference_id } = await r.json();
  return Response.json({ url, reference_id }, { headers: { 'cache-control': 'no-store' } });
});
