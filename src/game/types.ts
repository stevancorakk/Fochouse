import type { BuildingKind, DecorKind, HouseLevel, LegendKind, ParcelBuilding, TrophyKind, Wallet } from './rules'

export interface Trophy { kind: TrophyKind; season: string }

export interface Profile {
  id: string
  username: string
  houseLevel: HouseLevel
  wallet: Wallet
  /** Ukupno minuta fokusa (svih vremena) */
  totalMin: number
  decor: DecorKind[]
  trophies: Trophy[]
  championCount: number
  groupId: string | null
  /** profilna slika kao data URL (mala JPEG slika) */
  avatar?: string | null
}

export interface Parcel {
  id: string
  ownerId: string
  x: number
  y: number
  building: ParcelBuilding
  golden?: boolean
}

export interface SessionRec {
  id: string
  /** ISO vreme početka (serversko) */
  start: string
  planned: number
  minutes: number
  completed: boolean
  strict: boolean
  subject?: string
}

export interface MyState {
  profile: Profile
  parcels: Parcel[]
  sessions: SessionRec[]
}

export interface MemberInfo {
  id: string
  username: string
  houseLevel: HouseLevel
  seasonMin: number
  lit: boolean
  /** upravo je u fokus sesiji */
  studying: boolean
  parcels: number
  points: number
  avatar?: string | null
  trophies: Trophy[]
}

export interface GroupInfo {
  id: string
  name: string
  code: string
  members: MemberInfo[]
  parcels: Parcel[]
  /** id poslednje poruke u četu (0 ako nema) */
  lastMessageId: number
  /** poslednja osvajanja u grupi, najnovije prvo */
  events: ConquestEvent[]
}

export interface ChatMessage {
  id: number
  userId: string
  username: string
  body: string
  at: string
}

export interface ConquestEvent {
  attacker: string
  victim: string
  building: ParcelBuilding
  at: string
}

export interface FinishResult {
  minutes: number
  reward: Wallet
  completed: boolean
}

export interface Backend {
  readonly mode: 'demo' | 'online'
  currentUser(): Promise<{ id: string; username: string } | null>
  signUp(username: string, password: string): Promise<void>
  signIn(username: string, password: string): Promise<void>
  signOut(): Promise<void>
  load(): Promise<MyState>
  startSession(planned: number, strict: boolean, subject: string): Promise<{ id: string; startedAt: number }>
  finishSession(id: string, completed: boolean): Promise<FinishResult>
  upgradeHouse(): Promise<void>
  buyParcel(x: number, y: number): Promise<void>
  build(parcelId: string, kind: BuildingKind): Promise<void>
  /** Nova građevina na susednom polju: parcela dolazi uz nju */
  buildAt(x: number, y: number, kind: BuildingKind | LegendKind): Promise<void>
  placeLegend(parcelId: string, kind: LegendKind): Promise<void>
  buyDecor(kind: DecorKind): Promise<void>
  /** Profilna slika (data URL) ili null da se ukloni */
  setAvatar(data: string | null): Promise<void>
  /** Poruke grupe posle datog id-ja (0 = poslednjih 100), od starije ka novijoj */
  messages(afterId: number): Promise<ChatMessage[]>
  sendMessage(body: string): Promise<void>
  deleteMessage(id: number): Promise<void>
  /** Otmi tuđu parcelu za struju (rat) */
  conquer(x: number, y: number): Promise<void>
  createGroup(name: string): Promise<void>
  joinGroup(code: string): Promise<void>
  leaveGroup(): Promise<void>
  group(): Promise<GroupInfo | null>
  /** Nagrade prošle sezone (poziva se pri učitavanju) */
  claimSeasonRewards(): Promise<void>
  loadUserData(): Promise<unknown | null>
  saveUserData(data: unknown): Promise<void>
  deleteAccount(): Promise<void>
}

export class GameError extends Error {}
