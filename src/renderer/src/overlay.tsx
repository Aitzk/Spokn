import { AnimatePresence, motion } from 'motion/react'
import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { OverlayUpdate } from '../../shared/types'
import { AnswerCard, OverlayPill } from './components/overlay/OverlayPill'
import { createLevelEmitter, createPreviewLevelSource } from './services/levels'
import './styles/global.css'

/**
 * Overlay window entry. Receives state updates and live amplitude from the main
 * process. In preview mode it generates its own simulated levels and says so.
 */
function OverlayApp() {
  const [update, setUpdate] = useState<OverlayUpdate>({ state: 'hidden' })
  const live = useMemo(() => createLevelEmitter(), [])
  const preview = useMemo(() => createPreviewLevelSource(), [])

  useEffect(() => {
    const offUpdate = window.spoknOverlay.onUpdate(setUpdate)
    const offLevel = window.spoknOverlay.onLevel((level) => live.emit(level))
    return () => {
      offUpdate()
      offLevel()
    }
  }, [live])

  return (
    <div className="flex h-full flex-col items-center justify-end pb-6">
      <AnimatePresence>
        {update.state !== 'hidden' && (
          <motion.div
            key="pill"
            className="flex flex-col items-center gap-1.5"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.25, 0.8, 0.25, 1] }}
          >
            {update.preview && (
              <span className="rounded-full border border-[#ff6b1a]/40 bg-[#0a0a0a] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#ffa24d]">
                Preview with simulated audio
              </span>
            )}
            {update.state === 'answer' ? (
              <AnswerCard question={update.question} answer={update.answer} />
            ) : (
              <OverlayPill
                state={update.state}
                startedAt={update.startedAt}
                message={update.message}
                mode={update.mode}
                source={update.preview ? preview : live}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OverlayApp />
  </StrictMode>
)
