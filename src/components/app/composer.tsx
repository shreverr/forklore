'use client';
import { useMutation, useMutationState } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Code2, FileText, Paperclip, Scale, Sparkles, UploadCloud } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { upload } from '@/lib/api';
import { ensureUser } from '@/lib/session';
import { beginDraft, draft } from '@/lib/stores';
import { cn } from '@/lib/utils';
import { Mic1, Waiting } from './bits';

const EXAMPLES = [
  { icon: Sparkles, text: 'Fine-tune a small language model on our support tickets' },
  { icon: BarChart3, text: 'Read a company’s balance sheet before an interview' },
  { icon: Code2, text: 'Write SQL that answers questions about our sales' },
  { icon: Scale, text: 'Decide if a medical study is worth trusting' },
];
const TYPES = '.pdf,.docx,.txt,.md,.png,.jpg,.jpeg';

/** Where every course starts: say a goal, type it, or drop a file. */
export function Composer({ examples }: { examples?: boolean }) {
  const [goal, setGoal] = useState(''), [over, setOver] = useState(false), box = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null), router = useRouter();
  const start = async (text: string) => { if (!text.trim()) return box.current?.focus(); beginDraft({ step: 'questions', goal: text.trim() }); if (await ensureUser()) router.push('/new'); };   // kept first, because an email link leaves this page
  const read = useMutation({
    mutationKey: ['upload'], mutationFn: upload, onMutate: () => location.pathname,
    onSuccess: (up, _file, from) => {
      const open = () => { beginDraft({ step: 'overview', upload: up }); router.push('/new'); };
      if (location.pathname === from) return open();
      if (!draft.get()) beginDraft({ step: 'overview', upload: up });   // waits on the home page
      toast.success('Your file is ready.', { action: { label: 'Open', onClick: open }, duration: Infinity });   // a learner who went elsewhere is not pulled away
    },
  });
  const reading = useMutationState({ filters: { mutationKey: ['upload'], status: 'pending' }, select: m => (m.state.variables as File).name })[0];   // shared, because signing in redraws this page mid-upload
  const take = async (f?: File) => {
    if (!f) return;
    if (!TYPES.split(',').some(t => f.name.toLowerCase().endsWith(t))) return void toast.error('Use a PDF, Word, text or image file.');
    if (f.size > 50 << 20) return void toast.error('That file is over 50 MB.');
    if (await ensureUser()) read.mutate(f);
  };
  if (reading) return <div className="rounded-[20px] border bg-card"><Waiting title="Reading your file" className="py-12"><p><b className="font-medium text-foreground">{reading}</b></p><p className="mt-1">Sarvam reads the pages, then Claude writes an overview. A long paper takes a minute or two.</p></Waiting></div>;
  return (
    <div>
      <form id="goal" onSubmit={e => { e.preventDefault(); void start(goal); }}
        onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}
        className={cn('rounded-[20px] relative scroll-mt-24 border border-input bg-card transition-colors focus-within:border-lav', over && 'border-gold')}>
        {over && <div className="absolute inset-0 z-10 grid place-content-center justify-items-center gap-2 bg-card text-gold"><UploadCloud className="size-8" />Drop to explain this file</div>}
        <label htmlFor="goalText" className="block px-5 pt-5 text-sm text-muted-foreground">I want to be able to</label>
        <textarea ref={box} id="goalText" rows={2} maxLength={1500} value={goal} onChange={e => setGoal(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void start(goal); } }}
          placeholder="fine-tune a small language model on our support tickets" className="field-sizing-content block max-h-60 min-h-20 w-full resize-none bg-transparent px-5 pt-1 pb-3 text-xl leading-8 outline-none placeholder:text-muted-foreground/60" />
        <div className="flex items-center gap-1 border-t px-3 py-3">
          <Button variant="ghost" className="px-3" onClick={() => file.current?.click()}><Paperclip className="size-5" /><span><span className="max-sm:hidden">Explain a </span><span className="max-sm:capitalize">file</span></span></Button>
          <input ref={file} type="file" accept={TYPES} className="hidden" onChange={e => { void take(e.target.files?.[0]); e.target.value = ''; }} />
          <Mic1 label="Speak" onText={t => setGoal(g => (g ? `${g} ${t}` : t))} />
          <Button type="submit" variant="gold" className="ml-auto max-sm:px-4">Plan<span className="max-sm:hidden"> my course</span><ArrowRight /></Button>
        </div>
      </form>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><FileText className="size-4 shrink-0" />Type or speak in any Indian language. Files can have up to 100 pages.</p>
      {examples && <div className="mt-10"><h2 className="mb-3 text-sm text-muted-foreground">Or start from one of these</h2><ul className="grid gap-3 sm:grid-cols-2">{EXAMPLES.map(({ icon: Icon, text }) => <li key={text}><button type="button" onClick={() => { setGoal(text); box.current?.focus(); }} className="rounded-lg flex h-full w-full items-start gap-3 border bg-card/60 p-4 text-left leading-6 transition-colors hover:border-lav hover:bg-accent/50"><Icon className="mt-0.5 size-5 shrink-0 text-lav" />{text}</button></li>)}</ul></div>}
    </div>
  );
}
