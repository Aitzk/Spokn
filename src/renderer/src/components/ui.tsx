import { motion } from 'motion/react'
import { ChevronDown, type LucideIcon } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { tokenLabel } from '../../../shared/shortcut'
import { cn } from '../lib/utils'

/*
 * Spokn component library. Neutral surfaces, 6px controls / 8-10px panels,
 * 1px borders, and the accent reserved for focus and "on" states.
 */

// ---------------------------------------------------------------- Button

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'destructive'
type Size = 'sm' | 'md'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover font-semibold shadow-[0_1px_0_rgb(255_255_255/0.2)_inset]',
  secondary: 'bg-surface-2 text-fg border border-line hover:bg-surface-3 hover:border-line-strong',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2',
  danger: 'bg-surface-2 text-danger border border-line hover:border-danger/40 hover:bg-danger/10',
  destructive: 'bg-danger text-white font-medium hover:brightness-110'
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  icon?: LucideIcon
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon: Icon, loading, className, children, disabled, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' ? 'h-7 px-2.5 text-[12px]' : 'h-8 px-3 text-[13px]',
        VARIANTS[variant],
        className
      )}
      {...props}
    >
      {loading ? (
        <span className="size-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent opacity-80" />
      ) : (
        Icon && <Icon className={size === 'sm' ? 'size-3.5' : 'size-[15px]'} strokeWidth={1.75} />
      )}
      {children}
    </button>
  )
})

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  tone?: 'default' | 'danger'
}

export function IconButton({ icon: Icon, label, tone = 'default', className, ...props }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'grid size-7 shrink-0 place-items-center rounded-md text-faint transition-colors duration-150 disabled:opacity-40',
        tone === 'danger' ? 'hover:bg-danger/10 hover:text-danger' : 'hover:bg-surface-3 hover:text-fg',
        className
      )}
      {...props}
    >
      <Icon className="size-[15px]" strokeWidth={1.75} />
    </button>
  )
}

// ---------------------------------------------------------------- Toggle

interface ToggleProps {
  checked: boolean
  onChange(checked: boolean): void
  disabled?: boolean
  label: string
}

export function Toggle({ checked, onChange, disabled, label }: ToggleProps) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[18px] w-[30px] shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-35',
        checked ? 'border-transparent bg-accent shadow-[0_0_12px_-2px_rgb(255_107_26/0.55)]' : 'border-line-strong bg-surface-3'
      )}
    >
      <motion.span
        className={cn('block size-3 rounded-full', checked ? 'bg-on-accent' : 'bg-faint')}
        initial={false}
        animate={{ x: checked ? 14 : 2 }}
        transition={{ type: 'spring', stiffness: 700, damping: 40 }}
      />
    </button>
  )
}

// ---------------------------------------------------------------- Inputs

const FIELD =
  'h-8 w-full rounded-md border border-line bg-app/60 px-2.5 text-[13px] text-fg placeholder:text-faint transition-[border-color,box-shadow] outline-none hover:border-line-strong focus:border-accent/70 focus:ring-[3px] focus:ring-accent/15'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }>(
  function Input({ className, icon: Icon, ...props }, ref) {
    return (
      <div className={cn('relative flex items-center', className)}>
        {Icon && <Icon className="pointer-events-none absolute left-2.5 size-[14px] text-faint" strokeWidth={1.75} />}
        <input ref={ref} className={cn(FIELD, Icon && 'pl-8')} {...props} />
      </div>
    )
  }
)

interface SelectProps<T extends string> {
  value: T
  onChange(value: T): void
  options: Array<{ value: T; label: string }>
  disabled?: boolean
  label: string
  className?: string
}

export function Select<T extends string>({ value, onChange, options, disabled, label, className }: SelectProps<T>) {
  return (
    <div className={cn('relative', className)}>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
        className={cn(FIELD, 'appearance-none truncate pr-8 disabled:opacity-50')}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-surface text-fg">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-faint" />
    </div>
  )
}

interface SegmentedProps<T extends string> {
  value: T
  onChange(value: T): void
  options: Array<{ value: T; label: string; icon?: LucideIcon }>
  layoutId: string
  size?: 'sm' | 'md'
}

export function Segmented<T extends string>({ value, onChange, options, layoutId, size = 'md' }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" className="inline-flex rounded-md border border-line bg-app/60 p-[2px]">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative flex items-center gap-1.5 rounded-[4px] font-medium transition-colors duration-150',
              size === 'sm' ? 'h-6 px-2.5 text-[12px]' : 'h-7 px-3 text-[12.5px]',
              active ? 'text-app' : 'text-muted hover:text-fg'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-[4px] bg-fg"
                transition={{ type: 'spring', stiffness: 600, damping: 45 }}
              />
            )}
            {o.icon && <o.icon className="relative size-3.5" strokeWidth={1.75} />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- Display

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-[5px] border border-line-strong bg-surface-3 px-1.5 font-sans text-[11.5px] font-semibold text-fg shadow-[inset_0_-2px_0_rgb(0_0_0/0.35)]',
        className
      )}
    >
      {children}
    </kbd>
  )
}

export function Shortcut({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)}>
      {value.split('+').map((k) => (
        <Kbd key={k}>{tokenLabel(k)}</Kbd>
      ))}
    </span>
  )
}

type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
const BADGE: Record<BadgeTone, string> = {
  neutral: 'text-muted bg-surface-3',
  accent: 'text-accent bg-accent-soft',
  success: 'text-success bg-success/10',
  warning: 'text-warning bg-warning/10',
  danger: 'text-danger bg-danger/10'
}

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[18px] items-center gap-1 rounded-[4px] px-1.5 text-[11px] font-medium whitespace-nowrap',
        BADGE[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

/** Marks functionality that is designed but not wired up yet. */
export function NextPhaseBadge() {
  return <Badge tone="neutral">Coming soon</Badge>
}

export function StatusDot({ tone, pulse }: { tone: 'success' | 'warning' | 'danger' | 'neutral' | 'accent' | 'recording'; pulse?: boolean }) {
  const color = {
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    neutral: 'bg-faint',
    accent: 'bg-accent',
    recording: 'bg-recording'
  }[tone]
  return <span className={cn('size-[7px] shrink-0 rounded-full', color, pulse && 'animate-pulse-soft')} />
}

/** A bordered panel. Use sparingly: group related rows, not every element. */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('rounded-[10px] border border-line bg-surface', className)}>{children}</div>
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-[24px] leading-tight font-bold tracking-[-0.03em] text-fg">{title}</h1>
        {description && <p className="mt-1.5 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Small uppercase-free section label used above lists and panels. */
export function SectionLabel({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex h-7 items-center justify-between">
      <h2 className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{children}</h2>
      {right}
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  children,
  className
}: {
  icon: LucideIcon
  title: string
  description: string
  children?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-14 text-center', className)}>
      <Icon className="mb-3.5 size-5 text-faint" strokeWidth={1.5} />
      <h3 className="text-[13.5px] font-medium text-fg">{title}</h3>
      <p className="mt-1 max-w-[340px] text-[12.5px] leading-relaxed text-muted">{description}</p>
      {children && <div className="mt-5 flex items-center gap-2">{children}</div>}
    </div>
  )
}
