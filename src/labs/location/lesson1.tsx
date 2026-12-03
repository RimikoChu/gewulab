// 产业区位 · 第 1 课 这块地种什么。把水稻、茶树、林木种到四块地上：量海拔、坡度、气温，看长势；在陡坡上下一场暴雨，看水土流失。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { CropField } from './farm'
import { Storm, useAfter } from './moves'
import { PLOT_AT, ground } from './layout'
import { BEST, CROPS, EROSION, PLOTS, PLOT_KEYS, RAIN, erosion, f, fit, tempAt, type CropKey, type PlotKey } from './physics'
import { Finale, Head, Lit } from './ui'
import { Place, type SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'plain', text: '把水稻种到河口平原，量一量这块地', note: `海拔 5 m、坡度 1°、年平均气温约 ${f(tempAt(5), 1)} ℃：适宜` },
  { id: 'steep', text: '把水稻种到山地陡坡，量一量', note: `海拔 900 m、坡度 30°、约 ${f(tempAt(900), 1)} ℃：不适宜` },
  { id: 'storm', text: '给陡坡上的庄稼下一场暴雨，换成林木再下一场', note: '种庄稼，黄泥水冲进江里；种树，江水是清的' },
  { id: 'tea', text: '把茶树种到丘陵缓坡，再种到河口平原', note: '茶树要排水好的缓坡和酸性土，平地容易积水' },
  { id: 'best', text: '给四块地各配一种最合适的用法', note: '平地种稻，缓坡种茶，陡坡留给森林' },
]
type Got = Partial<Record<PlotKey, CropKey>>
const START: Got = { hill: 'wood', terrace: 'wood' }

export default function Lesson1() {
  const T = useTasks('gewu:location:1', TASKS)
  const [crop, setCrop] = useState<CropKey>('rice'), [sel, setSel] = useState<PlotKey | null>(null)
  const [got, setGot] = useState<Got>(START), [seen, setSeen] = useState<Partial<Record<PlotKey, boolean>>>({})
  const [rain, setRain] = useState(0), [log, setLog] = useState<string[]>([]), [near, setNear] = useState(false)
  const rained = useAfter(rain, 5.2, rain > 0), raining = rain > 0 && !rained, muddy = rain > 0 && got.steep !== undefined && erosion(got.steep, 'steep') === 2
  const add = (k: string) => setLog(l => l.includes(k) ? l : [...l, k])
  const resetAll = () => { setCrop('rice'); setSel(null); setGot(START); setSeen({}); setRain(0); setLog([]); setNear(false); T.reset() }
  const pick = (p: PlotKey) => { if (raining) return; setSel(p); setNear(true) }
  const plant = () => { if (!sel || raining) return; setGot(g => ({ ...g, [sel]: crop })); if (sel === 'steep') setRain(0); add(`${crop}@${sel}`) }
  const measure = () => { if (!sel) return; setSeen(s => ({ ...s, [sel]: true })); add(`m@${sel}`) }
  const storm = () => { if (sel !== 'steep' || !got.steep) return; setRain(r => r + 1) }
  useEffect(() => { if (rained && got.steep) add(`s@${got.steep}`) }, [rained])   // eslint-disable-line react-hooks/exhaustive-deps
  const has = (k: string) => log.includes(k)
  useEffect(() => {
    T.check(id => id === 'plain' ? has('rice@plain') && has('m@plain') : id === 'steep' ? has('rice@steep') && has('m@steep') : id === 'storm' ? (has('s@rice') || has('s@tea')) && has('s@wood') : id === 'tea' ? has('tea@hill') && has('tea@plain') : id === 'best' ? has('tea@plain') && has('s@wood') && PLOT_KEYS.every(p => got[p] === BEST[p]) : false)
    if (T.finale) setNear(false)
  }, [log, got])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (T.finale) setNear(false) }, [T.finale])
  useEffect(() => { const on = (e: KeyboardEvent) => { const i = +e.key; if (i >= 1 && i <= 4) pick(PLOT_KEYS[i - 1]); if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') { e.preventDefault(); plant() } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  // 下一步：要哪种作物、哪块地、按哪个按钮
  const task = T.current?.id
  type Act = 'plant' | 'measure' | 'storm'
  let want: CropKey | null = null, spot: PlotKey | null = null, act: Act | null = null, hint = ''
  const go = (c: CropKey | null, p: PlotKey, a: Act, h: string, hp: string) => { if (c && crop !== c) { want = c; hint = `选${CROPS[c]}` } else if (sel !== p) { spot = p; hint = hp } else { act = a; hint = h } }
  if (raining) hint = muddy ? '暴雨下来了，看坡面和江水…' : '暴雨下来了，树把土抓住了…'
  else if (!task) hint = '因地制宜：地形、气候、土壤、水源，决定适合种什么。'
  else if (task === 'plain') { if (!has('rice@plain')) go('rice', 'plain', 'plant', '把水稻种下去', '先选河口的平原') ; else go(null, 'plain', 'measure', '长得很好。量一量这块地的条件', '回到河口平原') }
  else if (task === 'steep') { if (!has('rice@steep')) go('rice', 'steep', 'plant', '把水稻种到陡坡上', '换到山上的陡坡'); else go(null, 'steep', 'measure', '苗稀稀拉拉。量一量这块地的条件', '回到山地陡坡') }
  else if (task === 'storm') { if (!has('s@rice') && !has('s@tea')) { if (got.steep === 'wood') go('rice', 'steep', 'plant', '把水稻种到陡坡上', '换到山上的陡坡'); else go(null, 'steep', 'storm', '坡度 30 度。下一场暴雨看看', '回到山地陡坡') } else if (got.steep !== 'wood') go('wood', 'steep', 'plant', '满江黄泥。把陡坡换成林木', '回到山地陡坡'); else go(null, 'steep', 'storm', '再下一场同样的暴雨', '回到山地陡坡') }
  else if (task === 'tea') { if (!has('tea@hill')) go('tea', 'hill', 'plant', '把茶树种到缓坡上', '去丘陵的缓坡'); else go('tea', 'plain', 'plant', '再把茶树种到平原上', '再去河口平原试试') }
  else { const p = PLOT_KEYS.find(k => got[k] !== BEST[k]); if (!p) hint = '四块地都配好了。'; else go(BEST[p], p, 'plant', `把${CROPS[BEST[p]]}种下去`, `还有一块地没配好：${PLOTS[p].name}`) }

  const at: SpotKey = near && sel ? sel : 'l1'
  const fitOf = sel && got[sel] ? fit(got[sel]!, sel) : null, P = sel ? PLOTS[sel] : null
  const ico = { good: '适宜', ok: '能长，可惜', bad: '不适宜' }
  const labels: Label[] = PLOT_KEYS.filter(k => !near || k === sel).map((k): Label => {
    const A = PLOT_AT[k], z = A.z - (near ? A.hd + 0.1 : 0), fl = got[k] ? fit(got[k]!, k) : null
    return { id: `p${k}`, at: [A.x, ground(A.x, z) + (near ? 0.5 : 1.1), z], ax: 0.5, className: cn('scene-tag -translate-y-full', near && fl?.level === 'good' && 'key'), children: near ? <><small>{PLOTS[k].name}</small>{got[k] && log.includes(`${got[k]}@${k}`) ? `${CROPS[got[k]!]}：${ico[fl!.level]}` : seen[k] ? `${PLOTS[k].alt} m · ${PLOTS[k].slope}°` : '空地'}</> : <><small>{PLOT_KEYS.indexOf(k) + 1}</small>{PLOTS[k].name}</> }
  })
  if (near && sel && seen[sel]) { const A = PLOT_AT[sel]; labels.push({ id: 'm', at: [A.x + A.hw * 0.2, ground(A.x, A.z + A.hd) - 0.05, A.z + A.hd + 0.1], ax: 0.5, className: 'scene-tag', children: <><small>海拔</small>{PLOTS[sel].alt} m<small className="ml-3">坡度</small>{PLOTS[sel].slope}°<small className="ml-3">年平均气温</small>约 {f(tempAt(PLOTS[sel].alt), 1)} ℃</> }) }

  return (
    <LabShell title="产业区位" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="这块地"
      stage={<Place at={at} labels={labels} mud={muddy ? 1 : 0}>
        {PLOT_KEYS.map(k => <CropField key={k} plot={k} crop={got[k] ?? null} sel={sel === k} onPick={() => pick(k)} />)}
        <Storm on={raining} mud={muddy} />
      </Place>}
      lesson={<LessonBlock no="1" title="这块地种什么" concept="因地制宜，看地形气候水和土" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>影响农业区位的自然因素有气候（热量、光照、降水）、地形、土壤和水源。不同的作物要求不一样：水稻喜温、要有充足的水，适合平坦、便于灌溉的地方；茶树喜欢排水良好的坡地和酸性土壤。</p>
          <p className="mt-3">海拔每升高 100 m，气温约下降 0.6 ℃。平原年平均气温 {T0TXT}，900 m 的山上就只有约 {f(tempAt(900), 1)} ℃。</p>
          <p className="mt-3">坡度超过 25° 的陡坡不宜开垦。平原适合发展种植业，山地适合发展林业和牧业，这叫因地制宜。沙盘的竖直方向放大了，山看起来比实际陡。</p>
        </>} />}
      finale={T.finale && <Finale t="农业要因地制宜">平原种粮，缓坡种茶和果树，陡坡留给森林。地形、气候、土壤、水源，是影响农业区位的自然因素。</Finale>}
      panel={<Glass className="px-4 py-4">
        <h2 className="text-[13px] text-white/60">四块地</h2>
        <div className="mt-2 grid grid-cols-2 gap-1.5">{PLOT_KEYS.map(k => <button key={k} onClick={() => pick(k)} disabled={raining} className={cn('flex h-[52px] flex-col items-start justify-center rounded-xl px-3 text-left disabled:opacity-50', sel === k ? 'bg-white text-[#10151a]' : spot === k ? 'bg-[#35c7b3] text-[#06231f]' : 'bg-white/10 hover:bg-white/18', spot === k && 'lab-pulse')}><span className="text-[14px] font-semibold">{PLOTS[k].name}</span><span className={cn('text-[12.5px]', sel === k ? 'text-black/55' : 'text-white/55')}>{got[k] ? CROPS[got[k]!] : '空地'}</span></button>)}</div>
        {P && sel ? <>
          <div className="mt-4"><Head title={P.name} right={seen[sel] ? '量过了' : '还没量'} /></div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">{([['海拔', `${P.alt}`, 'm'], ['坡度', `${P.slope}`, '°'], ['年均温', `约 ${f(tempAt(P.alt), 1)}`, '℃']] as const).map(([a, b, c]) => <div key={a} className="rounded-xl bg-white/8 px-2.5 py-2"><div className="text-[12px] text-white/55">{a}</div><div className="mt-0.5 text-[18px] leading-tight font-bold whitespace-nowrap tabular-nums">{seen[sel] ? b : '—'}<span className="ml-0.5 text-[12px] font-medium text-white/55">{c}</span></div></div>)}</div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-white/75">{seen[sel] ? `${P.soil}，${P.water}。全区年降水量都是 ${RAIN} mm。` : '按“量一量”，看海拔、坡度、气温和水土。'}</p>
          {fitOf && log.includes(`${got[sel]}@${sel}`) && <div className={cn('mt-3 rounded-xl px-3 py-2.5 text-[14px] leading-snug', fitOf.level === 'good' ? 'bg-[#35c7b3]/20' : fitOf.level === 'ok' ? 'bg-[#e3c24a]/20' : 'bg-[#ff6b6b]/20')}><b className="text-[16px]">{CROPS[got[sel]!]}：{ico[fitOf.level]}</b><p className="mt-1 text-white/85">{fitOf.why}</p></div>}
          {sel === 'steep' && got.steep && has(`s@${got.steep}`) && <div className="mt-2 flex items-center justify-between rounded-xl bg-white/[0.06] px-3 py-2 text-[14px]"><span>一场暴雨，水土流失</span><b className={cn('text-[18px]', erosion(got.steep, 'steep') === 2 ? 'text-[#ff8a7a]' : 'text-[#7fe3d4]')}>{EROSION[erosion(got.steep, 'steep')]}</b></div>}
        </> : <p className="mt-4 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[14px] leading-relaxed text-white/75">点沙盘上的一块地，或者点上面的名字，镜头就飞过去。</p>}
      </Glass>}
      actions={<>
        <LabButton primary={act === 'plant'} pulse={act === 'plant'} disabled={!sel || raining} onClick={plant}>种下去</LabButton>
        <LabButton primary={act === 'measure'} pulse={act === 'measure'} disabled={!sel || raining} onClick={measure}>量一量</LabButton>
        <LabButton primary={act === 'storm'} pulse={act === 'storm'} disabled={sel !== 'steep' || !got.steep || raining} onClick={storm}>来一场暴雨</LabButton>
      </>}
      extras={<Control label="种什么"><Lit><Segmented label="种什么" pulse={want !== null} want={want} disabled={raining} value={crop} onChange={v => setCrop(v as CropKey)} options={(Object.keys(CROPS) as CropKey[]).map(k => ({ value: k, label: CROPS[k] }))} /></Lit></Control>}
    />
  )
}
const T0TXT = `约 ${f(tempAt(0), 0)} ℃`
