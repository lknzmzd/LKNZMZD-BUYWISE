import { useRef, useState, type FormEvent } from 'react'
import {
  Plus,
  Trash2,
  ImagePlus,
  Info,
  ChevronDown,
  Check,
  ArrowUpRight,
  CircleCheck,
} from 'lucide-react'
import {
  key,
  currencies,
  inputMoney,
  parseMoney,
  cleanUrl,
  saveProduct,
  findDuplicate,
  type Item,
  type RecordSet,
  type Spec,
} from './model'
import { errorText, openDashboard, popup, type Change } from './storage'
import type { Capture } from './extract'
import { Photo } from './shared'
type Props = {
  db: RecordSet
  item?: Item
  capture?: Capture
  message?: string
  commit: (change: Change) => Promise<void>
  finish: (item?: Item) => void
}
async function resize(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)
    throw Error('Choose a JPG, PNG or WebP under 8 MB.')
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 360 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const src = canvas.toDataURL('image/webp', 0.82)
  if (src.length > 150000) throw Error('Choose a smaller photo.')
  return src
}
export function Editor({ db, item, capture, message, commit, finish }: Props) {
  const [board, setBoard] = useState(item?.board ?? db.active)
  const [newName, setNewName] = useState('')
  const [specs, setSpecs] = useState<Spec[]>(item?.specs ?? capture?.specs ?? [])
  const [image, setImage] = useState(item?.image ?? capture?.image ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState(item?.url ?? capture?.url ?? '')
  const form = useRef<HTMLFormElement>(null)
  const [loadExisting, setLoadExisting] = useState<Item>()
  let duplicate: Item | undefined
  try {
    duplicate = findDuplicate(db, { board, id: item?.id || '', url: cleanUrl(url) })
  } catch {}
  const presets = Array.from(
    new Set(db.items.filter((p) => p.board === board).flatMap((p) => p.specs.map((s) => s.label))),
  )
  const updateSpec = (i: number, patch: Partial<Spec>) =>
    setSpecs(specs.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)
    try {
      const data = new FormData(e.currentTarget)
      const field = (k: string) => String(data.get(k) ?? '').trim()
      const newBoard = board === '' ? { name: newName, id: crypto.randomUUID() } : undefined
      const currency = field('currency')
      const specsClean = specs
        .map(({ label, value }) => ({ label: label.trim(), value: value.trim() }))
        .filter((s) => s.label || s.value)
      if (!field('name') || !field('shop')) throw Error('Enter the product and store names.')
      if (specsClean.some((s) => !s.label || !s.value))
        throw Error('Each specification needs both a name and a value.')
      if (new Set(specsClean.map((s) => key(s.label))).size !== specsClean.length)
        throw Error('Use a different name for each specification.')
      const p: Item = {
        name: field('name'),
        shop: field('shop'),
        url: cleanUrl(url),
        currency,
        board: newBoard?.id ?? board,
        price: parseMoney(field('price'), currency),
        delivery: parseMoney(field('delivery'), currency),
        returns: field('returns'),
        warranty: field('warranty'),
        terms: field('terms'),
        notes: field('notes'),
        specs: specsClean,
        image,
        id: item?.id ?? crypto.randomUUID(),
        hidden: item?.board === board ? item.hidden : false,
        updated: Date.now(),
      }
      await commit((d) => saveProduct(d, p, item, newBoard))
      finish(p)
    } catch (err) {
      setError(errorText(err))
      setBusy(false)
    }
  }
  if (loadExisting)
    return (
      <>
        <div className="banner">
          Editing saved details. Check the current offer and update the fields below.
        </div>
        <Editor db={db} item={loadExisting} commit={commit} finish={finish} />
      </>
    )
  return (
    <form onSubmit={submit} ref={form} className="editor">
      <div className="editor-body">
        {(capture?.notice || message) && (
          <p className="banner">
            <Info size={16} />
            {capture?.notice || message}
          </p>
        )}
        <div className="row identity">
          <div className="edit-photo">
            <Photo image={image} name="Product photo" />
            <label className="photo-change" title="Choose local photo">
              <ImagePlus size={16} />
              <input
                aria-label="Choose local photo"
                className="sr-only"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  setError('')
                  setBusy(true)
                  try {
                    setImage(await resize(file))
                  } catch (e) {
                    setError(errorText(e))
                  } finally {
                    setBusy(false)
                  }
                }}
              />
            </label>
            {image && (
              <button type="button" className="textbtn" onClick={() => setImage('')}>
                Remove
              </button>
            )}
          </div>
          <div className="identity-fields">
            <label>
              Product name
              <input
                name="name"
                required
                data-start
                maxLength={200}
                placeholder="Product or model name"
                defaultValue={item?.name ?? capture?.name}
              />
            </label>
            <label>
              Store
              <input
                name="shop"
                required
                maxLength={100}
                placeholder="Shop name"
                defaultValue={item?.shop ?? capture?.shop}
              />
            </label>
          </div>
        </div>
        <label>
          Comparison board
          <select value={board} onChange={(e) => setBoard(e.target.value)}>
            {db.boards.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="">+ New board</option>
          </select>
        </label>
        {board === '' && (
          <label>
            New board name
            <input
              value={newName}
              maxLength={60}
              required
              onChange={(e) => setNewName(e.target.value)}
            />
          </label>
        )}
        {duplicate && (
          <div className="banner">
            Already saved on this board.{' '}
            <button className="textbtn" type="button" onClick={() => setLoadExisting(duplicate)}>
              Edit saved product
            </button>
          </div>
        )}
        <div className="row prices">
          <label>
            Price
            <input
              inputMode="decimal"
              name="price"
              placeholder="Unknown"
              maxLength={18}
              defaultValue={item ? inputMoney(item.price, item.currency) : capture?.price}
            />
          </label>
          <label>
            Delivery
            <input
              name="delivery"
              inputMode="decimal"
              placeholder="Unknown"
              maxLength={18}
              defaultValue={item ? inputMoney(item.delivery, item.currency) : capture?.delivery}
            />
          </label>
          <label>
            Currency
            <select
              name="currency"
              required
              defaultValue={item?.currency || capture?.currency || (capture?.price ? '' : db.currency)}
            >
              <option value="" disabled>
                Choose
              </option>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <p className="hint">Enter 0 for free delivery. Leave unknown amounts blank.</p>
        <label>
          Product link
          <input
            type="url"
            maxLength={2048}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
        </label>
        <div className="row">
          <label>
            Warranty
            <input
              name="warranty"
              maxLength={200}
              placeholder="e.g. 2 years"
              defaultValue={item?.warranty ?? capture?.warranty}
            />
          </label>
          <label>
            Return window
            <input
              name="returns"
              maxLength={200}
              placeholder="e.g. 30 days"
              defaultValue={item?.returns ?? capture?.returns}
            />
          </label>
        </div>
        <label>
          Return conditions
          <textarea
            name="terms"
            maxLength={600}
            rows={2}
            placeholder="Fees, exceptions, packaging requirements…"
            defaultValue={item?.terms ?? capture?.terms}
          />
        </label>
        <details open={!popup || specs.length > 0}>
          <summary>
            Specifications ({specs.length})<ChevronDown size={16} />
          </summary>
          <datalist id="spec-preset">
            {presets.map((label) => (
              <option key={label}>{label}</option>
            ))}
          </datalist>
          {specs.map((s, i) => (
            <div className="row spec" key={i}>
              <input
                aria-label={'Feature ' + (i + 1)}
                list="spec-preset"
                placeholder="Battery life"
                maxLength={80}
                value={s.label}
                onChange={(e) => updateSpec(i, { label: e.target.value })}
              />
              <input
                aria-label={'Value ' + (i + 1)}
                placeholder="30 hours"
                value={s.value}
                maxLength={300}
                onChange={(e) => updateSpec(i, { value: e.target.value })}
              />
              <button
                type="button"
                className="icon"
                aria-label={'Delete specification ' + (i + 1)}
                onClick={() => setSpecs(specs.filter((_, j) => i !== j))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <button
            className="textbtn"
            disabled={specs.length >= 60}
            type="button"
            onClick={() => {
              setSpecs([...specs, { label: '', value: '' }])
              requestAnimationFrame(() =>
                form.current?.querySelector<HTMLInputElement>('.spec:last-of-type input')?.focus(),
              )
            }}
          >
            <Plus size={15} />
            Add specification
          </button>
        </details>
        <label>
          Notes
          <textarea
            name="notes"
            maxLength={1000}
            rows={2}
            placeholder="Anything else worth remembering?"
            defaultValue={item?.notes}
          />
        </label>
      </div>
      <div className="editor-footer">
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="actions">
          {popup ? (
            <button type="button" className="btn" onClick={() => window.close()}>
              Cancel
            </button>
          ) : (
            <button type="button" className="btn" onClick={() => finish()}>
              Cancel
            </button>
          )}
          <button className="btn primary" disabled={busy || !!duplicate} type="submit">
            <Check size={17} />
            {item ? 'Save changes' : 'Save product'}
          </button>
        </div>
      </div>
    </form>
  )
}
export function Success({ name, board }: { name: string; board: string }) {
  return (
    <div className="success">
      <CircleCheck size={42} />
      <h2>Product saved</h2>
      <p>
        {name} is on <strong>{board}</strong>.
      </p>
      <button className="btn primary" onClick={openDashboard}>
        View comparison
        <ArrowUpRight size={16} />
      </button>
    </div>
  )
}
