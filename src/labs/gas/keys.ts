// 键盘入口：↑↓ 对应主要的升降或增减，空格对应主按钮（规范 5.12）。焦点在按钮或输入框上时不抢。
import { useEffect, useRef } from 'react'

export function useKeys(map: { up?: () => void; down?: () => void; space?: () => void }) {
  const f = useRef(map); f.current = map
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.('button, input, textarea')) return
      const fn = e.code === 'Space' ? f.current.space : e.code === 'ArrowUp' ? f.current.up : e.code === 'ArrowDown' ? f.current.down : undefined
      if (!fn) return
      e.preventDefault(); fn()
    }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [])
}
