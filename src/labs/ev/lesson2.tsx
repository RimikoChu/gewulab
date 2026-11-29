// 电动汽车 · 第 2 课 电动势、内阻和容量：测试台上的一只电芯。开路、50 A、200 A 各记一组电压，在 U–I 图上连成直线求内阻；
// 再以 50 A 一直放到放完，读出容量和能量，并换算成迁移了多少摩尔锂离子。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useSettled, useSim } from './anim'
import { Chart } from './chart'
import { COL, ST, ZS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CELL, M_LI, coulombs, energyWh, fx, heatPower, hoursAt, molOf, slopeR, terminal } from './physics'
import { R2, Rig2 } from './scene2'
import { VOICE } from './voice'
import { Place } from './world'

type Sel = 'open' | '50' | '200'
const AMP: Record<Sel, number> = { open: 0, '50': 50, '200': 200 }
const U = (s: Sel) => terminal(CELL.E, CELL.r, AMP[s])
const mol = molOf(coulombs(CELL.Q))
const TASKS: Task[] = [
  { id: 'open', text: '不接负载，记下电芯两端的电压', note: `开路电压 ${fx(U('open'), 3)} V，就是电动势 E` },
  { id: '50', text: '以 50 A 放电，记一组', note: `${fx(U('50'), 3)} V：有电流时，内阻上要降掉一部分电压` },
  { id: '200', text: '以 200 A 放电，再记一组', note: `${fx(U('200'), 3)} V；由两组数据求出内阻 r = ${fx(slopeR([50, U('50')], [200, U('200')]) * 1000, 1)} mΩ` },
  { id: 'cap', text: '调回 50 A，一直放到放完', note: `放了 ${fx(hoursAt(CELL.Q, 50))} h：容量 ${CELL.Q} A·h，约 ${fx(energyWh(CELL.E, CELL.Q))} W·h` },
]
/** 画面加快：2 小时的放电画成 7 秒 */
const FAST = hoursAt(CELL.Q, 50) / 7

export default function Lesson2() {
  const [sel, setSel] = useState<Sel>('open')
  const [rows, setRows] = useState<Sel[]>([])
  const [drain, setDrain] = useState(false), dr = useRef(drain); dr.current = drain
  const T = useTasks('gewu:ev:2', TASKS)
  const sim = useSim(0, (dt, used) => { if (!dr.current) return used; const n = Math.min(CELL.Q, used + 50 * FAST * dt); if (n >= CELL.Q) setDrain(false); return n })
  const used = sim.value, empty = used >= CELL.Q
  const settled = useSettled(sel, 900)
  const I = empty ? 0 : AMP[sel], volt = terminal(CELL.E, CELL.r, I)
  const pick = (s: Sel) => { if (!drain) setSel(s) }
  const record = () => { if (!settled || rows.includes(sel) || empty) return; const next = [...rows, sel]; setRows(next); T.check(id => next.includes(id as Sel)) }
  const resetAll = () => { setSel('open'); setRows([]); setDrain(false); sim.set(0); T.reset() }
  useEffect(() => { if (empty) T.check(id => id === 'cap') }, [empty])   // eslint-disable-line react-hooks/exhaustive-deps

  const task = T.current
  type Next = 'seg' | 'rec' | 'drain' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Sel } = (() => {
    if (!task) return { hint: '路端电压 U = E − Ir；容量 Q = It。', next: null }
    if (task.id === 'cap') {
      if (drain) return { hint: `放电中，画面加快了：已放出 ${fx(used)} A·h`, next: null }
      return sel === '50' ? { hint: '一直放到放完，看能放多久', next: 'drain' } : { hint: '把放电电流调回 50 A', next: 'seg', want: '50' }
    }
    const s = task.id as Sel
    if (sel !== s) return { hint: s === 'open' ? '先把放电电流调到“断开”' : `把放电电流调到 ${AMP[s]} A`, next: 'seg', want: s }
    return settled ? { hint: s === 'open' ? '记下不接负载时的电压' : '记下这一组电流和电压', next: 'rec' } : { hint: '等读数稳住…', next: null }
  })()

  const both = rows.includes('50') && rows.includes('200')
  const X = ST.l2
  const labels: Label[] = [
    { id: 'n1', at: [X + R2.cell, R2.top + 0.22, ZS], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '方形电芯（夹在夹具里）' },
    { id: 'n2', at: [X + R2.box + 0.1, R2.top + 0.29, ZS], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '充放电测试仪' },
    { id: 'u', at: [X + R2.cell - 0.17, R2.top + 0.05, ZS + 0.12], ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <><small>U</small>{fx(volt, 3)} V</> },
    { id: 'p', at: [X + R2.cell, R2.top + 0.02, ZS + 0.16], ax: 0.5, className: 'scene-tag translate-y-2 transition-opacity', style: { opacity: I > 0 ? 1 : 0 }, children: <><small>内阻发热</small>{fx(heatPower(I, CELL.r), I < 100 ? 2 : 0)} W</> },
  ]
  return (
    <LabShell title="电动汽车" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="测试仪"
      stage={<Place at="l2" labels={labels}><Rig2 I={I} U={volt} left={CELL.Q - used} heat={heatPower(I, CELL.r) / 60} /></Place>}
      lesson={<LessonBlock no="2" title="电动势、内阻和容量" concept="电流越大，路端电压越低：U = E − Ir" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>不接负载时，电芯两端的电压等于它的<b className="text-white">电动势 E</b>。电动势由正负极材料决定，这只电芯是 {CELL.E} V。</p>
          <p className="mt-3">放电时电流也流过电芯内部，内阻 r 上要降掉 Ir：</p>
          <p className="mt-2 text-center font-formula text-[17px] italic">U = E − I r</p>
          <p className="mt-3">U–I 图是一条直线，纵轴上的截距是 E，斜率的大小是 r。内阻上的发热功率 P = I²r，电流大 4 倍，发热大 16 倍。</p>
          <p className="mt-3"><b className="text-white">容量</b> Q = It，单位 A·h；能量约等于 EQ，单位 W·h。{CELL.Q} A·h 就是 {fx(coulombs(CELL.Q) / 1e5, 1)}×10⁵ C，相当于 {fx(mol, 2)} mol 电子：放完电，有 {fx(mol, 2)} mol（约 {fx(mol * M_LI)} g）锂离子从负极搬到了正极。</p>
          <p className="mt-3 text-white/60">实际的电芯放电时电动势会随电量慢慢下降，这里按不变算。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四件事都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">U = E − Ir：电动势 {CELL.E} V，内阻 {CELL.r * 1000} mΩ，容量 {CELL.Q} A·h</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">50 A 时 {fx(U('50'), 3)} V，200 A 时 {fx(U('200'), 3)} V、发热 {fx(heatPower(200, CELL.r))} W。以 50 A 能放 {fx(hoursAt(CELL.Q, 50))} h，约 {fx(energyWh(CELL.E, CELL.Q))} W·h，合 {fx(mol, 2)} mol 锂离子。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">U = E − I r</div>
            <div className="mt-1 text-[46px] leading-none font-bold tracking-tight tabular-nums">{fx(volt, 3)}<span className="ml-1 text-[15px] font-medium text-white/55">V</span></div>
            <div className="mt-1.5 text-[13px] text-white/55">{empty ? '放完了，测试仪自动停止' : I ? `以 ${I} A 放电时的路端电压` : '不接负载：开路电压'}</div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">记下的数据：U–I 图</h2>
          <Chart xs={[0, 250]} ys={[3.3, 3.75]} xt={[0, 50, 100, 150, 200]} yt={[3.4, 3.5, 3.6, 3.7]} xl="I / A" yl="U / V"
            lines={both ? [{ pts: [[0, CELL.E], [250, terminal(CELL.E, CELL.r, 250)]], color: 'rgb(255 255 255 / 0.5)' }] : []}
            dots={rows.map(s => ({ x: AMP[s], y: U(s), color: COL.cur, label: fx(U(s), 3) }))} />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="r" value={both ? fx(slopeR([50, U('50')], [200, U('200')]) * 1000, 1) : '—'} unit="mΩ · 直线的斜率" />
            <ParamTile symbol="P热" value={fx(heatPower(I, CELL.r), I < 100 ? 2 : 0)} unit="W · I²r" />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">容量：Q = I t</h2>
          <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/10"><div className="bg-[#7dffb0]" style={{ width: `${(1 - used / CELL.Q) * 100}%` }} /></div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="t" value={fx(used / 50, 2)} unit="h · 以 50 A 放电" />
            <ParamTile symbol="Q" value={fx(used)} unit="A·h · 已放出" />
          </div>
          {empty && <p className="hint-in mt-3 text-[13px] leading-relaxed text-white/75">{CELL.Q} A·h × {CELL.E} V ≈ {fx(energyWh(CELL.E, CELL.Q))} W·h；{fx(coulombs(CELL.Q) / 1e5, 1)}×10⁵ C，合 {fx(mol, 2)} mol 锂离子。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={!settled || rows.includes(sel) || empty || drain}>记录数据</LabButton>
        <LabButton primary={next === 'drain'} pulse={next === 'drain'} onClick={() => setDrain(true)} disabled={sel !== '50' || drain || empty || !T.done['200']}>一直放到放完</LabButton>
      </>}
      extras={<Control label="放电电流"><Segmented label="放电电流" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={sel} onChange={s => pick(s as Sel)} disabled={drain} options={[{ value: 'open', label: '断开' }, { value: '50', label: '50 A' }, { value: '200', label: '200 A' }]} /></Control>}
    />
  )
}
