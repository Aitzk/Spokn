import { createLevelEmitter, type LevelEmitter } from './levels'

export interface AudioInputDevice {
  deviceId: string
  label: string
}

export type MicErrorCode = 'denied' | 'not-found' | 'busy' | 'unknown'

export class MicrophoneError extends Error {
  constructor(
    readonly code: MicErrorCode,
    message: string
  ) {
    super(message)
  }
}

export async function listInputDevices(): Promise<AudioInputDevice[]> {
  if (!navigator.mediaDevices?.enumerateDevices) return []
  const devices = await navigator.mediaDevices.enumerateDevices()
  return devices
    .filter((d) => d.kind === 'audioinput' && d.deviceId !== 'communications')
    .map((d, i) => ({
      deviceId: d.deviceId,
      label: d.deviceId === 'default' ? 'System default' : d.label || `Microphone ${i + 1}`
    }))
}

function toMicError(error: unknown): MicrophoneError {
  const name = (error as DOMException)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new MicrophoneError(
      'denied',
      'Microphone access is blocked. Allow desktop apps to use the microphone in Windows Settings > Privacy & security > Microphone.'
    )
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return new MicrophoneError('not-found', 'No microphone was found. Connect one and try again.')
  }
  if (name === 'NotReadableError' || name === 'AbortError') {
    return new MicrophoneError('busy', 'The microphone is in use by another app or could not be started.')
  }
  return new MicrophoneError('unknown', 'The microphone could not be started.')
}

/**
 * Opens a microphone stream and publishes its live amplitude. Used for the
 * input level meter, the microphone test and the recording waveform.
 * The next phase adds a MediaRecorder on the same stream to capture audio.
 */
export class MicrophoneMonitor {
  readonly levels: LevelEmitter = createLevelEmitter()
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private timer: ReturnType<typeof setInterval> | null = null
  private smoothed = 0
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []

  get active(): boolean {
    return this.stream !== null
  }

  async start(deviceId: string): Promise<void> {
    this.stop()
    const constraints: MediaStreamConstraints = {
      audio:
        deviceId && deviceId !== 'default'
          ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true }
          : { echoCancellation: true, noiseSuppression: true }
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints)
    } catch (error) {
      // A saved device may have been unplugged: fall back to the system default.
      if ((error as DOMException)?.name === 'OverconstrainedError' && deviceId !== 'default') {
        return this.start('default')
      }
      throw toMicError(error)
    }

    this.context = new AudioContext()
    const source = this.context.createMediaStreamSource(this.stream)
    const analyser = this.context.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0.2
    source.connect(analyser)
    const buffer = new Float32Array(analyser.fftSize)

    const tick = () => {
      analyser.getFloatTimeDomainData(buffer)
      let sum = 0
      for (const v of buffer) sum += v * v
      const rms = Math.sqrt(sum / buffer.length)
      // Map RMS (~0.001 quiet .. ~0.3 loud) to a perceptual 0..1 range.
      const db = 20 * Math.log10(Math.max(rms, 1e-5))
      const level = Math.min(1, Math.max(0, (db + 60) / 50))
      this.smoothed = level > this.smoothed ? level : this.smoothed * 0.85 + level * 0.15
      this.levels.emit(this.smoothed)
    }
    // A timer (not requestAnimationFrame) so levels keep flowing while the
    // window is hidden in the tray.
    this.timer = setInterval(tick, 30)
  }

  /** Starts capturing encoded audio from the open stream. */
  record(): void {
    if (!this.stream) throw new MicrophoneError('unknown', 'The microphone is not open.')
    const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((t) =>
      MediaRecorder.isTypeSupported(t)
    )
    this.chunks = []
    this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType, audioBitsPerSecond: 64_000 } : undefined)
    this.recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.chunks.push(e.data)
    }
    this.recorder.start(250)
  }

  /** Stops capturing and returns the recorded audio, or null if nothing was recorded. */
  finishRecording(): Promise<Blob | null> {
    const recorder = this.recorder
    this.recorder = null
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(null)
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' })
        this.chunks = []
        resolve(blob.size > 0 ? blob : null)
      }
      recorder.stop()
    })
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop()
    this.recorder = null
    this.chunks = []
    this.stream?.getTracks().forEach((t) => t.stop())
    void this.context?.close()
    this.stream = null
    this.context = null
    this.smoothed = 0
    this.levels.emit(0)
  }
}
