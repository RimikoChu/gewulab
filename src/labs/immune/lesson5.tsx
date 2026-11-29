// 免疫调节 · 第 5 课 二次免疫：读抗体水平随时间变化的曲线。第一针慢而弱，留下记忆细胞；第 28 天再打同一种抗原，快而强；换一种抗原，又得从头来。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, GEO, Swarm, drift } from './cells'
import { clamp, mix, rng, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DAY2, DAYS5, antibody, peakIn, shots5, timing, type Second } from './physics'
import { Big, Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room, ZN } from './world'

const P1 = peakIn(shots5(null), 'A', 0, DAY2), P2 = peakIn(shots5('same'), 'A', DAY2, DAYS5), PB = peakIn(shots5('other'), 'B', DAY2, DAYS5)
const T1 = timing(1), T2 = timing(2)
const TASKS: Task[] = [
  { id: 'first', text: '注射抗原 A，读出第几天到峰值、峰值多少', note: `第一针：第 ${T1.lag} 天后才测得到抗体，第 ${T1.peakAfter} 天到峰值 ${P1.level.toFixed(0)}` },
  { id: 'same', text: `第 ${DAY2} 天再注射抗原 A，读第二个峰`, note: `第二针：只用 ${T2.peakAfter} 天就到峰值约 ${P2.level.toFixed(0)}，是第一次的 ${(P2.level / P1.level).toFixed(0)} 倍多` },
  { id: 'other', text: '把第二针换成抗原 B，再注射一次', note: `抗 B 抗体要 ${T1.peakAfter} 天才到峰值 ${PB.level.toFixed(0)}：记忆细胞只认抗原 A` },
]
const SPEED = 3.6            // 每秒走几天
const X = 11.5
const BA: V3 = [X - 7.6, 2.4, ZN], BB: V3 = [X - 7.2, -3.4, ZN + 0.3], TH: V3 = [X - 9.6, -0.5, ZN - 0.3]
const MEM: V3[] = [[X - 4.4, -0.2, ZN + 0.6], [X - 2.6, -1.9, ZN + 0.2], [X - 4.9, -3.3, ZN - 0.4], [X - 2.2, 0.9, ZN - 1.2]]
/** 浆细胞的位置：前 4 个是初次应答的，后面 8 个再次应答时才有；最后 4 个是认抗原 B 的 */
const PLASMA: V3[] = Array.from({ length: 12 }, (_, i) => [X - 4.2 + (i % 4) * 3.0 + ((i >> 2) % 2) * 1.3, 3.6 - (i >> 2) * 2.5, ZN - (i >> 2) * 1.5])
const PLASMA_B: V3[] = Array.from({ length: 4 }, (_, i) => [X - 4.4 + i * 2.9, -4.4 - (i % 2) * 0.7, ZN + 0.4 - (i % 2)])
/** 抗体散开后各自飘在哪 */
const SLOTS: V3[] = (() => { const rnd = rng(15), out: V3[] = []; while (out.length < 36) { const p: V3 = [X + 2.6 + rnd() * 7.6, -4.6 + rnd() * 9.4, ZN + 1.2 + rnd() * 3]; if (out.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.05)) out.push(p) } return out })()
const SLOTS_B = SLOTS.slice(0, 8).map(p => [p[0] - 1, -5.6 + (p[1] + 4.6) * 0.16, p[2]] as V3)

function Scene5({ story, second }: { story: Story; second: Second | null }) {
  const T = () => story.ref.current
  const A = () => antibody(T(), shots5(second), 'A'), B = () => antibody(T(), shots5(second), 'B')
  const again = (t: number) => second === 'same' && t > DAY2, other = (t: number) => second === 'other' && t > DAY2
  /** 第 i 个浆细胞现在多大 */
  const plasma = (i: number, t: number) => {
    const first = i < 4 ? smooth(4 + i * 0.6, 8 + i * 0.6, t) * (1 - 0.999 * smooth(19, 26, t)) : 0
    const re = again(t) ? smooth(DAY2 + 1 + i * 0.12, DAY2 + 3.2 + i * 0.12, t) * (i < 4 ? 1 : 1 - smooth(52, 66, t)) : 0
    return Math.max(first, re)
  }
  return <group>
    <Cell kind="b" seed={1} f={() => ({ p: BA, glow: 0.5 * smooth(0.6, 2, T()) * (1 - smooth(9, 13, T())) })} />
    <Cell kind="th" seed={7} f={() => ({ p: TH, glow: 0.4 * smooth(1, 3, T()) * (1 - smooth(9, 13, T())) + (second && T() > DAY2 ? 0.4 * smooth(DAY2 + 0.4, DAY2 + 1.4, T()) * (1 - smooth(DAY2 + 6, DAY2 + 10, T())) : 0) })} />
    <Cell kind="b2" seed={2} f={() => ({ p: BB, glow: other(T()) ? 0.5 * smooth(DAY2 + 0.6, DAY2 + 2, T()) * (1 - smooth(DAY2 + 9, DAY2 + 13, T())) : 0 })} />
    {MEM.map((p, i) => <Cell key={'m' + i} kind="memB" seed={i + 5} f={() => ({ p, s: i < 2 ? smooth(9 + i, 13 + i, T()) : again(T()) ? smooth(DAY2 + 6, DAY2 + 10, T()) : 0, glow: again(T()) ? 0.7 * smooth(DAY2 + 0.2, DAY2 + 1, T()) * (1 - smooth(DAY2 + 3, DAY2 + 6, T())) : 0 })} />)}
    {PLASMA.map((p, i) => <Cell key={'p' + i} kind="plasma" seed={i + 9} f={() => { const s = plasma(i, T()), from = i < 4 && !again(T()) ? BA : MEM[i % 2]; return { p: mix(from, p, smooth(0, 0.9, s)), s: s * 0.85, glow: 0.1 } }} />)}
    {PLASMA_B.map((p, i) => <Cell key={'q' + i} kind="plasma" seed={i + 23} f={() => { const s = other(T()) ? smooth(DAY2 + 4 + i * 0.6, DAY2 + 8 + i * 0.6, T()) * (1 - 0.999 * smooth(DAY2 + 19, DAY2 + 26, T())) : 0; return { p: mix(BB, p, smooth(0, 0.9, s)), s: s * 0.85 } }} />)}
    {/* 抗 A 抗体：个数跟着抗体水平走，每 2 个单位画一个 */}
    <Swarm geo={GEO.antibody()} n={SLOTS.length} color={COLOR.antibody} glow={0.45} f={(i, o, c) => { const k = clamp(A() / 2 - i), d = drift(i, c, 0.25); o.position.set(SLOTS[i][0] + d[0], SLOTS[i][1] + d[1], SLOTS[i][2] + d[2]); o.rotation.set(Math.sin(c * 0.3 + i) * 0.5, c * 0.25 + i * 1.3, i); o.scale.setScalar(0.95 * k) }} />
    <Swarm geo={GEO.antibody()} n={SLOTS_B.length} color={COLOR.other} glow={0.45} f={(i, o, c) => { const k = clamp(B() / 2 - i), d = drift(i + 50, c, 0.2); o.position.set(SLOTS_B[i][0] + d[0], SLOTS_B[i][1] + d[1], SLOTS_B[i][2] + d[2]); o.rotation.set(Math.sin(c * 0.3 + i) * 0.5, c * 0.25 + i * 1.3, i); o.scale.setScalar(0.95 * k) }} />
    {/* 注射进来的抗原：A 是红色的病毒，B 是蓝色的。抗体多起来以后被清掉 */}
    <Swarm geo={GEO.virus()} n={12} color={COLOR.virus} f={(i, o, c) => {
      const t = T(), two = i >= 6, t0 = two ? DAY2 : 0, on = two ? again(t) : t > 0, lag = two ? 2 : 6
      const to: V3 = two ? [MEM[i % 2][0] - 1.6 + (i % 3) * 0.9, MEM[i % 2][1] + 1.9 - (i % 2) * 3.4, ZN + 1.2] : [BA[0] + 1.4 + (i % 3) * 1.0, BA[1] - 2.6 + (i % 2) * 4.4 - (i % 3) * 0.4, ZN + 1], d = drift(i, c, 0.16)
      const p = mix([X - 13 - i * 0.5, to[1] + 1, ZN + 1.5], to, smooth(t0 + 0.1, t0 + 1.6, t)); o.position.set(p[0] + d[0], p[1] + d[1], p[2]); o.rotation.set(i, c * 0.4 + i, 0); o.scale.setScalar(on ? 0.9 * (1 - smooth(t0 + lag, t0 + lag + 4, t)) : 0)
    }} />
    <Swarm geo={GEO.virus()} n={6} color={COLOR.other} f={(i, o, c) => {
      const t = T(), to: V3 = [BB[0] + 1.6 + (i % 3) * 1.0, BB[1] - 1.9 + (i % 2) * 3.6, ZN + 1.2], d = drift(i + 9, c, 0.16), p = mix([X - 13 - i * 0.5, to[1] - 1, ZN + 1.5], to, smooth(DAY2 + 0.1, DAY2 + 1.6, t))
      o.position.set(p[0] + d[0], p[1] + d[1], p[2]); o.rotation.set(i, c * 0.4 + i, 0); o.scale.setScalar(other(t) ? 0.9 * (1 - smooth(DAY2 + 6, DAY2 + 11, t)) : 0)
    }} />
  </group>
}

const curve = (second: Second | null, antigen: string, upto: number) => Array.from({ length: DAYS5 * 2 + 1 }, (_, i) => i / 2).filter(d => d <= upto + 1e-9).map(d => [d, antibody(d, shots5(second), antigen)] as [number, number])

export default function Lesson5() {
  const [phase, setPhase] = useState(0)                    // 0 还没打针；1 打了第一针；2 打了第二针
  const [pick, setPick] = useState<Second>('same')
  const [got, setGot] = useState<string[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:5', TASKS)
  const t = story.now, second = phase === 2 ? pick : null
  const a = antibody(t, shots5(second), 'A'), b = antibody(t, shots5(second), 'B')
  useEffect(() => {
    if (story.busy) return
    const id = phase === 1 && t >= DAY2 ? 'first' : phase === 2 && t >= DAYS5 ? pick : null
    if (id && !got.includes(id)) setGot([...got, id])
  }, [story.busy, phase])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => got.includes(id)) }, [got])   // eslint-disable-line react-hooks/exhaustive-deps
  const first = () => { if (phase !== 0 || story.busy) return; setPhase(1); story.play(DAY2, SPEED) }
  const again = () => { if (phase !== 1 || story.busy) return; setPhase(2); story.play(DAYS5, SPEED) }
  const choose = (s: Second) => { setPick(s); if (phase === 2) { setPhase(1); story.jump(DAY2) } }
  const resetAll = () => { setPhase(0); setPick('same'); setGot([]); story.reset(); T.reset() }
  const task = T.current, day = Math.floor(t)
  const { hint, next, want }: { hint: string; next: 'first' | 'again' | 'pick' | null; want?: Second } = (() => {
    if (story.busy) return { hint: phase === 1 ? `第一针之后：第 ${day} 天，抗体水平 ${a.toFixed(1)}` : pick === 'same' ? `第二针打的还是抗原 A：第 ${day} 天，抗体水平 ${a.toFixed(1)}` : `第二针换成了抗原 B：第 ${day} 天，抗 B 抗体 ${b.toFixed(1)}`, next: null }
    if (!task) return { hint: '再次遇到同种抗原，记忆细胞让应答更快、更强。', next: null }
    if (phase === 0) return { hint: '淋巴结里有两个 B 细胞，各认一种抗原。按“注射抗原 A”', next: 'first' }
    if (task.id === 'first') return { hint: '按“注射抗原 A”', next: 'first' }
    const need: Second = task.id === 'same' ? 'same' : 'other'
    if (pick !== need) return { hint: got.includes('same') ? `第二针只用 ${T2.peakAfter} 天就到峰值约 ${P2.level.toFixed(0)}。把第二针换成抗原 B` : '先把第二针换回抗原 A', next: 'pick', want: need }
    if (phase === 2) return { hint: '把第二针换成抗原 B', next: 'pick', want: need }
    return need === 'same' ? { hint: `第一针：第 ${T1.lag} 天后才有抗体，第 ${T1.peakAfter} 天到峰值 ${P1.level.toFixed(0)}。今天第 ${DAY2} 天，按“注射第二针”`, next: 'again' } : { hint: `时间回到第 ${DAY2} 天。这回第二针打抗原 B，按“注射第二针”`, next: 'again' }
  })()
  const labels: Label[] = [
    { id: 'ba', at: [BA[0], BA[1] + 2.1, BA[2]], ax: 0.5, className: 'scene-name -translate-y-full', children: '认抗原 A 的 B 细胞' },
    { id: 'th', at: [TH[0] - 1.9, TH[1], TH[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '辅助性 T 细胞' },
    { id: 'bb', at: [BB[0], BB[1] - 2.0, BB[2]], ax: 0.5, className: 'scene-name', children: '认抗原 B 的 B 细胞' },
    { id: 'mem', at: [MEM[1][0] + 0.2, MEM[1][1] - 1.9, MEM[1][2]], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: t > 13 ? 1 : 0 }, children: '记忆 B 细胞' },
    { id: 'pl', at: [PLASMA[1][0] + 1.4, PLASMA[1][1] + 2.0, PLASMA[1][2]], ax: 0.5, className: 'scene-name -translate-y-full transition-opacity', style: { opacity: (t > 8 && t < 22) || (second === 'same' && t > DAY2 + 3) ? 1 : 0 }, children: '浆细胞' },
    { id: 'ab', at: [X + 6.4, 5.4, ZN + 2], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: a >= 0.5 ? 1 : 0 }, children: <><small>抗 A 抗体</small>{a.toFixed(1)}</> },
    { id: 'abb', at: [X + 5.6, -6.2, ZN + 2], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: b >= 0.5 ? 1 : 0 }, children: <><small>抗 B 抗体</small>{b.toFixed(1)}</> },
  ]
  const series = [
    ...(got.includes('same') && second !== 'same' ? [{ pts: curve('same', 'A', DAYS5), color: COLOR.antibody, faint: true }] : []),
    { pts: curve(second, 'A', t), color: COLOR.antibody },
    { pts: curve(second, 'B', t).filter(p => p[0] >= DAY2), color: COLOR.other },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="注射"
      stage={<Room at={phase === 0 ? 'fiveA' : 'fiveL'} labels={labels}><Scene5 story={story} second={second} /></Room>}
      lesson={<LessonBlock no="5" title="二次免疫" concept="再次遇到同种抗原：更快、更强" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>初次接触抗原时，B 细胞要经过活化、分裂、分化才有浆细胞，所以抗体出现得晚、量也少。这个过程留下了<b className="text-white">记忆细胞</b>，它们可以在抗原消失后存活几年甚至几十年。</p>
          <p className="mt-2">再次接触<b className="text-white">同种抗原</b>时，记忆细胞迅速增殖、分化，很快产生大量浆细胞和抗体：二次免疫比初次免疫更快、更强。</p>
          <p className="mt-2">记忆细胞只认原来那一种抗原。换一种抗原进来，对它来说仍然是初次免疫。</p>
          <p className="mt-2 text-white/60">图中记忆细胞外面的金色细环是为了区分画的标记，细胞上没有这个结构。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三条曲线都读过了" title="二次免疫更快、更强，而且只针对同一种抗原" text={`第一针后第 ${T1.peakAfter} 天到峰值 ${P1.level.toFixed(0)}；第二针打同种抗原，${T2.peakAfter} 天就到峰值约 ${P2.level.toFixed(0)}，是第一次的 ${(P2.level / P1.level).toFixed(0)} 倍多。第二针换成抗原 B，抗 B 抗体照样要 ${T1.peakAfter} 天才到 ${PB.level.toFixed(0)}。`} notes="抗体水平是相对值；天数和倍数是示意模型，不同抗原、不同的人差别很大。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`第 ${day} 天 · 抗 A 抗体水平`} value={a.toFixed(1)} unit="相对值" />
          <div className="mt-3"><Chart x={[0, DAYS5]} y={[0, 70]} yTicks={[0, 10, 30, 50, 70]} xTicks={[0, 14, 28, 42, 56, 70]} series={series} marks={[...(phase >= 1 ? [{ t: 0, label: '第一针' }] : []), ...(phase === 2 ? [{ t: DAY2, label: '第二针' }] : [])]} dots={[phase ? [t, a] : null, second === 'other' && t > DAY2 ? [t, b] : null]} xLabel="时间 / 天" yLabel="抗体水平（相对值）" h={185} /></div>
          <H>读曲线</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="第一针 A" text={got.includes('first') ? `${T1.lag} 天后出现，${T1.peakAfter} 天到峰值 ${P1.level.toFixed(0)}` : '—'} seen={got.includes('first')} />
            <Row wide name="第二针 A" text={got.includes('same') ? `${T2.lag} 天后上升，${T2.peakAfter} 天到峰值 ${P2.level.toFixed(0)}` : '—'} seen={got.includes('same')} />
            <Row wide name="第二针 B" text={got.includes('other') ? `${T1.lag} 天后出现，${T1.peakAfter} 天到峰值 ${PB.level.toFixed(0)}` : '—'} seen={got.includes('other')} />
          </div>
          <Legend items={[[COLOR.antibody, '抗 A 抗体'], [COLOR.other, '抗 B 抗体'], [COLOR.memB, '记忆 B 细胞'], [COLOR.plasma, '浆细胞']]} />
        </Glass>
      }
      actions={<>
        <LabButton primary={phase === 0} pulse={next === 'first'} onClick={first} disabled={phase !== 0 || story.busy}>注射抗原 A</LabButton>
        <LabButton primary={phase !== 0} pulse={next === 'again'} onClick={again} disabled={phase !== 1 || story.busy}>注射第二针</LabButton>
      </>}
      extras={
        <Control label={`第二针（第 ${DAY2} 天）打什么`}>
          <Segmented label="第二针打什么" pulse={next === 'pick'} want={want ?? null} value={pick} disabled={story.busy || phase === 0} onChange={s => choose(s as Second)} options={[{ value: 'same', label: '抗原 A' }, { value: 'other', label: '抗原 B' }]} />
        </Control>
      }
    />
  )
}
