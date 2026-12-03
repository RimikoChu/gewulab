// 原子核和核能 · 第 7 课 聚变：温度不够时氘核和氚核被弹开；加热以后撞到一起，合成氦核、放出中子；和裂变比；看太阳每秒亏损多少质量。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { E_KG_DT, E_KG_U, FUSION, PER_FISSION, PER_FUSION, P_SUN, U_MEV, massLossRate } from './physics'
import Scene7, { LENS7, SUN_AT, SUN_R, TOK } from './scene7'
import { Arrow, Fin, H, Line, N, Plus, sci, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const LOSS = massLossRate(P_SUN), RATIO = Math.round(PER_FUSION / PER_FISSION)
const TASKS: Task[] = [
  { id: 'cold', text: '温度不够时，让氘核和氚核对撞', note: '都带正电，越近斥力越大，没碰上就弹开了' },
  { id: 'hot', text: '加热以后再撞，算放出的能量', note: `合成氦核，放出 ${FUSION.E.toFixed(1)} MeV` },
  { id: 'cmp', text: '和裂变比：每个核子、每千克燃料', note: `都约是裂变的 ${RATIO} 倍` },
  { id: 'sun', text: '看太阳：它每秒亏损多少质量', note: `约 ${Math.round(LOSS / 1e8) * 10} 万吨` },
]

function Bars({ rows, unit, d, big }: { rows: [string, number, string][]; unit: string; d: (v: number) => string; big: string }) {
  const m = Math.max(...rows.map(r => r[1]))
  return <div className="hint-in mt-2 rounded-xl bg-white/8 px-3 py-2.5"><p className="text-[13px] text-white/65">{big}</p>{rows.map(([k, v, c]) => <div key={k} className="mt-1.5 flex items-center gap-2 text-[13.5px]"><span className="w-8 flex-none text-white/75">{k}</span><span className="h-4 rounded-sm" style={{ width: `${v / m * 46}%`, background: c }} /><span className="font-semibold whitespace-nowrap tabular-nums">{d(v)}</span></div>)}<p className="mt-1 text-right text-[12px] text-white/50">{unit}</p></div>
}

export default function Lesson7() {
  const [hot, setHot] = useState(false), [run, setRun] = useState(0), n = useRef(0), [busy, setBusy] = useState(false), [res, setRes] = useState<'cold' | 'hot' | null>(null), [sun, setSun] = useState(false), [warming, setWarming] = useState(false)
  const T = useTasks('gewu:nuclear:7', TASKS)
  useEffect(() => { if (!warming) return; const t = setTimeout(() => setWarming(false), 2200); return () => clearTimeout(t) }, [warming])
  const hit = () => { if (busy || warming) return; setSun(false); setRes(null); setBusy(true); setRun(++n.current) }
  const done = () => { setBusy(false); setRes(hot ? 'hot' : 'cold'); T.check(id => hot ? id === 'hot' : id === 'cold') }
  const heat = () => { if (busy) return; setSun(false); setRes(null); setRun(0); setHot(h => !h); if (!hot) setWarming(true) }
  // 两组对比列出来、看一会儿，这一条就算完成
  const cmpOn = T.done.hot && (res === 'hot' || T.done.cmp)
  useEffect(() => { if (!cmpOn || T.done.cmp) return; const t = setTimeout(() => T.check(id => id === 'cmp'), 2600); return () => clearTimeout(t) }, [cmpOn, T.done.cmp])   // eslint-disable-line react-hooks/exhaustive-deps
  const look = () => setSun(s => !s)
  useEffect(() => { if (!sun) return; const t = setTimeout(() => T.check(id => id === 'sun'), 3400); return () => clearTimeout(t) }, [sun])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setHot(false); setRun(0); setBusy(false); setRes(null); setSun(false); setWarming(false); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'hit' | 'heat' | 'sun' | null } = (() => {
    if (sun) return { hint: T.done.sun ? '太阳靠聚变发光。按“回到展厅”接着看模型。' : '天窗外的太阳：它的光和热都来自聚变…', next: null }
    if (busy) return { hint: hot ? '两个核飞得很快，撞到一起…' : '两个核越靠近，斥力越大…', next: null }
    if (warming) return { hint: '等离子体在升温…', next: null }
    if (!task) return { hint: '可以停止加热，再看一遍被弹开的样子。', next: null }
    if (task.id === 'cold') return hot ? { hint: '先停止加热', next: 'heat' } : { hint: '现在温度不够高：让氘核和氚核对撞试试', next: 'hit' }
    if (task.id === 'hot') return hot ? { hint: '温度足够高了：再让两个核对撞一次', next: 'hit' } : { hint: '没碰上就弹开了：加热等离子体，让核跑得更快', next: 'heat' }
    if (task.id === 'cmp') return cmpOn ? { hint: '看右边两组横条：聚变和裂变，谁放出的多', next: null } : { hint: '再对撞一次，和裂变比一比', next: hot ? 'hit' : 'heat' }
    return { hint: '抬头看天窗外的太阳，它也在聚变', next: 'sun' }
  })()
  useSpace(() => { if (next === 'hit') hit(); else if (next === 'heat') heat(); else if (next === 'sun') look() })
  const [lx, ly, lz] = LENS7.at, idle = !busy && !res
  const labels: Label[] = sun ? [{ id: 'sun', at: at('l7', SUN_AT[0], SUN_AT[1] + SUN_R * 0.55, SUN_AT[2] + SUN_R * 0.6), ax: 0.5, className: 'scene-tag', children: '太阳' }, { id: 'sn', at: at('l7', SUN_AT[0] + 2.1, SUN_AT[1] - 1.9, SUN_AT[2] + 1), ax: 0.5, className: 'scene-name', children: '隔着滤光片看，画大了（示意）' }] : [
    { id: 'lens', at: at('l7', lx, ly + LENS7.r + 0.04, lz), ax: 0.5, className: 'scene-name -translate-y-full', children: '等离子体里的两个核（放大示意）' },
    { id: 'D', at: at('l7', lx - 0.46, ly - 0.22, lz), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: idle ? 1 : 0 }, children: '氘核' },
    { id: 'T', at: at('l7', lx + 0.46, ly - 0.22, lz), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: idle ? 1 : 0 }, children: '氚核' },
    { id: 'He', at: at('l7', lx - 0.12, ly - 0.27, lz), ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: res === 'hot' ? 1 : 0 }, children: '氦-4' },
    { id: 'n', at: at('l7', lx + 0.4, ly + 0.32, lz), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: res === 'hot' ? 1 : 0 }, children: '中子' },
    { id: 'off', at: at('l7', lx, ly - 0.3, lz), ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: res === 'cold' ? 1 : 0 }, children: '没碰上，弹开了' },
    { id: 'tmp', at: at('l7', TOK[0], TOK[1] + 1.22, TOK[2] + 0.4), ax: 0.5, className: 'scene-tag -translate-y-full', style: hot ? { background: '#ff9ad0', color: '#3a0a22' } : undefined, children: <><small style={hot ? { color: '#6a2a4a' } : undefined}>等离子体</small>{hot ? warming ? '升温中' : '温度足够高' : '温度不够'}</> },
    { id: 'c1', at: at('l7', TOK[0] - 1.55, TOK[1] + 0.55, TOK[2] + 0.4), ax: 1, name: true, className: 'scene-name', children: '线圈：用磁场约束等离子体' }, { id: 'c2', at: at('l7', TOK[0] - 0.75, TOK[1] - 0.6, TOK[2] + 1.0), ax: 0.5, name: true, className: 'scene-name', children: '真空室' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="聚变装置"
      stage={<Place spot={sun ? 'l7s' : 'l7'} labels={labels} light={{ key: 0.9, fill: 0.8, tint: { at: at('l7', TOK[0], TOK[1], TOK[2] + 0.3), color: hot ? '#ff6fb0' : '#6a5cff', power: hot ? 34 : 10, dist: 16 } }} bloom={0.55}><InRoom room="l7"><Scene7 hot={hot} run={run} sun={sun} onDone={done} /></InRoom></Place>}
      lesson={<LessonBlock no="7" title="聚变" concept="聚变：每个核子放出的能量比裂变多" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>两个轻核结合成质量较大的核，叫<b className="text-white">核聚变</b>。轻核的比结合能小，合成较大的核，比结合能变大，所以放出能量。</p>
          <p className="mt-3">要发生聚变，两个核得靠得非常近，核力才起作用。可它们都带正电，互相排斥。要有极高的温度，核才跑得够快、撞得到一起，所以聚变又叫<b className="text-white">热核反应</b>。</p>
          <p className="mt-3">这么高的温度没有容器装得下。环形装置用磁场把等离子体约束在真空室中间，不让它碰到壁。可控聚变还在研究中。</p>
          <p className="mt-3 text-[13.5px] text-white/65">太阳里发生的是氢核合成氦核的一系列反应，和这里的氘氚反应不是同一个反应式。</p>
        </>} />}
      finale={T.finale && <Fin top="聚变看完了" big={`按每个核子算，聚变放出的能量约是裂变的 ${RATIO} 倍`} again="再看看模型" onAgain={() => { T.setFinale(false); setSun(false) }}>一个氘核和一个氚核聚变成氦核，放出 {FUSION.E.toFixed(1)} MeV。两个核都带正电，要有极高的温度才能撞到一起。太阳靠聚变发光，每秒钟亏损约 {Math.round(LOSS / 1e8) * 10} 万吨质量。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          {sun ? <>
            <div className="text-center"><div className="font-formula text-[19px] italic text-white/65">Δm = ΔE / c²</div><div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{Math.round(LOSS / 1e8) * 10}<span className="ml-1 text-[15px] font-medium text-white/55">万吨 / 秒</span></div></div>
            <H>太阳每秒辐射的能量</H><Line>约 {sci(P_SUN)} J</Line><H>每秒亏损的质量</H><Line>{sci(P_SUN)} ÷ (3.00 × 10⁸)²<br />≈ <b className="text-[#7fe3d4]">{sci(LOSS)} kg</b></Line>
          </> : <>
            <h2 className="text-[12.5px] text-white/55">一次聚变</h2>
            <div className="mt-1.5 flex items-center justify-center rounded-xl bg-white/8 py-2.5 text-[21px]"><N n={{ z: 1, a: 2 }} s="H" /><Plus /><N n={{ z: 1, a: 3 }} s="H" /><Arrow />{T.done.hot || res === 'hot' ? <><N n={{ z: 2, a: 4 }} /><Plus /><N n={{ z: 0, a: 1 }} /></> : <b className="text-[#ffe9a8]">？</b>}</div>
            <div className="mt-2 grid grid-cols-2 gap-2"><ParamTile symbol="Δm" value={T.done.hot ? FUSION.dm.toFixed(6) : '—'} unit="u · 质量亏损" /><ParamTile symbol="ΔE" value={T.done.hot ? FUSION.E.toFixed(1) : '—'} unit="MeV · 放出" /></div>
            {T.done.hot && <Line className="mt-2">{FUSION.dm.toFixed(6)} × {U_MEV} = <b className="text-[#7fe3d4]">{FUSION.E.toFixed(1)} MeV</b></Line>}
            {cmpOn && <><H>和裂变比</H>
              <Bars big="平均每个核子放出的能量" unit="MeV" d={v => v.toFixed(2)} rows={[['聚变', PER_FUSION, '#ff8fc6'], ['裂变', PER_FISSION, '#7fb6d8']]} />
              <Bars big="每千克燃料放出的能量" unit="J" d={v => sci(v)} rows={[['聚变', E_KG_DT, '#ff8fc6'], ['裂变', E_KG_U, '#7fb6d8']]} /></>}
            {!T.done.hot && <p className="mt-3 text-[13.5px] leading-relaxed text-white/60">氘核有 1 个质子、1 个中子，氚核有 1 个质子、2 个中子。两个核都带正电。</p>}
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'hit'} pulse={next === 'hit'} onClick={hit} disabled={busy || warming}>让两个核对撞</LabButton>
        <LabButton primary={next === 'heat'} pulse={next === 'heat'} onClick={heat} disabled={busy || warming}>{hot ? '停止加热' : '加热等离子体'}</LabButton>
        <LabButton primary={next === 'sun'} pulse={next === 'sun'} onClick={look} disabled={busy || !T.done.cmp}>{sun ? '回到展厅' : '看太阳'}</LabButton>
      </>}
      extras={null}
    />
  )
}
