import { AnimatePresence, motion } from 'motion/react'
import { BookA, ChevronDown, History, LayoutGrid, Settings2, Zap, type LucideIcon } from 'lucide-react'
import type { PageId } from '../../../shared/types'
import { cn } from '../lib/utils'
import { SETTINGS_SECTIONS, type SettingsSectionId } from '../pages/settings/sections'
import { useAppState } from '../state/AppState'
import { Logo } from './Logo'

export const NAV: Array<{ id: PageId; label: string; icon: LucideIcon }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'history', label: 'History', icon: History },
  { id: 'dictionary', label: 'Dictionary', icon: BookA },
  { id: 'snippets', label: 'Snippets', icon: Zap },
  { id: 'settings', label: 'Settings', icon: Settings2 }
]

interface SidebarProps {
  page: PageId
  onNavigate(page: PageId): void
  settingsSection: SettingsSectionId
  onSettingsSection(id: SettingsSectionId): void
}

export function Sidebar({ page, onNavigate, settingsSection, onSettingsSection }: SidebarProps) {
  const { info } = useAppState()

  return (
    <aside className="flex w-[210px] shrink-0 flex-col">
      <div className="drag flex h-12 items-center px-[18px] pt-0.5">
        <Logo />
      </div>

      <nav className="mt-2 flex flex-col gap-px px-2" aria-label="Main">
        {NAV.map((item, index) => {
          const active = page === item.id
          const isSettings = item.id === 'settings'
          return (
            <div key={item.id}>
              <button
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-expanded={isSettings ? active : undefined}
                className={cn(
                  'group relative flex h-[32px] w-full items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-150',
                  active ? 'font-semibold text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-0 rounded-md bg-surface-2 before:absolute before:top-1/2 before:-left-2 before:h-4 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-accent"
                    transition={{ type: 'spring', stiffness: 600, damping: 48 }}
                  />
                )}
                <item.icon
                  className={cn(
                    'relative size-[15px] transition-colors duration-150',
                    active ? 'text-accent' : 'text-faint group-hover:text-muted'
                  )}
                  strokeWidth={1.75}
                />
                <span className="relative">{item.label}</span>
                {isSettings ? (
                  <ChevronDown
                    className={cn(
                      'relative ml-auto size-3.5 text-faint transition-transform duration-200',
                      active && 'rotate-180'
                    )}
                    strokeWidth={2}
                  />
                ) : (
                  <span className="tabular relative ml-auto text-[10.5px] text-faint opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                    Ctrl {index + 1}
                  </span>
                )}
              </button>

              {/* Settings tabs open right underneath the Settings item */}
              {isSettings && (
                <AnimatePresence initial={false}>
                  {active && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: [0.25, 0.8, 0.25, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="relative mt-1 mb-1 ml-[17px] flex flex-col gap-px border-l border-line pl-2">
                        {SETTINGS_SECTIONS.map((s) => {
                          const on = settingsSection === s.id
                          return (
                            <button
                              key={s.id}
                              onClick={() => onSettingsSection(s.id)}
                              className={cn(
                                'relative flex h-[28px] items-center gap-2 rounded-md px-2 text-[12.5px] transition-colors duration-150',
                                on ? 'font-semibold text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg'
                              )}
                            >
                              {on && (
                                <motion.span
                                  layoutId="settings-sub-active"
                                  className="absolute top-1/2 -left-[9px] h-3.5 w-[2px] -translate-y-1/2 rounded-full bg-accent"
                                  transition={{ type: 'spring', stiffness: 600, damping: 48 }}
                                />
                              )}
                              <s.icon className={cn('size-[13px]', on ? 'text-accent' : 'text-faint')} strokeWidth={1.75} />
                              {s.label}
                            </button>
                          )
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </div>
          )
        })}
      </nav>

      <div className="mt-auto px-[18px] pb-4">
        <span className="tabular text-[11px] text-faint">
          Spokn v{info?.version ?? ''}
          {info?.isDev && ' · dev'}
        </span>
      </div>
    </aside>
  )
}
