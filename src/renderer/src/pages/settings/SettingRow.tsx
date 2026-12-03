import type { ReactNode } from 'react'
import { cn } from '../../lib/utils'

export function SettingsSection({
  id,
  title,
  description,
  children
}: {
  id: string
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section id={`settings-${id}`} className="scroll-mt-4">
      <div className="mb-2">
        <h2 className="text-[16px] font-bold tracking-[-0.025em] text-fg">{title}</h2>
        {description && <p className="mt-1 text-[12.5px] text-muted">{description}</p>}
      </div>
      <div className="divide-y divide-line-soft border-y border-line">{children}</div>
    </section>
  )
}

export function SettingRow({
  title,
  description,
  badge,
  children,
  align = 'center'
}: {
  title: string
  description?: ReactNode
  badge?: ReactNode
  children?: ReactNode
  align?: 'center' | 'start'
}) {
  return (
    <div
      className={cn('flex min-h-[64px] justify-between gap-8 py-4', align === 'center' ? 'items-center' : 'items-start')}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[13.5px] font-medium text-fg">
          {title}
          {badge}
        </div>
        {description && <div className="mt-0.5 text-[12px] leading-relaxed text-faint">{description}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}
