/** Profilna slika, ili prvo slovo imena na obojenom krugu */
export function Avatar({ name, src, color = '#BAC095', size = 36, className = '' }: {
  name: string
  src?: string | null
  color?: string
  size?: number
  className?: string
}) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) }
  if (src) return <img src={src} alt="" width={size} height={size} style={style} className={`flex-none rounded-full object-cover ${className}`} />
  return (
    <span aria-hidden="true" style={{ ...style, background: color }}
      className={`grid flex-none place-items-center rounded-full font-extrabold ${color === '#BAC095' ? 'text-[#2B2E1C]' : 'text-white'} ${className}`}>
      {name[0]?.toUpperCase()}
    </span>
  )
}
