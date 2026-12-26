'use client';
import type { ConversationAgent, InteractionConfig } from '@sarvam/voice-agents-sdk/browser';
import { useQuery } from '@tanstack/react-query';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Twig } from '@/components/art/twig';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { callHeaders, callsOn } from '@/lib/api';
import { LANGS } from '@/lib/langs';
import { useUser } from '@/lib/session';
import { useLang } from '@/lib/translate';
import type { CourseRow } from '@/lib/types';
import { cn } from '@/lib/utils';
import { hush } from '@/lib/voice';

const LONGEST = 10 * 60000;   // calls are billed by the minute
type State = 'connecting' | 'listening' | 'speaking';
type Line = { agent?: ConversationAgent; timer?: ReturnType<typeof setTimeout> };
const SAYS: Record<State, string> = { connecting: 'Calling Twig', listening: 'Listening', speaking: 'Twig is talking' };
const close = (l: Line | null) => { clearTimeout(l?.timer); void l?.agent?.stop().catch(() => {}); };

/** A phone-style talk with Twig about this course. Twig knows the goal, the next lesson and the weak ideas before picking up. Hidden when the server has no voice agent. */
export function CallTwig({ c, next }: { c: CourseRow; next?: string }) {
  const { data } = useQuery({ queryKey: ['calls'], queryFn: callsOn, staleTime: Infinity, retry: false }), user = useUser(), lang = useLang();
  const [state, setState] = useState<State | null>(null), [said, setSaid] = useState<{ twig: boolean; text: string }[]>([]), [muted, setMuted] = useState(false), line = useRef<Line | null>(null), end = useRef<HTMLDivElement>(null);
  const hang = () => { const l = line.current; line.current = null; setState(null); close(l); };
  useEffect(() => () => { const l = line.current; line.current = null; close(l); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [said]);
  if (!data?.on || !user) return null;

  const call = async () => {
    hush(); setSaid([]); setMuted(false); setState('connecting');
    const me: Line = line.current = {}, here = () => line.current === me;
    try {
      const [{ ConversationAgent, BrowserAudioInterface, InteractionType }, customHeaders] = await Promise.all([import('@sarvam/voice-agents-sdk/browser'), callHeaders()]);
      if (!here()) return;
      me.agent = new ConversationAgent({
        apiKey: '', baseUrl: `${location.origin}/api/call/`, customHeaders, platform: 'browser', audioInterface: new BrowserAudioInterface(16000),
        config: {
          org_id: 'forklore', workspace_id: 'forklore', app_id: 'twig',   // the server puts the real ones in
          user_identifier_type: 'custom', user_identifier: user.id, interaction_type: InteractionType.CALL, input_sample_rate: 16000, output_sample_rate: 16000,
          initial_language_name: LANGS[lang].name as string as InteractionConfig['initial_language_name'],
          agent_variables: { goal: c.goal.can, project: c.goal.project, next_lesson: next ?? 'none, the course is finished', weak_ideas: Object.keys(c.skills).filter(k => c.skills[k] !== 'solid').slice(0, 8).join(', ') || 'none yet' },
        },
        transcriptCallback: async m => { if (here() && m.content.trim()) setSaid(s => [...s, { twig: m.role !== 'user', text: m.content }]); },
        stateCallback: now => { if (here() && (now === 'listening' || now === 'speaking')) setState(now); },
        endCallback: async () => { if (here()) hang(); },
      });
      await me.agent.start();
      if (!await me.agent.waitForConnect(15)) throw Error('no connection');
      if (!here()) return close(me);
      me.timer = setTimeout(() => { hang(); toast('The call ended after ten minutes. You can call again.'); }, LONGEST);
      setState(s => (s === 'connecting' ? 'listening' : s));
    } catch (e) {
      console.error('call:', e);
      if (here()) { hang(); toast.error(/permission|denied|NotAllowed/i.test(String(e)) ? 'The microphone is blocked. Allow it in the browser and call again.' : 'Twig could not pick up. Please try again.'); }
    }
  };
  const mute = () => { const a = line.current?.agent; if (!a) return; if (muted) a.unmute(); else a.mute(); setMuted(!muted); };
  return (
    <>
      <Button variant="secondary" size="sm" aria-label="Call Twig" onClick={() => void call()}><Phone /><span className="max-sm:hidden">Call Twig</span></Button>
      <Dialog open={!!state} onOpenChange={o => { if (!o) hang(); }}>
        <DialogContent className="max-w-md justify-items-center gap-4 p-7 text-center">
          <Twig className={cn('h-20 w-auto', state === 'speaking' && 'animate-hop')} />
          <DialogTitle className="text-2xl font-medium">Twig</DialogTitle>
          <DialogDescription role="status" className="text-base">{state && (muted && state === 'listening' ? 'You are muted' : SAYS[state])}</DialogDescription>
          {!!said.length && <div className="grid max-h-60 w-full gap-3 overflow-y-auto border-y py-4 text-left leading-6">{said.map((s, i) => <p key={i} className={cn(!s.twig && 'text-muted-foreground')}><span className="sr-only">{s.twig ? 'Twig: ' : 'You: '}</span>{s.text}</p>)}<div ref={end} /></div>}
          <div className="flex gap-3">
            <Button variant="secondary" disabled={state === 'connecting'} aria-pressed={muted} onClick={mute}>{muted ? <MicOff /> : <Mic />}{muted ? 'Unmute' : 'Mute'}</Button>
            <Button variant="destructive" onClick={hang}><PhoneOff />Hang up</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
