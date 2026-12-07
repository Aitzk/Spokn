import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useTransform
} from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bars, cn, CustomizeHint, Eyebrow, Keycap, Logo, LogoMark, Reveal, ShortcutKeys } from '../components/brand'
import { WindowsIcon } from './Hero'

/**
 * Where the download button points. Locally the dev server serves the installer
 * from release/; the public site links to the GitHub release (override with
 * VITE_DOWNLOAD_URL).
 */
const VERSION = __SPOKN_VERSION__
const DOWNLOAD_URL =
  import.meta.env.VITE_DOWNLOAD_URL ??
  (import.meta.env.DEV
    ? '/download/Spokn-Setup.exe'
    : `https://github.com/Aitzk/Spokn/releases/download/v${VERSION}/Spokn-Setup-${VERSION}.exe`)

/* ------------------------------------------------------------------ Nav */

export function Nav() {
  const { scrollY } = useScroll()
  const bg = useTransform(scrollY, [0, 120], ['rgba(10,10,10,0)', 'rgba(10,10,10,0.72)'])
  const border = useTransform(scrollY, [0, 120], ['rgba(255,255,255,0)', 'rgba(255,255,255,0.07)'])
  return (
    <motion.header
      style={{ backgroundColor: bg, borderColor: border }}
      className="fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl"
      initial={{ y: -60 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#top">
          <Logo />
        </a>
        <div className="hidden items-center gap-8 text-[14px] text-muted md:flex">
          {[
            ['How it works', '#how'],
            ['Styles', '#styles'],
            ['Ask mode', '#ask'],
            ['Features', '#features'],
            ['Privacy', '#privacy']
          ].map(([label, href]) => (
            <a key={href} href={href} className="relative transition-colors hover:text-fg">
              {label}
            </a>
          ))}
        </div>
        <a
          href="#download"
          className="inline-flex h-9 items-center gap-2 rounded-full bg-fg px-4 text-[13.5px] font-semibold text-ink transition-transform hover:scale-[1.04]"
        >
          <WindowsIcon className="size-3.5" />
          Download
        </a>
      </nav>
    </motion.header>
  )
}

/* -------------------------------------------------------------- Marquee */

const APPS = ['Email', 'Slack', 'Discord', 'Word', 'Google Docs', 'Notion', 'VS Code', 'ChatGPT', 'Outlook', 'Teams', 'Obsidian', 'WhatsApp Web']

export function Marquee() {
  const row = (reverse: boolean) => (
    <div className="flex overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]">
      <div className={cn('flex shrink-0 animate-marquee gap-3 pr-3', reverse && '[animation-direction:reverse]')}>
        {[...APPS, ...APPS].map((a, i) => (
          <span
            key={i}
            className="rounded-full border border-line bg-ink-2 px-5 py-2.5 text-[15px] font-medium whitespace-nowrap text-muted"
          >
            {a}
          </span>
        ))}
      </div>
    </div>
  )
  return (
    <section className="relative py-16">
      <Reveal className="mb-8 text-center text-[14px] font-semibold tracking-[0.14em] text-faint uppercase">
        Works everywhere you type
      </Reveal>
      <div className="space-y-3">
        {row(false)}
        {row(true)}
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- Steps */

function StepCard({ n, title, text, children, delay }: { n: string; title: string; text: string; children: ReactNode; delay: number }) {
  return (
    <Reveal delay={delay} className="h-full">
      <div className="group relative h-full overflow-hidden rounded-3xl border border-line bg-ink-2 p-7 transition-colors hover:border-line-2">
        <div className="pointer-events-none absolute -top-20 -right-20 size-56 rounded-full bg-orange/0 blur-3xl transition-colors duration-500 group-hover:bg-orange/15" />
        <div className="text-[64px] leading-none font-bold tracking-[-0.06em] text-white/[0.06]">{n}</div>
        <div className="mt-2 grid h-36 place-items-center rounded-2xl border border-line bg-ink">{children}</div>
        <h3 className="mt-6 text-[22px] font-bold tracking-[-0.03em]">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">{text}</p>
      </div>
    </Reveal>
  )
}

/** Presses the shortcut twice, then swaps to another combo, on a loop. */
function PressingKey() {
  const [down, setDown] = useState(false)
  const [index, setIndex] = useState(0)
  useEffect(() => {
    let tick = 0
    const id = setInterval(() => {
      tick++
      if (tick % 5 === 0) {
        setDown(false)
        setIndex((i) => i + 1)
      } else {
        setDown((d) => !d)
      }
    }, 650)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="flex flex-col items-center gap-3">
      <ShortcutKeys index={index} pressed={down} />
      <CustomizeHint className="scale-90" />
    </div>
  )
}

function TypingLine() {
  const text = 'Sounds great, see you at noon.'
  const [n, setN] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setN((v) => (v >= text.length + 18 ? 0 : v + 1)), 55)
    return () => clearInterval(id)
  }, [])
  return (
    <p className="px-6 text-[17px] font-medium text-fg">
      {text.slice(0, Math.min(n, text.length))}
      <span className="ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-blink bg-orange" />
    </p>
  )
}

export function Steps() {
  return (
    <section id="how" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-28">
      <div className="mb-16 text-center">
        <Reveal>
          <Eyebrow>How it works</Eyebrow>
        </Reveal>
        <Reveal delay={0.05}>
          <h2 className="text-[clamp(36px,5vw,60px)] leading-[1] font-bold tracking-[-0.05em] text-gradient">
            Three steps. Zero typing.
          </h2>
        </Reveal>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        <StepCard n="01" title="Hold your shortcut" text="Right Ctrl by default. Change it to any key or combo in Settings, and left and right keys are told apart." delay={0}>
          <PressingKey />
        </StepCard>
        <StepCard n="02" title="Just talk" text="Ramble, pause, say um. A pill at the bottom of your screen shows Spokn is listening." delay={0.1}>
          <Bars count={30} height={56} width={4} gap={4} />
        </StepCard>
        <StepCard n="03" title="Let go" text="In about a second your words appear where your cursor is, cleaned up and punctuated." delay={0.2}>
          <TypingLine />
        </StepCard>
      </div>
    </section>
  )
}

/* --------------------------------------------------------------- Styles */

const STYLE_TEXT = {
  polished: 'So I was thinking we could grab lunch at noon and talk about the launch.',
  casual: 'So i was thinking we could grab lunch at noon and talk about the launch',
  raw: 'um so i was thinking we could uh grab lunch at noon and talk about the launch'
} as const
type StyleKey = keyof typeof STYLE_TEXT
const STYLE_INFO: Record<StyleKey, { label: string; hint: string }> = {
  polished: { label: 'Polished', hint: 'Full punctuation and grammar. For email and docs.' },
  casual: { label: 'Casual', hint: 'No commas or periods. For texts and chats.' },
  raw: { label: 'Raw', hint: 'Exactly what you said, ums and all.' }
}

export function Styles() {
  const [style, setStyle] = useState<StyleKey>('raw')
  const [auto, setAuto] = useState(true)
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '-120px' })

  useEffect(() => {
    if (!auto || !inView) return
    const order: StyleKey[] = ['raw', 'casual', 'polished']
    const id = setInterval(() => setStyle((s) => order[(order.indexOf(s) + 1) % order.length]), 2600)
    return () => clearInterval(id)
  }, [auto, inView])

  const words = STYLE_TEXT[style].split(' ')
  return (
    <section id="styles" className="relative scroll-mt-24 py-28">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_50%_at_50%_50%,rgba(255,107,26,0.08),transparent)]" />
      <div ref={ref} className="relative mx-auto max-w-5xl px-6 text-center">
        <Reveal>
          <Eyebrow>Writing styles</Eyebrow>
        </Reveal>
        <Reveal delay={0.05}>
          <h2 className="text-[clamp(36px,5vw,60px)] leading-[1] font-bold tracking-[-0.05em] text-gradient">
            Sound like you.
            <br />
            Or like your best email.
          </h2>
        </Reveal>

        <Reveal delay={0.1} className="mt-12">
          <div className="inline-flex rounded-full border border-line-2 bg-ink-2 p-1">
            {(Object.keys(STYLE_INFO) as StyleKey[]).map((k) => (
              <button
                key={k}
                onClick={() => {
                  setAuto(false)
                  setStyle(k)
                }}
                className={cn(
                  'relative rounded-full px-5 py-2 text-[14px] font-semibold transition-colors',
                  style === k ? 'text-ink' : 'text-muted hover:text-fg'
                )}
              >
                {style === k && (
                  <motion.span
                    layoutId="style-pill"
                    className="absolute inset-0 rounded-full bg-fg"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
                <span className="relative">{STYLE_INFO[k].label}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[14px] text-faint">{STYLE_INFO[style].hint}</p>
        </Reveal>

        <Reveal delay={0.15} className="mt-10">
          <div className="relative mx-auto max-w-3xl rounded-3xl border border-line-2 bg-ink-2/80 px-8 py-12 backdrop-blur">
            <span className="absolute top-5 left-6 flex items-center gap-2 text-[12px] font-semibold tracking-[0.12em] text-faint uppercase">
              <span className="size-1.5 rounded-full bg-orange" /> Spokn writes
            </span>
            <p className="flex min-h-[2.6em] flex-wrap justify-center gap-x-[0.28em] text-[clamp(22px,3vw,32px)] leading-snug font-semibold tracking-[-0.02em]">
              <AnimatePresence mode="popLayout" initial={false}>
                {words.map((w, i) => {
                  const filler = w === 'um' || w === 'uh'
                  return (
                    <motion.span
                      layout
                      key={`${w}-${words.slice(0, i).filter((x) => x === w).length}`}
                      initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -14, filter: 'blur(6px)' }}
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className={filler ? 'text-orange' : 'text-fg'}
                    >
                      {w}
                    </motion.span>
                  )
                })}
              </AnimatePresence>
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- Features */

function SpotCard({ className, children }: { className?: string; children: ReactNode }) {
  const x = useMotionValue(-200)
  const y = useMotionValue(-200)
  const bg = useMotionTemplate`radial-gradient(380px circle at ${x}px ${y}px, rgba(255,107,26,0.13), transparent 70%)`
  return (
    <div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        x.set(e.clientX - r.left)
        y.set(e.clientY - r.top)
      }}
      onMouseLeave={() => {
        x.set(-200)
        y.set(-200)
      }}
      className={cn('group relative overflow-hidden rounded-3xl border border-line bg-ink-2 p-7 transition-colors hover:border-line-2', className)}
    >
      <motion.div className="pointer-events-none absolute inset-0" style={{ background: bg }} />
      <div className="relative h-full">{children}</div>
    </div>
  )
}

function FeatureTitle({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h3 className="text-[21px] font-bold tracking-[-0.03em]">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted">{text}</p>
    </>
  )
}

function SpeedRace() {
  return (
    <div className="mt-8 space-y-4">
      {[
        { label: 'Typing', w: '100%', time: '~45s', color: 'bg-white/15', duration: 4 },
        { label: 'Spokn', w: '30%', time: '~15s', color: 'bg-gradient-to-r from-orange to-orange-2', duration: 1.2 }
      ].map((r) => (
        <div key={r.label}>
          <div className="mb-1.5 flex justify-between text-[12.5px] font-semibold">
            <span className={r.label === 'Spokn' ? 'text-orange' : 'text-muted'}>{r.label}</span>
            <span className="text-faint">{r.time} for a short email</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.05]">
            <motion.div
              className={cn('h-full rounded-full', r.color)}
              initial={{ width: 0 }}
              whileInView={{ width: r.w }}
              viewport={{ once: true }}
              transition={{ duration: r.duration, ease: 'easeOut' }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

/** "my email" -> the full address, typed out on a loop. */
function SnippetDemo() {
  const ITEMS = [
    { say: 'my email', text: 'alex.morgan@gmail.com' },
    { say: 'my address', text: '12 Harbour Street, Springfield' },
    { say: 'sign off', text: 'Best regards, Alex' }
  ]
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { margin: '-80px' })
  const [i, setI] = useState(0)
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!inView) return
    const item = ITEMS[i % ITEMS.length]
    if (n <= item.text.length + 40) {
      const id = setTimeout(() => setN((v) => v + 1), n === 0 ? 700 : 32)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => {
      setN(0)
      setI((v) => v + 1)
    }, 200)
    return () => clearTimeout(id)
  }, [inView, i, n])
  const item = ITEMS[i % ITEMS.length]
  return (
    <div ref={ref} className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={item.say}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          className="inline-flex shrink-0 items-center gap-2 rounded-full border border-orange/40 bg-orange/10 px-3.5 py-1.5 text-[14px] font-semibold text-orange"
        >
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          “{item.say}”
        </motion.span>
      </AnimatePresence>
      <svg viewBox="0 0 24 24" className="hidden size-4 shrink-0 text-faint sm:block" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
      <span className="min-w-0 flex-1 truncate rounded-xl border border-line-2 bg-ink px-4 py-2.5 text-[15px] font-medium text-fg">
        {item.text.slice(0, Math.max(0, n - 4))}
        <span className="ml-px inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-blink bg-orange" />
      </span>
    </div>
  )
}

const CHIPS = ['Schwarzenegger', 'Siobhán', 'PostgreSQL', 'Figma', 'Groq', 'Spokn', 'Next.js', 'Ana-Lucía']

export function Features() {
  return (
    <section id="features" className="relative mx-auto max-w-6xl scroll-mt-24 px-6 py-28">
      <div className="mb-16 text-center">
        <Reveal>
          <Eyebrow>Features</Eyebrow>
        </Reveal>
        <Reveal delay={0.05}>
          <h2 className="text-[clamp(36px,5vw,60px)] leading-[1] font-bold tracking-[-0.05em] text-gradient">
            Small app. Big shortcut.
          </h2>
        </Reveal>
      </div>

      <div className="grid gap-5 md:grid-cols-6">
        <Reveal className="md:col-span-4">
          <SpotCard className="h-full">
            <FeatureTitle
              title="Three times faster than typing"
              text="Most people type around 40 words a minute and speak well over 120. Groq's Whisper turns your words into text in about a second."
            />
            <SpeedRace />
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-2" delay={0.08}>
          <SpotCard className="h-full">
            <FeatureTitle title="Your own dictionary" text="Names and jargon, spelled exactly right." />
            <div className="mt-6 flex flex-wrap gap-2">
              {CHIPS.map((c, i) => (
                <motion.span
                  key={c}
                  initial={{ opacity: 0, scale: 0.8, y: 8 }}
                  whileInView={{ opacity: 1, scale: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + i * 0.06, type: 'spring', stiffness: 400, damping: 22 }}
                  className="rounded-md border border-line-2 bg-ink px-2.5 py-1 text-[13px] font-semibold"
                >
                  {c}
                </motion.span>
              ))}
            </div>
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-4" delay={0.05}>
          <SpotCard className="h-full">
            <FeatureTitle
              title="Snippets"
              text="Say a short phrase and Spokn types the full text. Your email, your address, your sign-off, typed exactly as you saved it."
            />
            <SnippetDemo />
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-2" delay={0.1}>
          <SpotCard className="h-full">
            <FeatureTitle title="Two shortcuts, your keys" text="One to dictate, one to ask. Pick any key or combo, and left and right keys are told apart." />
            <div className="mt-6 space-y-2.5 text-[13px] font-semibold text-muted">
              <div className="flex items-center gap-2.5">
                <Keycap>Right Ctrl</Keycap> Dictate
              </div>
              <div className="flex items-center gap-2.5">
                <Keycap>Left Ctrl</Keycap> Ask
              </div>
            </div>
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-3" delay={0.05}>
          <SpotCard className="h-full">
            <FeatureTitle title="Searchable history" text="Every dictation and every answer saved on your PC, grouped by day. Copy anything back in one click." />
            <div className="mt-6 space-y-2">
              {['Can we move the review to Thursday?', 'Grocery list: eggs, oat milk, coffee', 'Draft reply to Maya'].map((t, i) => (
                <motion.div
                  key={t}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + i * 0.1 }}
                  className="flex items-center gap-2 text-[13px] text-muted"
                >
                  <span className="size-1.5 shrink-0 rounded-full bg-orange" />
                  <span className="truncate">{t}</span>
                </motion.div>
              ))}
            </div>
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-3" delay={0.1}>
          <SpotCard className="h-full">
            <FeatureTitle title="Keeps the ums, or not" text="Filter out filler words and false starts, or keep your thinking sounds in." />
            <p className="mt-6 text-[17px] font-semibold">
              <span className="text-orange line-through decoration-2">um</span> let's ship it{' '}
              <span className="text-orange line-through decoration-2">uh</span> today
            </p>
          </SpotCard>
        </Reveal>

        <Reveal className="md:col-span-6" delay={0.05}>
          <SpotCard>
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div id="privacy" className="scroll-mt-28">
              <FeatureTitle
                title="Private by design"
                text="No account, no cloud. Your API key is encrypted with Windows data protection, and your history, dictionary and snippets never leave your PC. Audio, and text you ask Spokn to rewrite, goes to Groq only while you hold a key."
              />
            </div>
            <div className="flex shrink-0 gap-3">
              {['No account', 'Local history', 'Encrypted key'].map((t) => (
                <span key={t} className="rounded-full border border-orange/40 bg-orange/10 px-4 py-2 text-[13px] font-semibold text-orange">
                  {t}
                </span>
              ))}
            </div>
            </div>
          </SpotCard>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- Stats */

function CountUp({ to, suffix = '', prefix = '' }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  useEffect(() => {
    if (!inView || !ref.current) return
    const el = ref.current
    const controls = animate(0, to, {
      duration: 1.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => (el.textContent = prefix + (Number.isInteger(to) ? Math.round(v) : v.toFixed(1)) + suffix)
    })
    return () => controls.stop()
  }, [inView, to, suffix, prefix])
  return (
    <span ref={ref}>
      {prefix}0{suffix}
    </span>
  )
}

export function Stats() {
  const stats = [
    { value: <CountUp to={3} suffix="×" />, label: 'faster than typing' },
    { value: <CountUp to={1} prefix="~" suffix="s" />, label: 'from release to text' },
    { value: <CountUp to={3} />, label: 'writing styles' },
    { value: <CountUp to={0} />, label: 'accounts needed' }
  ]
  return (
    <section className="relative border-y border-line">
      <div className="mx-auto grid max-w-6xl grid-cols-2 md:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={i} delay={i * 0.08} className={cn('px-6 py-14 text-center', i > 0 && 'md:border-l md:border-line')}>
            <div className="text-[clamp(44px,6vw,72px)] leading-none font-bold tracking-[-0.05em] text-gradient">{s.value}</div>
            <div className="mt-3 text-[14px] text-muted">{s.label}</div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- Download */

export function Download() {
  return (
    <section id="download" className="relative scroll-mt-24 overflow-hidden px-6 py-32">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[600px] bg-[radial-gradient(50%_70%_at_50%_100%,rgba(255,107,26,0.35),transparent)]" />
      <div className="dots pointer-events-none absolute inset-0 [mask-image:radial-gradient(60%_60%_at_50%_70%,black,transparent)]" />
      <div className="relative mx-auto max-w-3xl text-center">
        <Reveal>
          <motion.div
            className="mx-auto mb-10 grid size-24 place-items-center rounded-[28px] border border-line-2 bg-ink-2 shadow-[0_20px_60px_-10px_rgba(255,107,26,0.5)]"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <LogoMark className="size-12" />
          </motion.div>
        </Reveal>
        <Reveal delay={0.05}>
          <h2 className="text-[clamp(40px,6vw,76px)] leading-[0.98] font-bold tracking-[-0.055em] text-gradient">
            Your voice is the fastest keyboard you own.
          </h2>
        </Reveal>
        <Reveal delay={0.1}>
          <p className="mx-auto mt-6 max-w-lg text-[17px] text-muted">
            Free for Windows 10 and 11. Install it, paste your Groq API key, hold Right Ctrl to talk and Left Ctrl to
            ask. That's it.
          </p>
        </Reveal>
        <Reveal delay={0.15} className="mt-10 flex flex-col items-center gap-3">
          <a
            href={DOWNLOAD_URL}
            className="group relative inline-flex h-14 items-center gap-3 overflow-hidden rounded-full bg-orange px-8 text-[16px] font-bold text-ink shadow-[0_14px_50px_-8px_rgba(255,107,26,0.8)] transition-transform hover:scale-[1.04] active:scale-[0.98]"
          >
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <WindowsIcon className="size-5" />
            Download Spokn for Windows
          </a>
          <span className="text-[13px] text-faint">Version {VERSION} · 64-bit · about 116 MB</span>
        </Reveal>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="border-t border-line px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-[13px] text-faint md:flex-row">
        <Logo />
        <span>Speak naturally. Write effortlessly.</span>
        <span>© {new Date().getFullYear()} Spokn</span>
      </div>
    </footer>
  )
}
