import { requestMark07 } from './authService.js'
import { createV2Client } from './v2Client.js'
export const v2 = createV2Client(requestMark07)

const read = (module, signal, query, segments = []) => requestMark07(module, { signal, query, segments })
const write = (module, method, body, segments = []) => requestMark07(module, { method, body, segments })

// Traverse cursor-based pages. Never silently truncate; reject unexpected cursors.
export async function collectPages(fetchPage, { limit = 1000, maxPages = 60 } = {}) {
  const items = [], cursors = new Set()
  let after
  for (let count = 0; count < maxPages; count++) {
    const page = await fetchPage(after)
    if (!Array.isArray(page?.items)) throw new Error('Unexpected list response')
    items.push(...page.items)
    if (items.length > limit) throw new Error('List exceeds the supported size. Narrow the selection.')
    if (!page.nextCursor) return items
    if (cursors.has(page.nextCursor)) throw new Error('Salesforce returned a repeated cursor')
    cursors.add(page.nextCursor)
    after = page.nextCursor
  }
  throw new Error('List is too large to load at once')
}
export const list = (module, signal, query) =>
  collectPages(after => read(module, signal, { ...query, after }))

export const api = {
  plans: signal => list('plans', signal),
  planSave: (key,data) => write('plans',key?'PATCH':'POST',data,key?[key]:[]),
  planDelete: key => write('plans','DELETE',undefined,[key]),
  notificationStatus: signal => read('notifications',signal),
  notificationInbox: signal => read('notifications',signal,null,['inbox']),
  notificationRead: id => write('notifications','DELETE',undefined,['inbox',id]),
  notificationReadAll: () => write('notifications','DELETE',undefined,['inbox']),
  notificationEnable: token => write('notifications','PUT',{token}),
  notificationDisable: () => write('notifications','DELETE'),
  notificationTest: () => write('notifications','POST'),
  dashboard: signal => read('dashboard', signal),
  daily: (date, signal) => read('daily', signal, null, [date]),
  actions: signal => list('actions', signal),
  actionSave: (key, data) => write('actions', key ? 'PATCH' : 'POST', data, key ? [key] : []),
  actionDelete: key => write('actions', 'DELETE', undefined, [key]),
  tasks: signal => list('tasks', signal),
  taskSave: (key, data) => write('tasks', key ? 'PATCH' : 'POST', data, key ? [key] : []),
  taskDelete: key => write('tasks', 'DELETE', undefined, [key]),
  skills: signal => list('skills', signal),
  skillSave: (key, data) => write('skills', key ? 'PATCH' : 'POST', data, key ? [key] : []),
  config: signal => list('config', signal),
  knowledge: signal => list('knowledge', signal),
  knowledgeSave: (key, data) => write('knowledge', key ? 'PATCH' : 'POST', data, key ? [key] : []),
  knowledgeDelete: key => write('knowledge', 'DELETE', undefined, [key]),
  calendar: (from, to, signal) => read('calendar', signal, { from, to }),
  rewards: signal => list('rewards', signal),
  profile: signal => read('profile', signal),
  profileSave: data => write('profile', 'PATCH', data),
  phases: signal => list('phases', signal),
  phaseSave: (key, data) => write('phases', key ? 'PATCH' : 'POST', data, key ? [key] : []),
  backupInfo: signal => read('backup', signal, null, ['export']),
  backupEntity: (entity, signal) => collectPages(after => read('backup', signal, { entity, after }, ['export']).then(r => r.page), { limit: 10000, maxPages: 2000 }),
  validateBackup: data => write('backup', 'POST', data, ['validate']),
  restoreBackup: data => write('backup', 'POST', data, ['restore'])
}

export const keyOf = row => row?.key || row?.External_Key__c
export const nameOf = row => row?.name || row?.Name || keyOf(row) || 'Unnamed'
export function parseJson(value, fallback) {
  try { return value ? JSON.parse(value) ?? fallback : fallback } catch { return fallback }
}
export const errorText = error => {
  const msg = error?.message || String(error || 'Unable to connect')
  if (msg === 'SESSION_EXPIRED') return 'Your Salesforce session expired.'
  if (msg === 'CHECK_READ_ACCESS') return 'Salesforce access denied. Check the integration permission set.'
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'Salesforce request timed out. Check the saved data before retrying a write.'
  if (msg === 'NO_DEVICE') return 'No device registered. Enable notifications first.'
  if (msg === 'DEVICE_OR_PROJECT_NOT_FOUND') return 'Firebase could not find this device or project. Check configuration and register again if needed.'
  if (msg === 'FIREBASE_AUTHORIZATION_FAILED') return 'Firebase authorization failed. Check the Salesforce Named Credential and project permissions.'
  if (msg === 'FIREBASE_CALLOUT_FAILED') return 'Salesforce could not call Firebase. Check Named Credential access.'
  if (msg === 'PROJECT_NOT_CONFIGURED') return 'Configure the M07_Firebase_Project custom label.'
  if (msg === 'Failed to fetch') return 'Could not reach Salesforce. Check your connection and CORS.'
  return msg
}
