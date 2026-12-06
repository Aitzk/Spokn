import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'

/**
 * Answers "is the user clicked into a text box right now?" using Windows UI
 * Automation, so Ask mode can type the answer there or, when nothing is
 * focused, copy it and show it instead.
 *
 * A single hidden PowerShell process stays running and answers each check in a
 * few milliseconds (starting PowerShell per check would take most of a second).
 * When the check can't be made, the answer is "unknown" and Spokn types as before.
 */

const SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class SpoknFocus {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct GUITHREADINFO { public int cbSize; public int flags; public IntPtr hwndActive, hwndFocus, hwndCapture, hwndMenuOwner, hwndMoveSize, hwndCaret; public RECT rcCaret; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint tid, ref GUITHREADINFO info);
  public static bool HasCaret() {
    uint pid; uint tid = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
    GUITHREADINFO i = new GUITHREADINFO(); i.cbSize = Marshal.SizeOf(i);
    return GetGUIThreadInfo(tid, ref i) && i.hwndCaret != IntPtr.Zero;
  }
}
"@
function Test-Editable {
  # Classic Windows apps show a blinking caret only in text boxes.
  if ([SpoknFocus]::HasCaret()) { return '1' }
  $e = [System.Windows.Automation.AutomationElement]::FocusedElement
  if ($e -eq $null) { return '0' }
  $type = $e.Current.ControlType
  $readOnly = $null
  $vp = $null
  if ($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) { $readOnly = $vp.Current.IsReadOnly }
  if ($type -eq [System.Windows.Automation.ControlType]::Edit) { if ($readOnly -eq $true) { return '0' } else { return '1' } }
  if ($type -eq [System.Windows.Automation.ControlType]::Document) {
    if ($readOnly -eq $false) { return '1' }
    if ($readOnly -eq $true) { return '0' }
    # Word-style documents expose text but no value: treat as editable.
    $tp = $null
    if ($e.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$tp)) { return '1' }
  }
  return '0'
}
[Console]::Out.WriteLine('ready')
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($line -eq $null) { break }
  try { $r = Test-Editable } catch { $r = '?' }
  [Console]::Out.WriteLine($r)
}
`

export type FocusKind = 'text' | 'other' | 'unknown'

let proc: ChildProcessWithoutNullStreams | null = null
let ready = false
let buffer = ''
const waiting: Array<(line: string) => void> = []

function start(): void {
  if (process.platform !== 'win32' || proc) return
  const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64')
  try {
    proc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      windowsHide: true
    })
  } catch {
    proc = null
    return
  }
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data', (chunk: string) => {
    buffer += chunk
    let i: number
    while ((i = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, i).trim()
      buffer = buffer.slice(i + 1)
      if (line === 'ready') ready = true
      else waiting.shift()?.(line)
    }
  })
  proc.stderr.on('data', () => {})
  proc.on('exit', () => {
    proc = null
    ready = false
    buffer = ''
    while (waiting.length) waiting.shift()?.('?')
  })
  proc.on('error', () => {
    proc = null
    ready = false
  })
}

/** Start the helper early so the first check is fast. */
export function warmUpFocusCheck(): void {
  start()
}

/** Whether keyboard focus is in a text box. Never takes longer than `timeoutMs`. */
export function focusedKind(timeoutMs = 400): Promise<FocusKind> {
  start()
  if (!proc || !ready) return Promise.resolve('unknown')
  const p = proc
  return new Promise((resolve) => {
    let done = false
    const finish = (line: string) => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(line === '1' ? 'text' : line === '0' ? 'other' : 'unknown')
    }
    const timer = setTimeout(() => {
      // Drop our waiter so a late reply doesn't answer the next question.
      const i = waiting.indexOf(finish)
      if (i >= 0) waiting.splice(i, 1, () => {})
      finish('?')
    }, timeoutMs)
    waiting.push(finish)
    p.stdin.write('?\n')
  })
}

export function stopFocusCheck(): void {
  proc?.kill()
  proc = null
}
