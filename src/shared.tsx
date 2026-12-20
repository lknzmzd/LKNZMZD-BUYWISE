import { useEffect, useRef, type ReactNode } from 'react'
import { AudioLines, Box, Radio, Layers3, X } from 'lucide-react'
import mark from './bag.svg'
import { type Item } from './model'
export function Logo() {
  return (
    <div className="brand">
      <img alt="" src={mark} />
      <div>
        Buy<span>Wise</span>
        <small>LKNZMZD</small>
      </div>
    </div>
  )
}
export function Photo({ image, name }: { image: string; name: string }) {
  if (/^sample[012]$/.test(image))
    return <span role="img" aria-label={name} className={'photo ' + image} />
  return image ? (
    <img src={image} alt={name} className="photo" />
  ) : (
    <span className="photo fallback">
      <Box size={54} strokeWidth={1.35} />
    </span>
  )
}
export function Merchant({ item }: { item: Item }) {
  const { shop, url } = item
  const stores = new Map([
    ['SoundHaus', AudioLines],
    ['TechPort', Layers3],
    ['AudioNest', Radio],
  ])
  const Mark = stores.get(shop)
  const color =
    shop === 'TechPort'
      ? '#3369de'
      : shop === 'SoundHaus'
        ? '#8454c9'
        : shop === 'AudioNest'
          ? '#ef722d'
          : '#5e7285'
  const inside = (
    <>
      <span className="shop-logo" style={{ backgroundColor: color }}>
        {Mark ? <Mark size={12} strokeWidth={2.6} /> : shop[0].toUpperCase()}
      </span>
      <span>{shop}</span>
    </>
  )
  return url ? (
    <a className="merchant" rel="noopener noreferrer" target="_blank" href={url}>
      {inside}
      <svg
        width="12"
        height="12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        viewBox="0 0 12 12"
      >
        <path d="M2 10 10 2M2 2h8v8" />
      </svg>
    </a>
  ) : (
    <span className="merchant">{inside}</span>
  )
}
export function Modal({
  title,
  children,
  dismiss,
  wide = false,
}: {
  title: string
  children: ReactNode
  dismiss: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    const first = d.querySelector<HTMLElement>('[data-start]')
    if (first) first.focus()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      aria-label={title}
      onClick={(e) => {
        if (
          e.target === ref.current &&
          !(
            e.clientX >= e.currentTarget.getBoundingClientRect().left &&
            e.clientX <= e.currentTarget.getBoundingClientRect().right &&
            e.clientY >= e.currentTarget.getBoundingClientRect().top &&
            e.clientY <= e.currentTarget.getBoundingClientRect().bottom
          )
        )
          dismiss()
      }}
    >
      <div className="dialog-top">
        <h2>{title}</h2>
        <button className="icon" aria-label="Close" onClick={dismiss}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}
