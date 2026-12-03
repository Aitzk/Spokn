import { ExternalLink, Mic, RefreshCw, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { MicPermission } from '../../../../shared/types'
import { LevelMeter } from '../../components/LevelMeter'
import { Badge, Button, Select } from '../../components/ui'
import { errorMessage } from '../../lib/utils'
import { MicrophoneMonitor } from '../../services/microphone'
import { useAppState } from '../../state/AppState'
import { SettingRow, SettingsSection } from './SettingRow'

const PERMISSION: Record<MicPermission, { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral'; hint: string }> = {
  granted: { label: 'Allowed', tone: 'success', hint: 'Windows allows desktop apps to use your microphone.' },
  denied: {
    label: 'Blocked',
    tone: 'danger',
    hint: 'Windows is blocking microphone access. Turn on "Let desktop apps access your microphone".'
  },
  restricted: { label: 'Restricted', tone: 'danger', hint: 'Microphone access is restricted by a system policy.' },
  'not-determined': { label: 'Not decided', tone: 'warning', hint: 'Windows will ask the first time Spokn uses the microphone.' },
  unknown: { label: 'Unknown', tone: 'neutral', hint: 'The permission state could not be read on this system.' }
}

const TEST_LIMIT_MS = 15_000

export function AudioSection() {
  const { settings, updateSettings, mic, refreshMic, recording } = useAppState()
  const monitor = useRef(new MicrophoneMonitor()).current
  const [testing, setTesting] = useState(false)
  const [testError, setTestError] = useState<string | null>(null)
  const [peak, setPeak] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stopTest = () => {
    if (timer.current) clearTimeout(timer.current)
    monitor.stop()
    setTesting(false)
  }

  const startTest = async (deviceId = settings?.audio.microphoneId ?? 'default') => {
    setTestError(null)
    setPeak(0)
    try {
      await monitor.start(deviceId)
      setTesting(true)
      timer.current = setTimeout(stopTest, TEST_LIMIT_MS)
      void refreshMic()
    } catch (error) {
      setTestError(errorMessage(error))
      setTesting(false)
      void refreshMic()
    }
  }

  // Track the loudest level heard during a test so we can tell the user it works.
  useEffect(() => {
    if (!testing) return
    return monitor.levels.subscribe((l) => setPeak((p) => (l > p + 0.05 ? l : p)))
  }, [testing, monitor])

  // Always release the microphone when leaving the page.
  useEffect(() => () => stopTest(), [])

  if (!settings) return null
  const permission = PERMISSION[mic.permission]
  const known = mic.devices.some((d) => d.deviceId === settings.audio.microphoneId)
  const options = [
    ...(mic.devices.length ? mic.devices : [{ deviceId: 'default', label: 'System default' }]).map((d) => ({
      value: d.deviceId,
      label: d.label
    })),
    ...(known || settings.audio.microphoneId === 'default'
      ? []
      : [{ value: settings.audio.microphoneId, label: 'Saved device (not connected)' }])
  ]

  return (
    <SettingsSection id="audio" title="Audio" description="Choose and test the microphone Spokn listens to.">
      <SettingRow title="Microphone" description="Used for dictation and the test below.">
        <Select
          label="Microphone"
          className="w-[260px]"
          value={settings.audio.microphoneId}
          options={options}
          onChange={(microphoneId) => {
            void updateSettings({ audio: { microphoneId } })
            if (testing) void startTest(microphoneId)
          }}
        />
        <Button size="sm" variant="ghost" icon={RefreshCw} onClick={() => void refreshMic()} aria-label="Refresh devices" title="Refresh devices" className="px-2" />
      </SettingRow>

      <SettingRow
        title="Microphone permission"
        badge={<Badge tone={permission.tone}>{permission.label}</Badge>}
        description={permission.hint}
      >
        <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => void window.spokn.app.openMicrophonePrivacySettings()}>
          Windows privacy settings
        </Button>
      </SettingRow>

      <SettingRow
        title="Input level"
        align="start"
        description={
          testError ? (
            <span className="text-danger">{testError}</span>
          ) : recording.active ? (
            'The microphone is busy with a dictation session.'
          ) : testing ? (
            peak > 0.35 ? (
              <span className="text-success">Sounds good. Your microphone is picking you up clearly.</span>
            ) : (
              'Say a few words at your normal speaking volume...'
            )
          ) : (
            'Run a short test to check that your voice is being picked up.'
          )
        }
      >
        <div className="flex flex-col items-end gap-2.5">
          <LevelMeter source={testing ? monitor.levels : null} />
          <Button
            size="sm"
            variant={testing ? 'secondary' : 'primary'}
            icon={testing ? Square : Mic}
            disabled={recording.active}
            onClick={() => (testing ? stopTest() : void startTest())}
          >
            {testing ? 'Stop test' : 'Test microphone'}
          </Button>
        </div>
      </SettingRow>
    </SettingsSection>
  )
}
