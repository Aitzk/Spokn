import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { PageId } from '../../shared/types'
import { NAV, Sidebar } from './components/Sidebar'
import { useIntro } from './components/Intro'
import { TitleBar } from './components/TitleBar'
import { Button, EmptyState } from './components/ui'
import { DictionaryPage } from './pages/Dictionary'
import { HistoryPage } from './pages/History'
import { SnippetsPage } from './pages/Snippets'
import { OverviewPage } from './pages/Overview'
import { SettingsPage } from './pages/Settings'
import type { SectionJump, SettingsSectionId } from './pages/settings/sections'
import { useAppState } from './state/AppState'

function useTheme(appearance: 'dark' | 'light' | 'system' | undefined) {
  useEffect(() => {
    if (!appearance) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const theme = appearance === 'system' ? (media.matches ? 'dark' : 'light') : appearance
      document.documentElement.dataset.theme = theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [appearance])
}

export function App() {
  const { settings, loading, loadError, reloadAll } = useAppState()
  const intro = useIntro()
  const [page, setPageState] = useState<PageId>('overview')
  const [settingsSection, setSettingsSection] = useState<SettingsSectionId>('general')
  const [jump, setJump] = useState<SectionJump | null>(null)

  /** Navigate to a page, optionally straight to a settings section. */
  const navigate = useCallback((next: PageId, section?: SettingsSectionId) => {
    setPageState(next)
    if (next === 'settings') {
      const id = section ?? 'general'
      setSettingsSection(id)
      setJump((j) => ({ id, n: (j?.n ?? 0) + 1 }))
    }
  }, [])
  const setPage = useCallback((next: PageId) => navigate(next), [navigate])
  const scroller = useRef<HTMLDivElement>(null)
  useTheme(settings?.general.appearance)

  // Navigation requests from the tray menu.
  useEffect(() => window.spokn.app.onNavigate(setPage), [setPage])

  // Keyboard navigation: Ctrl+1..4, Ctrl+, for settings.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey || e.altKey || e.shiftKey) return
      const index = Number(e.key) - 1
      if (index >= 0 && index < NAV.length) {
        e.preventDefault()
        setPage(NAV[index].id)
      } else if (e.key === ',') {
        e.preventDefault()
        setPage('settings')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setPage])

  useEffect(() => {
    if (page !== 'settings') scroller.current?.scrollTo({ top: 0 })
  }, [page])

  return (
    <div className="relative isolate flex h-full bg-app">
      {/* Textured backdrop behind the whole window */}
      <div aria-hidden className="backdrop-glow pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden className="backdrop-dots pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden className="backdrop-grain pointer-events-none absolute inset-0 -z-10" />
      <motion.div
        className="flex shrink-0"
        initial={false}
        animate={intro.revealed ? { opacity: 1, x: 0 } : { opacity: 0, x: -24 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: intro.playing ? 0.15 : 0 }}
      >
        <Sidebar
          page={page}
          onNavigate={setPage}
          settingsSection={settingsSection}
          onSettingsSection={(id) => navigate('settings', id)}
        />
      </motion.div>
      <motion.div
        className="flex min-w-0 flex-1 flex-col"
        initial={false}
        animate={{ opacity: intro.revealed ? 1 : 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1], delay: intro.playing ? 0.25 : 0 }}
      >
        <TitleBar />
        <main ref={scroller} className="relative flex-1 overflow-x-hidden overflow-y-auto [scrollbar-gutter:stable]">
          {loading ? (
            <div className="grid h-full place-items-center">
              <span className="size-4 animate-spin rounded-full border-[1.5px] border-line-strong border-t-muted" />
            </div>
          ) : loadError ? (
            <EmptyState
              icon={CircleAlert}
              title="Spokn could not load your data"
              description={loadError}
              className="mt-16"
            >
              <Button variant="primary" onClick={() => void reloadAll()}>
                Try again
              </Button>
            </EmptyState>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.14, ease: [0.25, 0.8, 0.25, 1] }}
                className="mx-auto w-full max-w-[860px] px-10 pt-3 pb-14"
              >
                {page === 'overview' && <OverviewPage onNavigate={navigate} />}
                {page === 'history' && <HistoryPage />}
                {page === 'dictionary' && <DictionaryPage />}
                {page === 'snippets' && <SnippetsPage />}
                {page === 'settings' && <SettingsPage jump={jump} onActiveSection={setSettingsSection} />}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </motion.div>
    </div>
  )
}
