/** IPC channel names. Kept in one place so main and preload never drift apart. */
export const IPC = {
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  windowIsMaximized: 'window:is-maximized',
  windowMaximizedChanged: 'window:maximized-changed',

  appInfo: 'app:info',
  appNavigate: 'app:navigate',
  appOpenGroqKeys: 'app:open-groq-keys',
  appOpenMicPrivacy: 'app:open-mic-privacy',
  appCopyText: 'app:copy-text',
  appClearAllData: 'app:clear-all-data',

  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsReset: 'settings:reset',

  historyList: 'history:list',
  historyRemove: 'history:remove',
  historyClear: 'history:clear',
  historyChanged: 'history:changed',

  dictationCommand: 'dictation:command',
  dictationSubmit: 'dictation:submit',
  dictationFailed: 'dictation:failed',

  dictionaryList: 'dictionary:list',
  dictionaryAdd: 'dictionary:add',
  dictionaryUpdate: 'dictionary:update',
  dictionaryRemove: 'dictionary:remove',

  snippetsList: 'snippets:list',
  snippetsAdd: 'snippets:add',
  snippetsUpdate: 'snippets:update',
  snippetsRemove: 'snippets:remove',

  apiKeyStatus: 'api-key:status',
  apiKeySave: 'api-key:save',
  apiKeyRemove: 'api-key:remove',
  apiKeyTest: 'api-key:test',

  micPermission: 'mic:permission',

  overlayUpdate: 'overlay:update',
  overlayLevel: 'overlay:level'
} as const
