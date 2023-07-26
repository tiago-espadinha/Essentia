import { useEffect, useState } from 'react'

/** The time, ticking each second while `running`; only the timer's own views use it, so the rest of the page does not re-render. */
export function useNow(running: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!running) return
    const tick = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [running])
  return now
}
