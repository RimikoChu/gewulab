// 电动汽车 · 第 1 课 锂离子在两极之间来回：电芯剖面模型。接上负载放电，看锂离子从石墨穿过隔膜到钴酸锂、电子走导线；
// 显示两极的电极反应；换成充电机，离子和电子都反过来；断开外电路，两样都停。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled } from './anim'
import { ST, ZS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { AH_PER_MOL, FARADAY, MODEL, fx } from './physics'
import { R1, Rig1, type Circuit } from './scene1'
import { VOICE } from './voice'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'dis', text: '外电路接上负载，看锂离子往哪边走', note: '放电：Li⁺ 从负极（石墨）穿过隔膜，嵌进正极（钴酸锂）' },
  { id: 'eq', text: '显示电极反应，看电子走哪条路', note: '电子从负极经导线到正极，不进电解液；电流方向与它相反' },
  { id: 'chg', text: '换成充电机，给电芯充电', note: '充电：Li⁺ 回到石墨层间，电子也反过来走' },
  { id: 'open', text: '充电途中断开外电路', note: '电子没有路可走，锂离子也停下：两条路要同时通' },
]
const LO = MODEL.ions - MODEL.full, HI = MODEL.ions - MODEL.empty   // 正极里最少、最多有几个 Li⁺

export default function Lesson1() {
  const [circuit, setCircuit] = useState<Circuit>('open')
  const [n, setN] = useState(LO)            // 正极里的 Li⁺ 个数
  const [eq, setEq] = useState(false)
  const [dir, setDir] = useState<1 | -1>(1) // 最近一次是放电（1）还是充电（−1）
  const base = useRef(LO)
  const T = useTasks('gewu:ev:1', TASKS)
  useEffect(() => {
    if (circuit === 'open') return
    const t = setInterval(() => setN(v => circuit === 'load' ? Math.min(HI, v + 1) : Math.max(LO, v - 1)), 420)
    return () => clearInterval(t)
  }, [circuit])
  const pick = (c: Circuit) => { setCircuit(c); base.current = n; if (c !== 'open') setDir(c === 'load' ? 1 : -1) }
  const flow = circuit === 'load' && n < HI ? 1 : circuit === 'charge' && n > LO ? -1 : 0
  const stopped = useSettled(circuit, 1300)
  const resetAll = () => { setCircuit('open'); setN(LO); setEq(false); setDir(1); base.current = LO; T.reset() }
  useEffect(() => {
    T.check(id => (id === 'dis' && circuit === 'load' && n >= HI) || (id === 'eq' && eq && !!T.done.dis)
      || (id === 'chg' && circuit === 'charge' && n <= (LO + HI) / 2 && !!T.done.eq) || (id === 'open' && circuit === 'open' && stopped && !!T.done.chg))
  }, [circuit, n, eq, stopped])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current
  type Next = 'seg' | 'eq' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Circuit } = (() => {
    if (!task) return { hint: '放电时锂离子去正极，充电时回负极；电子始终走导线。', next: null }
    if (task.id === 'dis') return circuit === 'load' ? { hint: '放电中：看发绿光的锂离子往哪边走…', next: null } : { hint: '把外电路接上负载，让电芯放电', next: 'seg', want: 'load' }
    if (task.id === 'eq') return { hint: '显示电极反应，看两极各发生什么反应', next: 'eq' }
    if (task.id === 'chg') return circuit === 'charge' ? { hint: '充电中：看锂离子往哪边回…', next: null } : { hint: '把外电路换成充电机，给电芯充电', next: 'seg', want: 'charge' }
    return circuit === 'open' ? { hint: '外电路断开了，看离子还走不走…', next: null } : { hint: '充电途中断开外电路', next: 'seg', want: 'open' }
  })()

  const X = ST.l1, moved = Math.abs(n - base.current), charging = dir < 0
  const eqTag = 'scene-tag -translate-y-full transition-opacity'
  const labels: Label[] = [
    { id: 'n1', at: [X + (R1.an[0] + R1.an[1]) / 2, R1.y0 - 0.06, ZS + 0.2], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '负极：石墨' },
    { id: 'n2', at: [X + (R1.ca[0] + R1.ca[1]) / 2, R1.y0 - 0.06, ZS + 0.2], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '正极：钴酸锂' },
    { id: 'n3', at: [X, R1.y0 - 0.06, ZS + 0.2], ax: 0.5, name: true, className: 'scene-name translate-y-8', children: '隔膜' },
    { id: 'n4', at: [X - 0.8, 1.2, ZS + 0.16], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '铜箔' },
    { id: 'n5', at: [X + 0.8, 1.2, ZS + 0.16], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '铝箔' },
    { id: 'n6', at: [X + 0.86, R1.top + 0.06, ZS + 0.4], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '真实的电芯' },
    { id: 'e', at: [X - 0.45 * dir, R1.wire - 0.05, ZS], ax: 0.5, className: 'scene-tag translate-y-2 transition-opacity', style: { opacity: flow ? 1 : 0 }, children: charging ? '← 电子 e⁻' : '电子 e⁻ →' },
    { id: 'i', at: [X + 0.42 * dir, R1.wire + 0.14, ZS], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: flow ? 1 : 0 }, children: charging ? '电流 I →' : '← 电流 I' },
    { id: 'qa', at: [X + (R1.an[0] + R1.an[1]) / 2, 1.6, ZS], ax: 0.5, className: eqTag, style: { opacity: eq ? 1 : 0 }, children: charging ? <><small>阴极 · 还原</small>xLi⁺ + C₆ + xe⁻ = LiₓC₆</> : <><small>负极 · 氧化</small>LiₓC₆ − xe⁻ = xLi⁺ + C₆</> },
    { id: 'qc', at: [X + (R1.ca[0] + R1.ca[1]) / 2, 1.6, ZS], ax: 0.5, className: eqTag, style: { opacity: eq ? 1 : 0 }, children: charging ? <><small>阳极 · 氧化</small>LiCoO₂ − xe⁻ = Li₁₋ₓCoO₂ + xLi⁺</> : <><small>正极 · 还原</small>Li₁₋ₓCoO₂ + xLi⁺ + xe⁻ = LiCoO₂</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="电极反应"
      stage={<Place at="l1" labels={labels}><Rig1 circuit={circuit} inCathode={n} flow={flow} /></Place>}
      lesson={<LessonBlock no="1" title="锂离子在两极之间来回" concept="放电时锂离子去正极，充电时回负极" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>锂离子电池的负极是嵌着锂的石墨，正极是钴酸锂这类含锂的化合物，两极之间隔着一层只让离子通过的隔膜，泡在含锂盐的有机电解液里。</p>
          <p className="mt-3"><b className="text-white">放电</b>（原电池）：负极 LiₓC₆ − xe⁻ = xLi⁺ + C₆，发生氧化反应；正极 Li₁₋ₓCoO₂ + xLi⁺ + xe⁻ = LiCoO₂，发生还原反应。</p>
          <p className="mt-3"><b className="text-white">充电</b>（电解池）：外电源把电子送回石墨，两个反应都反过来。充电时石墨接电源负极，是阴极。</p>
          <p className="mt-3">电子只走导线，Li⁺ 只走电解液。每迁移一个 Li⁺，导线里就通过一个电子；1 mol 电子的电荷量约 {fx(FARADAY)} C，合 {fx(AH_PER_MOL, 1)} A·h。电流的方向规定为正电荷定向移动的方向，与电子相反。</p>
          <p className="mt-3 text-white/60">模型只画了 {MODEL.ions} 个锂离子。实际的车用电芯多用三元材料或磷酸铁锂做正极，原理相同。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">放电时锂离子去正极，充电时回负极；电子始终走导线</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">放电是原电池：负极失电子，Li⁺ 穿过隔膜到正极。充电是电解池：两个电极反应都反过来。外电路一断，离子也停。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{circuit === 'open' ? '外电路断开' : circuit === 'load' ? '正在放电 · 原电池' : '正在充电 · 电解池'}</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{moved}<span className="ml-1 text-[15px] font-medium text-white/55">个 Li⁺</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">这一次已经迁移；导线里也通过了 {moved} 个电子</div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">锂离子在哪（模型里共 {MODEL.ions} 个）</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="负极" value={String(MODEL.ions - n)} unit="个 · 石墨层间" />
            <ParamTile symbol="正极" value={String(n)} unit="个 · 钴酸锂里" />
          </div>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/10"><div className="bg-[#7dffb0] transition-all duration-500" style={{ width: `${(MODEL.ions - n) / MODEL.ions * 100}%` }} /></div>
          <p className="mt-1.5 text-[12.5px] text-white/55">绿条越长，负极里的锂越多，电芯的电量越足</p>
          <h2 className="mt-4 text-[12.5px] text-white/55">电荷量和物质的量</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="1 mol e⁻" value={fx(FARADAY)} unit="C" />
            <ParamTile symbol="合" value={fx(AH_PER_MOL, 1)} unit="A·h" />
          </div>
          <p className="mt-3 text-center font-formula text-[14.5px] text-white/80">LiₓC₆ + Li₁₋ₓCoO₂ <span className="not-italic">⇌</span> C₆ + LiCoO₂</p>
          <p className="mt-1 text-center text-[12.5px] text-white/55">向右是放电，向左是充电</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'eq'} pulse={next === 'eq'} onClick={() => setEq(e => !e)}>{eq ? '收起电极反应' : '显示电极反应'}</LabButton>
      </>}
      extras={<Control label="外电路"><Segmented label="外电路" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={circuit} onChange={c => pick(c as Circuit)} options={[{ value: 'open', label: '断开' }, { value: 'load', label: '接负载' }, { value: 'charge', label: '接充电机' }]} /></Control>}
    />
  )
}
