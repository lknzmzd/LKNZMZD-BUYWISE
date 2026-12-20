import { useState, useEffect } from 'react'
import { Unplug, Link2, ArrowUpRight, CheckCircle2 } from 'lucide-react'
import { extension, errorText } from './storage'
import { isBuyWiseSite } from './origins.js'

export type WebsiteTab = { id: number; origin: string }
export async function activeWebsite(): Promise<WebsiteTab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !tab.url || !isBuyWiseSite(tab.url)) return null
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => document.querySelector('meta[name="buywise-app"]')?.getAttribute('content') === '1',
  })
  return result ? { id: tab.id, origin: new URL(tab.url).origin } : null
}
function useWebsite() {
  const [origin, setOrigin] = useState('')
  useEffect(() => {
    if (!extension) return
    function reload() {
      chrome.storage.local
        .get('website')
        .then(({ website }) =>
          setOrigin(typeof website === 'string' && isBuyWiseSite(website) ? website : ''),
        )
    }
    reload()
    chrome.storage.local.onChanged.addListener(reload)
    return () => chrome.storage.local.onChanged.removeListener(reload)
  }, [])
  return origin
}

export function PairWebsite({ tab }: { tab: WebsiteTab }) {
  const origin = useWebsite()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function connect() {
    setBusy(true)
    setMessage('')
    const previous = origin
    try {
      await chrome.storage.local.set({ website: tab.origin })
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (expected: string, id: string) => {
          if (
            location.origin !== expected ||
            document.querySelector('meta[name="buywise-app"]')?.getAttribute('content') !== '1'
          )
            return false
          localStorage.setItem('buywise-extension-id', id)
          window.dispatchEvent(new Event('buywise-paired'))
          return true
        },
        args: [tab.origin, chrome.runtime.id],
      })
      if (!result) throw Error('Return to the BuyWise homepage and try again.')
      setMessage('Connected. Close this popup to use the website buttons.')
    } catch (error) {
      if (previous) await chrome.storage.local.set({ website: previous })
      else await chrome.storage.local.remove('website')
      setMessage(errorText(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="success pairing">
      {origin === tab.origin ? <CheckCircle2 size={38} /> : <Link2 size={38} />}
      <h2>{origin === tab.origin ? 'Website connected' : 'Connect this website?'}</h2>
      <strong>{tab.origin}</strong>
      <p>
        Allow this site to open your dashboard, saved products and new board form. Your products and
        notes stay in the extension.
      </p>
      {origin && origin !== tab.origin && <p>This replaces your connection to {origin}.</p>}
      <button className="btn primary" disabled={busy} onClick={connect}>
        {origin === tab.origin ? 'Reconnect' : 'Connect website'}
      </button>
      {origin === tab.origin && (
        <button
          className="textbtn"
          onClick={async () => {
            await chrome.storage.local.remove('website')
            setMessage('Website disconnected.')
          }}
        >
          Disconnect
        </button>
      )}
      {message && <div role="status">{message}</div>}
    </section>
  )
}

export function WebsiteSettings() {
  const origin = useWebsite()
  if (!extension) return null
  return (
    <>
      <h3>Website connection</h3>
      {origin ? (
        <>
          <a className="btn" target="_blank" rel="noopener noreferrer" href={origin}>
            Visit BuyWise <ArrowUpRight size={16} />
          </a>
          <p>{origin}</p>
          <button className="textbtn" onClick={() => chrome.storage.local.remove('website')}>
            <Unplug size={15} />
            Disconnect website
          </button>
        </>
      ) : (
        <p>
          Open the BuyWise homepage in Chrome. Click the extension icon and choose Connect website to
          enable its dashboard buttons.
        </p>
      )}
    </>
  )
}
