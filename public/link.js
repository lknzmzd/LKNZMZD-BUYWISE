import { isBuyWiseSite } from './origins.js'

const pages = new Map([
  ['dashboard', 'index.html'],
  ['saved', 'index.html#saved'],
  ['new', 'index.html#new'],
])
let opening = false
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  if (
    sender.id ||
    sender.frameId !== 0 ||
    !sender.tab?.active ||
    !isBuyWiseSite(sender.url) ||
    sender.origin !== new URL(sender.url).origin ||
    typeof message !== 'object' ||
    message?.app !== 'buywise-v1' ||
    Object.keys(message).length !== 2
  )
    return false
  const { action } = message
  if (action !== 'ping' && action !== 'disconnect' && !pages.has(action)) return false
  async function handle() {
    const { website } = await chrome.storage.local.get('website')
    if (!website || website !== sender.origin) return false
    if (action === 'ping') return true
    if (action === 'disconnect') {
      await chrome.storage.local.remove('website')
      return true
    }
    if (opening) return false
    opening = true
    try {
      await chrome.tabs.create({ url: chrome.runtime.getURL(pages.get(action)) })
      return true
    } finally {
      opening = false
    }
  }
  handle().then(
    (ok) => sendResponse({ ok }),
    () => sendResponse({ ok: false }),
  )
  return true
})
