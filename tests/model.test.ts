import { describe, it, expect } from 'vitest'
import {
  money,
  parseMoney,
  stats,
  total,
  validate,
  sample,
  saveProduct,
  empty,
  boardName,
  specRows,
  cleanUrl,
  inputMoney,
  differing,
  csv,
} from '../src/model'

describe('costs', () => {
  it('handles cents and decimal commas without floating-point addition', () => {
    expect(parseMoney('123,4', 'EUR')).toBe(12340)
    expect(parseMoney('0.01', 'USD')).toBe(1)
    expect(money(total({ ...sample().items[0], price: 10, delivery: 20 }), 'EUR')).toBe('€0.30')
  })
  it('respects currencies with zero or three fractional digits', () => {
    expect(parseMoney('345', 'JPY')).toBe(345)
    expect(() => parseMoney('45.50', 'JPY')).toThrow()
    expect(parseMoney('0.005', 'KWD')).toBe(5)
    expect(inputMoney(55433, 'KWD')).toEqual('55.433')
  })
  it('rejects invalid and ambiguous amounts', () => {
    for (const raw of [
      '-2',
      'NaN',
      '0.001',
      '1,299',
      '2e5',
      '1,299.99',
      '1.200,50',
      '54889865456',
      '2.',
      '+25',
    ])
      expect(() => parseMoney(raw, 'EUR')).toThrow()
  })
  it('does not silently treat an unknown amount as zero', () => {
    expect(parseMoney('', 'EUR')).toBeNull()
    expect(parseMoney('0', 'EUR')).toBe(0)
    expect(total({ ...sample().items[0], delivery: null })).toBeNull()
    expect(total({ ...sample().items[0], price: null })).toBeNull()
  })
  it('ranks the delivered cost, including ties', () => {
    const [a, b] = sample().items
    expect(
      stats([
        { ...a, price: 200, delivery: 1000 },
        { ...b, price: 900, delivery: 0 },
      ]),
    ).toMatchObject({ min: 900, max: 1200, spread: 300 })
    expect(stats([a, a]).spread).toBe(0)
  })
  it('refuses incomplete or mixed currency rankings', () => {
    const [a, b] = sample().items
    expect(stats([a, { ...b, currency: 'USD' }]).min).toBeNull()
    expect(stats([a, b, { ...b, delivery: null }]).min).toBeNull()
    expect(stats([a]).min).toBeNull()
    expect(stats([]).min).toBeNull()
  })
})
describe('boards and portability', () => {
  it('normalizes labels and compares missing specifications', () => {
    const [a, b] = sample().items
    expect(
      specRows([a, { ...b, specs: [{ label: ' BATTERY   LIFE ', value: '10 hours' }] }])[0],
    ).toEqual({ label: 'Battery life', values: ['30 hours', '10 hours'] })
    expect(differing(['Free', ' free '])).toBe(false)
    expect(differing(['', 'Zero'])).toBe(true)
  })
  it('preserves product variant links but removes tracking and rejects unsafe protocols', () => {
    expect(cleanUrl('https://shop.test/aa?utm_source=hi&item=2&token=x#red')).toBe(
      'https://shop.test/aa?item=2#red',
    )
    for (const bad of [
      'javascript:alert(1)',
      'data:text/plain,x',
      'https://me:password@shop.test',
      'ftp://test/',
    ])
      expect(() => cleanUrl(bad)).toThrow()
  })
  it('accepts a round trip, rejects unknown versions, broken references, invalid money and remote photos', () => {
    expect(validate(JSON.parse(JSON.stringify(sample())))).toEqual(sample())
    expect(validate(empty())).toEqual(empty())
    expect(() => validate({ ...empty(), version: 2 })).toThrow()
    for (const patch of [
      { board: 'bad' },
      { price: -1 },
      { delivery: 1.75 },
      { image: 'https://example.test/x' },
      { url: 'javascript:0' },
      { name: '' },
      { specs: [{}] },
    ]) {
      const d = sample()
      Object.assign(d.items[0], patch)
      expect(() => validate(d)).toThrow()
    }
  })
  it('prevents duplicate board names and duplicate links within one board', () => {
    const db = sample(),
      item = db.items[0]
    item.url = 'https://shop.test/abc'
    expect(() => boardName(db.boards, 'Wireless HEADPHONES')).toThrow()
    expect(() => saveProduct(db, { ...item, id: 'copy' })).toThrow()
    const result = saveProduct(db, { ...item, id: 'copy', board: 'two' }, undefined, {
      id: 'two',
      name: 'Another board',
    })
    expect(result.items).toHaveLength(4)
    expect(result.active).toBe('two')
    expect(db.items).toHaveLength(3)
  })
  it('detects an edit made from an outdated copy', () => {
    const db = sample(),
      item = db.items[0]
    expect(() => saveProduct(db, item, { ...item, updated: 1 })).toThrow()
  })
  it('quotes CSV, escapes quotes and neutralizes spreadsheet formulas', () => {
    const data = csv([{ ...sample().items[1], name: '=2+2', notes: 'a,"b"' }])
    expect(data).toContain("'=2+2")
    expect(data).toContain('"a,""b"""')
    expect(data).toContain('334.99')
  })
})
