// 首页右边的一列小点：一屏一个，标着这一屏是什么，点了翻过去；当前这一屏的点拉长。
import { useEffect, useState } from 'react'

export function PageDots({ watch }: { watch: unknown }) {
  const [pages, setPages] = useState<{ id: string; name: string }[]>([])
  const [on, setOn] = useState('top')
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-page]')]
    setPages(els.map(e => ({ id: e.id, name: e.dataset.page! })))
    // 哪一屏占了视口中线，哪一屏就是当前页
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setOn((e.target as HTMLElement).id) }), { rootMargin: '-50% 0px -50% 0px' })
    els.forEach(e => io.observe(e))
    return () => io.disconnect()
  }, [watch])
  const dark = on === 'top'
  return (
    <nav aria-label="翻到哪一屏" className="fixed top-1/2 right-3 z-30 hidden -translate-y-1/2 flex-col items-end gap-1 lg:flex">
      {pages.map(p => (
        <a key={p.id} href={`#${p.id}`} aria-current={on === p.id ? 'true' : undefined} className="group flex h-6 items-center gap-2.5 px-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[12.5px] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${dark ? 'bg-white/12 text-white' : 'bg-foreground/8 text-foreground'}`}>{p.name}</span>
          <span className={`h-1.5 rounded-full transition-all ${on === p.id ? `w-5 ${dark ? 'bg-white' : 'bg-foreground'}` : `w-1.5 ${dark ? 'bg-white/40' : 'bg-foreground/25'}`}`} />
        </a>
      ))}
    </nav>
  )
}
