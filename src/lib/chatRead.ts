import { useEffect, useState } from 'react'

const key = (userId: string, groupId: string) => `fochouse-chat-read:${userId}:${groupId}`
const EVT = 'fochouse-chat-read'

export function markChatRead(userId: string, groupId: string, id: number) {
  try {
    if (id > Number(localStorage.getItem(key(userId, groupId)) ?? 0)) localStorage.setItem(key(userId, groupId), String(id))
  } catch { /* nema storage-a */ }
  window.dispatchEvent(new Event(EVT))
}

/** Da li u četu grupe ima poruka koje nisi video */
export function useChatUnread(userId: string, groupId: string | undefined, lastId: number | undefined): boolean {
  const read = () => { try { return groupId ? Number(localStorage.getItem(key(userId, groupId)) ?? 0) : 0 } catch { return 0 } }
  const [seen, setSeen] = useState(read)
  useEffect(() => {
    const on = () => setSeen(read())
    on()
    window.addEventListener(EVT, on)
    window.addEventListener('storage', on)
    return () => { window.removeEventListener(EVT, on); window.removeEventListener('storage', on) }
  }, [userId, groupId]) // eslint-disable-line react-hooks/exhaustive-deps
  return !!groupId && (lastId ?? 0) > seen
}
