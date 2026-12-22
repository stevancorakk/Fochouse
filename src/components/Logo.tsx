/** Fochouse logo: zelena kućica sa naočarima */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 4.5 28 14.2V27.5H4V14.2z" fill="#636B2F" stroke="#636B2F" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="11.6" cy="20" r="3.4" fill="none" stroke="#F5F3E7" strokeWidth="2" />
      <circle cx="20.4" cy="20" r="3.4" fill="none" stroke="#F5F3E7" strokeWidth="2" />
      <path d="M15 19.4q1-.9 2 0" fill="none" stroke="#F5F3E7" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-[21px] font-extrabold tracking-tight text-ink">
      <LogoMark />
      Fochouse
    </span>
  )
}
