import { ArrowRight, ArrowUpRight, BookA, Check, KeyRound, Mic, Sparkles, type LucideIcon } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import type { PageId, WritingStyle } from '../../../shared/types'
import { ActivityChart, useWeeklyWords } from '../components/ActivityChart'
import { MicOrb } from '../components/MicOrb'
import { Shortcut, StatusDot } from '../components/ui'
import { Waveform } from '../components/Waveform'
import { STYLE_OPTIONS } from '../lib/styles'
import { cn, formatDuration, formatMinutes, formatTime, greeting, TYPING_WPM } from '../lib/utils'
import { useIntro } from '../components/Intro'
import { useAppState } from '../state/AppState'
import type { SettingsSectionId } from './settings/sections'


function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!startedAt) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [startedAt])
  return startedAt ? now - startedAt : 0
}

const STYLE_DESCRIPTIONS: Record<WritingStyle, string> = {
  polished: 'Full punctuation and grammar',
  casual: 'No commas or periods',
  raw: 'Exactly as you said it'
}

function Label({ children }: { children: ReactNode }) {
  return <div className="text-[10.5px] font-bold tracking-[0.14em] text-faint uppercase">{children}</div>
}

function SetupStep({
  done,
  icon: Icon,
  title,
  action,
  onAction
}: {
  done: boolean
  icon: LucideIcon
  title: string
  action: string
  onAction(): void
}) {
  return (
    <button
      onClick={onAction}
      disabled={done}
      className="group flex w-full items-center gap-3 py-3 text-left disabled:cursor-default"
    >
      <span
        className={cn(
          'grid size-6 shrink-0 place-items-center rounded-full',
          done ? 'bg-accent text-on-accent' : 'border border-line-strong text-muted'
        )}
      >
        {done ? <Check className="size-3.5" strokeWidth={3} /> : <Icon className="size-3" strokeWidth={2} />}
      </span>
      <span className={cn('flex-1 text-[14px]', done ? 'text-faint line-through' : 'text-fg')}>{title}</span>
      {!done && (
        <span className="flex items-center gap-1 text-[12.5px] font-semibold text-accent transition-transform group-hover:translate-x-0.5">
          {action}
          <ArrowRight className="size-3.5" strokeWidth={2} />
        </span>
      )}
    </button>
  )
}

export function OverviewPage({ onNavigate }: { onNavigate(page: PageId, section?: SettingsSectionId): void }) {
  const { settings, updateSettings, history, dictionary, apiKey, mic, recorder, recording, startRecording, stopRecording } =
    useAppState()
  const intro = useIntro()
  const elapsed = useElapsed(recording.startedAt)
  const [starting, setStarting] = useState(false)
  // Stats count your own dictated words, not Ask mode answers.
  const dictations = history.filter((e) => e.kind !== 'ask')
  const week = useWeeklyWords(dictations)

  const words = dictations.reduce((sum, e) => sum + e.wordCount, 0)
  const spokenMinutes = dictations.reduce((sum, e) => sum + e.durationMs, 0) / 60_000
  const savedMinutes = Math.max(0, words / TYPING_WPM - spokenMinutes)
  const weekWords = week.reduce((s, d) => s + d.words, 0)
  const micLabel =
    mic.devices.find((d) => d.deviceId === settings?.audio.microphoneId)?.label ?? 'System default microphone'
  const micBlocked = mic.permission === 'denied' || mic.permission === 'restricted'

  const toggle = async () => {
    if (recording.active) return stopRecording()
    setStarting(true)
    await startRecording()
    setStarting(false)
  }

  const status = recording.active ? (
    <>
      <StatusDot tone="recording" pulse />
      <span className="text-fg">Listening</span>
      <span className="tabular">{formatDuration(elapsed)}</span>
    </>
  ) : recording.processing ? (
    <>
      <span className="size-[9px] animate-spin rounded-full border-[1.5px] border-line-strong border-t-accent" />
      <span className="text-fg">Transcribing</span>
    </>
  ) : starting ? (
    <span>Starting microphone</span>
  ) : recording.error ? (
    <>
      <StatusDot tone="danger" />
      <span className="max-w-[320px] truncate text-danger">{recording.error}</span>
    </>
  ) : null

  return (
    <div>
      {/* ---------- Hero: open stage, no box ---------- */}
      <section className="relative -mx-10 -mt-3 px-10 pt-6 pb-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_70%_at_50%_42%,rgb(255_107_26/0.13),transparent_70%)]" />

        <div className="relative flex items-center justify-between">
          <h1
            data-greeting-target
            className="text-[15px] leading-none font-bold tracking-[-0.02em] text-muted"
            style={{ opacity: intro.playing ? 0 : 1 }}
          >
            {greeting()}
            <span className="text-accent">.</span>
          </h1>
          <div className="flex items-center gap-3">
            {status && <span className="flex items-center gap-2 text-[12px] text-muted">{status}</span>}
            <button
              onClick={() => onNavigate('settings', 'audio')}
              title={micBlocked ? 'Microphone blocked. Open audio settings' : `${micLabel}. Open audio settings`}
              aria-label="Microphone settings"
              className={cn(
                'relative grid size-9 place-items-center rounded-full border bg-surface/60 transition-colors duration-150',
                micBlocked
                  ? 'border-danger/50 text-danger hover:bg-danger/10'
                  : 'border-line text-accent hover:border-accent/60 hover:bg-accent-soft'
              )}
            >
              <Mic className="size-4" strokeWidth={2} />
              {micBlocked && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-app bg-danger" />}
            </button>
          </div>
        </div>

        <div className="relative mt-10 flex flex-col items-center text-center">
          <div className="relative flex w-full items-center justify-center">
            <Waveform
              source={recording.active ? recorder.levels : null}
              bars={64}
              height={64}
              barWidth={4}
              gap={5}
              restShape
              className="absolute inset-x-0 [mask-image:linear-gradient(90deg,transparent,black_18%,black_82%,transparent)]"
              barClassName={recording.active ? 'bg-gradient-to-t from-accent to-accent-2' : 'bg-fg/15'}
            />
            <MicOrb
              active={recording.active}
              disabled={starting || recording.processing || !settings}
              source={recording.active ? recorder.levels : null}
              onClick={() => void toggle()}
            />
          </div>

          <h2 className="mt-7 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[34px] leading-none font-bold tracking-[-0.045em] text-fg">
            <span>Hold</span>
            {settings && (
              <Shortcut
                value={settings.dictation.shortcut}
                className="[&_kbd]:h-9 [&_kbd]:rounded-lg [&_kbd]:border-accent/60 [&_kbd]:bg-accent-soft [&_kbd]:px-3 [&_kbd]:text-[16px] [&_kbd]:text-accent [&_kbd]:shadow-[inset_0_-3px_0_rgb(255_107_26/0.35)]"
              />
            )}
            <span>to talk</span>
          </h2>
          <p className="mt-3 text-[13px] text-muted">Works in any app. Let go and your words appear at the cursor.</p>
          {settings && (
            <button
              onClick={() => onNavigate('settings', 'dictation')}
              className="mt-2.5 flex items-center gap-1.5 text-[12.5px] text-faint transition-colors hover:text-fg"
            >
              <Sparkles className="size-3.5 text-accent" strokeWidth={2.25} />
              Hold
              <Shortcut value={settings.dictation.askShortcut} className="[&_kbd]:h-5 [&_kbd]:text-[11px]" />
              to ask a question or rewrite selected text
            </button>
          )}

          {/* Writing style: plain text tabs */}
          {settings && (
            <div className="mt-8 flex flex-col items-center gap-2">
              <div className="flex items-center gap-1">
                {STYLE_OPTIONS.map((o) => {
                  const active = settings.dictation.style === o.value
                  return (
                    <button
                      key={o.value}
                      onClick={() => void updateSettings({ dictation: { style: o.value } })}
                      className={cn(
                        'relative px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors duration-150',
                        active ? 'text-fg' : 'text-faint hover:text-muted'
                      )}
                    >
                      {o.label}
                      {active && (
                        <motion.span
                          layoutId="style-underline"
                          className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-accent"
                          transition={{ type: 'spring', stiffness: 600, damping: 45 }}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
              <span className="text-[12px] text-faint">{STYLE_DESCRIPTIONS[settings.dictation.style]}</span>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Numbers: no boxes, just type and hairlines ---------- */}
      <section className="grid grid-cols-3 border-y border-line">
        <div className="py-5 pr-6">
          <Label>Time saved</Label>
          <div className="tabular mt-2 text-[34px] leading-none font-bold tracking-[-0.05em] text-accent">
            {formatMinutes(savedMinutes)}
          </div>
          <div className="mt-1.5 text-[12px] text-faint">versus typing at {TYPING_WPM} wpm</div>
        </div>
        <div className="border-l border-line py-5 pr-6 pl-6">
          <Label>Words dictated</Label>
          <div className="tabular mt-2 text-[34px] leading-none font-bold tracking-[-0.05em] text-fg">
            {words.toLocaleString()}
          </div>
          <div className="mt-1.5 text-[12px] text-faint">
            in {dictations.length} {dictations.length === 1 ? 'session' : 'sessions'}
          </div>
        </div>
        <div className="flex items-end justify-between border-l border-line py-5 pl-6">
          <div>
            <Label>This week</Label>
            <div className="tabular mt-2 text-[34px] leading-none font-bold tracking-[-0.05em] text-fg">
              {weekWords.toLocaleString()}
            </div>
            <div className="mt-1.5 text-[12px] text-faint">words</div>
          </div>
          <ActivityChart history={history} className="h-11" />
        </div>
      </section>

      {/* ---------- Recent: a plain list ---------- */}
      <section className="mt-9">
        <div className="mb-2 flex items-center justify-between">
          <Label>{history.length ? 'Recent' : 'Get started'}</Label>
          {history.length > 0 && (
            <button
              onClick={() => onNavigate('history')}
              className="flex items-center gap-1 text-[12px] font-semibold text-accent transition-opacity hover:opacity-80"
            >
              View all
              <ArrowUpRight className="size-3.5" strokeWidth={2.25} />
            </button>
          )}
        </div>
        {history.length > 0 ? (
          <div className="divide-y divide-line-soft">
            {history.slice(0, 5).map((entry) => (
              <div key={entry.id} className="group flex items-baseline gap-4 py-3">
                <span className="tabular w-11 shrink-0 text-[12px] text-faint">{formatTime(entry.createdAt)}</span>
                <p
                  data-selectable
                  className="min-w-0 flex-1 truncate text-[14px] text-muted transition-colors group-hover:text-fg"
                >
                  {entry.kind === 'ask' && (
                    <Sparkles className="mr-1.5 inline size-3.5 -translate-y-px text-accent" strokeWidth={2.25} />
                  )}
                  {entry.text}
                </p>
                <span className="tabular shrink-0 text-[12px] text-faint">
                  {entry.kind === 'ask' ? (entry.edited ? 'Edited' : 'Answer') : `${entry.wordCount} words`}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-line-soft">
            <SetupStep
              done={!micBlocked && mic.devices.length > 0}
              icon={Mic}
              title="Connect a microphone"
              action="Audio settings"
              onAction={() => onNavigate('settings', 'audio')}
            />
            <SetupStep
              done={Boolean(apiKey?.configured)}
              icon={KeyRound}
              title="Add your Groq API key"
              action="Add key"
              onAction={() => onNavigate('settings', 'api')}
            />
            <SetupStep
              done={dictionary.length > 0}
              icon={BookA}
              title="Teach Spokn your words"
              action="Dictionary"
              onAction={() => onNavigate('dictionary')}
            />
          </div>
        )}
      </section>
    </div>
  )
}
