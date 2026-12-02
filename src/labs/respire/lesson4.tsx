// 酶和细胞呼吸 · 第 4 课 细胞里的能量货币：认 ATP 的结构；拆下、装回末端的磷酸基团，看能量去了哪里、池子里 ATP 和 ADP 怎么变；
// 给熄灭的萤火虫发光器粉末分别滴葡萄糖溶液和 ATP 溶液。
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { smooth, useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ATP_KJ, ATP_PARTS, POOL, atpPool, glow } from './physics'
import { BOX, Exhibit, FIL, RESP, MODEL_DX, MODEL_S, MODEL_Y, MODEL_Z, PART_AT, type Run4 } from './scene4'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { Place, ST } from './world'

const TASKS: Task[] = [
  { id: 'parts', text: '依次点亮腺嘌呤、核糖、三个磷酸基团，认出“A”是腺苷', note: 'A 是腺苷（腺嘌呤 + 核糖），P 是磷酸基团' },
  { id: 'cut', text: '拆下末端的磷酸基团：ATP 变成 ADP 和 Pi，放出能量', note: '末端的磷酸基团容易脱离，放出的能量让肌丝收缩了一下' },
  { id: 'cycle', text: '连拆 3 个再装回 3 个，看 ATP 和 ADP 的个数怎样变', note: 'ATP 和 ADP 合计始终是 10 个：两者不停地相互转化' },
  { id: 'glow', text: '往两支熄灭的试管里分别滴葡萄糖溶液和 ATP 溶液，看哪支亮', note: '只有滴 ATP 的那支重新发光' },
]
const X0 = ST.l4
const W = (p: V3): V3 => [X0 + MODEL_DX + p[0] * MODEL_S, MODEL_Y + p[1] * MODEL_S, MODEL_Z + p[2] * MODEL_S]

/** 每帧把几段动作的进度换成模型上各部件的位置和亮度 */
function Driver({ run, cut, rest, drip, detached, drips }: { run: Run4; cut: MutableRefObject<number>; rest: MutableRefObject<number>; drip: MutableRefObject<number>; detached: boolean; drips: number }) {
  useFrame(() => {
    const c = cut.current, r = rest.current
    if (c > 0) { run.p3.current = smooth(0.08, 0.45, c); run.spark.current = c > 0.3 && c < 0.95 ? (c - 0.3) / 0.65 : 0; run.contract.current = Math.sin(smooth(0.7, 1, c) * Math.PI) }
    else if (r > 0) { run.feed.current = r < 0.55 ? r / 0.55 : 0; run.p3.current = 1 - smooth(0.45, 0.9, r); run.contract.current = 0 }
    else { run.p3.current = detached ? 1 : 0; run.spark.current = 0; run.feed.current = 0; run.contract.current = 0 }
    const d = drip.current
    run.drip.current = d > 0 ? (drips === 0 ? d * 0.5 : 0.5 + d * 0.5) : 0
    run.glow.current += ((drips >= 2 || (drips === 1 && d > 0.6) ? 1 : 0) - run.glow.current) * 0.05
  })
  return null
}

export default function Lesson4() {
  const [seen, setSeen] = useState<number[]>([]), [sel, setSel] = useState<number | null>(null)
  const [pool, setPool] = useState(POOL), [cuts, setCuts] = useState(0), [rests, setRests] = useState(0), [detached, setDetached] = useState(false), [drips, setDrips] = useState(0)
  const T = useTasks('gewu:respire:4', TASKS)
  const run = useRef<Run4>({ lit: { current: [0, 0, 0, 0, 0] }, p3: { current: 0 }, spark: { current: 0 }, feed: { current: 0 }, contract: { current: 0 }, glow: { current: 0 }, drip: { current: 0 } }).current
  const cut = useRun(2800, () => { const n = cuts + 1; setCuts(n); setDetached(true); setPool(p => atpPool(p.atp, p.adp, 1, 0)); cut.stop(0); T.check(id => id === 'cut') })
  const rest = useRun(2800, () => { const n = rests + 1; setRests(n); setDetached(false); setPool(p => atpPool(p.atp, p.adp, 0, 1)); rest.stop(0); if (n >= 3 && cuts >= 3) T.check(id => id === 'cycle') })
  const drip = useRun(3000, () => { const n = drips + 1; setDrips(n); drip.stop(0); if (n >= 2) T.check(id => id === 'glow') })
  const busy = cut.busy || rest.busy || drip.busy
  useTick(busy, 120)
  // 点亮的部分：被选中的亮，其余慢慢暗下去
  useEffect(() => { let raf = 0; const f = () => { const L = run.lit.current; for (let i = 0; i < 5; i++) L[i] += ((sel === i ? 1 : 0) - L[i]) * 0.12; raf = requestAnimationFrame(f) }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf) }, [sel, run])
  const pick = (i: number) => { setSel(i); setSeen(s => { const n = s.includes(i) ? s : [...s, i]; if (n.length === 5) T.check(id => id === 'parts'); return n }) }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') pick(sel === null ? 0 : Math.min(4, sel + 1)); if (e.key === 'ArrowLeft') pick(sel === null ? 0 : Math.max(0, sel - 1)) }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })
  const resetAll = () => { cut.stop(); rest.stop(); drip.stop(); setSeen([]); setSel(null); setPool(POOL); setCuts(0); setRests(0); setDetached(false); setDrips(0); run.glow.current = 0; T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'parts' | 'cut' | 'rest' | 'drip' | null } = (() => {
    if (!task) return { hint: 'ATP 是驱动细胞生命活动的直接能源物质。', next: null }
    if (cut.busy) return { hint: '末端的磷酸基团脱离…', next: null }
    if (rest.busy) return { hint: '能量送进来，磷酸基团接回去…', next: null }
    if (drip.busy) return { hint: '滴进去了，看试管亮不亮…', next: null }
    if (task.id === 'parts') return { hint: '点模型的各部分，认一认 ATP 由什么组成', next: 'parts' }
    if (cuts === 0) return { hint: '末端的磷酸基团最容易脱离。把它拆下来', next: 'cut' }
    if (cuts < 3) return { hint: '再拆一个，看池子里 ATP 和 ADP 的个数', next: 'cut' }
    if (rests === 0) return { hint: 'ADP 接受能量，又能和 Pi 结合成 ATP。把磷酸基团装回去', next: 'rest' }
    if (rests < 3) return { hint: '再装回一个，看池子里的个数', next: 'rest' }
    if (drips === 0) return { hint: '暗箱里两支试管是熄灭的发光器粉末。先给甲滴葡萄糖溶液', next: 'drip' }
    return { hint: '甲不亮。再给乙滴 ATP 溶液', next: 'drip' }
  })()
  const autoStep = () => { if (next !== 'parts') return false; pick(seen.length < 5 ? [0, 1, 2, 3, 4].find(i => !seen.includes(i))! : 4); return true }

  const inBox = drip.busy || drips > 0 || (task?.id === 'glow')
  const labels: Label[] = [
    ...(sel !== null && !inBox ? [{ id: 'p', at: W([PART_AT[sel][0], PART_AT[sel][1] + 0.42, 0.1]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{sel <= 1 ? 'A（腺苷）的一部分' : `第 ${sel - 1} 个 P`}</small>{ATP_PARTS[sel].name}</> }] : []),
    ...(!inBox && (cuts > 0 || cut.busy) ? [{ id: 'f', at: W([FIL[0], FIL[1] + 0.35, 0]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '肌丝' }] : []),
    ...(!inBox && (rests > 0 || rest.busy) ? [{ id: 'r', at: W([RESP[0], RESP[1] - 0.25, 0]), ax: 0.5, className: 'scene-name translate-y-1', children: '细胞呼吸放出的能量' }] : []),
    ...(!inBox && detached ? [{ id: 'pi', at: W([PART_AT[4][0] + 0.35, PART_AT[4][1] - 0.95, 0.25]), ax: 0.5, className: 'scene-tag translate-y-1', children: 'Pi' }] : []),
    ...(inBox ? [0, 1].map(k => ({ id: `t${k}`, at: [X0 + BOX[0] + (k - 0.5) * 0.16, BOX[1] + 0.85, BOX[2] + 0.4] as V3, ax: k ? 0 : 1, className: `scene-tag -translate-y-full ${k ? 'translate-x-1' : '-translate-x-1'} ${drips > k ? 'key' : ''}`, children: <><small>{k ? '乙 · ATP 溶液' : '甲 · 葡萄糖溶液'}</small>{drips > k ? (glow(k ? 'atp' : 'glucose') ? '发光' : '不亮') : '—'}</> })) : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="ATP 模型" autoStep={autoStep}
      stage={<Place at={inBox ? 'atpBox' : 'atp'} labels={labels} bloom={0.5}>
        <group position={[X0, 0, 0]}><Exhibit run={run} pool={pool.atp} onPick={pick} /></group>
        <Driver run={run} cut={cut.p} rest={rest.p} drip={drip.p} detached={detached} drips={drips} />
      </Place>}
      lesson={<LessonBlock no="4" title="细胞里的能量货币" concept="ATP 是驱动细胞生命活动的直接能源物质" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>ATP 是腺苷三磷酸的英文名称缩写，结构简式是 A—P～P～P：A 代表腺苷（腺嘌呤和核糖），P 代表磷酸基团，～代表一种特殊的化学键。</p>
          <p className="mt-2">ATP 水解时，远离 A 的那个磷酸基团容易脱离，形成 ADP 和 Pi，同时释放能量（30.54 kJ/mol）。ADP 可以接受能量，同时与 Pi 结合，重新形成 ATP。</p>
          <p className="mt-2">细胞中 ATP 的含量很少，但 ATP 与 ADP 的相互转化时刻不停地发生。吸能反应一般与 ATP 的水解相联系，放能反应一般与 ATP 的合成相联系。</p>
          <p className="mt-2">萤火虫发光、肌肉收缩、物质的主动运输，用的都是 ATP 水解释放的能量。</p>
        </>} />}
      finale={T.finale && <Finale kicker="拆、装、滴都做完了" title="ATP 水解时末端的磷酸基团脱离，释放能量供生命活动用" text="ADP 又很快接受能量变回 ATP。细胞里 ATP 很少，但转化很快。" notes="模型放大了很多倍；池子里的 10 个是示意，只为看清“总数不变”。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="font-formula text-center text-[22px] tracking-wide">A—P～P～P</div>
          <H>ATP 的组成</H>
          <div className="flex flex-col gap-1.5">
            {ATP_PARTS.map((p, i) => <button key={p.id} onClick={() => pick(i)} className="text-left"><Row name={p.name.replace('（末端）', '')} on={sel === i} seen={seen.includes(i)} text={i === 0 ? '和核糖合起来叫腺苷（A）' : i === 1 ? '五碳糖' : i === 4 ? '末端，最容易脱离' : `第 ${i - 1} 个`} /></button>)}
          </div>
          <H>池子里的个数（示意）</H>
          <div className="mb-2 flex gap-1">{Array.from({ length: 10 }, (_, i) => <span key={i} className={`h-5 flex-1 rounded ${i < pool.atp ? 'bg-[#ffd24a]' : 'bg-white/15'}`} />)}</div>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="ATP" value={String(pool.atp)} unit="个" />
            <ParamTile symbol="ADP" value={String(pool.adp)} unit="个" />
            <ParamTile symbol="合计" value={String(pool.atp + pool.adp)} unit="个" />
          </div>
          <p className="mt-2 text-[13px] text-white/60">水解 1 mol ATP 释放 {ATP_KJ} kJ 能量</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'cut'} pulse={next === 'cut'} disabled={busy || task?.id === 'parts' || cuts >= 3 || pool.atp === 0} onClick={() => cut.start()}>拆下磷酸基团</LabButton>
        <LabButton primary={next === 'rest'} pulse={next === 'rest'} disabled={busy || !detached && rests >= cuts || rests >= 3} onClick={() => rest.start()}>装回磷酸基团</LabButton>
        <LabButton primary={next === 'drip'} pulse={next === 'drip'} disabled={busy || drips >= 2 || rests < 3} onClick={() => drip.start()}>滴加</LabButton>
      </>}
      extras={null}
    />
  )
}
