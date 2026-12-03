/// <reference types="vite/client" />
import type { SpoknApi, SpoknOverlayApi } from '../../shared/types'

declare global {
  interface Window {
    spokn: SpoknApi
    spoknOverlay: SpoknOverlayApi
  }
}

export {}
