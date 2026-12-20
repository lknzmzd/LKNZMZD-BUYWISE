import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import {
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowDownUp,
  Truck,
  Tag,
  Wallet,
  Plus,
  Medal,
  ShieldCheck,
  ListChecks,
  MoreHorizontal,
  EyeOff,
  PenLine,
  Trash2,
  ArrowUpRight,
  Layers,
  Check,
  PackageOpen,
  CircleHelp,
  NotebookText,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { type Item, type RecordSet, stats, money, total, specRows, differing, key } from './model'
import { Photo, Merchant } from './shared'
export type Sort = 'Added order' | 'Lowest total' | 'Highest total' | 'Product name'
export function sortItems(items: Item[], sort: Sort) {
  if (sort === 'Added order') return items
  if (sort === 'Product name') return [...items].sort((a, b) => a.name.localeCompare(b.name))
  if (stats(items).mixed) return items
  return [...items].sort((a, b) => {
    const x = total(a),
      y = total(b)
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return (x - y) * (sort === 'Lowest total' ? 1 : -1)
  })
}
type Actions = {
  edit: (p: Item) => void
  remove: (p: Item) => void
  toggle: (p: Item) => void
  add: () => void
}
type CompareProps = Actions & {
  items: Item[]
  hidden: number
  saved: () => void
  sort: Sort
  changeSort: (v: Sort) => void
}
function PriceRange({ items }: { items: Item[] }) {
  const { min, max, spread, mixed } = stats(items),
    c = items[0].currency
  return (
    <div className="range">
      <strong>Total price range</strong>
      {spread === null ? (
        <p className="range-hint">
          {mixed
            ? 'Different currencies. Ranking is off.'
            : items.length === 1
              ? 'Add a second product to compare.'
              : 'Fill in missing prices or delivery charges to compare totals.'}
        </p>
      ) : !spread ? (
        <div className="range-hint">{money(min, c)} for all products</div>
      ) : (
        <>
          <div className="range-line">
            {[...new Set(items.map(total))]
              .sort((a, b) => a! - b!)
              .map((n) => (
                <i key={n} style={{ left: ((n! - min!) / spread) * 100 + '%' }} />
              ))}
          </div>
          <div className="range-values">
            <span>{money(min, c)}</span>
            <span>{money(max, c)}</span>
          </div>
        </>
      )}
    </div>
  )
}
function Product({ p, actions }: { p: Item; actions: Actions }) {
  const details = useRef<HTMLDetailsElement>(null)
  function close() {
    if (details.current) details.current.open = false
  }
  return (
    <div className="product">
      <details className="popover product-menu" ref={details}>
        <summary className="icon" aria-label={'Actions for ' + p.name}>
          <MoreHorizontal size={20} />
        </summary>
        <div className="menu" onClick={close}>
          <button onClick={() => actions.edit(p)}>
            <PenLine />
            Edit product
          </button>
          {p.url && (
            <a href={p.url} rel="noreferrer noopener" target="_blank">
              <ArrowUpRight />
              Open store
            </a>
          )}
          <button onClick={() => actions.toggle(p)}>
            <EyeOff />
            Hide from board
          </button>
          <button className="danger-text" onClick={() => actions.remove(p)}>
            <Trash2 />
            Delete product
          </button>
        </div>
      </details>
      <button className="product-btn" onClick={() => actions.edit(p)} title={'Edit ' + p.name}>
        <Photo image={p.image} name={p.name} />
        <span className="product-name">{p.name}</span>
      </button>
      <Merchant item={p} />
    </div>
  )
}
function Group({
  title,
  icon,
  children,
  span,
}: {
  title: string
  icon: ReactNode
  children: ReactNode
  span: number
}) {
  const [open, setOpen] = useState(true)
  return (
    <tbody>
      <tr className="section">
        <th colSpan={span}>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>
            {icon}
            {title}
            {open ? <ChevronUp /> : <ChevronDown />}
          </button>
        </th>
      </tr>
      {open && children}
    </tbody>
  )
}
type Row = { label: string; values: string[]; icon?: ReactNode }
function DataRow({ label, values, icon }: Row) {
  return (
    <tr>
      <th scope="row">
        <span className="row-label">
          {icon}
          {label}
        </span>
      </th>
      {values.map((v, i) => (
        <td key={i}>{v || <span className="unknown">Unknown</span>}</td>
      ))}
    </tr>
  )
}
export function Comparison(props: CompareProps) {
  const { items, sort, changeSort } = props
  const [diff, setDiff] = useState(false)
  const { min, mixed, spread } = stats(items)
  const scroller = useRef<HTMLDivElement>(null)
  const sticky = useRef<HTMLDivElement>(null)
  const [windowed, setWindowed] = useState({ start: 0, end: 0, size: 0 })
  useEffect(() => {
    const sc = scroller.current
    if (!sc || !items.length) return
    function count() {
      const left = sc!.querySelector('th')!.getBoundingClientRect().width
      const available = sc!.clientWidth - left
      const min = window.innerWidth <= 550 ? 100 : window.innerWidth <= 960 ? 187 : 224
      const size = Math.max(1, Math.min(items.length, Math.floor(available / min)))
      const width = available / size
      sc!.style.setProperty('--table-width', Math.round(left + width * items.length) + 'px')
      const start = Math.max(0, Math.round(sc!.scrollLeft / width))
      setWindowed((prev) =>
        prev.start === start && prev.size === size && prev.end === start + size
          ? prev
          : { start, size, end: start + size },
      )
      if (sticky.current?.firstElementChild)
        sticky.current.firstElementChild.setAttribute('style', 'width:' + sc!.scrollWidth + 'px')
    }
    const observer = new ResizeObserver(count)
    observer.observe(sc)
    count()
    sc.addEventListener('scroll', count)
    return () => {
      sc.removeEventListener('scroll', count)
      observer.disconnect()
    }
  }, [items.length])
  function move(direction: number) {
    const sc = scroller.current!
    const width = sc.querySelector('th:nth-child(2)')!.getBoundingClientRect().width
    sc.scrollTo({ left: width * (windowed.start + direction), behavior: 'smooth' })
  }
  useEffect(() => {
    const sc = scroller.current,
      st = sticky.current
    if (!sc || !st) return
    function update() {
      const box = sc!.getBoundingClientRect()
      const show = box.top < -190 && box.bottom > 92
      st!.hidden = !show
      if (show) {
        st!.style.left = box.left + 1 + 'px'
        st!.style.width = sc!.clientWidth + 'px'
        st!.firstElementChild!.setAttribute('style', 'width:' + sc!.scrollWidth + 'px')
        st!.scrollLeft = sc!.scrollLeft
      }
    }
    update()
    window.addEventListener('scroll', update)
    sc.addEventListener('scroll', update)
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      sc.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [items.length])
  if (!items.length)
    return (
      <div className="surface empty">
        <div className="empty-icon">
          <Layers size={38} />
        </div>
        <h2>{props.hidden ? 'No products selected' : 'Start your comparison'}</h2>
        <p>
          {props.hidden
            ? 'Choose which saved products to show side by side.'
            : 'Open a product page and click the BuyWise extension, or enter an offer here.'}
        </p>
        {props.hidden ? (
          <button onClick={props.saved} className="btn primary">
            Choose saved products
          </button>
        ) : (
          <button className="btn primary" onClick={props.add}>
            <Plus size={17} />
            Add product
          </button>
        )}
      </div>
    )
  const show = ({ values }: Row) => !diff || items.length < 2 || differing(values)
  const costs: Row[] = [
    {
      label: 'Item price',
      icon: <Tag />,
      values: items.map((p) => (p.price === null ? '' : money(p.price, p.currency))),
    },
    {
      label: 'Delivery',
      icon: <Truck />,
      values: items.map((p) =>
        p.delivery === null ? '' : p.delivery === 0 ? 'Free' : money(p.delivery, p.currency),
      ),
    },
  ]
  const terms: Row[] = [
    { label: 'Warranty', values: items.map((p) => p.warranty) },
    { label: 'Return window', values: items.map((p) => p.returns) },
    { label: 'Return conditions', values: items.map((p) => p.terms) },
  ]
  const specs = specRows(items)
  const notes = [{ label: 'Notes', values: items.map((p) => p.notes) }]
  const groups = [
    { title: 'Warranty & returns', icon: <ShieldCheck />, rows: terms },
    { title: 'Specifications', icon: <ListChecks />, rows: specs },
    { title: 'Notes', icon: <NotebookText />, rows: notes[0].values.some(Boolean) ? notes : [] },
  ]
  const draw = (r: Row) => <DataRow {...r} key={r.label} />
  const span = items.length + 1
  const style = { '--cols': items.length, '--min': items.length * 244 + 'px' } as CSSProperties
  return (
    <div className="matrix" style={style}>
      <div className="pager" hidden={!windowed.size || items.length <= windowed.size}>
        <span>
          {windowed.start + 1}–{Math.min(windowed.end, items.length)} of {items.length} products
        </span>
        <button
          className="icon"
          aria-label="Previous product"
          disabled={!windowed.start}
          onClick={() => move(-1)}
        >
          <ChevronLeft size={17} />
        </button>
        <button
          className="icon"
          aria-label="Next product"
          disabled={windowed.end >= items.length}
          onClick={() => move(1)}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="mini" ref={sticky} aria-hidden="true" hidden>
        <div>
          <div>Products</div>
          {items.map((p) => (
            <div key={p.id}>
              <Photo image={p.image} name="" />
              <span>{p.name}</span>
            </div>
          ))}
        </div>
      </div>
      <div
        ref={scroller}
        className="surface scroll"
        role="region"
        aria-label="Product comparison"
        tabIndex={0}
      >
        <table className="compare">
          <colgroup>
            <col className="first" />
            {items.map((p) => (
              <col key={p.id} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className="options">
                <div className="options-inner">
                  <PriceRange items={items} />
                  <div className="controls">
                    <label className="sorter">
                      <ArrowDownUp size={16} />
                      <select
                        aria-label="Sort products"
                        value={
                          mixed && ['Lowest total', 'Highest total'].includes(sort)
                            ? 'Added order'
                            : sort
                        }
                        onChange={(e) => changeSort(e.target.value as Sort)}
                      >
                        <option>Added order</option>
                        <option disabled={mixed}>Lowest total</option>
                        <option disabled={mixed}>Highest total</option>
                        <option>Product name</option>
                      </select>
                      <ChevronDown size={16} />
                    </label>
                    <label className="diff">
                      <input
                        type="checkbox"
                        role="switch"
                        checked={diff && items.length > 1}
                        disabled={items.length < 2}
                        onChange={(e) => setDiff(e.target.checked)}
                      />
                      <span className="switch" />
                      Differences only
                    </label>
                  </div>
                </div>
              </th>
              {items.map((p) => (
                <th key={p.id} scope="col">
                  <Product p={p} actions={props} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="totals">
              <th scope="row">
                <span className="row-label">
                  <Wallet />
                  Total cost
                  <span title="Item price plus delivery">
                    <CircleHelp size={14} />
                  </span>
                </span>
              </th>
              {items.map((p) => {
                const winner = total(p) === min && min !== null && !!spread
                return (
                  <td key={p.id} className={winner ? 'winner' : ''}>
                    <div className="amount">
                      {total(p) === null ? (
                        <span className="unknown">Unknown</span>
                      ) : (
                        money(total(p), p.currency)
                      )}
                      {winner && (
                        <span className="badge">
                          <Medal size={14} />
                          Lowest
                        </span>
                      )}
                    </div>
                  </td>
                )
              })}
            </tr>
            {costs.filter(show).map(draw)}
          </tbody>
          {groups.map(
            (g) =>
              g.rows.some(show) && (
                <Group title={g.title} icon={g.icon} key={g.title} span={span}>
                  {g.rows.filter(show).map(draw)}
                </Group>
              ),
          )}
          {!specs.length && !diff && (
            <tbody>
              <tr>
                <td className="full" colSpan={span}>
                  <button className="textbtn" onClick={() => props.edit(items[0])}>
                    <Plus size={16} />
                    Add specifications
                  </button>
                </td>
              </tr>
            </tbody>
          )}
          {diff && items.length > 1 && ![...costs, ...terms, ...specs, ...notes].some(show) && (
            <tbody>
              <tr>
                <td className="full" colSpan={span}>
                  No other differences found.
                </td>
              </tr>
            </tbody>
          )}
        </table>
      </div>
      {props.hidden > 0 && (
        <button className="textbtn reveal" onClick={props.saved}>
          <EyeOff size={16} />
          {props.hidden} hidden · Manage products
        </button>
      )}
    </div>
  )
}
export function Saved({
  db,
  edit,
  remove,
  toggle,
  add,
  open,
}: { db: RecordSet; open: (id: string) => void } & Actions) {
  const [q, setQ] = useState(''),
    [board, setBoard] = useState('')
  const visible = db.items.filter(
    (p) => (!board || p.board === board) && key(p.name + ' ' + p.shop + ' ' + p.notes).includes(key(q)),
  )
  return (
    <div className="surface saved">
      <div className="saved-top">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Search products"
            placeholder="Search products or stores"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label className="board-filter">
          <SlidersHorizontal size={16} />
          <select aria-label="Filter by board" value={board} onChange={(e) => setBoard(e.target.value)}>
            <option value="">All boards</option>
            {db.boards.map((b) => (
              <option value={b.id} key={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {visible.map((p) => (
        <div className="saved-item" key={p.id}>
          <Photo image={p.image} name={p.name} />
          <div className="saved-name">
            <button onClick={() => edit(p)}>{p.name}</button>
            <Merchant item={p} />
          </div>
          <div className="saved-total">
            <strong>{money(total(p), p.currency)}</strong>
            <small>incl. delivery</small>
          </div>
          <button className="board-link" onClick={() => open(p.board)}>
            <Layers size={16} />
            {db.boards.find((b) => b.id === p.board)?.name}
          </button>
          <button
            aria-pressed={!p.hidden}
            className={'include ' + (p.hidden ? '' : 'included')}
            onClick={() => toggle(p)}
          >
            {p.hidden ? <Plus size={15} /> : <Check size={15} />}
            {p.hidden ? 'Compare' : 'Comparing'}
          </button>
          <div className="tools">
            <button className="icon" aria-label={'Edit ' + p.name} onClick={() => edit(p)}>
              <PenLine size={17} />
            </button>
            <button className="icon" aria-label={'Delete ' + p.name} onClick={() => remove(p)}>
              <Trash2 size={17} />
            </button>
          </div>
        </div>
      ))}
      {!visible.length && (
        <div className="empty">
          <PackageOpen size={36} />
          <h2>{db.items.length ? 'No matching products' : 'No products saved yet'}</h2>
          {db.items.length ? (
            <button
              className="btn"
              onClick={() => {
                setQ('')
                setBoard('')
              }}
            >
              Clear filters
            </button>
          ) : (
            <button className="btn primary" onClick={add}>
              Add product
            </button>
          )}
        </div>
      )}
    </div>
  )
}
