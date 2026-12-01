// 闭合电路 · 拓展课 三个小实验：一只坏电池拖累整组（充电柜）、电动机起步时车灯暗一下（举升架）、同样长的铜线细的发热多（线材架旁的小台）。
// 每个实验两种情况各做一次：接通、记录；记下第一种情况后，第二种情况自动摆好。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { useSettled } from './anim'
import { BIKE, BikeRig } from './bike'
import { BAT } from './gear'
import { CAB, LIFT, WIRE_T } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BAD, LAMP, NEW, PACK4, RHO_CU, WIRE_I, WIRE_L, X1_I, fx, lampWith, packWith, wireWith } from './physics'
import { RigBad, RigWire, TRAY } from './scenex'
import { VOICE } from './voice'
import { Cabinet, Place, WireTable } from './world'

type Exp = 'bad' | 'lamp' | 'wire'
const EXPS: Record<Exp, string> = { bad: '一只坏电池', lamp: '起步时灯暗', wire: '导线的粗细' }
const ORDER: Exp[] = ['bad', 'lamp', 'wire']
const PK = [packWith(false), packWith(true)], LP = [lampWith(false), lampWith(true)], WR = [wireWith(1), wireWith(4)]
const TASKS: Task[] = [
  { id: 'bad', text: '一只坏电池：四只好电池带 5 A 量总电压，再把一只换成坏电池量', note: `总电压从 ${fx(PK[0].U, 1)} V 掉到 ${fx(PK[1].U, 1)} V：坏的那只两端只剩 ${fx(PK[1].each[3], 1)} V` },
  { id: 'lamp', text: '起步时灯暗一下：只开车灯读一次，车灯开着让电动机起步再读一次', note: `灯两端从 ${fx(LP[0].U, 2)} V 掉到 ${fx(LP[1].U, 2)} V，功率从 ${fx(LP[0].P, 1)} W 掉到 ${fx(LP[1].P, 1)} W` },
  { id: 'wire', text: '导线的粗细：20 A 分别通过 1 mm² 和 4 mm² 的铜线', note: `细线发热 ${fx(WR[0].P, 1)} W，粗线只有 ${fx(WR[1].P, 1)} W：截面积大 4 倍，电阻小到四分之一` },
]
const CASE: Record<Exp, [string, string]> = { bad: ['四只好电池', '第四只换成坏电池'], lamp: ['只开车灯', '车灯开着，电动机起步'], wire: ['1 mm² 细线', '4 mm² 粗线'] }

export default function LessonX() {
  const [exp, setExp] = useState<Exp>('bad')
  const [cs, setCs] = useState<Record<Exp, 0 | 1>>({ bad: 0, lamp: 0, wire: 0 })
  const [on, setOn] = useState(false)
  const [rows, setRows] = useState<Record<Exp, number>>({ bad: 0, lamp: 0, wire: 0 })   // 每个实验记了几种情况
  const [moving, setMoving] = useState(false)
  const T = useTasks('gewu:emf:x', TASKS)
  const c = cs[exp], settled = useSettled(`${exp}${c}${on}${moving}`, 1000)
  useEffect(() => { if (!moving) return; const t = setTimeout(() => setMoving(false), 1400); return () => clearTimeout(t) }, [moving])
  const canRec = on && settled && !moving && rows[exp] === c
  const record = () => {
    if (!canRec) return
    const r = { ...rows, [exp]: c + 1 }; setRows(r)
    if (c === 0) { setOn(false); setCs({ ...cs, [exp]: 1 }); setMoving(true) }
    T.check(id => r[id as Exp] >= 2)
  }
  const pick = (e: Exp) => { setExp(e); setOn(false) }
  const resetAll = () => { setExp('bad'); setCs({ bad: 0, lamp: 0, wire: 0 }); setOn(false); setRows({ bad: 0, lamp: 0, wire: 0 }); setMoving(false); T.reset() }

  const task = T.current
  type Next = 'seg' | 'on' | 'rec' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Exp } = (() => {
    if (!task) return { hint: '内阻、并联的大电流、导线的电阻，都会让用电器分到的电压变少。', next: null }
    const e = task.id as Exp
    if (exp !== e) return { hint: `换到下一个小实验：${EXPS[e]}`, next: 'seg', want: e }
    if (moving) return { hint: e === 'bad' ? '正在把第四只换成坏电池…' : e === 'lamp' ? '准备让电动机起步…' : '正在换上粗线…', next: null }
    if (!on) return { hint: `${CASE[e][c]}：接通`, next: 'on' }
    if (!settled) return { hint: '读数在跳…', next: null }
    return { hint: `${CASE[e][c]}：记下读数`, next: 'rec' }
  })()

  const live = on && !moving
  const pk = PK[cs.bad], lp = LP[cs.lamp], wr = WR[cs.wire]
  const at = exp === 'bad' ? 'xbad' : exp === 'lamp' ? 'xlamp' : 'xwire'
  const labels: Label[] = exp === 'bad'
    ? [0, 1, 2, 3].map(i => ({ id: `b${i}`, at: [CAB.x + TRAY.xs[i], TRAY.y + BAT.h + 0.05, TRAY.z] as [number, number, number], ax: 0.5, className: cn('scene-tag -translate-y-full transition-opacity', cs.bad && i === 3 && 'key'), style: { opacity: live ? 1 : 0 }, children: <>{fx(pk.each[i], 1)} V</> }))
    : exp === 'lamp'
      ? [{ id: 'l', at: [LIFT.x + BIKE.front + 0.1, LIFT.deck + 0.95, LIFT.z + 0.1], ax: 1, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: live ? 1 : 0 }, children: <><small>车灯</small>{fx(lp.U, 2)} V · {fx(lp.P, 1)} W</> }]
      : [{ id: 'w', at: [WIRE_T.x + 0.4, WIRE_T.top + 0.03, WIRE_T.z + (cs.wire ? 0.12 : -0.12)], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: live ? 1 : 0 }, children: <><small>导线上</small>{fx(wr.U, 2)} V · {fx(wr.P, 1)} W</> }]
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={`拓展 · ${EXPS[exp]}`}
      stage={<Place at={at} labels={labels}>
        {exp === 'bad' && <><Cabinet open /><RigBad bad={cs.bad === 1} on={live} total={live ? fx(pk.U, 2) : fx(PACK4.E, 2)} /></>}
        {exp === 'lamp' && <BikeRig lamp={live ? lp.P / LP[0].P : 0} speed={live && cs.lamp ? 3 : 0} on={live} volts={live ? fx(lp.U, 2) : '0.00'} amps={live ? fx(lp.I, 1) : '0.0'} screen={[['车灯两端电压', '#9fb3bf'], [live ? `${fx(lp.U, 2)} V` : '— V', live ? '#7dffb0' : '#536059']]} />}
        {exp === 'wire' && <WireTable><group position={[-WIRE_T.x, 0, -WIRE_T.z]}><RigWire mm2={cs.wire ? 4 : 1} on={live} hot={live ? wr.P / WR[0].P * 0.5 : 0} /></group></WireTable>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="坏电池 · 灯暗 · 导线" concept="电源和导线都有电阻，电流大了就分走电压" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">一只坏电池</b>：串联电池组的电动势和内阻都是各只相加。四只好电池（各 {fx(NEW.E, 1)} V、{fx(NEW.r, 2)} Ω）带 {X1_I} A 时总电压 {fx(PK[0].U, 1)} V；把一只换成内阻 {fx(BAD.r, 2)} Ω 的坏电池，电动势没变，总内阻大了，总电压只剩 {fx(PK[1].U, 1)} V。所以一组电池里有一只坏了，要整组检查。</p>
          <p className="mt-3"><b className="text-white">起步时灯暗一下</b>：车灯（{LAMP} Ω）和电动机并联在电池组上。电动机刚起步还没转起来，相当于一只 0.60 Ω 的电阻，总电流一下子很大，内阻上分走的电压多，路端电压掉下来，车灯就暗了。</p>
          <p className="mt-3"><b className="text-white">导线的粗细</b>：导线的电阻 R = ρl/S，铜的电阻率约 {RHO_CU * 1e8} × 10⁻⁸ Ω·m。{WIRE_L} m 长、{WIRE_I} A 的电流，截面积大 4 倍，电阻、电压降、发热功率都只有四分之一。大电流的线要用粗线。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三个小实验都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">电源有内阻，导线也有电阻：电流越大，它们分走的电压越多</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">一只坏电池能把整组的电压拖下来；大电流的用电器一启动，并联的车灯就变暗；大电流的线要用粗线，否则自己发热。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">{EXPS[exp]} · {CASE[exp][c]}</h2>
          {exp === 'bad' && <>
            <div className="mt-2 grid grid-cols-2 gap-2"><ParamTile symbol="U总" value={live ? fx(pk.U, 2) : '—'} unit="V" /><ParamTile symbol="I" value={live ? fx(X1_I, 2) : '—'} unit="A" /></div>
            <div className="mt-2 grid grid-cols-4 gap-1.5">{pk.each.map((u, i) => <ParamTile key={i} symbol={`${i + 1} 号`} value={live ? fx(u, 1) : '—'} unit="V" />)}</div>
          </>}
          {exp === 'lamp' && <div className="mt-2 grid grid-cols-3 gap-2"><ParamTile symbol="I总" value={live ? fx(lp.I, 1) : '—'} unit="A" /><ParamTile symbol="U灯" value={live ? fx(lp.U, 2) : '—'} unit="V" /><ParamTile symbol="P灯" value={live ? fx(lp.P, 1) : '—'} unit="W" /></div>}
          {exp === 'wire' && <div className="mt-2 grid grid-cols-3 gap-2"><ParamTile symbol="R" value={live ? fx(wr.R, 4) : '—'} unit="Ω" /><ParamTile symbol="U" value={live ? fx(wr.U, 2) : '—'} unit="V" /><ParamTile symbol="P热" value={live ? fx(wr.P, 1) : '—'} unit="W" /></div>}
          <table className="mt-4 w-full text-left text-[12.5px] tabular-nums">
            <tbody>
              <tr className={rows.bad > 0 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">四只好电池</td><td>{rows.bad > 0 ? `${fx(PK[0].U, 1)} V` : '—'}</td></tr>
              <tr className={rows.bad > 1 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">换一只坏电池</td><td>{rows.bad > 1 ? `${fx(PK[1].U, 1)} V` : '—'}</td></tr>
              <tr className={rows.lamp > 0 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">只开车灯</td><td>{rows.lamp > 0 ? `${fx(LP[0].U, 2)} V · ${fx(LP[0].P, 1)} W` : '—'}</td></tr>
              <tr className={rows.lamp > 1 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">电动机起步</td><td>{rows.lamp > 1 ? `${fx(LP[1].U, 2)} V · ${fx(LP[1].P, 1)} W` : '—'}</td></tr>
              <tr className={rows.wire > 0 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">1 mm² 细线</td><td>{rows.wire > 0 ? `${fx(WR[0].U, 2)} V · ${fx(WR[0].P, 1)} W` : '—'}</td></tr>
              <tr className={rows.wire > 1 ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">4 mm² 粗线</td><td>{rows.wire > 1 ? `${fx(WR[1].U, 2)} V · ${fx(WR[1].P, 1)} W` : '—'}</td></tr>
            </tbody>
          </table>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'on'} onClick={() => setOn(o => !o)} disabled={moving}>{on ? '断开' : '接通'}</LabButton>
        <LabButton primary pulse={next === 'rec'} onClick={record} disabled={!canRec}>记录</LabButton>
      </>}
      extras={<Control label="拓展"><Segmented label="拓展" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={exp} onChange={k => pick(k as Exp)} options={ORDER.map(k => ({ value: k, label: EXPS[k] }))} /></Control>}
    />
  )
}
