import { cn } from '../lib/utils'

/**
 * The Spokn mark: four bars of a sound wave resolving into a full stop.
 * Speech in, finished sentence out. White bars, orange stop.
 * Mirrored in scripts/generate-icons.mjs.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('text-fg', className)} aria-hidden="true">
      <rect x="2.75" y="8.5" width="2.5" height="7" rx="1.25" fill="currentColor" />
      <rect x="6.75" y="5" width="2.5" height="14" rx="1.25" fill="currentColor" />
      <rect x="10.75" y="3" width="2.5" height="18" rx="1.25" fill="currentColor" />
      <rect x="14.75" y="7" width="2.5" height="10" rx="1.25" fill="currentColor" />
      <circle cx="20.25" cy="12" r="1.9" className="fill-accent" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <LogoMark className="size-[19px]" />
      <span className="text-[16px] font-bold tracking-[-0.04em] text-fg">Spokn</span>
    </div>
  )
}
