import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  Columns3,
  CircleHelp,
  Download,
  FileUp,
  FileDown,
  HardDrive,
  Plus,
  PenLine,
  Settings,
  ShieldCheck,
  Trash2,
  X,
  RefreshCcw,
  FolderPlus,
  Layers3,
  CheckCircle2,
} from 'lucide-react'
import { empty, sample, validate, boardName, csv, type RecordSet, type Item } from './model'
import {
  read,
  listen,
  extension,
  temporary,
  update,
  download,
  openDashboard,
  popup,
  errorText,
  type Change,
} from './storage'
import { type Capture, activeProduct } from './extract'
import { Modal, Logo } from './shared'
import { Comparison, Saved, sortItems, type Sort } from './comparison'
import { Editor, Success } from './editor'
import { activeWebsite, PairWebsite, WebsiteSettings, type WebsiteTab } from './pairing'
import './style.css'

type Commit = (fn: Change) => Promise<void>
function Popup({ db, commit }: { db: RecordSet; commit: Commit }) {
  const [site, setSite] = useState<WebsiteTab | null>(null)
  const [cap, setCap] = useState<Capture>()
  const [notice, setNotice] = useState('')
  const [saved, setSaved] = useState<Item>()
  useEffect(() => {
    activeWebsite()
      .then(async (website) => {
        if (website) setSite(website)
        else setCap(await activeProduct())
      })
      .catch(() =>
        setNotice('Open a supported product page to detect details, or enter them manually.'),
      )
  }, [])
  return (
    <main className="popup">
      <header>
        <Logo />
        <button className="textbtn" onClick={openDashboard}>
          Dashboard
          <ArrowUpRight size={16} />
        </button>
      </header>
      {site ? (
        <PairWebsite tab={site} />
      ) : saved ? (
        <Success name={saved.name} board={db.boards.find((b) => b.id === saved.board)!.name} />
      ) : cap || notice ? (
        <Editor db={db} commit={commit} capture={cap} message={notice} finish={setSaved} />
      ) : (
        <p className="loading">Reading product details…</p>
      )}
    </main>
  )
}
type Dialog =
  | 'add'
  | 'new'
  | 'rename'
  | 'delete-board'
  | 'edit'
  | 'delete'
  | 'settings'
  | 'help'
  | 'restore'
  | 'clear'
  | 'reset'
function Dashboard({ db, commit }: { db: RecordSet; commit: Commit }) {
  const [view, setView] = useState<'compare' | 'saved'>(
    extension && location.hash === '#saved' ? 'saved' : 'compare',
  )
  const [modal, setModal] = useState<Dialog | undefined>(
    extension && location.hash === '#new' ? 'new' : undefined,
  )
  useEffect(() => {
    if (extension && location.hash) history.replaceState(null, '', location.pathname)
  }, [])
  const [product, setProduct] = useState<Item>()
  const [sort, setSort] = useState<Sort>('Added order')
  const [notice, setNotice] = useState('')
  const [err, setErr] = useState('')
  const [backup, setBackup] = useState<RecordSet>()
  const file = useRef<HTMLInputElement>(null)
  const compare = view === 'compare'
  const board = db.boards.find((b) => b.id === db.active)!
  const group = db.items.filter((p) => p.board === db.active)
  const visible = sortItems(
    group.filter((p) => !p.hidden),
    sort,
  )
  const hidden = group.length - visible.length
  const stores = new Set(visible.map((p) => p.shop.toLowerCase())).size
  function notify(s: string) {
    setNotice(s)
  }
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3400)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    const close = (e: Event) => {
      for (const d of document.querySelectorAll<HTMLDetailsElement>('details.popover[open]')) {
        if (e instanceof KeyboardEvent) {
          if (e.key === 'Escape') {
            d.open = false
            d.querySelector('summary')?.focus()
          }
        } else if (
          !d.contains(e.target as Node) ||
          (e.type === 'click' && (e.target as Element).closest('.menu button,.menu a'))
        )
          d.open = false
      }
    }
    document.addEventListener('click', close)
    document.addEventListener('keydown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', close)
      document.removeEventListener('focusin', close)
    }
  }, [])
  function show(which?: Dialog) {
    setErr('')
    setModal(which)
  }
  const dismiss = () => show()
  async function apply(fn: Change, message: string, go = false) {
    try {
      await commit(fn)
      dismiss()
      notify(message)
      if (go) setView('compare')
    } catch (e) {
      setErr(errorText(e))
    }
  }
  function select(id: string) {
    apply((d) => ({ ...d, active: id }), '', true)
  }
  const actions = {
    add: () => show('add'),
    edit: (p: Item) => {
      setProduct(p)
      show('edit')
    },
    remove: (p: Item) => {
      setProduct(p)
      show('delete')
    },
    toggle: (p: Item) =>
      apply(
        (d) => ({
          ...d,
          items: d.items.map((i) =>
            i.id === p.id ? { ...i, hidden: !p.hidden, updated: Date.now() } : i,
          ),
        }),
        p.hidden ? 'Added to comparison' : 'Hidden from comparison. Still in Saved products.',
      ),
  }
  const saveBoard = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const value = String(new FormData(e.currentTarget).get('name'))
    const id = modal === 'new' ? crypto.randomUUID() : board.id
    apply(
      (d) => {
        const b = { id, name: boardName(d.boards, value, id) }
        return {
          ...d,
          boards: modal === 'new' ? [...d.boards, b] : d.boards.map((x) => (x.id === id ? b : x)),
          active: id,
        }
      },
      modal === 'new' ? 'Board created' : 'Board renamed',
      true,
    )
  }
  const removeBoard = () =>
    apply(
      (d) => {
        if (d.items.some((i) => i.board === board.id) || d.boards.length === 1)
          throw Error('Only empty additional boards can be deleted.')
        const boards = d.boards.filter((b) => b.id !== board.id)
        return { ...d, boards, active: boards[0].id }
      },
      'Board deleted',
      true,
    )
  const confirm = () => {
    if (modal === 'delete' && product)
      apply((d) => {
        if (!d.items.some((p) => p.id === product.id && p.updated === product.updated))
          throw Error('This product changed. Reopen it before deleting.')
        return { ...d, items: d.items.filter((i) => i.id !== product.id) }
      }, 'Product deleted')
    if (modal === 'delete-board') removeBoard()
    if (modal === 'restore' && backup) apply(() => backup, 'Backup restored', true)
    if (modal === 'clear') {
      if (extension) chrome.storage.local.remove('website')
      apply(() => empty(), 'All local products removed', true)
    }
    if (modal === 'reset') apply(() => sample(), 'Sample board restored', true)
  }
  function exportCSV() {
    download(
      'BuyWise-' + board.name.replace(/[^\p{L}\p{N} -]/gu, '') + '.csv',
      csv(visible),
      'text/csv;charset=utf-8',
    )
    notify('Comparison exported as CSV')
  }
  function exportJSON() {
    download('BuyWise-backup.json', JSON.stringify(db, null, 2), 'application/json')
    notify('Backup created')
  }
  async function restore(f?: File) {
    if (!f) return
    try {
      if (f.size > 10000000) throw Error('Choose a BuyWise backup smaller than 10 MB.')
      const data = validate(JSON.parse(await f.text()))
      setBackup(data)
      show('restore')
    } catch {
      setErr('Unable to read this backup. Choose a valid BuyWise JSON file under 10 MB.')
    }
    if (file.current) file.current.value = ''
  }
  const error = err && (
    <div role="alert" className="error">
      {err}
    </div>
  )
  const modalActions = (label: string, danger = false) => (
    <div className="actions">
      <button type="button" className="btn" onClick={dismiss}>
        Cancel
      </button>
      <button
        type={danger ? 'button' : 'submit'}
        onClick={danger ? confirm : undefined}
        className={'btn ' + (danger ? 'destructive' : 'primary')}
      >
        {label}
      </button>
    </div>
  )
  const confirmText = {
    delete: [
      'Delete product?',
      'Remove “' + product?.name + '” from saved products and this comparison?',
      'Delete product',
    ],
    'delete-board': ['Delete board?', 'Delete the empty board “' + board.name + '”?', 'Delete board'],
    restore: [
      'Restore backup?',
      'Replace all local boards with ' +
        backup?.boards.length +
        ' boards and ' +
        backup?.items.length +
        ' products from this file?',
      'Replace data',
    ],
    clear: [
      'Clear all data?',
      'This permanently removes all saved products and boards from this browser. Download a backup first if you need a copy.',
      'Clear data',
    ],
    reset: [
      'Reset demo?',
      'Replace all current demo boards and products with the original samples?',
      'Reset demo',
    ],
  }
  const confirmMsg =
    modal && modal in confirmText ? confirmText[modal as keyof typeof confirmText] : null
  return (
    <>
      <header className="top">
        <div className="shell bar">
          <Logo />
          <nav aria-label="Dashboard">
            <button aria-current={compare ? 'page' : undefined} onClick={() => setView('compare')}>
              <Columns3 size={18} />
              Compare
            </button>
            <button aria-current={!compare ? 'page' : undefined} onClick={() => setView('saved')}>
              <Bookmark size={18} />
              Saved products <span className="count">{db.items.length}</span>
            </button>
          </nav>
          <div className="bar-right">
            <span className="local">
              <ShieldCheck size={17} />
              {temporary ? 'Session only' : 'Stored locally'}
            </span>
            <button
              className="icon"
              aria-label="Help"
              title="How to use BuyWise"
              onClick={() => show('help')}
            >
              <CircleHelp size={20} />
            </button>
            <button
              className="icon"
              aria-label="Settings"
              title="Settings & backups"
              onClick={() => show('settings')}
            >
              <Settings size={20} />
            </button>
          </div>
        </div>
      </header>
      <main className="shell dashboard">
        <section className="heading">
          <div className="title-block">
            {compare ? (
              <details className="popover boards">
                <summary>
                  <h1>{board.name}</h1>
                  <ChevronDown size={23} />
                </summary>
                <div className="menu">
                  <strong>Comparison boards</strong>
                  {db.boards.map((b) => (
                    <button key={b.id} onClick={() => select(b.id)}>
                      <Layers3 />
                      {b.name}
                      {b.id === db.active && <Check className="tick" />}
                    </button>
                  ))}
                  <hr />
                  <button onClick={() => show('new')}>
                    <FolderPlus />
                    New board
                  </button>
                  <button onClick={() => show('rename')}>
                    <PenLine />
                    Rename board
                  </button>
                  {db.boards.length > 1 && (
                    <button
                      disabled={group.length > 0}
                      title={group.length ? 'Move or delete all products first' : ''}
                      onClick={() => show('delete-board')}
                    >
                      <Trash2 />
                      Delete board
                    </button>
                  )}
                </div>
              </details>
            ) : (
              <h1>Saved products</h1>
            )}
            <div className="subtitle">
              {compare ? (
                <span>
                  {visible.length} product{visible.length === 1 ? '' : 's'} <b>·</b> {stores} store
                  {stores === 1 ? '' : 's'}
                </span>
              ) : (
                <span>Manage your products across all boards</span>
              )}
              {db.items.some((p) => p.id.startsWith('sample')) && (
                <button className="demo" title="About this sample" onClick={() => show('help')}>
                  Sample data
                </button>
              )}
            </div>
          </div>
          <div className="actions">
            {compare && (
              <button
                className="btn export"
                title="Export comparison as CSV"
                disabled={!visible.length}
                onClick={exportCSV}
              >
                <Download size={17} />
                Export
              </button>
            )}
            <button className="btn primary" onClick={actions.add}>
              <Plus size={19} />
              Add product
            </button>
          </div>
        </section>
        {!modal && error}
        {compare ? (
          <Comparison
            key={board.id}
            items={visible}
            sort={sort}
            changeSort={setSort}
            hidden={hidden}
            saved={() => setView('saved')}
            {...actions}
          />
        ) : (
          <Saved {...actions} db={db} open={select} />
        )}
        <footer>
          <span>
            <HardDrive size={14} />
            {temporary
              ? 'Changes last until this page is closed.'
              : extension
                ? 'Saved in this Chrome profile'
                : 'Standalone demo · Separate from the extension'}
          </span>
          <button className="textbtn" onClick={() => show('help')}>
            How BuyWise works
          </button>
        </footer>
      </main>
      {(modal === 'add' || modal === 'edit') && (
        <Modal wide title={modal === 'add' ? 'Add product' : 'Edit product'} dismiss={dismiss}>
          <Editor
            db={db}
            item={modal === 'edit' ? product : undefined}
            commit={commit}
            finish={(p) => {
              if (p) {
                notify(modal === 'add' ? 'Product saved' : 'Changes saved')
                if (modal === 'add') setView('compare')
              }
              dismiss()
            }}
          />
        </Modal>
      )}
      {(modal === 'new' || modal === 'rename') && (
        <Modal title={modal === 'new' ? 'New comparison board' : 'Rename board'} dismiss={dismiss}>
          <form className="dialog-body" onSubmit={saveBoard}>
            <label>
              Board name
              <input
                data-start
                required
                name="name"
                maxLength={60}
                defaultValue={modal === 'rename' ? board.name : ''}
                placeholder="e.g. Coffee machines"
              />
            </label>
            {error}
            {modalActions(modal === 'new' ? 'Create board' : 'Save changes')}
          </form>
        </Modal>
      )}
      {confirmMsg && (
        <Modal title={confirmMsg[0]} dismiss={dismiss}>
          <div className="dialog-body">
            <p>{confirmMsg[1]}</p>
            {error}
            {modalActions(confirmMsg[2], true)}
          </div>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title="Settings & backups" dismiss={dismiss}>
          <div className="dialog-body settings">
            <WebsiteSettings />
            <h3>Default currency</h3>
            <p>
              BuyWise remembers your last selection ({db.currency}). Prices stay in their original
              currency.
            </p>
            <h3>Local data</h3>
            <p>
              {db.items.length} products on {db.boards.length} board{db.boards.length === 1 ? '' : 's'}.
              A backup includes your links, notes and photos. Keep it private.
            </p>
            <button className="btn" onClick={exportJSON}>
              <FileDown size={17} />
              Download JSON backup
            </button>
            <button className="btn" onClick={() => file.current?.click()}>
              <FileUp size={17} />
              Restore from backup
            </button>
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => restore(e.target.files?.[0])}
            />
            {error}
            {!extension && (
              <button className="btn" onClick={() => show('reset')}>
                <RefreshCcw size={17} />
                Reset demo
              </button>
            )}
            <button className="btn danger-text" onClick={() => show('clear')}>
              <Trash2 size={17} />
              Clear local data
            </button>
            <small>LKNZMZD BuyWise · 1.1.0</small>
          </div>
        </Modal>
      )}
      {modal === 'help' && (
        <Modal title="How BuyWise works" dismiss={dismiss}>
          <div className="dialog-body help">
            {!extension && (
              <p className="banner">
                This standalone demo uses illustrative products, stores and terms. Only the Chrome
                extension can read the current shop page. The two versions store data separately.
              </p>
            )}
            <h3>Save an offer</h3>
            <p>
              Open the product page and click BuyWise in the Chrome toolbar. Check the detected price,
              currency, delivery and policies before saving. Use Add product for manual entry.
            </p>
            <h3>Compare like for like</h3>
            <p>
              Click a board name to create or switch boards. Use the same specification labels across
              products. Select a product to edit details or move it. Manage hidden offers in Saved
              products.
            </p>
            <h3>Read the totals</h3>
            <p>
              Total cost is price plus delivery. Enter 0 for free shipping. Ranking requires complete
              totals in one currency. Different taxes, fees, destinations or variants can change
              checkout prices. Verify details with the store.
            </p>
            <h3>Keep a copy</h3>
            <p>
              Saved offers are snapshots. Export visible products to CSV, or back up every board in
              Settings. Local data may be lost if the extension is removed or site data is cleared.
            </p>
          </div>
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {notice}
          <button className="icon" aria-label="Dismiss" onClick={() => setNotice('')}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  )
}
function App() {
  const [db, setDb] = useState<RecordSet>()
  const [error, setError] = useState('')
  useEffect(() => {
    function refresh() {
      read()
        .then(setDb)
        .catch((e) => setError(errorText(e)))
    }
    refresh()
    return listen(refresh)
  }, [])
  async function commit(change: Change) {
    setDb(await update(change))
  }
  if (error)
    return (
      <div className="loading">
        <h2>Cannot load saved products</h2>
        <p>{error}</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    )
  if (!db) return <div className="loading">Opening BuyWise…</div>
  return popup ? <Popup db={db} commit={commit} /> : <Dashboard db={db} commit={commit} />
}
if (popup) document.documentElement.classList.add('popup-root')
createRoot(document.getElementById('root')!).render(<App />)
