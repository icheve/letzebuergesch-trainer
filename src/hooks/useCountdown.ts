import { useEffect, useRef, useState } from 'react'
export function secondsRemaining(deadline: number, now = Date.now()) { return Math.max(0, Math.ceil((deadline - now) / 1000)) }
export function useCountdown(deadline: number, onExpire: () => void) {
  const callback = useRef(onExpire)
  callback.current = onExpire
  const [seconds, setSeconds] = useState(() => secondsRemaining(deadline))
  useEffect(() => {
    if (!deadline) { setSeconds(0); return }
    let expired = false
    const tick = () => {
      const left = secondsRemaining(deadline)
      setSeconds(left)
      if (!left && !expired) { expired = true; callback.current() }
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => window.clearInterval(timer)
  }, [deadline])
  return seconds
}
