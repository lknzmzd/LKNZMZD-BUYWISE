export type Spec = { label: string; value: string }
export type Board = { id: string; name: string }
export type Item = {
  id: string
  board: string
  name: string
  shop: string
  url: string
  currency: string
  price: number | null
  delivery: number | null
  warranty: string
  returns: string
  terms: string
  notes: string
  specs: Spec[]
  image: string
  hidden: boolean
  updated: number
}
export type RecordSet = { version: 1; boards: Board[]; active: string; items: Item[]; currency: string }
export const currencies = Array.from(
  new Set([
    'EUR',
    'USD',
    'GBP',
    'AZN',
    'TRY',
    'PLN',
    'CHF',
    'CAD',
    'AUD',
    'JPY',
    ...Intl.supportedValuesOf('currency'),
  ]),
)
export const empty = (): RecordSet => ({
  version: 1,
  boards: [{ id: 'main', name: 'My comparison' }],
  active: 'main',
  items: [],
  currency: 'EUR',
})
export const sample = (): RecordSet => ({
  version: 1,
  boards: [{ id: 'audio', name: 'Wireless headphones' }],
  active: 'audio',
  currency: 'EUR',
  items: [
    {
      name: 'Sony WH-1000XM5',
      shop: 'SoundHaus',
      price: 27900,
      delivery: 0,
      warranty: '2 years',
      returns: '30 days',
      terms: 'Free returns',
      specs: ['30 hours', '250 g', 'Yes', '5.2', 'Black'],
    },
    {
      name: 'Bose QuietComfort Ultra',
      shop: 'TechPort',
      price: 32900,
      delivery: 599,
      warranty: '2 years',
      returns: '14 days',
      terms: 'Buyer pays shipping',
      specs: ['24 hours', '250 g', 'Yes', '5.3', 'Sandstone'],
    },
    {
      name: 'Sennheiser Momentum 4',
      shop: 'AudioNest',
      price: 21900,
      delivery: 0,
      warranty: '3 years',
      returns: '30 days',
      terms: 'Free returns',
      specs: ['60 hours', '293 g', 'Yes', '5.2', 'Navy'],
    },
  ].map((it, i) => ({
    ...it,
    id: 'sample' + i,
    board: 'audio',
    currency: 'EUR',
    url: '',
    notes: '',
    hidden: false,
    updated: 0,
    image: 'sample' + i,
    specs: ['Battery life', 'Weight', 'Noise cancellation', 'Bluetooth', 'Color'].map((label, j) => ({
      label,
      value: it.specs[j],
    })),
  })),
})
export function units(c: string) {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions()
      .maximumFractionDigits ?? 2
  )
}
export function money(value: number | null, currency: string) {
  return value === null
    ? 'Unknown'
    : new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
        value / 10 ** units(currency),
      )
}
export function inputMoney(value: number | null, c: string) {
  return value === null ? '' : (value / 10 ** units(c)).toFixed(units(c))
}
// Manual inputs never infer thousands separators from ambiguous digits.
export function parseMoney(raw: string, c: string): number | null {
  const s = raw.trim()
  if (!s) return null
  const [whole, fraction = ''] = s.replace(',', '.').split('.')
  const digits = units(c)
  if (!/^\d{1,10}([.,]\d+)?$/.test(s) || fraction.length > digits)
    throw Error(
      'Enter a non-negative ' +
        c +
        ' amount with up to ' +
        digits +
        ' decimal places and no thousands separators.',
    )
  return Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0'))
}
export const total = (p: Item) =>
  p.price === null || p.delivery === null ? null : p.price + p.delivery
export function stats(items: Item[]) {
  const mixed = new Set(items.map((i) => i.currency)).size > 1
  const known = items.flatMap((p) => (total(p) === null ? [] : [total(p)!]))
  const ready = !mixed && known.length === items.length && known.length >= 2
  const min = ready ? Math.min(...known) : null,
    max = ready ? Math.max(...known) : null
  return { mixed, ready, min, max, spread: min !== null && max !== null ? max - min : null }
}
export const key = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')
export function cleanUrl(raw: string): string {
  if (!raw.trim()) return ''
  try {
    const u = new URL(raw)
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || raw.length > 2048)
      throw Error()
    for (const k of [...u.searchParams.keys()])
      if (/^(utm_.*|fbclid|gclid|msclkid|session(id)?|access_token|auth|token|password)$/i.test(k))
        u.searchParams.delete(k)
    if (u.href.length > 2048) throw Error()
    return u.href
  } catch {
    throw Error('Use an HTTP or HTTPS product link without login details.')
  }
}
export function findDuplicate(db: RecordSet, item: Pick<Item, 'board' | 'id' | 'url'>) {
  return item.url
    ? db.items.find((p) => p.board === item.board && p.url === item.url && p.id !== item.id)
    : undefined
}
export function specRows(items: Item[]) {
  const labels = new Map<string, string>()
  for (const p of items)
    for (const s of p.specs) if (!labels.has(key(s.label))) labels.set(key(s.label), s.label)
  return [...labels].map(([k, label]) => ({
    label,
    values: items.map((p) => p.specs.find((v) => key(v.label) === k)?.value || ''),
  }))
}
export function differing(values: string[]) {
  return new Set(values.map(key)).size > 1
}
export function csv(items: Item[]) {
  const rows = specRows(items)
  const data = [
    [
      'Product',
      'Store',
      'URL',
      'Currency',
      'Price',
      'Delivery',
      'Total',
      'Warranty',
      'Return window',
      'Return terms',
      'Notes',
      ...rows.map((r) => r.label),
    ],
    ...items.map((p, i) => [
      p.name,
      p.shop,
      p.url,
      p.currency,
      ...[p.price, p.delivery, total(p)].map((v) => inputMoney(v, p.currency)),
      p.warranty,
      p.returns,
      p.terms,
      p.notes,
      ...rows.map((r) => r.values[i]),
    ]),
  ]
  return (
    '\uFEFF' +
    data
      .map((row) =>
        row
          .map((v) => '"' + (/^\s*[=+@\-\t\r\n]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"')
          .join(','),
      )
      .join('\r\n')
  )
}
export function boardName(list: Board[], name: string, editing?: string) {
  const n = name.trim()
  if (!n || n.length > 60) throw Error('Enter a board name of up to 60 characters.')
  if (list.some((b) => b.id !== editing && key(b.name) === key(n)))
    throw Error('This board name is already in use.')
  return n
}
export function saveProduct(data: RecordSet, product: Item, previous?: Item, newBoard?: Board) {
  const db = structuredClone(data)
  if (newBoard) db.boards.push({ ...newBoard, name: boardName(db.boards, newBoard.name) })
  if (!db.boards.some((b) => b.id === product.board))
    throw Error('Board no longer available. Choose another board.')
  if (previous && !db.items.some((i) => i.id === previous.id && i.updated === previous.updated))
    throw Error('The saved product changed. Reopen it before editing.')
  if (findDuplicate(db, product))
    throw Error(
      'This link is already saved on this board. Edit the existing product or choose another board.',
    )
  if (previous) db.items = db.items.map((i) => (i.id === previous.id ? product : i))
  else db.items.push(product)
  db.active = product.board
  db.currency = product.currency
  return db
}
export function validate(data: unknown): RecordSet {
  function ok(value: unknown): asserts value {
    if (!value) throw Error('Invalid BuyWise backup. No changes were made.')
  }
  const text = (x: unknown, max = 200) => typeof x === 'string' && x.length <= max
  const id = (x: string) => typeof x === 'string' && /^[a-z0-9_-]{1,60}$/i.test(x)
  const db = data as RecordSet
  ok(
    db?.version === 1 &&
      Array.isArray(db.boards) &&
      db.boards.length &&
      Array.isArray(db.items) &&
      currencies.includes(db.currency),
  )
  const ids = new Set<string>(),
    names = new Set<string>(),
    pids = new Set<string>()
  for (const b of db.boards) {
    ok(b && id(b.id) && !ids.has(b.id) && text(b.name, 60) && b.name.trim() && !names.has(key(b.name)))
    ids.add(b.id)
    names.add(key(b.name))
  }
  ok(ids.has(db.active))
  for (const p of db.items) {
    ok(p && id(p.id) && !pids.has(p.id) && ids.has(p.board) && currencies.includes(p.currency))
    pids.add(p.id)
    ok(
      text(p.name) &&
        p.name.trim() &&
        text(p.shop, 100) &&
        p.shop.trim() &&
        text(p.url, 2048) &&
        p.url === cleanUrl(p.url),
    )
    ok(
      text(p.warranty) &&
        text(p.returns) &&
        text(p.terms, 600) &&
        text(p.notes, 1000) &&
        typeof p.hidden === 'boolean' &&
        Number.isSafeInteger(p.updated) &&
        p.updated >= 0 &&
        p.updated < 8640000000000000,
    )
    ok(
      text(p.image, 150000) &&
        /^(?:sample[012]|data:image\/(?:webp|jpeg|png);base64,[a-zA-Z0-9+/=]+)?$/.test(p.image),
    )
    for (const n of [p.price, p.delivery])
      ok(n === null || (Number.isSafeInteger(n) && n >= 0 && n < 1e10 * 10 ** units(p.currency)))
    ok(Array.isArray(p.specs) && p.specs.length <= 60)
    const keys = new Set<string>()
    for (const s of p.specs) {
      ok(
        s &&
          text(s.label, 80) &&
          s.label.trim() &&
          text(s.value, 300) &&
          s.value.trim() &&
          !keys.has(key(s.label)),
      )
      keys.add(key(s.label))
    }
  }
  return db
}
