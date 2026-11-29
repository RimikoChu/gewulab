import { useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { HomeHero } from '@/components/home-hero'
import { LabMap } from '@/components/lab-map'
import { PageDots } from '@/components/page-dots'
import { SiteFooter } from '@/components/site-footer'
import { CHANGES } from '@/changelog'
import { LABS, SUBJECTS, type SubjectKey } from '@/labs'
import './home.css'

export default function App() {
  const [subject, setSubject] = useState<'all' | SubjectKey>('all')
  const [grade, setGrade] = useState('all')
  const [q, setQ] = useState('')
  const [log, setLog] = useState(false)
  useEffect(() => {
    if (!log) return
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') setLog(false) }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [log])
  // 首页按屏翻页：只在首页给整个页面开滚动吸附
  useEffect(() => { document.documentElement.classList.add('snap-home'); return () => document.documentElement.classList.remove('snap-home') }, [])
  const day = (d: string) => `${Number(d.slice(5, 7))} 月 ${Number(d.slice(8, 10))} 日`

  const pool = useMemo(() => LABS.filter(l =>
    (grade === 'all' || l.grade === grade) &&
    (!q.trim() || (l.name + l.desc + l.pts.join('') + l.book + SUBJECTS[l.s]).includes(q.trim()))), [grade, q])
  const count = (k: 'all' | SubjectKey) => pool.filter(l => k === 'all' || l.s === k).length

  return (
    <>
      <HomeHero onLog={() => setLog(true)} />

      <main id="labs">
        <div className="sticky top-0 z-20 border-b bg-background/92 backdrop-blur">
         <div className="mx-auto flex h-[var(--barh)] max-w-[1360px] items-end gap-2 px-4 sm:px-10">
          <Tabs value={subject} onValueChange={v => setSubject(v as typeof subject)} className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
            <TabsList variant="line" className="h-11 gap-1 p-0">
              {(['all', ...Object.keys(SUBJECTS)] as ('all' | SubjectKey)[]).map(k => (
                <TabsTrigger key={k} value={k} className="h-11 flex-none px-3 text-[15.5px] font-normal data-[state=active]:font-semibold after:bottom-[-1px]!">
                  {k === 'all' ? '全部' : SUBJECTS[k]}<span className="text-[12.5px] font-normal text-faint">{count(k)}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <ToggleGroup type="single" size="sm" value={grade} onValueChange={v => v && setGrade(v)} className="hidden md:flex" aria-label="学段">
            {[['all', '全部学段'], ['初中', '初中'], ['高中', '高中']].map(([v, t]) => (
              <ToggleGroupItem key={v} value={v} className="h-7 px-2.5 text-[13.5px] font-normal text-muted-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground">{t}</ToggleGroupItem>
            ))}
          </ToggleGroup>
          <label className="relative hidden md:block">
            <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-faint" />
            <Input value={q} onChange={e => setQ(e.target.value)} placeholder="搜索" aria-label="搜索实验"
              className="h-7 w-28 border-0 bg-transparent pl-7 text-[13.5px] shadow-none transition-[width,background] hover:bg-accent focus-visible:w-44 focus-visible:bg-accent focus-visible:ring-0" />
          </label>
         </div>
        </div>

        {pool.some(l => subject === 'all' || l.s === subject) ? <LabMap labs={pool} subject={subject} full={!!q.trim()} /> : <p className="snap-page flex min-h-[50svh] w-full items-center justify-center text-faint">没有找到相关的实验</p>}
        <div id="more" data-page="更多" className="snap-page border-t bg-background">
          <div className="mx-auto max-w-[1360px] px-4 pb-20 sm:px-10"><SiteFooter /></div>
        </div>
      </main>
      <PageDots watch={`${subject}|${grade}|${q.trim()}`} />
      {log && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4" onClick={() => setLog(false)}>
          <div role="dialog" aria-modal="true" aria-label="更新记录" onClick={e => e.stopPropagation()} className="flex max-h-[84vh] w-full max-w-[600px] flex-col overflow-hidden rounded-xl border bg-background shadow-[0_18px_50px_rgb(15_15_15/0.2)]">
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-[19px] font-bold tracking-tight">更新记录</h2>
              <button type="button" onClick={() => setLog(false)} aria-label="关闭" className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent"><X className="size-4.5" /></button>
            </div>
            <ol className="overflow-y-auto px-6 py-2">
              {CHANGES.map((c, i) => (
                <li key={i} className="border-b py-4 last:border-b-0">
                  <div className="flex items-baseline gap-3">
                    <time dateTime={c.date} className="flex-none text-[13px] tabular-nums text-faint">{day(c.date)}</time>
                    <h3 className="text-[15.5px] font-semibold">{c.title}</h3>
                  </div>
                  <ul className="mt-1.5 flex flex-col gap-1 text-[14px] leading-[1.65] text-muted-foreground">{c.notes.map(n => <li key={n}>{n}</li>)}</ul>
                  {c.labs && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {c.labs.map(id => LABS.find(l => l.id === id)).filter(l => l?.href).map(l => <a key={l!.id} href={l!.href} className="rounded-md border px-2.5 py-1 text-[13px] hover:border-primary hover:text-primary">{l!.name}</a>)}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  )
}
