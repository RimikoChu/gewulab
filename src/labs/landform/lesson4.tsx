// 地表形态的塑造 · 第 4 课 断层：拉张地块，中间的岩块沿两条断层面滑下去；量断距，找同一层岩层，再选坝址。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DAMS, DIP, SLIP, faultThrow, type Dam } from './physics'
import { At, Dim, Pin, Truck, groundY, type V3 } from './props'
import Spot from './stage'
import { FAULT } from './stations'
import { VOICE } from './voice'
import { useStation } from './world'

const F = faultThrow(SLIP, DIP), DOWN = Math.round(F.down), APART = Math.round(F.apart)
const TASKS: Task[] = [
  { id: 'pull', text: '拉张地块，让中间的岩块下降', note: '两边成了山和陡崖，中间成了谷地' },
  { id: 'size', text: '量断距：滑了多远、错开多高、拉开多宽', note: `滑 ${SLIP} m，错开约 ${DOWN} m，拉开 ${APART} m` },
  { id: 'layer', text: '找到第 3 层在断层两侧的位置', note: '同一层断开并错位了，不是弯曲' },
  { id: 'dam', text: '在甲、乙、丙三处里选坝址', note: '选乙：避开断层带，岩石完整，峡谷又窄' },
]
/** 三处候选坝址（相对这一段的原点） */
const POS: Record<Dam, V3> = { a: [-22.5, -8.5, -33], b: [-35, -8.2, -37.4], c: [1, -10.4, -20] }
/** 第 3 层（中间那层）中线的高度：两侧没动，中间下降 */
const MID3 = -2.5 * 2.8

export default function Lesson4() {
  const [pull, setPull] = useState(false)
  const [size, setSize] = useState(false)
  const [mark, setMark] = useState(false)
  const [dam, setDam] = useState<Dam | null>(null)
  const [tried, setTried] = useState<Dam[]>([])
  const k = useSlide(pull ? 1 : 0, 0.24), moving = pull ? k < 1 : k > 0
  const T = useTasks('gewu:landform:4', TASKS)
  useEffect(() => { if (k === 1) T.check(id => id === 'pull') }, [k === 1])   // eslint-disable-line react-hooks/exhaustive-deps
  const measure = () => { setSize(true); setMark(false); T.check(id => id === 'size') }
  const light = () => { if (k < 1) return; setMark(true); setSize(false); T.check(id => id === 'layer' && !!T.done.size) }
  const pick = (d: Dam) => { if (k < 1 || !T.done.layer) return; setDam(d); setMark(false); setSize(false); setTried(t => t.includes(d) ? t : [...t, d]); if (DAMS[d].ok) T.check(id => id === 'dam') }
  const restore = () => { setPull(false); setSize(false); setMark(false); setDam(null) }
  const resetAll = () => { restore(); setTried([]); T.reset() }
  const keys = useRef(pick); keys.current = pick
  useEffect(() => { const on = (e: KeyboardEvent) => { const d = ({ 1: 'a', 2: 'b', 3: 'c' } as Record<string, Dam>)[e.key]; if (d) keys.current(d) }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [])

  const task = T.current, want: Dam = !tried.includes('a') ? 'a' : !tried.includes('c') ? 'c' : 'b'
  const { hint, next }: { hint: string; next: 'pull' | 'size' | 'layer' | 'dam' | null } = (() => {
    if (!task) return { hint: '都做完了。升的成山，降的成谷。', next: null }
    if (moving) return { hint: pull ? '岩层断开了，中间的岩块正在往下滑…' : '恢复原状…', next: null }
    if (!pull) return { hint: task.id === 'pull' ? '岩层受的力太大，弯不下去就会断。拉张地块' : '先把地块拉开', next: 'pull' }
    if (task.id === 'size') return { hint: '中间的岩块降下去了。量一量断距', next: 'size' }
    if (task.id === 'layer') return { hint: '红褐色的第 3 层原来是连着的。把它点亮，看断层两侧', next: 'layer' }
    if (dam && !DAMS[dam].ok) return { hint: DAMS[dam].why, next: 'dam' }
    return { hint: '要修一座大坝。先看看甲处行不行', next: 'dam' }
  })()

  const data = useStation('fault'), gy = (d: Dam) => data ? groundY(data, POS[d][0], POS[d][2], [1 - k, k, 0, 0]) : 0
  const edge = FAULT.half + FAULT.apart, y0 = 0, y1 = -FAULT.down
  const labels: Label[] = [
    ...[1, 2, 3, 4, 5].map((n): Label => ({ id: `l${n}`, at: [25, (n - 5.5) * 2.8, 0.6], ax: 0.5, className: `scene-tag -translate-y-1/2 transition-opacity ${n > 1 && n < 5 ? 'max-lg:!hidden' : ''}`, style: { opacity: pull ? 0 : 1 }, children: `第 ${n} 层` })),
    { id: 's', at: [-edge + 4.6, -4.6, 1], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: size ? 1 : 0 }, children: <><small>沿断层面滑动</small>{SLIP} m</> },
    { id: 'd', at: [-edge - 2.6, y1 / 2 - 2, 1], ax: 1, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: size ? 1 : 0 }, children: <><small>垂直错开</small>约 {DOWN} m</> },
    { id: 'a', at: [-FAULT.half - FAULT.apart / 2, 3.4, 1], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: size ? 1 : 0 }, children: <><small>水平拉开</small>{APART} m</> },
    { id: 'm1', at: [-30, MID3, 0.6], ax: 0.5, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: mark ? 1 : 0 }, children: '第 3 层 · 留在上面' },
    { id: 'm2', at: [0, MID3 - FAULT.down, 0.6], ax: 0.5, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: mark ? 1 : 0 }, children: '第 3 层 · 降下去了' },
    ...(['a', 'b', 'c'] as Dam[]).map((d): Label => ({ id: `p${d}`, at: [POS[d][0], gy(d) + 5.4, POS[d][2]], ax: 0.5, className: `scene-tag ${dam === d ? 'key' : ''} -translate-y-full transition-opacity`, style: { opacity: moving || size ? 0 : 1 }, children: <>{T.done.layer && k === 1 ? null : <small className="max-lg:hidden">坝址</small>}{DAMS[d].name}{T.done.layer && k === 1 && <small className="ml-1.5">{DAMS[d].where}</small>}</> })),
    ...[-1, 1].map((s): Label => ({ id: `f${s}`, at: [s * (FAULT.half + 0.6), 0.6, -1.2], ax: 0.5, className: `scene-tag -translate-y-full transition-opacity ${s > 0 ? 'max-lg:!hidden' : ''}`, style: { opacity: pull ? 0 : 1 }, children: <small>细裂缝</small> })),
    { id: 'n1', at: [-34, 1.4, -6], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: k === 1 && !size && !mark && !T.done.layer ? 1 : 0 }, children: '上升：块状山' }, { id: 'n2', at: [2, -9.4, -12], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: k === 1 && !size && !mark && !T.done.layer ? 1 : 0 }, children: '下降：谷地' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="内力和测量"
      stage={<Spot at={dam || T.finale ? 'faultTop' : 'fault'} labels={labels} look={{ fault: { w: [1 - k, k, 0, 0], ws: [k < 0.9 ? 1 : 0, k < 0.9 ? 0 : 1, 0, 0], p: [k, 0, 0, 0], mark: mark ? 3 : 0 } }}>
        <At kind="fault">
          {k < 1 && <><ForceArrow tip={[-25 - k * 4, -7, 1.2]} dir={[-1, 0, 0]} len={7} thick={8} color="#ffe14a" opacity={pull ? 1 : 0.45} /><ForceArrow tip={[13 + k * 4, -7, 1.2]} dir={[1, 0, 0]} len={7} thick={8} color="#ffe14a" opacity={pull ? 1 : 0.45} /></>}
          {size && <><Dim a={[-edge, y0, 0.5]} b={[-FAULT.half, y1, 0.5]} color="#ff8a3c" r={0.16} /><Dim a={[-edge - 1.6, y0, 0.5]} b={[-edge - 1.6, y1, 0.5]} r={0.12} /><Dim a={[-edge, 1.8, 0.5]} b={[-FAULT.half, 1.8, 0.5]} r={0.12} /></>}
          <group position={[-8, -21.5, 8.5]} rotation-y={Math.PI / 2}><Truck s={2.8} /></group>
          {data && (['a', 'b', 'c'] as Dam[]).map(d => <Pin key={d} at={[POS[d][0], gy(d), POS[d][2]]} h={4.6} color={dam === d ? (DAMS[d].ok ? '#35c7b3' : '#ff6b6b') : '#ffcf5c'} pulse={next === 'dam' && want === d} onClick={() => pick(d)} />)}
          <mesh position={[7, -10.8, 0.1]} onClick={e => { e.stopPropagation(); light() }}><planeGeometry args={[86, 21.4]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </At>
      </Spot>}
      lesson={<LessonBlock no="4" title="把岩层拉断" concept="岩块沿断层面错开，升的成山，降的成谷" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>岩层受力断裂，并沿断裂面发生明显的位移，叫<b className="text-white">断层</b>。</p>
          <p className="mt-2"><b className="text-white">上升的岩块</b>常成为块状山或高地，如华山、庐山、泰山；<b className="text-white">下降的岩块</b>常成为谷地或低地，如渭河平原、汾河谷地。</p>
          <p className="mt-2">断层沿线岩石破碎，容易被侵蚀成沟谷、发育河流。水库、大坝这类大型工程要避开断层带。</p>
          <p className="mt-2 text-[13px] text-white/60">断层面倾角取 {DIP}°，滑动 {SLIP} m（示意）。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">断层两侧的岩块发生了明显的位移：上升的成为块状山，下降的成为谷地</p><p className="mt-1 text-[14px] text-white/70">断层带岩石破碎，大型工程要避开。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="text-[13px] text-white/60">垂直方向错开（示意）</div><div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{T.done.size ? `约 ${DOWN}` : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m</span></div></div>
          <div className="mt-4 grid grid-cols-3 gap-2"><ParamTile symbol="s" value={k > 0 ? String(Math.round(SLIP * k / 10) * 10) : '0'} unit="m · 滑动" /><ParamTile symbol="θ" value={`${DIP}°`} unit="倾角" /><ParamTile symbol="d" value={T.done.size ? String(APART) : '—'} unit="m · 拉开" /></div>
          {T.done.size && <p className="mt-3 font-formula text-[14.5px] leading-relaxed text-white/75">错开 = {SLIP} × sin {DIP}° ≈ {DOWN} m<br />拉开 = {SLIP} × cos {DIP}° = {APART} m</p>}
          {T.done.size && !T.done.layer && <LabButton className="mt-3 w-full" pulse={next === 'layer'} onClick={light}>点亮第 3 层</LabButton>}
          {T.done.layer && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">坝址选在哪里</h2>
            <div className="mt-2 flex flex-col gap-1.5">{(['a', 'b', 'c'] as Dam[]).map(d => (
              <LabButton key={d} pulse={next === 'dam' && want === d} onClick={() => pick(d)} disabled={k < 1} className={cn('h-auto min-h-11 justify-start px-3 py-2 text-left text-[14px] whitespace-normal', dam === d && (DAMS[d].ok ? 'bg-[#35c7b3]/30' : 'bg-[#ff6b6b]/25'))}><b className="text-[16px]">{DAMS[d].name}</b><span>{DAMS[d].where}{tried.includes(d) && <small className="block text-[12.5px] text-white/65">{DAMS[d].ok ? '合适：岩石完整，峡谷窄' : d === 'a' ? '不行：岩石破碎，会漏水' : '不行：坝太长，地基松散'}</small>}</span></LabButton>
            ))}</div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'pull'} pulse={next === 'pull'} onClick={() => setPull(true)} disabled={pull || moving}>拉张</LabButton>
        <LabButton primary={next === 'size'} pulse={next === 'size'} onClick={measure} disabled={k < 1}>量断距</LabButton>
        <LabButton onClick={restore} disabled={!pull || moving}>恢复原状</LabButton>
      </>}
      extras={null}
    />
  )
}
