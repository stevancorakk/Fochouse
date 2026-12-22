const DAYS = ['nedelja', 'ponedeljak', 'utorak', 'sreda', 'četvrtak', 'petak', 'subota']
const DAYS_SHORT = ['Ned', 'Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub']
const MONTHS = [
  'januar', 'februar', 'mart', 'april', 'maj', 'jun',
  'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar',
]

const pad = (n: number) => String(n).padStart(2, '0')

/** Lokalni ključ dana: YYYY-MM-DD */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Parsira "YYYY-MM-DDTHH:mm" ili "YYYY-MM-DD" kao lokalno vreme */
export function parseLocal(s: string): Date {
  const [date, time = '00:00'] = s.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  return new Date(y, m - 1, d, hh, mm)
}

export function toLocalInput(d: Date): string {
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

/** Ponedeljak tekuće nedelje u 00:00 */
export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const diff = (x.getDay() + 6) % 7
  return addDays(x, -diff)
}

export function longDate(d: Date): string {
  const day = DAYS[d.getDay()]
  return `${day[0].toUpperCase()}${day.slice(1)}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`
}

export function shortDateTime(d: Date): string {
  return `${DAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function dayShort(d: Date): string {
  return DAYS_SHORT[d.getDay()]
}

export function monthName(m: number): string {
  return MONTHS[m]
}

export function timeHM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'Laku noć'
  if (h < 12) return 'Dobro jutro'
  if (h < 18) return 'Dobar dan'
  return 'Dobro veče'
}

export function formatMinutes(min: number): string {
  const h = Math.floor(min / 60)
  const m = Math.round(min % 60)
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

/** Pravilan oblik reči uz broj: 1 dan, 2 dana, 5 dana / 1 sat, 2 sata, 5 sati */
export function plural(n: number, one: string, few: string, many: string): string {
  const n10 = n % 10
  const n100 = n % 100
  if (n10 === 1 && n100 !== 11) return one
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few
  return many
}
