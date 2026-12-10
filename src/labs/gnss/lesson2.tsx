// 卫星定位 · 第 2 课 一个距离一个圆：在平地上依次量到三座信标的距离，每量一个画一个圆；
// 两个圆的方程相减得公共弦所在的直线，代回得两个候选点；第三个圆选出其中一个。再把手机挪到别处定一次。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene2 from './scene2'
import { useRun } from './anim'
import { LESSONS, goLesson } from './lessons'
import { BEACONS, BEACON_NAMES, SPOTS, chord, circle2, dist2, locate2d, travelTime, type V2 } from './physics'
import { FIELD } from './world'
import { c1, us2 } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'a', text: '量到信标 A：画出第一个圆', note: '16.68 μs，5.00 km：手机在以 A 为圆心、半径 5 km 的圆上' },
  { id: 'b', text: '量到信标 B：两个圆交在哪儿', note: '也是 5.00 km。只有两座信标时，(4, 3) 和 (4, −3) 都对得上' },
  { id: 'eq', text: '解出位置：两个圆的方程相减', note: '平方项消掉，剩下 x = 4，代回得 y = ±3' },
  { id: 'c', text: '量到信标 C，用第三个圆验一验', note: '43.36 μs，13.00 km：只有 (4, 3) 在第三个圆上' },
  { id: 'move', text: '把手机挪到 (10, 5)，再定一次', note: '三个新距离 11.18、5.39、6.71 km，又交出一个点' },
]
const n2 = (v: number) => v.toFixed(2)
const term = (v: number, name: string) => v === 0 ? `${name}²` : `(${name} ${v > 0 ? '−' : '+'} ${Math.abs(v)})²`

export default function Lesson2() {
  const [phone, setPhone] = useState<V2>(SPOTS[0])
  const [n, setN] = useState(0)
  const [stage, setStage] = useState(0)
  const [say, setSay] = useState<string | null>(null)
  const grow = useRun(), move = useRun()
  const [from, setFrom] = useState<V2>(SPOTS[0])
  const T = useTasks('gewu:gnss:2', TASKS)
  // 直接拖手机：量过的圆跟着手机实时变（信标一直在量）；松手落到最近的格点上
  const [dragging, setDragging] = useState(false)
  const clamp = (p: V2): V2 => [Math.min(FIELD.x1, Math.max(FIELD.x0, p[0])), Math.min(FIELD.y1, Math.max(FIELD.y0, p[1]))]
  const dragTo = (p: V2) => { if (grow.busy) return; const q = clamp(p); move.reset(1); setFrom(q); setPhone(q); setSay(null) }
  const dragEnd = () => {
    setDragging(false)
    const q = clamp([Math.round(phone[0]), Math.round(phone[1])]); setFrom(q); setPhone(q)
    if (n === 3 && stage === 2 && !(q[0] === SPOTS[0][0] && q[1] === SPOTS[0][1])) T.check(id => id === 'move')
  }
  const at: V2 = move.busy ? [from[0] + (phone[0] - from[0]) * move.p, from[1] + (phone[1] - from[1]) * move.p] : phone
  const home = phone[0] === SPOTS[0][0] && phone[1] === SPOTS[0][1]
  const d = BEACONS.map(b => dist2(phone, b))
  const busy = grow.busy || move.busy
  const measure = () => { if (busy || n >= 3) return; const k = n + 1; setN(k); setSay(null); grow.run(1.3); if (home) T.check(id => (id === 'a' && k >= 1) || (id === 'b' && k >= 2)) }
  const solve = () => {
    if (busy) return
    if (n < 2) { setSay('一个圆只说明手机在圆上的某处：至少量两座信标'); return }
    setSay(null)
    if (n === 2) { setStage(1); if (home) T.check(id => id === 'eq') }
    else { setStage(2); T.check(id => (id === 'c' && home) || (id === 'eq' && home) || (id === 'move' && !home)) }
  }
  const goTo = (p: V2) => { if (busy) return; const q: V2 = [Math.min(FIELD.x1, Math.max(FIELD.x0, p[0])), Math.min(FIELD.y1, Math.max(FIELD.y0, p[1]))]; if (q[0] === phone[0] && q[1] === phone[1]) return; setFrom(at); setPhone(q); setN(0); setStage(0); setSay(null); move.run(0.4 * Math.hypot(q[0] - at[0], q[1] - at[1]) / 3 + 0.4) }
  const resetAll = () => { setPhone(SPOTS[0]); setFrom(SPOTS[0]); setN(0); setStage(0); setSay(null); grow.reset(1); move.reset(1); T.reset() }
  // 方向键：手机在场上每次挪 1 km
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { e.preventDefault(); goTo([phone[0] + k[0], phone[1] + k[1]]) } }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  })

  const task = T.current
  const { hint, next }: { hint: string; next: 'measure' | 'solve' | 'move' | null } = (() => {
    if (!task && dragging) return { hint: '三个圆始终交在手机脚下，解出的位置跟着变', next: null }
    if (!task) return { hint: '都做完了。拖着手机在场上走一走：三个圆始终交在它脚下。', next: null }
    if (dragging) return { hint: n ? '拖着走：量过的圆跟着手机变，松手落到最近的格点' : '松手，手机落到最近的格点上', next: null }
    if (move.busy) return { hint: '手机在挪…', next: null }
    if (grow.busy) return { hint: '圆正在扩开…', next: null }
    if (task.id === 'move' && home) return { hint: '把手机挪到 (10, 5)', next: 'move' }
    if (task.id !== 'move' && !home) return { hint: '把手机挪回 (4, 3)，接着做', next: 'move' }
    if (n < 3 && !(task.id === 'eq' && n === 2)) return { hint: `量到信标 ${BEACON_NAMES[n]} 的距离`, next: 'measure' }
    if (n === 2) return { hint: '解出位置：两个圆的方程相减', next: 'solve' }
    return { hint: '三个距离都有了，解出位置', next: 'solve' }
  })()

  const cands = stage >= 1 ? circle2(BEACONS[0], d[0], BEACONS[1], d[1]).sort((p, q) => q[1] - p[1]) : []
  const wrong = stage >= 2 ? cands.findIndex(c => Math.abs(dist2(c, BEACONS[2]) - d[2]) > 1e-6) : -1
  const l = chord(BEACONS[0], d[0], BEACONS[1], d[1]), lx = l.c / l.a
  const fix = stage >= 2 ? locate2d(BEACONS, d) : null
  const screen = {
    title: '三个距离',
    rows: [0, 1, 2].map(i => ({ k: `到信标 ${BEACON_NAMES[i]}`, v: i < n ? `${us2(travelTime(d[i]))} μs → ${n2(d[i])} km` : '—', hi: i === n - 1 })),
    foot: fix ? `位置 (${c1(fix[0])}, ${c1(fix[1])})` : undefined,
  }
  const eq = (i: number) => `${term(BEACONS[i][0], 'x')} + ${term(BEACONS[i][1], 'y')} = ${n2(d[i])}²`
  return (
    <LabShell narration={voiced(NARRATION['2'], VOICE)} title="卫星定位" lessons={LESSONS} current="2" onLesson={goLesson} banner={say ?? T.banner} onReset={resetAll} hint={hint} actionsLabel="信标（手机可以直接拖，方向键也能挪）"
      stage={<Scene2 phone={at} rings={[0, 1, 2].map(i => i < n ? d[i] : 0)} grow={grow.p} flash={[0, 1, 2].map(i => i === n - 1 && grow.busy ? 1 - grow.p : 0)} cands={cands} wrong={wrong} wrongD={wrong >= 0 ? dist2(cands[wrong], BEACONS[2]) : 0}
        line={stage >= 1 ? [[lx, FIELD.y0], [lx, FIELD.y1]] : null} screen={screen} solved={fix} dragging={dragging} onDragStart={() => setDragging(true)} onDrag={dragTo} onDragEnd={dragEnd} />}
      lesson={<LessonBlock no="2" title="一个距离一个圆" concept="两个圆交出两点，第三个圆挑出一个" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>到信标 A 的距离是 r，手机就在以 A 为圆心、半径 r 的圆上：(x − a)² + (y − b)² = r²。</p>
          <p className="mt-2">两个圆的方程相减，x²、y² 正好消掉，剩下一个一次方程，就是两圆公共弦所在的直线。把它代回任一个圆的方程，解出两个交点。</p>
          <p className="mt-2">两个圆一般交于两点，分不出手机在两座信标连线的哪一侧。第三个圆只过其中一点，平面上定一个点要三个距离。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这里假定手机的钟是准的；三个距离都是传播时间乘光速。场上 1 格代表 1 km。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两处都定出来了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">平面上定一个点要三个距离</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">前两个圆把位置缩到两个点，第三个圆选出其中一个。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">解出的位置（km）</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{fix ? `(${c1(fix[0])}, ${c1(fix[1])})` : cands.length ? `(${c1(cands[0][0])}, ±${c1(Math.abs(cands[0][1]))})` : '—'}</div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">三个距离（km）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map(i => <ParamTile key={i} symbol={<>r<sub>{BEACON_NAMES[i]}</sub></>} value={i < n ? n2(d[i]) : '—'} unit={i < n ? `${us2(travelTime(d[i]))} μs` : `信标 ${BEACON_NAMES[i]}`} />)}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">方程板</h2>
          <div className="mt-2 flex flex-col gap-1.5 rounded-xl bg-white/6 px-3 py-3 font-formula text-[15px] italic">
            {n >= 1 ? <p><span className="mr-2 font-sans text-[12px] not-italic text-white/50">圆 A</span>{eq(0)}</p> : <p className="font-sans text-[13.5px] not-italic text-white/50">量一座信标，就多一个圆的方程。</p>}
            {n >= 2 && <p><span className="mr-2 font-sans text-[12px] not-italic text-white/50">圆 B</span>{eq(1)}</p>}
            {stage >= 1 && <p className="hint-in text-[#ffe9a8]"><span className="mr-2 font-sans text-[12px] not-italic text-white/50">相减</span>{l.a}x = {n2(l.c)}，x = {n2(lx)}</p>}
            {stage >= 1 && <p className="hint-in"><span className="mr-2 font-sans text-[12px] not-italic text-white/50">代回</span>y = {cands.map(c => n2(c[1])).join(' 或 ')}</p>}
            {n >= 3 && <p><span className="mr-2 font-sans text-[12px] not-italic text-white/50">圆 C</span>{eq(2)}</p>}
            {stage >= 2 && cands.map((c, i) => <p key={i} className={i === wrong ? 'text-white/45' : 'text-[#7fe3d4]'}><span className="mr-2 font-sans text-[12px] not-italic text-white/50">验算</span>({c1(c[0])}, {c1(c[1])}) 到 C：{n2(dist2(c, BEACONS[2]))} {i === wrong ? '✗' : '✓'}</p>)}
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'measure'} onClick={measure} disabled={busy || n >= 3}>{n < 3 ? `量信标 ${BEACON_NAMES[n]}` : '三座都量了'}</LabButton>
        <LabButton pulse={next === 'solve'} onClick={solve} disabled={busy || n < 2 || (n === 2 && stage === 1) || stage === 2}>解出位置</LabButton>
        <LabButton pulse={next === 'move'} onClick={() => goTo(home ? SPOTS[1] : SPOTS[0])} disabled={busy}>{home ? '挪到 (10, 5)' : '挪回 (4, 3)'}</LabButton>
      </>}
      extras={null}
    />
  )
}
