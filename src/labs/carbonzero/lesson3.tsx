// 碳循环和碳中和 · 第 3 课 碳去了哪儿。镜头升到园区上空，四个“库”各一块标牌：大气、陆地生物和土壤、海洋、岩石里的化石燃料。
// 过一年：库和库之间流过成串的光点，宽窄按一年多少亿吨碳。工业化前来回一样多；现在多出一股从地下经烟囱进大气的橙色流。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { Flow, GAS } from './flow'
import { useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { CCS, MON, PIT, PLANT, depthY } from './layout'
import { ERA_NAME, GtC2ppm, PPM, afterYears, f, globalYear, ppm2GtC, type Era } from './physics'
import { Place } from './world'

const G = globalYear('now'), G0 = globalYear('pre')
const TASKS: Task[] = [
  { id: 'pre', text: '选“工业化前”，过一年，记录', note: `光合和呼吸分解一来一回各约 120 GtC，海洋和大气一来一回各约 80 GtC：大气里的碳不增不减（${PPM.pre} ppm）` },
  { id: 'now', text: '选“现在”，过一年，记录', note: `烧化石燃料 ${f(G.fossil, 1)}，毁林等土地利用 ${f(G.land, 1)}：合计排放 ${f(G.emit, 1)} GtC` },
  { id: 'sink', text: '看去向：海洋、陆地各吸了多少', note: `海洋净吸收 ${f(G.oceanSink, 1)}，陆地净吸收 ${f(G.landSink, 1)}，留在大气里 ${f(G.rise, 1)} GtC，浓度升高 ${f(G.ppmRise, 1)} ppm` },
  { id: 'share', text: '算比例：留在大气里的占多少', note: `${f(G.rise, 1)} ÷ ${f(G.emit, 1)} = ${f(G.airborne * 100)}%，不到一半` },
  { id: 'ten', text: '连过十年（假定各项都不变）', note: `${PPM.now} ppm 升到 ${f(afterYears('now', 10))} ppm` },
]

/** 几个库在场景里的位置 */
const AIR: V3 = [MON.x, 150, MON.z - 30], LAND: V3 = [-250, 30, -40], SEA_P: V3 = [330, 2, -60], FOSSIL: V3 = [110, depthY(1000), PIT.z0 + 1]
type FlowKey = 'photo' | 'resp' | 'oceanIn' | 'oceanOut' | 'fossil' | 'land'
const FLOWS: Record<FlowKey, { name: string; who: string; color: string }> = {
  photo: { name: '光合作用', who: '绿色植物（生产者）把二氧化碳固定成有机物', color: GAS.sink },
  resp: { name: '呼吸和分解', who: '动植物的呼吸作用、分解者分解遗体，放出二氧化碳', color: GAS.emit },
  oceanIn: { name: '海水吸收', who: '二氧化碳溶进海水，冷的海域吸得多', color: GAS.sink },
  oceanOut: { name: '海水放出', who: '暖的海域把溶解的二氧化碳放回大气', color: GAS.emit },
  fossil: { name: '烧化石燃料', who: '人类烧煤、石油、天然气：几亿年前埋下的碳回到大气', color: '#ff6a1a' },
  land: { name: '毁林等土地利用', who: '砍伐、焚烧森林，开垦土地', color: '#ff6a1a' },
}
const KEYS: FlowKey[] = ['photo', 'resp', 'oceanIn', 'oceanOut', 'fossil', 'land']
const fluxOf = (k: FlowKey, g: ReturnType<typeof globalYear>) => ({ photo: g.photo, resp: g.resp, oceanIn: g.oceanIn, oceanOut: g.oceanOut, fossil: g.fossil, land: g.land })[k]

/** 一颗被标记的碳原子走过的路：煤 → 烟囱口 → 叶片 → 落叶 → 大气 → 海水 */
const TRACE: { p: V3; name: string }[] = [
  { p: FOSSIL, name: '煤里的碳' }, { p: [PLANT.stack.x, 0, PLANT.stack.z], name: '燃烧' }, { p: [PLANT.stack.x, PLANT.stack.h + 4, PLANT.stack.z], name: '烟囱口的二氧化碳' },
  { p: [-232, 16, -30], name: '被叶片吸收，变成糖' }, { p: [-232, 0.5, -20], name: '落叶' }, { p: [-200, 60, -30], name: '分解者分解，又成二氧化碳' }, { p: [300, -0.5, -40], name: '溶进海水' },
]

export default function Lesson3() {
  const T = useTasks('gewu:carbonzero:3', TASKS)
  const [era, setEra] = useState<Era>('pre')
  const [ran, setRan] = useState<Era[]>([])
  const [rec, setRec] = useState<Era[]>([])
  const [ten, setTen] = useState(false)
  const [sel, setSel] = useState<FlowKey | null>(null)
  const year = useRun(6, () => setRan(r => (r.includes(era) ? r : [...r, era])))
  const decade = useRun(4.5, () => { setTen(true); T.check(id => id === 'ten') })
  const resetAll = () => { setEra('pre'); setRan([]); setRec([]); setTen(false); setSel(null); year.snap(0); decade.snap(0); T.reset() }
  const busy = year.busy || decade.busy
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; setSel(s => KEYS[(KEYS.indexOf(s ?? 'land') + (e.key === 'ArrowRight' ? 1 : KEYS.length - 1)) % KEYS.length]) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const record = () => { const n = [...rec, era]; setRec(n); T.check(id => (id === 'pre' ? n.includes('pre') : id === 'ten' ? false : n.includes('now'))) }

  const task = T.current?.id
  const wantEra: Era = task === 'pre' ? 'pre' : 'now'
  const next: 'seg' | 'year' | 'rec' | 'ten' | null = !task || busy ? null : era !== wantEra ? 'seg' : task === 'ten' ? 'ten' : !ran.includes(era) ? 'year' : !rec.includes(era) ? 'rec' : null
  const hint = !task ? '排出去的碳，不到一半留在大气里。'
    : year.busy ? '过一年：碳在大气、陆地、海洋之间流动…'
    : decade.busy ? '连过十年…'
    : next === 'seg' ? `把年代换成“${ERA_NAME[wantEra]}”`
    : next === 'year' ? (era === 'pre' ? '工业化前：让全球过一年' : '现在：让全球过一年')
    : next === 'rec' ? '一年过完了，记录各条途径的量'
    : '假定各项都不变，连过十年'

  const g = globalYear(era), done = ran.includes(era), flowing = year.busy || done
  const ppm = ten ? afterYears('now', 10) : decade.busy ? PPM.now + G.ppmRise * 10 * decade.k : PPM[era] + (done ? g.ppmRise : year.busy ? g.ppmRise * year.k : 0)
  const paths = useMemo<Record<FlowKey, V3[]>>(() => ({
    photo: [AIR, [-120, 90, -10], [-200, 50, -30], LAND],
    resp: [LAND, [-210, 60, -60], [-110, 110, -40], AIR],
    oceanIn: [AIR, [150, 100, -10], [260, 40, -40], SEA_P],
    oceanOut: [SEA_P, [280, 50, -80], [170, 120, -50], AIR],
    fossil: [FOSSIL, [CCS.well.x, 0, PIT.z0 - 1], [PLANT.stack.x, 0, PLANT.stack.z], [PLANT.stack.x, PLANT.stack.h, PLANT.stack.z], [10, 110, -10], AIR],
    land: [[-420, 40, -120], [-260, 90, -60], AIR],
  }), [])
  const trace = useMemo(() => { const pts = TRACE.map(t => new THREE.Vector3(...t.p)); return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2) }, [])
  const tk = era === 'now' && year.busy ? year.k : -1, tp = tk >= 0 ? trace.getPointAt(Math.min(1, tk)) : null, ti = tk >= 0 ? Math.min(TRACE.length - 1, Math.floor(tk * (TRACE.length - 0.01))) : 0
  const on = (k: FlowKey) => flowing && fluxOf(k, g) > 0 ? 1 : 0
  const labels: Label[] = [
    { id: 'air', at: [AIR[0], AIR[1] + 12, AIR[2]], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>大气</small>约 {f(ppm2GtC(ppm))} GtC · {f(ppm)} ppm</> },
    { id: 'land', at: [LAND[0], LAND[1] + 20, LAND[2]], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>陆地生物和土壤</small>储量很大</> },
    { id: 'sea', at: [SEA_P[0], SEA_P[1] + 22, SEA_P[2]], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>海洋</small>储量最大</> },
    { id: 'fos', at: [FOSSIL[0] - 30, FOSSIL[1], FOSSIL[2]], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>岩石里的化石燃料</small>几亿年前的生物遗体变成的煤、石油、天然气</> },
    ...(sel ? [{ id: 'sel', at: paths[sel][Math.floor(paths[sel].length / 2)], ax: 0.5, className: 'scene-tag key', children: <><small>{FLOWS[sel].name}</small>{fluxOf(sel, g) ? `约 ${f(fluxOf(sel, g), 1)} GtC/年` : '工业化前没有'}</> }] : []),
    ...(tp ? [{ id: 'tr', at: [tp.x, tp.y + 6, tp.z] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>一颗碳原子</small>{TRACE[ti].name}</> }] : []),
  ]
  const w = (k: FlowKey) => fluxOf(k, g)
  const bars = [{ n: '排放', v: G.emit, c: '#ff8a3d' }, { n: '留在大气', v: G.rise, c: '#e9e7e2' }, { n: '进了海洋', v: G.oceanSink, c: '#3fd8d0' }, { n: '进了陆地', v: G.landSink, c: '#7fd36a' }]
  const showBars = rec.includes('now')
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="全球的碳"
      stage={<Place at="l3" labels={labels} smoke={0.5}>
        {KEYS.map(k => <Flow key={k} paths={[paths[k]]} density={0.05 + w(k) / 900} speed={60} size={1.5 + Math.sqrt(w(k)) * 0.35} jitter={2 + Math.sqrt(w(k)) * 1.6} color={() => FLOWS[k].color} on={on(k)} max={900} />)}
        {tp && <mesh position={tp}><sphereGeometry args={[4.5, 20, 14]} /><meshBasicMaterial color="#fff6c0" toneMapped={false} /></mesh>}
      </Place>}
      lesson={<LessonBlock no="3" title="碳去了哪儿" concept="排出去的碳，不到一半留在大气里" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>生物：碳在生物群落和非生物环境之间主要以二氧化碳的形式循环。生产者的光合作用把它固定下来，生产者、消费者的呼吸作用和分解者的分解作用把它放回去。</p>
          <p className="mt-3">地理：碳在大气圈、水圈、生物圈、岩石圈之间流动；煤、石油、天然气是很久以前埋进岩石圈的碳。化学：燃烧把碳变成二氧化碳，二氧化碳能溶于水。</p>
          <p className="mt-3">图上的数是近十年平均的量级（GtC，1 GtC 是十亿吨碳），陆地吸收的数取了整，使这本账正好做平。大气里每 1 ppm 二氧化碳约合 2.13 GtC。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">排出去的碳，不到一半留在大气里</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">光合和呼吸、海水的吸收和放出，本来一来一回是平的。现在人类每年多排约 {f(G.emit, 1)} GtC（1 GtC 是十亿吨碳），海洋和陆地吸掉一半多，剩下约 {f(G.rise, 1)} GtC 留在大气里，二氧化碳浓度每年升高约 {f(G.ppmRise, 1)} ppm。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">大气二氧化碳浓度 · {ERA_NAME[era]}</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{f(ppm, ten || decade.busy ? 0 : 1)}<span className="ml-1 text-[15px] font-medium text-white/55">ppm</span></div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ParamTile symbol="E" value={f(g.emit, 1)} unit="GtC/年 排放" />
          <ParamTile symbol="ΔC" value={done ? f(g.rise, 1) : '—'} unit="GtC 大气净增" />
          <ParamTile symbol="Δc" value={done ? `+${f(GtC2ppm(g.rise), 1)}` : '—'} unit="ppm/年" />
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">一年里的各条途径（约，GtC/年）· 点一行看是谁干的</h2>
        <div className="mt-2 flex flex-col gap-1">
          {KEYS.map(k => <button key={k} onClick={() => setSel(k)} className={cn('flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px]', sel === k ? 'bg-[#35c7b3]/25' : 'bg-white/[0.04] hover:bg-white/10')}>
            <span><span className="mr-2 inline-block size-2.5 rounded-full" style={{ background: FLOWS[k].color }} />{FLOWS[k].name}</span>
            <span className="tabular-nums">{done || year.busy ? f(fluxOf(k, g), 1) : '—'}</span>
          </button>)}
        </div>
        {sel && <p className="hint-in mt-2 text-[13px] leading-relaxed text-white/75">{FLOWS[sel].who}。</p>}
        {showBars && <div className="hint-in mt-4">
          <h2 className="text-[12.5px] text-white/55">现在每年多排的碳去了哪儿（GtC）</h2>
          <div className="mt-2 flex h-28 items-end gap-2">{bars.map(b => <div key={b.n} className="flex flex-1 flex-col items-center gap-1"><span className="text-[13px] font-semibold tabular-nums">{f(b.v, 1)}</span><div className="w-full rounded-t-md" style={{ height: `${b.v / G.emit * 80}px`, background: b.c }} /><span className="text-[12px] text-white/60">{b.n}</span></div>)}</div>
          <p className="mt-2 text-[13px] text-white/70">留在大气里的占 {f(G.airborne * 100)}%（{f(G.rise, 1)} ÷ {f(G.emit, 1)}）</p>
        </div>}
        {era === 'pre' && done && <p className="mt-3 text-[13px] text-white/70">工业化前：光合 {f(G0.photo)} 和呼吸分解 {f(G0.resp)} 一样多，海水吸收和放出也一样多，浓度停在 {PPM.pre} ppm。</p>}
      </Panel>}
      actions={<>
        <LabButton primary={next === 'year'} pulse={next === 'year'} disabled={busy || ran.includes(era) || ten} onClick={() => year.run()}>过一年</LabButton>
        <LabButton pulse={next === 'rec'} disabled={busy || !ran.includes(era) || rec.includes(era)} onClick={record}>记录</LabButton>
        <LabButton pulse={next === 'ten'} disabled={busy || era !== 'now' || !rec.includes('now') || ten} onClick={() => decade.run()}>连过十年</LabButton>
      </>}
      extras={
        <Control label="年代">
          <Segmented label="年代" pulse={next === 'seg'} want={next === 'seg' ? wantEra : null} disabled={busy} value={era} onChange={v => setEra(v as Era)} options={(['pre', 'now'] as Era[]).map(k => ({ value: k, label: ERA_NAME[k] }))} />
        </Control>
      }
    />
  )
}
