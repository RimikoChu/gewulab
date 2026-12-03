// 氮的旅程 · 第 5 课 庄稼吃了多少：三块试验田各施不同的氮，到收获时称产，再看肥料里的氮去了哪儿。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { clamp01, seg, usePlay } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { bestN, fate, gainPerKg, yieldOf, type Dose } from './physics'
import Scene5, { DOSES, type PlotState } from './scene5'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: '0', text: '不施氮，收割称产', note: '每公顷 3.00 吨' },
  { id: '150', text: '施 150 千克，看产量和氮的去向', note: '6.75 吨，作物只吸收了 35%' },
  { id: '300', text: '施 300 千克，再看一遍', note: '6.00 吨，反而少了，流走的多了' },
  { id: 'soil', text: '看看土壤里谁留得住', note: 'NH₄⁺ 被土粒吸住，NO₃⁻ 跟着水走' },
  { id: 'best', text: '在曲线上找产量最高的地方', note: '每公顷 200 千克左右，7.00 吨' },
]
const ZERO = (): Record<Dose, PlotState> => ({ '0': { grow: 0, cut: 0, fed: 0 }, '150': { grow: 0, cut: 0, fed: 0 }, '300': { grow: 0, cut: 0, fed: 0 } })
const NAME = (d: Dose) => (d === '0' ? '不施氮' : `施 ${d} 千克`)

/** 产量曲线：横轴施氮量，纵轴产量；称过的落点，读数点可以拖 */
function Curve({ seen, n, onN, on }: { seen: Dose[]; n: number; onN: (n: number) => void; on: boolean }) {
  const X = (N: number) => 34 + N / 300 * 240, Y = (y: number) => 112 - (y - 2) * 17.5, box = useRef<SVGSVGElement>(null), drag = useRef(false)
  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); onN(Math.round(Math.min(300, Math.max(0, ((e.clientX - r.left) / r.width * 290 - 34) / 240 * 300)) / 10) * 10) }
  const p = Array.from({ length: 61 }, (_, i) => `${X(i * 5).toFixed(1)},${Y(yieldOf(i * 5)).toFixed(1)}`).join(' ')
  return <svg ref={box} viewBox="0 0 290 136" className="w-full touch-none select-none" onPointerDown={e => { if (!on) return; drag.current = true; (e.currentTarget as Element).setPointerCapture(e.pointerId); at(e) }} onPointerMove={e => { if (drag.current) at(e) }} onPointerUp={() => { drag.current = false }} style={{ cursor: on ? 'ew-resize' : undefined }}>
    {[3, 5, 7].map(y => <g key={y}><line x1="34" x2="276" y1={Y(y)} y2={Y(y)} stroke="rgb(255 255 255 / 0.12)" /><text x="28" y={Y(y) + 4} textAnchor="end" fontSize="12" fill="rgb(255 255 255 / 0.6)">{y}</text></g>)}
    {[0, 100, 200, 300].map(N => <text key={N} x={X(N)} y="130" textAnchor="middle" fontSize="12" fill="rgb(255 255 255 / 0.6)">{N}</text>)}
    <polyline points={p} fill="none" stroke={on ? '#ffe9a8' : 'rgb(255 255 255 / 0.25)'} strokeWidth="2.2" strokeDasharray={on ? undefined : '3 5'} />
    {seen.map(d => <g key={d}><circle cx={X(Number(d))} cy={Y(yieldOf(Number(d)))} r="5.5" fill="#35c7b3" stroke="#10151a" /><text x={X(Number(d)) + (d === '0' ? 10 : d === '300' ? -2 : -4)} y={Y(yieldOf(Number(d))) + (d === '0' ? 4 : 20)} textAnchor={d === '0' ? 'start' : d === '300' ? 'end' : 'middle'} fontSize="12" fontWeight="600" fill="#fff">{yieldOf(Number(d)).toFixed(2)}</text></g>)}
    {on && <><line x1={X(n)} x2={X(n)} y1={Y(yieldOf(n))} y2="112" stroke="#fff" strokeDasharray="3 3" opacity="0.6" /><circle cx={X(n)} cy={Y(yieldOf(n))} r="14" fill="rgb(255 255 255 / 0.16)" /><circle cx={X(n)} cy={Y(yieldOf(n))} r="7" fill="#fff" stroke="#10151a" strokeWidth="1.5" /></>}
  </svg>
}

export default function Lesson5() {
  const [d, setD] = useState<Dose>('0')
  const [plots, setPlots] = useState(ZERO)
  const [seen, setSeen] = useState<Dose[]>([])
  const [fates, setFates] = useState<Dose[]>([])
  const [fateOn, setFateOn] = useState(false)
  const [lens, setLens] = useState(0)
  const [n, setN] = useState(40)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:5', TASKS)
  const G = usePlay(d === '0' ? 8 : 10), H = usePlay(4, () => { setSeen(s => (s.includes(d) ? s : [...s, d])); if (d === '0') T.check(id => id === '0') })
  const busy = G.busy || H.busy
  useEffect(() => { if (!G.busy && G.k === 0) return; setPlots(p => ({ ...p, [d]: { grow: d === '0' ? clamp01((G.k - 0.15) / 0.85) : G.k, fed: d === '0' ? 0 : G.k * 2, cut: 0 } })) }, [G.k])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!H.busy && H.k === 0) return; setPlots(p => ({ ...p, [d]: { ...p[d], cut: H.k } })) }, [H.k])   // eslint-disable-line react-hooks/exhaustive-deps
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  const P = plots[d], ripe = P.grow >= 1, cut = P.cut >= 1, curve = seen.length === 3 && fates.length === 2
  const feed = () => { if (busy) return; setLens(0); setFateOn(false); H.set(0); G.go() }
  const reap = () => { if (busy) return; if (!ripe) { tell('麦子还没熟。先按“施肥并浇水”'); return } G.set(0); H.go() }
  const where = () => {
    if (busy) return
    if (d === '0') { tell('这块没施肥，换一块施了氮的看'); return }
    if (!cut) { tell('先收割称产，再看氮去了哪儿'); return }
    setFateOn(true); const f = fates.includes(d) ? fates : [...fates, d]; setFates(f); setTimeout(() => T.check(id => id === d), 1500)
  }
  const pick = (k: Dose) => { if (busy) return; G.set(0); H.set(0); setD(k); setLens(0); setFateOn(fates.includes(k)) }
  const zoom = () => { if (busy || !fates.length) return; setLens(1); setTimeout(() => T.check(id => id === 'soil'), 2600) }
  const move = (N: number) => { if (!curve) return; setN(N); if (Math.abs(N - bestN().N) <= 5) setTimeout(() => T.check(id => id === 'best'), 900) }
  const resetAll = () => { setD('0'); setPlots(ZERO()); setSeen([]); setFates([]); setFateOn(false); setLens(0); setN(40); setSay(null); G.set(0); H.set(0); T.reset() }
  const K = useRef({ move, n }); K.current = { move, n }
  useEffect(() => { const on = (e: KeyboardEvent) => { const s = e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0; if (!s) return; e.preventDefault(); K.current.move(Math.min(300, Math.max(0, K.current.n + s))) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const task = T.current, want = (task && ['0', '150', '300'].includes(task.id) ? task.id : d) as Dose
  const { hint, next }: { hint: string; next: 'd' | 'feed' | 'reap' | 'where' | 'zoom' | 'curve' | null } = (() => {
    if (!task) return { hint: '都做完了。肥要施得合适，不是越多越好。', next: null }
    if (G.busy) return { hint: G.k < 0.15 && d !== '0' ? '无人机在撒肥，青的是铵根，橙的是硝酸根…' : G.k < 0.34 ? '浇水…' : '麦子快放着长…', next: null }
    if (H.busy) return { hint: '割麦，装袋，过秤…', next: null }
    if (task.id === 'soil') return lens ? { hint: '比一比两种离子，谁跟着水走…', next: null } : { hint: '点剖面里的土，看看铵根和硝酸根谁留得住', next: 'zoom' }
    if (task.id === 'best') return { hint: '沿着曲线拖这个点，找产量最高的地方', next: 'curve' }
    if (d !== want) return { hint: want === '300' ? '再换到施 300 千克的那块，多一倍' : `换到${NAME(want)}的那块`, next: 'd' }
    if (!ripe) return { hint: d === '0' ? '这块不施肥。按“施肥并浇水”，只给它浇水' : `按“施肥并浇水”，每公顷 ${d} 千克氮`, next: 'feed' }
    if (!cut) return { hint: d === '300' ? '长得最高最绿，可是倒了。按“收割称产”' : d === '150' ? '这块整齐饱满。按“收割称产”' : '这块又矮又黄。按“收割称产”', next: 'reap' }
    if (d === '0') return { hint: '看看称出来多少…', next: null }
    return fates.includes(d) ? { hint: '看右边这根分成五段的柱子…', next: null } : { hint: d === '150' ? '产量翻了一倍多。按“看氮去了哪儿”' : '产量反而少了。按“看氮去了哪儿”', next: 'where' }
  })()
  const auto = () => { if (next === 'zoom') { zoom(); return true } if (next === 'curve') { move(Math.min(200, n + 40)); return true } return false }
  const F = d !== '0' && fateOn && fates.includes(d) ? fate(d) : null
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="种麦子" autoStep={auto}
      stage={<Scene5 plots={plots} d={d} drone={d !== '0' && G.busy ? clamp01(G.k / 0.2) : 0} rain={G.busy ? Math.min(seg(G.k, 0.18, 0.22), 1 - seg(G.k, 0.36, 0.4)) : 0} fate={fateOn} lens={lens} onSoil={zoom} />}
      lesson={<LessonBlock no="5" title="庄稼吃了多少" concept="施得越多，不等于收得越多" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>根细胞吸收铵根和硝酸根，靠膜上的<b className="text-white">载体蛋白</b>，还要消耗能量，这叫<b className="text-white">主动运输</b>。氮进了植物体，用来合成氨基酸、蛋白质、核酸。</p>
          <p className="mt-2">土壤胶体的颗粒带负电，能吸住带正电的 NH₄⁺，吸不住带负电的 NO₃⁻。下雨、浇水时，NO₃⁻ 就跟着水往下走。</p>
          <p className="mt-2">氮太多，麦秆长得又细又高，容易<b className="text-white">倒伏</b>，产量反而下降。</p>
          <p className="mt-2">这里的产量曲线和五个去向是示意的，各地的田差别很大。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">施 150 千克氮，产量从 3.00 吨涨到 6.75 吨，可庄稼只拿走了 35%</p><p className="mt-1 text-[14px] text-white/70">施到 300 千克，产量降到 6.00 吨，随水流走的氮是原来的四倍。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-baseline justify-between"><h2 className="text-[13px] text-white/60">产量（吨/公顷，示意）</h2><span className="text-[13.5px] font-semibold tabular-nums">{curve ? `${n} kg → ${yieldOf(n).toFixed(2)} 吨` : ''}</span></div>
          <Curve seen={seen} n={n} onN={move} on={curve} />
          <div className="-mt-0.5 text-center text-[12px] text-white/50">每公顷施的氮（kg）</div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[13px]">
            <div className="rounded-lg bg-white/7 px-2.5 py-1.5"><div className="text-white/60">从 0 到 150</div><div className="font-semibold">{seen.includes('150') ? `每千克多打 ${gainPerKg(0, 150).toFixed(0)} kg` : '—'}</div></div>
            <div className="rounded-lg bg-white/7 px-2.5 py-1.5"><div className="text-white/60">从 150 到 300</div><div className="font-semibold">{seen.includes('300') ? `每千克少打 ${-gainPerKg(150, 300).toFixed(0)} kg` : '—'}</div></div>
          </div>
          <h2 className="mt-3 mb-1.5 text-[13px] text-white/60">{F ? `${d} 千克氮去了哪儿（示意）` : '肥料里的氮去了哪儿'}</h2>
          <div className="flex gap-3">
            <div className="flex h-[168px] w-[46px] flex-none flex-col overflow-hidden rounded-lg bg-white/8">{F?.map(p => <div key={p.key} style={{ height: `${p.pct}%`, background: p.color }} className="flex items-center justify-center text-[12px] font-bold text-black/75">{p.pct}%</div>)}</div>
            <div className="flex flex-1 flex-col justify-between py-0.5">{fate('150').map((p, i) => <div key={p.key} className="flex items-center gap-2 text-[13.5px]"><span className="size-2.5 flex-none rounded-full" style={{ background: p.color }} /><span className="flex-1 text-white/80">{p.name}</span><b className="tabular-nums">{F ? `${(F[i].pct * Number(d) / 100).toFixed(1)} kg` : '—'}</b></div>)}</div>
          </div>
          {task?.id === 'soil' && !lens && <button type="button" onClick={zoom} className="mt-3 w-full rounded-xl bg-white/12 py-2 text-[14px] font-medium hover:bg-white/20">放大看土粒和根毛</button>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'feed'} pulse={next === 'feed'} onClick={feed} disabled={busy}>施肥并浇水</LabButton>
        <LabButton primary={next === 'reap'} pulse={next === 'reap'} onClick={reap} disabled={busy || cut}>收割称产</LabButton>
        <LabButton primary={next === 'where'} pulse={next === 'where'} onClick={where} disabled={busy}>看氮去了哪儿</LabButton>
      </>}
      extras={<Control label="每公顷施氮"><Segmented label="每公顷施氮" pulse={next === 'd'} want={want} disabled={busy} value={d} onChange={k => pick(k as Dose)} options={DOSES.map(k => ({ value: k, label: k === '0' ? '不施' : `${k} 千克` }))} /></Control>}
    />
  )
}
