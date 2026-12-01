// 键盘：空格等于按这一课的主按钮。
import { useEffect, useRef } from 'react'

export function useSpace(fn: () => void) {
  const f = useRef(fn); f.current = fn
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.code !== 'Space' || (e.target as HTMLElement | null)?.closest?.('button, input, textarea')) return; e.preventDefault(); f.current() }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [])
}
