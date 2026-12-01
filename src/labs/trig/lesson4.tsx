// 三角函数 · 第 4 课 对称的座舱（诱导公式：π − α、π + α、−α、π/2 − α）
import { useState } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene4 from './scene4'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { cabinAngle, degText, m2, mirror, MIRRORS, pos, toDeg, toRad, normalize, WHEELS, type MirrorKey, type Rel } from './physics'
import { F } from './ui'

const TASKS: Task[] = [
  { id: 'vert', text: '关于竖直基准线对称（π − α）：点亮、比读数', note: '11 号舱：y 相等，x 相反' },
  { id: 'center', text: '关于轴心对称（π + α）', note: '15 号舱：x、y 都相反' },
  { id: 'horiz', text: '关于水平基准线对称（−α）', note: '23 号舱：x 相等，y 相反' },
  { id: 'diag', text: '关于 45° 斜线对称（π/2 − α）', note: '5 号舱：x 和 y 对调' },
  { id: 'two', text: '把基准舱换成 2 号舱，任选一种对称再比一次', note: '换了 α，关系不变' },
]
const KINDS = Object.keys(MIRRORS) as MirrorKey[]
const R = WHEELS.big.r
const REL: Record<Rel, string> = { eq: '相等', neg: '相反', swap: '对调' }

export default function Lesson4() {
  const [base, setBase] = useState(3)
  const [kind, setKind] = useState<MirrorKey>('vert')
  const [lit, setLit] = useState(false)
  const [compared, setCompared] = useState(false)
  const [wrong, setWrong] = useState<number | null>(null)
  const T = useTasks('gewu:trig:4', TASKS)
  const a = toRad(cabinAngle(base)), m = mirror(kind, a)

  const light = () => { if (lit) return; setLit(true); setWrong(null) }
  const compare = () => {
    if (!lit || compared) return
    setCompared(true)
    T.check(id => (base === 3 && id === kind) || (base === 2 && id === 'two'))
  }
  const swapBase = () => { setBase(b => (b === 3 ? 2 : 3)); setLit(false); setCompared(false); setWrong(null) }
  const choose = (k: MirrorKey) => { setKind(k); setLit(false); setCompared(false); setWrong(null) }
  const clickCabin = (n: number) => { if (n === m.cabin) light(); else if (n !== base) setWrong(n) }
  const resetAll = () => { setBase(3); setKind('vert'); setLit(false); setCompared(false); setWrong(null); T.reset() }

  const task = T.current
  const wantKind: MirrorKey = task && task.id !== 'two' ? task.id as MirrorKey : task?.id === 'two' ? 'vert' : kind
  const { hint, next }: { hint: string; next: 'kind' | 'light' | 'compare' | 'base' | null } = (() => {
    if (!task) return { hint: '位置对称，函数值只差正负号，或者正弦、余弦对调。', next: null }
    if (wrong) return { hint: `${wrong} 号舱和基准舱不是${MIRRORS[kind].what}的，再找找`, next: 'light' }
    if (task.id === 'two' && base !== 2) return { hint: '按“换成 2 号舱”：基准舱换成 2 号舱，α = 15°', next: 'base' }
    if (kind !== wantKind) return { hint: `在“对称方式”里选“${MIRRORS[wantKind].name}”`, next: 'kind' }
    if (!lit) return { hint: `按“点亮对称的舱”：找和 ${base} 号舱${MIRRORS[kind].what}的那一只`, next: 'light' }
    if (!compared) return { hint: `点亮了 ${m.cabin} 号舱：按“比读数”`, next: 'compare' }
    return { hint: '比好了', next: null }
  })()

  const p = pos(a, R), q = pos(m.rad, R), md = normalize(toDeg(m.rad)).pos
  const cell = (v: string, rel?: Rel) => <span className={rel === 'eq' ? 'text-[#7fe3d4]' : rel === 'neg' ? 'text-[#ffb3a8]' : rel === 'swap' ? 'text-[#d6c2ff]' : ''}>{v}</span>
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="对称的座舱"
      stage={<Scene4 base={base} kind={kind} lit={lit} compared={compared} onCabin={clickCabin} />}
      lesson={<LessonBlock no="4" title="对称的座舱" concept="位置对称，函数值只差正负号" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>角 α 的终边和单位圆交于 <F>P(x, y)</F>。把 P 关于坐标轴、原点、直线 y = x 作对称，得到的点正好是另几个角的终边和单位圆的交点：</p>
          <ul className="mt-2 space-y-1">
            <li>关于 y 轴对称：<F>sin(π − α) = sin α，cos(π − α) = −cos α</F></li>
            <li>关于原点对称：<F>sin(π + α) = −sin α，cos(π + α) = −cos α</F></li>
            <li>关于 x 轴对称：<F>sin(−α) = −sin α，cos(−α) = cos α</F></li>
            <li>关于直线 y = x 对称：<F>sin(π/2 − α) = cos α，cos(π/2 − α) = sin α</F></li>
          </ul>
          <p className="mt-2">记法：函数名不变（或正弦余弦互换），符号看把 α 当成锐角时，对称后的角在第几象限。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四种对称都比过了</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">π − α、π + α、−α 的三角函数值和 α 的只差正负号；π/2 − α 的正弦、余弦和 α 的对调。正负号看对称后的舱在第几象限。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[17px] italic text-white/65">α = {degText(toDeg(a))}，对称：{MIRRORS[kind].formula}</div>
            <div className="mt-1 text-[30px] leading-tight font-bold">{lit ? `${m.cabin} 号舱 · ${degText(md)}` : '—'}</div>
          </div>
          <table className="mt-4 w-full text-[14px]">
            <thead><tr className="text-left text-[12px] text-white/50"><th className="py-1 font-normal">舱</th><th className="text-right font-normal">x / m</th><th className="text-right font-normal">y / m</th></tr></thead>
            <tbody>
              <tr className="border-t border-white/12"><td className="py-1.5 text-[#ffb877]">{base} 号（{degText(toDeg(a))}）</td><td className="text-right tabular-nums">{m2(p.x)}</td><td className="text-right tabular-nums">{m2(p.y)}</td></tr>
              <tr className="border-t border-white/12"><td className="py-1.5 text-[#d6c2ff]">{lit ? `${m.cabin} 号（${degText(md)}）` : '对称舱'}</td><td className="text-right tabular-nums">{compared ? cell(m2(q.x), m.cos) : '—'}</td><td className="text-right tabular-nums">{compared ? cell(m2(q.y), m.sin) : '—'}</td></tr>
            </tbody>
          </table>
          {compared && <div className="row-in mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-relaxed">
            {m.sin === 'swap'
              ? <p className="flex items-center gap-2"><ArrowLeftRight className="size-4 text-[#d6c2ff]" />x 和 y 对调：<F>sin({MIRRORS[kind].formula}) = cos α</F>，<F>cos({MIRRORS[kind].formula}) = sin α</F></p>
              : <><p>y {REL[m.sin]}：<F>sin({MIRRORS[kind].formula}) = {m.sin === 'eq' ? '' : '−'}sin α</F></p><p>x {REL[m.cos]}：<F>cos({MIRRORS[kind].formula}) = {m.cos === 'eq' ? '' : '−'}cos α</F></p></>}
          </div>}
          <p className="mt-3 text-[13px] text-white/55">也可以直接点轮上的舱：点对了它会亮起来。</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'light'} pulse={next === 'light'} onClick={light} disabled={lit}>点亮对称的舱</LabButton>
        <LabButton primary={next === 'compare'} pulse={next === 'compare'} onClick={compare} disabled={!lit || compared}>比读数</LabButton>
        <LabButton pulse={next === 'base'} onClick={swapBase}>{base === 3 ? '换成 2 号舱' : '换回 3 号舱'}</LabButton>
      </>}
      extras={
        <Control label="对称方式">
          <Segmented label="对称方式" pulse={next === 'kind'} want={wantKind} value={kind} onChange={v => choose(v as MirrorKey)} options={KINDS.map(k => ({ value: k, label: `${MIRRORS[k].name}` }))} />
        </Control>
      }
    />
  )
}
