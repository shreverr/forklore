import { ArrowRight, ArrowUpRight, BookOpen, Brain, CircleCheck, CirclePlay, FileText, GitFork, Goal, Lightbulb, MessageCircle, Plus, Quote, ScanSearch, SlidersHorizontal, Sparkles, Target } from 'lucide-react';
import Link from 'next/link';
import { Hills } from '@/components/art/hills';
import { Logo, Twig } from '@/components/art/twig';
import { ForkDemo } from '@/components/landing/fork-demo';
import { Header } from '@/components/landing/header';
import { Languages } from '@/components/landing/languages';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const CHAIN = [Goal, ScanSearch, null, GitFork, Brain];
const LOOP = [
  { icon: Lightbulb, name: 'Guess', line: 'A question before any teaching, so the answer lands.' },
  { icon: CirclePlay, name: 'Watch', line: 'A narrated drawing that builds as the teacher speaks.' },
  { icon: BookOpen, name: 'Read', line: 'Short paragraphs. Any word can open a fork.' },
  { icon: SlidersHorizontal, name: 'Explore', line: 'Move a slider or sort the pieces and see what changes.' },
  { icon: Target, name: 'Practise', line: 'One worked for you, one to finish, one on your own.' },
  { icon: MessageCircle, name: 'Explain', line: 'Say it back in your own words, in any language.' },
  { icon: CircleCheck, name: 'Quiz', line: 'From memory. A miss gets a new explanation and a new question.' },
  { icon: Brain, name: 'Review', line: 'Ideas return just before you would forget them.' },
];
const FAQ = [
  ['Is it free?', 'Yes. You can start as a guest without an email. There is a daily limit on new lessons, and everything you already have stays open.'],
  ['Who writes the lessons?', 'Claude writes them. Sarvam then solves each quiz without seeing the answers. A question is dropped if the answers cannot be made to agree. AI can still be wrong, so sources are listed where we have them.'],
  ['What happens to my files?', 'Sarvam reads the pages and Claude teaches from them. They stay in your account, and deleting the course deletes the file.'],
  ['Which languages can I use?', 'Lessons can be read and heard in English and ten Indian languages. You can speak or type your answers in any of them.'],
];
const SLAB = 'slab mb-1 rounded-md bg-transparent text-primary-foreground [--slab:var(--primary)] hover:bg-transparent hover:brightness-100 hover:[--slab:#fff] active:scale-100 active:translate-y-1 active:[--under:transparent]';

const Rule = () => <div aria-hidden="true" className="relative mx-auto h-px max-w-6xl bg-border before:absolute before:-top-[11px] before:left-0 before:font-pixel before:text-lav before:content-['+'] after:absolute after:-top-[11px] after:right-0 after:font-pixel after:text-lav after:content-['+'] max-xl:mx-5" />;

/** Discrete block meter from 8f5c418, kept local to the landing page so the bright app's rounded Meter stays intact. */
function BlockMeter({ value, max, cells = 54, className, on = 'bg-lav', label }: { value: number; max: number; cells?: number; className?: string; on?: string; label?: string }) {
  const lit = max ? Math.round((value / max) * cells) : 0;
  return (
    <div role="img" aria-label={label ?? `${value} of ${max}`} className={cn('flex h-2 gap-[2px]', className)}>
      {Array.from({ length: cells }, (_, i) => <span key={i} className={cn('h-full flex-1', i < lit ? on : 'bg-input/50')} />)}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="landing-dark min-h-dvh bg-background font-sans text-foreground">
      <Header />
      <main id="main" className="overflow-x-clip">
        <section className="relative isolate flex min-h-[calc(100dvh-65px)] flex-col items-center px-5 pt-[clamp(28px,7vh,84px)] pb-64 text-center">
          <div aria-hidden="true" className="dots absolute inset-0 -z-20 opacity-50 [mask-image:linear-gradient(#000,transparent_60%)]" />
          <Hills className="absolute inset-0 -z-10 h-full w-full" />
          <div aria-hidden="true" className="flex items-center gap-3 text-foreground/80 sm:gap-4">
            {CHAIN.map((Icon, i) => (
              <span key={i} className="flex items-center gap-3 sm:gap-4">
                {i > 0 && <span className="h-[2px] w-8 bg-[repeating-linear-gradient(90deg,var(--input)_0_2px,transparent_2px_7px)] sm:w-12" />}
                {Icon ? <Icon className="size-5 sm:size-6" strokeWidth={1.8} /> : <Twig className="h-14 w-auto animate-hop sm:h-16" />}
              </span>
            ))}
          </div>
          <h1 className="mt-3 font-pixel text-[clamp(64px,17.5vw,176px)] leading-[1.02] tracking-[-0.03em] [text-shadow:0_0.045em_0_var(--violet)]">Forklore</h1>
          <p className="mt-4 text-[clamp(22px,3.2vw,34px)] leading-tight tracking-[-0.02em]"><span className="text-lav">Learn only</span> what your goal needs.</p>
          <div className="relative mt-9">
            <svg aria-hidden="true" viewBox="0 0 60 70" className="absolute top-8 -left-14 hidden h-[72px] text-lav sm:block" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M34 4C4 8 0 44 44 54M34 45l11 9-13 7" /></svg>
            <Button asChild size="lg" className={SLAB}><Link href="/home">Start with a goal</Link></Button>
          </div>
          <p className="mt-4 flex items-center gap-2 bg-background/70 px-4 py-1.5 text-[15px]"><Sparkles className="size-4 text-gold" /><span><b className="font-semibold text-lav underline decoration-violet decoration-2 underline-offset-4">Free to try</b>, no email needed</span></p>
          <Link href="/demo" className="mt-3 flex items-center gap-2 bg-background/70 px-4 py-2 text-[15px] hover:text-lav"><CirclePlay className="size-4" />See a finished lesson</Link>
        </section>

        <div className="relative bg-[linear-gradient(#1b161e,#291d38_18%,#291d38_82%,#1b161e)]">
          <div aria-hidden="true" className="dots absolute inset-0 opacity-60" />
          <div className="relative">
            <Languages />

            <section id="gap" className="mx-auto grid max-w-6xl scroll-mt-20 items-center gap-12 px-5 py-20 md:grid-cols-2">
              <div>
                <h2 className="font-pixel text-[clamp(44px,6vw,68px)] leading-none text-lav">Skip half.</h2>
                <p className="mt-4 max-w-md text-xl leading-8">A short check finds what you already know. Your course is built from what is left.</p>
                <p className="mt-4 font-mono text-xs text-muted-foreground">Example: “Fine-tune a model on our support tickets”</p>
              </div>
              <div className="grid gap-7">
                {[['A full course on the topic', 9, 'bg-foreground/80'], ['Your course', 4, 'bg-gold']].map(([name, n, on]) => (
                  <div key={name as string}>
                    <p className="mb-2.5 flex justify-between"><span>{name}</span><span className="font-mono text-sm">{n} ideas</span></p>
                    <BlockMeter value={n as number} max={9} cells={54} on={on as string} className="h-3" label={`${name}: ${n} of 9 ideas`} />
                  </div>
                ))}
              </div>
            </section>
            <Rule />

            <section id="fork" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
              <h2 className="font-pixel text-[clamp(36px,5vw,56px)] leading-none">Get lost safely</h2>
              <p className="mt-4 mb-10 max-w-xl text-lg leading-8 text-foreground/85">Stuck on a word? Open it. Go as deep as you like. One button brings you back to the line you left.</p>
              <ForkDemo />
            </section>
            <Rule />

            <section id="lesson" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
              <h2 className="font-pixel text-[clamp(36px,5vw,56px)] leading-none">Inside a lesson</h2>
              <p className="mt-4 mb-10 max-w-xl text-lg leading-8 text-foreground/85">About twenty minutes on one idea. You do something at every step.</p>
              <ol className="grid grid-cols-2 border-t border-l md:grid-cols-4">
                {LOOP.map(({ icon: Icon, name, line }) => (
                  <li key={name} className="border-r border-b p-5 transition-colors hover:bg-accent/50 md:p-6">
                    <Icon className="size-6 text-lav" strokeWidth={1.8} />
                    <h3 className="mt-6 font-pixel text-xl">{name}</h3>
                    <p className="mt-2 text-[15px] leading-6 text-muted-foreground">{line}</p>
                  </li>
                ))}
              </ol>
            </section>
            <Rule />

            <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-[1fr_1.1fr]">
              <div>
                <h2 className="font-pixel text-[clamp(36px,5vw,56px)] leading-none">Bring a paper</h2>
                <p className="mt-4 max-w-md text-lg leading-8 text-foreground/85">Upload a PDF. When a lesson says “the paper says”, the quote was found on a real page. If it was not, the line is removed.</p>
                <Button asChild variant="outline" className="mt-7 rounded-md"><Link href="/home"><FileText />Upload a paper</Link></Button>
              </div>
              <figure className="relative border bg-foreground p-7 text-[#2a2130] shadow-[10px_10px_0_var(--violet)] md:p-9">
                <figcaption className="mb-4 flex justify-between font-mono text-xs text-[#6b5b78]"><span>trial.pdf</span><span>Page 3 of 3</span></figcaption>
                <p className="leading-7">The trial took place in one warehouse with one course. <mark className="bg-gold px-0.5">Six people left before the final test, five of them from the recall group</mark>, which could have raised that group’s average.</p>
                <p className="mt-6 flex items-center gap-2 border-t border-[#d8c9bb] pt-4 text-sm font-medium"><Quote className="size-4" />Quote found on page 3</p>
              </figure>
            </section>
            <Rule />

            <section id="faq" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
              <h2 className="mb-6 font-pixel text-[clamp(36px,5vw,56px)] leading-none">FAQ</h2>
              <Accordion type="single" collapsible>
                {FAQ.map(([q, a]) => (
                  <AccordionItem key={q} value={q}>
                    <AccordionTrigger className="group items-center py-6 text-lg hover:text-lav hover:no-underline [&>svg:last-child]:hidden">{q}<Plus className="size-5 shrink-0 text-lav transition-transform group-data-[state=open]:rotate-45" /></AccordionTrigger>
                    <AccordionContent className="max-w-2xl text-base leading-7 text-foreground/80">{a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          </div>
        </div>

        <footer className="relative isolate overflow-hidden pt-14">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-[1.6fr_1fr_1fr]">
            <div><Logo className="font-pixel font-normal tracking-normal" /><p className="mt-4 max-w-xs text-muted-foreground">What do you want to be able to do?</p><Button asChild size="sm" className={`mt-5 ${SLAB}`}><Link href="/home">Start with a goal<ArrowRight /></Link></Button></div>
            <nav aria-label="Product" className="grid content-start gap-3 text-sm"><h2 className="font-pixel text-lg text-lav">Product</h2><Link href="/home">Open the app</Link><Link href="/demo">Finished lesson</Link><a href="#lesson">Inside a lesson</a><a href="#faq">FAQ</a></nav>
            <nav aria-label="Built with" className="grid content-start gap-3 text-sm"><h2 className="font-pixel text-lg text-lav">Built with</h2>{[['https://www.sarvam.ai', 'Sarvam'], ['https://claude.com', 'Claude'], ['https://supabase.com', 'Supabase']].map(([to, name]) => <a key={to} href={to} target="_blank" rel="noreferrer" className="flex items-center gap-1">{name}<ArrowUpRight className="size-3.5" /></a>)}</nav>
          </div>
          <div aria-hidden="true" className="relative mt-10 h-[clamp(230px,34vw,440px)]">
            <Twig className="absolute top-0 left-[12%] h-12 w-auto animate-hop" />
            <p className="absolute inset-x-0 top-8 text-center font-pixel text-[clamp(70px,21vw,290px)] leading-none tracking-[-0.03em] text-violet">Forklore</p>
            <Hills shape="low" className="absolute inset-x-0 bottom-0 h-[62%] w-full" />
          </div>
        </footer>
      </main>
    </div>
  );
}
