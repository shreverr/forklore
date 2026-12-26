export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({
    ok: true,
    llm: process.env.LLM_PROVIDER || 'auto',
    sarvamConfigured: !!process.env.SARVAM_API_KEY,
    supabaseConfigured: !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}
