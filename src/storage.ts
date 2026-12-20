import { empty, sample, validate, type RecordSet } from './model'
export const extension =
  typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id && chrome.storage?.local)
export const popup = extension && location.pathname.endsWith('/popup.html')
const key = 'lknzmzd-buywise-v1'
let memory: RecordSet | undefined
export let temporary = false
function readLocal() {
  try {
    return localStorage.getItem(key)
  } catch {
    temporary = true
    return null
  }
}
export async function read(): Promise<RecordSet> {
  if (extension) {
    const raw = (await chrome.storage.local.get(key))[key]
    return raw === undefined ? empty() : validate(raw)
  }
  const str = readLocal()
  if (temporary) return memory || sample()
  return str === null ? sample() : validate(JSON.parse(str))
}
export type Change = (db: RecordSet) => RecordSet
export async function update(change: Change) {
  async function commit() {
    const next = validate(change(await read()))
    if (extension) await chrome.storage.local.set({ [key]: next })
    else if (temporary) memory = next
    else localStorage.setItem(key, JSON.stringify(next))
    return next
  }
  return navigator.locks ? navigator.locks.request(key, commit) : commit()
}
export function listen(reload: () => void) {
  if (extension) {
    const refresh = (changes: Record<string, unknown>) => {
      if (key in changes) reload()
    }
    chrome.storage.local.onChanged.addListener(refresh)
    return () => chrome.storage.local.onChanged.removeListener(refresh)
  }
  const refresh = (e: StorageEvent) => {
    if (e.key === key) reload()
  }
  window.addEventListener('storage', refresh)
  return () => window.removeEventListener('storage', refresh)
}
export function openDashboard() {
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html') }).then(() => window.close())
}
export function download(name: string, data: string, type: string) {
  const u = URL.createObjectURL(new Blob([data], { type }))
  const a = document.createElement('a')
  a.href = u
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(u), 3000)
}
export function errorText(error: unknown) {
  const msg = error instanceof Error ? error.message : 'Could not save your changes.'
  return /quota/i.test(msg)
    ? 'Storage is full. Back up your boards, then remove unused products or photos.'
    : msg
}
