import { ArrowRight, ArrowUpRight, CirclePlay, FileText, Plus, Quote } from 'lucide-react';
import Link from 'next/link';
import { Meter } from '@/components/art/meter';
import { Logo, Twig } from '@/components/art/twig';
import { Interactive } from '@/components/document/document';
import { Header } from '@/components/landing/header';
import { Languages } from '@/components/landing/languages';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import lesson from '@/data/cache-lesson.json';
import type { Made } from '@/lib/interactive';

const TRY = lesson.blocks.filter(b => b.kind === 'interactive')[1] as unknown as Made;
const HOW = [
  { name: 'Say your goal', line: 'What do you want to be able to do? Type it, or say it in any Indian language.', tone: 'bg-[#faece7] text-[#993c1d]' },
  { name: 'Show what you know', line: 'A few questions find your starting point, so lessons skip what you already have.', tone: 'bg-[#faeeda] text-[#854f0b]' },
  { name: 'Play with each idea', line: 'Every lesson has things to drag, break and fix. The explanation comes after you have seen it happen.', tone: 'bg-[#e1f5ee] text-[#0f6e56]' },
  { name: 'Keep it', line: 'Ideas come back for a short review just before you would forget them.', tone: 'bg-muted text-[#3c3489]' },
];
const STACK = [
  ['Sarvam 105B', 'Blind-solves quiz keys, streams Ask Twig, rewrites blocks simpler/deeper, and powers batch translation.', 'bg-[#faece7] text-[#993c1d]'],
  ['Sarvam Prism', 'System-1 probabilities grade multilingual answers, flag prerequisite gaps for forks, and triage workspace errors.', 'bg-[#faeeda] text-[#854f0b]'],
  ['Dictate & Saaras v4', 'Filler-free code-mixed dictation using each lesson’s technical vocabulary, with verbatim Saaras fallback.', 'bg-[#e1f5ee] text-[#0f6e56]'],
  ['Bulbul v3', 'One consistent voice (Ishita) speaks lessons and live Twig replies in English and ten Indian languages.', 'bg-muted text-[#3c3489]'],
  ['Mayura & Translate', 'Repairs any translated line that fails script or exact-digit checks so numbers stay accurate.', 'bg-[#e1f5ee] text-[#0f6e56]'],
  ['Document AI', 'Reads PDFs, Word docs and scans in 20-page chunks, keeping every “the paper says” claim pinned to a real quote.', 'bg-[#faece7] text-[#993c1d]'],
  ['Token Factory', 'OpenAI-compatible /v2 endpoint lets Forklore generate plans and lessons 100% on Sarvam infrastructure.', 'bg-muted text-[#3c3489]'],
  ['Browser Sandbox', 'Every interactive runs in sandbox="allow-scripts" and self-plays to completion in headless Chrome before saving.', 'bg-[#faeeda] text-[#854f0b]'],
] as const;
const FAQ = [
  ['Is it free?', 'Yes. You can start as a guest without an email. There is a daily limit on new lessons, and everything you already have stays open.'],
  ['Who writes the lessons?', 'Claude writes them and builds each interactive. Before you see an interactive, it has to play itself to the end in a real browser. Sarvam solves the questions without seeing the answers, and a question is dropped if they cannot be made to agree. AI can still be wrong, so sources are listed where we have them.'],
  ['What happens to my files?', 'Sarvam reads the pages and Claude teaches from them. They stay in your account, and deleting the course deletes the file.'],
  ['Which languages can I use?', 'Lessons can be read and heard in English and ten Indian languages. You can speak or type your answers in any of them.'],
];
const H2 = 'text-[clamp(30px,4vw,44px)] leading-tight font-medium tracking-tight';

export default function Landing() {
  return (
    <>
      <Header />
      <main id="main" className="overflow-x-clip">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-10 lg:items-start pb-16 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-16 lg:pt-16">
          <div className="max-lg:text-center lg:pt-16">
            <Twig className="h-20 w-auto animate-hop max-lg:mx-auto" />
            <h1 className="mt-6 text-[clamp(40px,6vw,68px)] leading-[1.05] font-medium tracking-tight">Learn only what your goal needs.</h1>
            <p className="mt-5 text-xl leading-8 text-muted-foreground max-lg:mx-auto lg:max-w-md">Forklore teaches engineers AI and technical topics with lessons you play with, built around what you want to do.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3 max-lg:justify-center">
              <Button asChild size="lg"><Link href="/home">Start with a goal<ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="secondary"><Link href="/demo"><CirclePlay />Try a whole lesson</Link></Button>
            </div>
            <p className="mt-4 text-[15px] text-muted-foreground">Free to try, no email needed · Built for Sarvam Year-End Hackathon</p>
          </div>
          <div>
            <p className="mb-3 text-center font-medium">Have a go. This one is from a lesson on caching.</p>
            <Interactive made={TRY} label="An interactive from a lesson" />
          </div>
        </section>
        <Languages />

        <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
          <h2 className={H2}>How it works</h2>
          <ol className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOW.map(({ name, line, tone }, i) => (
              <li key={name} className={`rounded-[20px] p-6 ${tone}`}><span aria-hidden="true" className="text-4xl font-medium">{i + 1}</span><h3 className="mt-5 text-xl font-medium">{name}</h3><p className="mt-2 leading-7">{line}</p></li>
            ))}
          </ol>
        </section>

        <section id="gap" className="scroll-mt-16 bg-muted">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2">
            <div><h2 className={H2}>Skip what you know</h2><p className="mt-4 max-w-md text-lg leading-8">A short check finds what you already have. Your course is built from what is left.</p><p className="mt-4 text-sm text-muted-foreground">Example: “Fine-tune a model on our support tickets”</p></div>
            <div className="grid gap-7">
              {([['A full course on the topic', 9, 'bg-lav'], ['Your course', 4, 'bg-coral']] as const).map(([name, n, on]) => <div key={name}><p className="mb-2.5 flex justify-between"><span>{name}</span><span className="text-muted-foreground">{n} ideas</span></p><Meter value={n} max={9} on={on} className="h-5" label={`${name}: ${n} of 9 ideas`} /></div>)}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-[1fr_1.1fr]">
          <div>
            <h2 className={H2}>Bring a paper</h2>
            <p className="mt-4 max-w-md text-lg leading-8">Upload a PDF. When a lesson says “the paper says”, the quote was found on a real page. If it was not, the line is removed.</p>
            <Button asChild variant="secondary" className="mt-7"><Link href="/home"><FileText />Upload a paper</Link></Button>
          </div>
          <figure className="rounded-[20px] border p-7 md:p-9">
            <figcaption className="mb-4 flex justify-between text-sm text-muted-foreground"><span>trial.pdf</span><span>Page 3 of 3</span></figcaption>
            <p className="leading-7">The trial took place in one warehouse with one course. <mark className="rounded bg-[#fac775] px-0.5 text-foreground">Six people left before the final test, five of them from the recall group</mark>, which could have raised that group’s average.</p>
            <p className="mt-6 flex items-center gap-2 border-t pt-4 text-sm font-medium text-mint"><Quote className="size-4" />Quote found on page 3</p>
          </figure>
        </section>

        <section id="stack" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20">
          <div className="mb-9 max-w-2xl">
            <h2 className={H2}>Built deep on Sarvam AI</h2>
            <p className="mt-3 text-lg leading-8 text-muted-foreground">Every model has one concrete engineering job — from calibrated grading and live voice tutoring to verified paper quotes.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STACK.map(([name, desc, tone]) => (
              <li key={name} className={`rounded-[20px] p-5 ${tone}`}>
                <h3 className="text-lg font-medium">{name}</h3>
                <p className="mt-2 text-[15px] leading-6">{desc}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="mx-auto max-w-6xl scroll-mt-20 px-5 pb-20">
          <h2 className={`${H2} mb-5`}>Questions</h2>
          <Accordion type="single" collapsible>
            {FAQ.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="group items-center py-6 text-lg hover:text-lav hover:no-underline [&>svg:last-child]:hidden">{q}<Plus className="size-5 shrink-0 text-lav transition-transform group-data-[state=open]:rotate-45" /></AccordionTrigger>
                <AccordionContent className="max-w-2xl text-base leading-7 text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>
      <footer className="bg-muted">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-[1.6fr_1fr_1fr]">
          <div><Logo /><p className="mt-4 max-w-xs text-muted-foreground">What do you want to be able to do?</p><Button asChild className="mt-5"><Link href="/home">Start with a goal<ArrowRight /></Link></Button></div>
          <nav aria-label="Product" className="grid content-start gap-3"><h2 className="font-medium">Product</h2><Link href="/home">Open the app</Link><Link href="/demo">Try a lesson</Link><a href="#how">How it works</a><a href="#faq">Questions</a></nav>
          <nav aria-label="Built with" className="grid content-start gap-3"><h2 className="font-medium">Built with</h2>{[['https://www.sarvam.ai', 'Sarvam'], ['https://claude.com', 'Claude'], ['https://supabase.com', 'Supabase']].map(([to, name]) => <a key={to} href={to} target="_blank" rel="noreferrer" className="flex items-center gap-1">{name}<ArrowUpRight className="size-3.5" /></a>)}</nav>
        </div>
      </footer>
    </>
  );
}
