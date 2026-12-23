import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { backend } from '../game/backend'
import { useGame } from '../game/GameProvider'
import type { ChatMessage, GroupInfo } from '../game/types'
import { markChatRead } from '../lib/chatRead'
import { Avatar } from './Avatar'

const POLL_MS = 4000

function when(iso: string) {
  const d = new Date(iso), now = new Date()
  const hm = d.toLocaleTimeString('sr-Latn-RS', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === now.toDateString()) return hm
  const y = new Date(now); y.setDate(now.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return `juče ${hm}`
  return `${d.getDate()}.${d.getMonth() + 1}. ${hm}`
}

/** Grupni čet: poruke se osvežavaju na par sekundi dok je stranica otvorena */
export function GroupChat({ g, meId, colors, className = '' }: { g: GroupInfo; meId: string; colors: Record<string, string>; className?: string }) {
  const game = useGame()
  const [msgs, setMsgs] = useState<ChatMessage[] | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const list = useRef<HTMLDivElement>(null)
  const lastId = useRef(0)
  const stick = useRef(true)

  const load = useCallback(async () => {
    try {
      const fresh = await backend.messages(lastId.current)
      if (fresh.length) {
        lastId.current = fresh[fresh.length - 1].id
        setMsgs(m => [...(m ?? []), ...fresh.filter(x => !(m ?? []).some(y => y.id === x.id))].slice(-300))
      } else setMsgs(m => m ?? [])
      setErr(null)
    } catch {
      setErr('Čet trenutno ne može da se učita.')
      setMsgs(m => m ?? [])
    }
  }, [])

  useEffect(() => {
    lastId.current = 0
    setMsgs(null)
    void load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') void load() }, POLL_MS)
    return () => clearInterval(t)
  }, [g.id, load])

  // Pomeri na dno kad stignu nove poruke (ako si već bio dole) i označi ih kao pročitane
  useEffect(() => {
    const el = list.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
    if (msgs?.length) markChatRead(meId, g.id, msgs[msgs.length - 1].id)
  }, [msgs, meId, g.id])

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    try {
      await backend.sendMessage(body)
      setText('')
      stick.current = true
      await load()
    } catch (x) {
      game.setToast({ kind: 'error', text: x instanceof Error ? x.message : 'Poruka nije poslata.' })
    } finally {
      setSending(false)
    }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send() }
  }
  const remove = async (id: number) => {
    try {
      await backend.deleteMessage(id)
      setMsgs(m => (m ?? []).filter(x => x.id !== id))
    } catch { game.setToast({ kind: 'error', text: 'Poruka nije obrisana.' }) }
  }

  const member = (id: string) => g.members.find(m => m.id === id)

  return (
    <section id="cet" aria-label="Grupni čet" className={`card flex min-h-0 flex-col gap-3 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="lbl">Čet · {g.name}</h2>
        <span className="text-[13px] text-muted">{g.members.length} {g.members.length === 1 ? 'član' : 'članova'}</span>
      </div>
      <div
        ref={list}
        onScroll={e => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60 }}
        className="flex h-[380px] flex-col gap-2 overflow-y-auto overscroll-contain rounded-2xl bg-ground p-3"
        aria-live="polite"
      >
        {msgs === null && <p className="m-auto text-sm text-muted">Učitavam poruke…</p>}
        {msgs?.length === 0 && <p className="m-auto max-w-[240px] text-center text-sm text-muted">Još nema poruka. Napiši prvu i pozovi ekipu da uči sa tobom.</p>}
        {msgs?.map((m, i) => {
          const mine = m.userId === meId
          const prev = msgs[i - 1]
          const first = !prev || prev.userId !== m.userId || Date.parse(m.at) - Date.parse(prev.at) > 5 * 60000
          const who = member(m.userId)
          return (
            <div key={m.id} className={`group flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''} ${first ? 'mt-1.5' : '-mt-1'}`}>
              {!mine && (first
                ? <Avatar name={m.username} src={who?.avatar} color={colors[m.userId] ?? '#9A9C8A'} size={30} />
                : <span className="w-[30px] flex-none" />)}
              <div className={`flex max-w-[78%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {first && (
                  <span className="mb-0.5 px-1 text-[11px] font-bold text-muted">
                    {mine ? '' : `${m.username} · `}{when(m.at)}
                  </span>
                )}
                <div className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[15px] leading-snug ${mine ? 'rounded-br-md bg-accent text-white dark:bg-lime dark:text-[#2B2E1C]' : 'rounded-bl-md bg-surface text-ink shadow-sm'}`}>
                  {m.body}
                </div>
              </div>
              {mine && (
                <button type="button" onClick={() => remove(m.id)} aria-label="Obriši poruku"
                  className="mb-1 rounded-full px-1.5 text-sm text-faint opacity-0 transition-opacity hover:text-danger focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-60">×</button>
              )}
            </div>
          )
        })}
      </div>
      {err && <p className="text-[13px] text-danger">{err}</p>}
      <form onSubmit={send} className="flex items-end gap-2">
        <label className="sr-only" htmlFor="cet-poruka">Poruka</label>
        <textarea
          id="cet-poruka"
          rows={1}
          maxLength={500}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder="Napiši poruku…"
          className="field max-h-32 min-h-[44px] flex-1 resize-none py-2.5"
        />
        <button type="submit" className="btn-primary min-h-[44px] px-4" disabled={sending || !text.trim()}>Pošalji</button>
      </form>
    </section>
  )
}
