import { ExternalLink, Eye, EyeOff, KeyRound, PlugZap, ShieldAlert, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { ConnectionResult } from '../../../../shared/types'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Button, Input, StatusDot } from '../../components/ui'
import { errorMessage, formatTime } from '../../lib/utils'
import { useAppState } from '../../state/AppState'
import { useToast } from '../../state/Toast'
import { SettingRow, SettingsSection } from './SettingRow'

type Connection = { kind: 'idle' } | { kind: 'checking' } | { kind: 'done'; result: ConnectionResult }

function ConnectionStatus({ configured, connection }: { configured: boolean; connection: Connection }) {
  let tone: 'success' | 'danger' | 'warning' | 'neutral' | 'accent' = 'neutral'
  let title = 'Not configured'
  let detail = 'Add an API key to enable transcription.'

  if (connection.kind === 'checking') {
    tone = 'accent'
    title = 'Checking connection...'
    detail = 'Contacting api.groq.com'
  } else if (connection.kind === 'done') {
    const r = connection.result
    const at = `Checked at ${formatTime(r.checkedAt)}`
    if (r.status === 'connected') {
      tone = 'success'
      title = 'Connected'
      detail = `Key accepted by Groq, ${r.modelCount} models available. ${at}`
    } else if (r.status === 'invalid-key') {
      tone = 'danger'
      title = 'Invalid API key'
      detail = `${r.message} ${at}`
    } else if (r.status === 'error') {
      tone = 'warning'
      title = 'Connection failed'
      detail = `${r.message} ${at}`
    }
  } else if (configured) {
    tone = 'neutral'
    title = 'Key saved, not verified'
    detail = 'Run a connection test to verify the key with Groq.'
  }

  return (
    <div className="flex items-center gap-3">
      <StatusDot tone={tone} pulse={connection.kind === 'checking'} />
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-fg">{title}</div>
        <div className="mt-0.5 text-[12px] text-faint">{detail}</div>
      </div>
    </div>
  )
}

export function ApiSection() {
  const { apiKey, setApiKey } = useAppState()
  const toast = useToast()
  const [draft, setDraft] = useState('')
  const [reveal, setReveal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [connection, setConnection] = useState<Connection>({ kind: 'idle' })

  const test = async () => {
    setConnection({ kind: 'checking' })
    try {
      setConnection({ kind: 'done', result: await window.spokn.apiKey.testConnection() })
    } catch (error) {
      setConnection({
        kind: 'done',
        result: { status: 'error', checkedAt: new Date().toISOString(), message: errorMessage(error) }
      })
    }
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const status = await window.spokn.apiKey.save(draft)
      // The plaintext key is dropped from renderer memory as soon as it is stored.
      setDraft('')
      setReveal(false)
      setReplacing(false)
      setApiKey(status)
      toast.success('API key saved securely')
      void test()
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    setApiKey(await window.spokn.apiKey.remove())
    setConnection({ kind: 'idle' })
    toast.success('API key removed')
  }

  if (!apiKey) return null
  const showForm = !apiKey.configured || replacing

  return (
    <SettingsSection
      id="api"
      title="Groq API"
      description="Spokn uses Groq for fast speech recognition and text cleanup with your own API key."
    >
      <div className="flex min-h-[64px] items-center justify-between gap-4 py-4">
        <ConnectionStatus configured={apiKey.configured} connection={connection} />
        <Button
          size="sm"
          icon={PlugZap}
          onClick={() => void test()}
          disabled={!apiKey.configured}
          loading={connection.kind === 'checking'}
        >
          Test connection
        </Button>
      </div>

      {!apiKey.encryptionAvailable && (
        <div className="flex items-start gap-2.5 py-3 text-[12px] text-warning">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" strokeWidth={1.75} />
          Secure storage is unavailable on this system, so an API key can't be saved safely.
        </div>
      )}

      <SettingRow
        title="API key"
        align={showForm ? 'start' : 'center'}
        description={
          showForm ? (
            <form onSubmit={save} className="mt-2.5 flex max-w-[460px] gap-2">
              <div className="relative flex-1">
                <Input
                  type={reveal ? 'text' : 'password'}
                  value={draft}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="gsk_..."
                  onChange={(e) => setDraft(e.target.value)}
                  aria-label="Groq API key"
                  className="[&_input]:pr-9 [&_input]:font-mono [&_input]:text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  aria-label={reveal ? 'Hide key' : 'Show key'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-faint transition-colors hover:text-fg"
                >
                  {reveal ? <EyeOff className="size-[15px]" strokeWidth={1.75} /> : <Eye className="size-[15px]" strokeWidth={1.75} />}
                </button>
              </div>
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                disabled={!draft.trim() || !apiKey.encryptionAvailable}
              >
                Save key
              </Button>
              {replacing && (
                <Button type="button" variant="ghost" onClick={() => setReplacing(false)}>
                  Cancel
                </Button>
              )}
            </form>
          ) : (
            'Encrypted with Windows data protection and only readable by Spokn on this account.'
          )
        }
      >
        {!showForm && (
          <>
            <code className="inline-flex h-7 items-center rounded-md border border-line bg-app/60 px-2.5 font-mono text-[11.5px] tracking-wide text-muted">
              {apiKey.masked}
            </code>
            <Button size="sm" icon={KeyRound} onClick={() => setReplacing(true)}>
              Replace
            </Button>
            <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirmRemove(true)}>
              Remove
            </Button>
          </>
        )}
      </SettingRow>

      <SettingRow title="Need a key?" description="Create a free API key in the Groq console, then paste it above.">
        <Button size="sm" variant="ghost" icon={ExternalLink} onClick={() => void window.spokn.app.openGroqKeysPage()}>
          console.groq.com/keys
        </Button>
      </SettingRow>

      <ConfirmDialog
        open={confirmRemove}
        title="Remove API key?"
        description="The encrypted key will be deleted from this device. You'll need to add it again before transcribing."
        confirmLabel="Remove key"
        onConfirm={remove}
        onClose={() => setConfirmRemove(false)}
      />
    </SettingsSection>
  )
}
