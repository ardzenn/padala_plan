export function BrandMark({
  variant = 'on-light',
  className = 'brand-mark',
}: {
  variant?: 'on-light' | 'on-dark'
  className?: string
}) {
  const src = variant === 'on-dark' ? '/brand/mark-on-dark.svg' : '/brand/mark-on-light.svg'
  return <img className={className} src={src} alt="" aria-hidden="true" width={38} height={38} />
}
