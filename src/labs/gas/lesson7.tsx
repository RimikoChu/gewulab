// 气体和热力学定律 · 第 7 课 效率到不了一（热机效率）：机房东头，示功图屏上是一个简化的循环：A → 等容加热 → B → 等压膨胀 → C → 等容冷却 → D → 等压压缩 → A。
// 一段一段走完，记每段的吸热放热，算净功和效率；再关掉冷却水走一次：C → D 放不出热，状态点停在 C，回不到起点。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useKeys } from './keys'
import { COL, TOP } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CORNERS, cornerT, cycle, type Corner } from './physics'
import { BAYE, EngineBay } from './station7'
import { Table, num, signed } from './views'
import { VOICE } from './voice'
import { Place } from './world'

const C = cycle()
const ORDER: Corner[] = ['A', 'B', 'C', 'D', 'A']
const LEG = ['等容加热', '等压膨胀', '等容冷却', '等压压缩']
const TASKS: Task[] = [
  { id: 'hot', text: '走 A→B、B→C：记下两段各吸了多少热，B→C 气体对外做了多少功', note: `吸热 ${num(C.legs[0].Q, 0)} J 和 ${num(C.legs[1].Q, 0)} J；B→C 气体对外做功 ${num(-C.legs[1].W, 0)} J` },
  { id: 'cold', text: '走 C→D、D→A：记下两段各放了多少热，D→A 外界对气体做了多少功', note: `放热 ${num(-C.legs[2].Q, 0)} J 和 ${num(-C.legs[3].Q, 0)} J；D→A 外界做功 ${num(C.legs[3].W, 0)} J` },
  { id: 'net', text: '算净功，和 p–V 图上矩形的面积比一比', note: `净功 ${num(C.net, 0)} J，正好是矩形的面积` },
  { id: 'eff', text: '算效率：吸进去的热有百分之几变成了功', note: `${num(C.net, 0)} ÷ ${num(C.Q1, 0)} = ${num(C.eff * 100)}%` },
  { id: 'off', text: '关掉冷却水再走一次：还能回到 A 吗', note: '回不去：不向低温热库放热，气体降不了温' },
]
const STEP = [
  '按“走下一段”：A → B，锁住活塞，用燃烧器加热',
  '按“走下一段”：B → C，压强不变，气体膨胀推活塞',
  '按“走下一段”：C → D，锁住活塞，用冷却水降温',
  '按“走下一段”：D → A，压强不变，把活塞推回去',
]
const LEG_S = 1.8

export default function Lesson7() {
  const [walked, setWalked] = useState(0)       // 这一圈走完了几段
  const [s, setS] = useState(0)                 // 正在走的这一段走到哪（0–1）
  const [moving, setMoving] = useState(false)
  const [water, setWater] = useState(true)
  const [calc, setCalc] = useState(false)
  const [stuck, setStuck] = useState(false)
  const [laps, setLaps] = useState(0)           // 冷却水开着时走完的圈数
  const T = useTasks('gewu:gas:7', TASKS)
  const raf = useRef(0)
  useEffect(() => {
    if (!moving) return
    const t0 = performance.now()
    const f = (now: number) => {
      const x = Math.min(1, (now - t0) / (LEG_S * 1000)); setS(x)
      if (x < 1) { raf.current = requestAnimationFrame(f); return }
      setMoving(false); setS(0)
      setWalked(w => {
        const n = w + 1
        if (water) { T.check(id => id === 'hot' ? n >= 2 : id === 'cold' ? n >= 4 : false); if (n === 4) setLaps(l => l + 1) }
        return n
      })
    }
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current)
  }, [moving])   // eslint-disable-line react-hooks/exhaustive-deps

  const step = () => {
    if (moving || walked >= 4 || stuck) return
    if (!water && walked === 2) { setStuck(true); setTimeout(() => T.check(id => id === 'off'), 2600); return }
    setS(0); setMoving(true)
  }
  const doCalc = () => { if (laps < 1 || calc) return; setCalc(true); T.check(id => id === 'net' || id === 'eff') }
  const again = () => { if (moving) return; setWalked(0); setS(0); setStuck(false) }
  const pick = (v: string) => { if (moving) return; setWater(v === 'on'); if (stuck) { setWalked(0); setStuck(false) } }
  const resetAll = () => { cancelAnimationFrame(raf.current); setWalked(0); setS(0); setMoving(false); setWater(true); setCalc(false); setStuck(false); setLaps(0); T.reset() }
  useKeys({ space: step })

  // 状态点：正在走的那一段上按进度插值
  const a = CORNERS[ORDER[walked % 4]], b = CORNERS[ORDER[(walked % 4) + 1]]
  const at = moving ? { p: a.p + (b.p - a.p) * s, V: a.V + (b.V - a.V) * s } : walked >= 4 ? CORNERS.A : a
  const Tk = at.p * at.V / (CORNERS.A.p * CORNERS.A.V) * cornerT('A')
  const leg = moving ? walked : -1, Q = leg >= 0 ? C.legs[leg].Q : 0
  const hot = Q > 0 ? Q / 1680 : 0, cold = Q < 0 ? -Q / 1680 : 0

  const task = T.current
  const { hint, next }: { hint: string; next: 'step' | 'calc' | 'again' | 'water' | null } = (() => {
    if (!task) return { hint: '热机要连续做功，必须向低温热库放掉一部分热。', next: null }
    if (moving) return { hint: `${ORDER[walked]} → ${ORDER[walked + 1]}：${LEG[walked]}中…`, next: null }
    if (stuck) return { hint: '冷却水关了：热放不出去，气体降不了温，回不到 A', next: null }
    if (laps >= 1 && !calc && walked === 4 && water) return { hint: '按“算净功和效率”：一圈下来吸了多少热、做了多少功', next: 'calc' }
    if (calc && water) return { hint: '把冷却水换成“关掉”', next: 'water' }
    if (walked >= 4) return { hint: '按“重新走一圈”：回到 A，再走一次', next: 'again' }
    return { hint: STEP[walked], next: 'step' }
  })()

  const walkedLegs = C.legs.slice(0, walked)
  const labels: Label[] = [
    { id: 'Q1', at: [BAYE.x - 0.55 * BAYE.k, TOP + 0.3 * BAYE.k, BAYE.tableZ + 0.1], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: hot > 0 ? 1 : 0.8 }, children: <><small>高温热库</small>{hot > 0 ? `吸热 ${num(Q, 0)} J` : '燃烧器'}</> },
    { id: 'Q2', at: [BAYE.x + 0.62 * BAYE.k, TOP + 0.3 * BAYE.k, BAYE.tableZ + 0.1], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: cold > 0 ? 1 : 0.8 }, children: <><small>低温热库</small>{cold > 0 ? `放热 ${num(-Q, 0)} J` : water ? '冷却水' : '冷却水 · 关'}</> },
    { id: 'T', at: [BAYE.x + 0.05 * BAYE.k, TOP + 0.3 * BAYE.k, BAYE.tableZ], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>气缸</small>{num(Tk, 0)} K</> },
    { id: 'nS', at: [BAYE.x + BAYE.sw / 2 + 0.05, BAYE.screenY + BAYE.sh / 2, BAYE.screenZ], name: true, className: 'scene-name', children: '一个简化的循环' },
    { id: 'nE', at: [BAYE.x - 1.65, 1.35, -10.2], ax: 0.5, name: true, className: 'scene-name', children: '驱动气泵的发动机' },
  ]
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="走循环"
      stage={<Place at="l7" cur="engine" bloom={0.25} labels={labels}><EngineBay walked={walked} at={at} fill={calc} stuck={stuck} V={at.V} T={Tk} hot={hot} cold={cold} water={water} /></Place>}
      lesson={<LessonBlock no="7" title="效率到不了一" concept="热机要连续做功，必须放掉一部分热" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>热机从高温热库吸收热量 Q₁，一部分用来对外做功 W，其余的 Q₂ 放给低温热库：W = Q₁ − Q₂。热机的效率 η = W/Q₁。</p>
          <p className="mt-3">p–V 图上，一个循环围成的面积就是这一圈气体对外做的净功。这个矩形循环是为了好算选的，不是真实发动机的循环。</p>
          <p className="mt-3"><b className="text-white">热力学第二定律</b>告诉我们：不可能从单一热库吸收热量，使之完全变成功，而不产生其他影响；热量也不能自发地从低温物体传到高温物体。所以热机的效率总小于 1。</p>
          <p className="mt-3 text-[13.5px] text-white/65">课本没有要求：等容、等压过程的吸热按 Q = ΔU − W 算，内能每 1 K 变 2.0 J。发动机要有冷却水和排气，就是给放热留的路。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">一圈的账算清楚了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">不向低温热库放热，气体就回不到起点</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">这一圈吸热 {num(C.Q1, 0)} J，对外做功 {num(C.net, 0)} J，放热 {num(C.Q2, 0)} J，效率 {num(C.eff * 100)}%。不可能造出只从一个热库吸热、把热全部变成功的机器，热机的效率总小于 1。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">η = W / Q₁</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.W }}>{calc ? `${num(C.eff * 100)}%` : '—'}</div>
          </div>
          <Table heads={['过程', 'Q / J', 'W / J', 'ΔU / J']}
            rows={walkedLegs.map((l, i) => [`${l.from}→${l.to} ${LEG[i]}`, <span style={{ color: l.Q > 0 ? COL.Qin : COL.Qout }}>{signed(l.Q)}</span>, signed(l.W), signed(l.dU)])} />
          {stuck && <p className="row-in mt-2 rounded-lg bg-[#ff6b6b]/15 px-3 py-2 text-[13px] leading-relaxed text-white/85">C → D：冷却水关了，热放不出去，状态点停在 C。</p>}
          {calc && <div className="row-in mt-3">
            {/* 一股热分成两股：吸进 Q₁，一小股变成功，一大股放给冷却水 */}
            <div className="flex h-9 overflow-hidden rounded-lg text-[12.5px] font-semibold">
              <div className="flex items-center justify-center text-[#2a1a00]" style={{ width: `${C.eff * 100 + 6}%`, background: COL.W }}>W</div>
              <div className="flex flex-1 items-center justify-center bg-[#58a6ff] text-[#06182a]">Q₂ = {num(C.Q2, 0)} J</div>
            </div>
            <p className="mt-1 text-[12px] text-white/55">整条是吸进的 Q₁ = {num(C.Q1, 0)} J</p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[12px] text-white/55">
              <div><div className="text-[17px] font-semibold text-white tabular-nums">{num(C.Q1, 0)}</div>吸热 Q₁ / J</div>
              <div><div className="text-[17px] font-semibold tabular-nums" style={{ color: COL.W }}>{num(C.net, 0)}</div>净功 W / J</div>
              <div><div className="text-[17px] font-semibold text-white tabular-nums">{num(C.Q2, 0)}</div>放热 Q₂ / J</div>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-white/75">净功 = 480 − 240 = {num(C.net, 0)} J，等于矩形面积 1.0 × 10⁵ Pa × 2.4 × 10⁻³ m³ = {num(C.area, 0)} J。</p>
          </div>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'step'} onClick={step} disabled={moving || walked >= 4 || stuck}>走下一段</LabButton>
        <LabButton pulse={next === 'calc'} onClick={doCalc} disabled={laps < 1 || calc}>算净功和效率</LabButton>
        <LabButton pulse={next === 'again'} onClick={again} disabled={moving || walked === 0}>重新走一圈</LabButton>
      </>}
      extras={<Control label="冷却水"><Segmented label="冷却水" pulse={next === 'water'} want={next === 'water' ? 'off' : null} value={water ? 'on' : 'off'} disabled={moving} onChange={pick} options={[{ value: 'on', label: '开着' }, { value: 'off', label: '关掉' }]} /></Control>}
    />
  )
}
