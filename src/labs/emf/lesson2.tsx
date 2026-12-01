// 闭合电路 · 第 2 课 闭合电路的欧姆定律：旧电池接负载台，依次接入 23.5 Ω、11.5 Ω、5.5 Ω，读电流和路端电压，算内电压；
// 再换成 5.75 Ω，先猜电流是不是 2.00 A，再量。墙上的电势升降图画出电池里升高 E、内阻上降 Ir、负载上降 IR。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { useSettled } from './anim'
import { BAT } from './gear'
import { BENCH, BZ, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { OLD, R2, fx, row2, type R2Key } from './physics'
import { P2, Rig2, SEG_NAMES } from './scene2'
import { VOICE } from './voice'
import { Place } from './world'

const ORDER: R2Key[] = ['23.5', '11.5', '5.5', '5.75']
const ROW = Object.fromEntries(ORDER.map(k => [k, row2(+k)])) as Record<R2Key, ReturnType<typeof row2>>
const TASKS: Task[] = [
  { id: 'r1', text: '接入 23.5 Ω：记下电流和路端电压', note: `${fx(ROW['23.5'].I, 2)} A、${fx(ROW['23.5'].U, 2)} V；内电压 ${fx(ROW['23.5'].Ui, 2)} V` },
  { id: 'r2', text: '换 11.5 Ω、5.5 Ω，各记一次；算出每次的内电压', note: '电阻越小，电流越大，内电压越大，路端电压越低' },
  { id: 'sum', text: '把每次的外电压和内电压加起来：是多少', note: `三次都是 ${fx(OLD.E, 2)} V，等于电动势` },
  { id: 'half', text: '11.5 Ω 时电流是 1.00 A。换成它的一半 5.75 Ω，电流是 2.00 A 吗？量一量', note: `只有 ${fx(ROW['5.75'].I, 2)} A：内阻没有变，总电阻没有减半` },
]

export default function Lesson2() {
  const [R, setR] = useState<R2Key>('23.5')
  const [on, setOn] = useState(false)
  const [rows, setRows] = useState<R2Key[]>([])
  const [hl, setHl] = useState(-1)
  const T = useTasks('gewu:emf:2', TASKS)
  const settled = useSettled(`${R}${on}`, 900)
  const row = ROW[R], dup = rows.includes(R), canRec = on && settled && !dup
  // 记一次，墙上的图依次高亮三段：电池升高、内阻降落、负载降落
  useEffect(() => { if (hl < 0) return; const t = setTimeout(() => setHl(h => (h >= 0 && h < 2 ? h + 1 : -1)), 900); return () => clearTimeout(t) }, [hl])
  const record = () => {
    if (!canRec) return
    const n = [...rows, R]; setRows(n); setHl(0)
    T.check(id => (id === 'r1' && n.includes('23.5')) || (id === 'r2' && n.includes('11.5') && n.includes('5.5')) || (id === 'sum' && n.includes('23.5') && n.includes('11.5') && n.includes('5.5')) || (id === 'half' && n.includes('5.75')))
  }
  const resetAll = () => { setR('23.5'); setOn(false); setRows([]); setHl(-1); T.reset() }

  const task = T.current
  const target = ORDER.find(k => !rows.includes(k))
  type Next = 'seg' | 'on' | 'rec' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task || !target) return { hint: '电流 I = E/(R + r)；外电压加内电压等于电动势。', next: null }
    if (R !== target) return target === '5.75' ? { hint: '先猜一猜：电阻减半，电流会变成 2.00 A 吗？换成 5.75 Ω', next: 'seg' } : { hint: `换成 ${target} Ω 的负载电阻`, next: 'seg' }
    if (!on) return { hint: '闭合开关，让电流流起来', next: 'on' }
    if (!settled) return { hint: '读数在跳…', next: null }
    return { hint: target === '5.75' ? `电流表停在 ${fx(ROW['5.75'].I, 2)} A，不是 2.00 A。记下来` : '读数稳住了，记下电流和电压', next: 'rec' }
  })()

  const X = ST.l2, Y = BENCH.top
  const labels: Label[] = [
    { id: 'i', at: [X + P2.meters[0] - 0.13, Y + 0.06, BZ + P2.meters[2] + 0.14], ax: 1, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: on && settled ? 1 : 0 }, children: <><small>I</small>{fx(row.I, 2)} A</> },
    { id: 'u', at: [X + P2.meters[0] - 0.13, Y + 0.18, BZ + P2.meters[2] + 0.14], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: on && settled ? 1 : 0 }, children: <><small>U外</small>{fx(row.U, 2)} V</> },
    { id: 'n1', at: [X + P2.bat[0], Y + BAT.h + 0.06, BZ + P2.bat[2]], ax: 0.3, name: true, className: 'scene-name -translate-y-full', children: '旧电池（里面画出内阻 r）' },
    { id: 'n2', at: [X + P2.plate[0], Y + 0.0, BZ + P2.plate[2] + 0.13], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '负载电阻' },
    { id: 'n3', at: [X + P2.knife[0], Y, BZ + P2.knife[2] + 0.04], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '开关' },
  ]
  const Row = ({ k }: { k: R2Key }) => { const r = ROW[k], has = rows.includes(k); return <tr className={cn('tabular-nums', k === R && 'text-[#ffe9a8]')}>
    <td className="py-0.5">{k}</td><td>{has ? fx(r.I, 2) : '—'}</td><td>{has ? fx(r.U, 2) : '—'}</td><td>{has ? fx(r.Ui, 2) : '—'}</td><td>{has ? fx(r.sum, 2) : '—'}</td></tr> }
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="2" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['2'], VOICE)} actionsLabel="开关和记录"
      stage={<Place at="l2" labels={labels}><Rig2 R={+R} on={on} I={row.I} Ui={row.Ui} U={row.U} E={OLD.E} hl={hl} onPick={k => setHl(k)} /></Place>}
      lesson={<LessonBlock no="2" title="闭合电路的欧姆定律" concept="电动势 = 外电压 + 内电压" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>闭合电路由外电路和内电路组成。电源内部的电路叫内电路，它也有电阻，叫内阻 r。电流流过内阻，也有电势降落，叫内电压 U内 = Ir。</p>
          <p className="mt-3">沿闭合回路走一圈：在电源内部电势升高 E，在内阻上降低 Ir，在外电阻上降低 IR，回到出发点。所以 E = U外 + U内 = IR + Ir，电流 I = E/(R + r)。这就是闭合电路的欧姆定律。</p>
          <p className="mt-3">点墙上图里的某一段，可以看它对应回路上的哪一部分。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四组都量完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">电流 I = E/(R + r)；电动势 = 外电压 + 内电压</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">电动势 {fx(OLD.E, 1)} V 分成两份：外电路上的路端电压和电池内阻上的内电压，三次相加都是 {fx(OLD.E, 1)} V。外电阻减半，电流不到原来的两倍，因为内阻没有变。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[17px] italic text-white/70">I = E / (R + r)</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{on && settled ? fx(row.I, 2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">A</span></div>
            <div className="mt-1.5 text-[13.5px] text-white/60 tabular-nums">{fx(OLD.E, 1)} ÷ ({R} + {fx(OLD.r, 2)}) = {fx(row.I, 2)} A</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="E" value={fx(OLD.E, 1)} unit="V · 电动势" />
            <ParamTile symbol="r" value={fx(OLD.r, 2)} unit="Ω · 内阻" />
            <ParamTile symbol="R" value={R} unit="Ω · 外电阻" />
          </div>
          <table className="mt-4 w-full text-left text-[13.5px]">
            <thead className="text-[12px] text-white/50"><tr><th className="font-normal">R/Ω</th><th className="font-normal">I/A</th><th className="font-normal">U外/V</th><th className="font-normal">U内/V</th><th className="font-normal">相加/V</th></tr></thead>
            <tbody>{ORDER.map(k => <Row key={k} k={k} />)}</tbody>
          </table>
          {(R === '5.75' || rows.includes('5.75')) && <p className="mt-3 rounded-lg bg-white/6 px-3 py-2 text-[13.5px] text-white/75">猜：电阻减半，电流 <span className={cn(rows.includes('5.75') && 'line-through text-white/45')}>2.00 A</span>{rows.includes('5.75') && <> → 实测 <b className="text-white">{fx(ROW['5.75'].I, 2)} A</b></>}</p>}
          <p className="mt-3 text-[12.5px] text-white/55">{hl >= 0 ? `墙上的图：${SEG_NAMES[hl]}` : '点墙上图里的一段，看它是回路的哪一部分'}</p>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'on'} onClick={() => setOn(o => !o)}>{on ? '断开开关' : '闭合开关'}</LabButton>
        <LabButton primary pulse={next === 'rec'} onClick={record} disabled={!canRec}>记录</LabButton>
      </>}
      extras={<Control label="负载电阻"><Segmented label="负载电阻" pulse={next === 'seg'} want={next === 'seg' ? target ?? null : null} value={R} onChange={k => setR(k as R2Key)} options={ORDER.map(k => ({ value: k, label: `${k} Ω` }))} /></Control>}
    />
  )
}
