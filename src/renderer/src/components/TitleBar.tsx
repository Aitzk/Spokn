import { Copy, Minus, Square, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '../lib/utils'

function WindowButton({
  label,
  onClick,
  danger,
  children
}: {
  label: string
  onClick(): void
  danger?: boolean
  children: ReactNode
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'no-drag grid h-full w-[46px] place-items-center text-faint transition-colors duration-100',
        danger ? 'hover:bg-[#e81123] hover:text-white' : 'hover:bg-surface-3 hover:text-fg'
      )}
    >
      {children}
    </button>
  )
}

/** Custom frameless title bar: draggable strip with native-style window controls. */
export function TitleBar() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    void window.spokn.window.isMaximized().then(setMaximized)
    return window.spokn.window.onMaximizedChange(setMaximized)
  }, [])

  return (
    <header
      className="drag flex h-10 shrink-0 items-center justify-between"
      onDoubleClick={(e) => e.target === e.currentTarget && window.spokn.window.toggleMaximize()}
    >
      <span />
      <div className="flex h-full">
        <WindowButton label="Minimize" onClick={() => window.spokn.window.minimize()}>
          <Minus className="size-4" strokeWidth={1.5} />
        </WindowButton>
        <WindowButton label={maximized ? 'Restore' : 'Maximize'} onClick={() => window.spokn.window.toggleMaximize()}>
          {maximized ? (
            <Copy className="size-[13px] -scale-x-100" strokeWidth={1.5} />
          ) : (
            <Square className="size-3" strokeWidth={1.5} />
          )}
        </WindowButton>
        <WindowButton label="Close" danger onClick={() => window.spokn.window.close()}>
          <X className="size-4" strokeWidth={1.5} />
        </WindowButton>
      </div>
    </header>
  )
}
