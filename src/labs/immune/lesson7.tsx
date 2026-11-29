// 免疫调节 · 第 7 课 免疫失调：过敏（再次接触过敏原才发作）、自身免疫病（抗体结合到自身细胞上）、艾滋病（HIV 侵染辅助性 T 细胞）。三种各走一遍。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, GEO, Swarm, aim, drift } from './cells'
import { clamp, mix, smooth, sphereDirs, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { AIDS_LINE, AUTO, DISORDERS, HISTAMINE, HIV_YEARS, IGE, allergy, hiv, type Disorder } from './physics'
import { Big, Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { MUCOSA_X, MUCOSA_Y, Room } from './world'

const TASKS: Task[] = [
  { id: 'a1', text: '过敏：第一次接触过敏原，看有没有症状', note: `产生的抗体吸附在细胞表面（${IGE} 个），没有症状` },
  { id: 'a2', text: '过敏：再次接触同一种过敏原', note: '过敏原和细胞表面的抗体结合，细胞释放组胺等物质，引起过敏反应' },
  { id: 'auto', text: '自身免疫病：看抗体都结合到了哪里', note: `${AUTO.antibodies} 个抗体里有 ${AUTO.onSelf} 个结合到自身细胞上：敌我不分` },
  { id: 'hiv', text: '艾滋病：快进十年，读辅助性 T 细胞的数量', note: `第 1 年 ${hiv(1).t}，第 8 年降到 ${hiv(8).t} 个/μL：HIV 主要侵染辅助性 T 细胞` },
]
const X = MUCOSA_X, Z = -2
const END: Record<Disorder, number[]> = { allergy: [0, 6.5, 13.5], auto: [0, 6], hiv: [0, HIV_YEARS] }
const KEYS = Object.keys(DISORDERS) as Disorder[]

// ---------- 过敏 ----------
const MAST: V3 = [X + 1.2, -0.6, Z], PLASMA: V3 = [X - 6.6, -2.4, Z + 0.3]
const IGE_DIRS = sphereDirs(IGE, 0.5).map(d => [d[0], d[1], Math.abs(d[2]) * 0.6 + 0.25] as V3).map(d => { const l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l] as V3 })
function Allergy({ story }: { story: Story }) {
  const T = () => story.ref.current
  /** 第 i 粒花粉：前 5 粒是第一次接触，后 5 粒是再次接触 */
  const pollen = (i: number, t: number): { p: V3; s: number } => {
    const two = i >= 5, t0 = two ? 7 : 0.2, from: V3 = [X - 5 + (i % 5) * 2.6, MUCOSA_Y + 7.5, Z + 0.4]
    if (!two) { const to: V3 = [PLASMA[0] + 1.2 + (i % 3) * 1.1, PLASMA[1] + 2.6 + (i % 2) * 1.1, Z + 1.2]; return { p: mix(from, to, smooth(t0, t0 + 2.4, t)), s: t > 0 ? 1 - smooth(4.6, 6, t) : 0 } }
    const d = IGE_DIRS[(i - 5) * 2], to: V3 = [MAST[0] + d[0] * 3.25, MAST[1] + d[1] * 3.25, MAST[2] + d[2] * 3.25]
    return { p: mix(from, to, smooth(t0, t0 + 2.2, t)), s: t > t0 ? 1 : 0 }
  }
  return <group>
    <Cell kind="mast" seed={2} still f={() => ({ p: MAST, glow: 0.5 * smooth(9.2, 10, T()) * (1 - smooth(12, 13.5, T())) })} />
    <Cell kind="plasma" seed={4} f={() => ({ p: PLASMA, glow: 0.3 * smooth(2.2, 3, T()) * (1 - smooth(4.5, 5.5, T())) })} />
    <Swarm geo={GEO.pollen()} n={10} color={COLOR.pollen} f={(i, o, c) => { const q = pollen(i, T()), d = drift(i, c, 0.05); o.position.set(q.p[0] + d[0], q.p[1] + d[1], q.p[2]); o.rotation.set(c * 0.3 + i, c * 0.2, i); o.scale.setScalar(q.s) }} />
    {/* 抗体从浆细胞出来，柄的一头吸附在肥大细胞表面，两条臂朝外 */}
    <Swarm geo={GEO.antibody()} n={IGE} color={COLOR.antibody} glow={0.45} f={(i, o) => {
      const d = IGE_DIRS[i], on: V3 = [MAST[0] + d[0] * 2.0, MAST[1] + d[1] * 2.0, MAST[2] + d[2] * 2.0], out: V3 = [MAST[0] + d[0] * 4, MAST[1] + d[1] * 4, MAST[2] + d[2] * 4]
      const u = smooth(2.6 + i * 0.1, 5 + i * 0.1, T()), p = mix([PLASMA[0] + 1.6, PLASMA[1] + 0.4, PLASMA[2] + 1.2], on, u)
      aim(o, p, [p[0] + out[0] - on[0], p[1] + out[1] - on[1], p[2] + out[2] - on[2]]); o.scale.setScalar(u > 0 ? 0.95 : 0)
    }} />
    {/* 组胺：从肥大细胞里一粒粒放出来，往四周散 */}
    <Swarm geo={GEO.dot()} n={HISTAMINE} color={COLOR.histamine} glow={1.1} f={(i, o, c) => { const a = i * 2.4, b = (i % 5) * 0.6 - 1.2, u = smooth(9.4 + (i % 10) * 0.12, 12.2 + (i % 10) * 0.12, T()), r = 1.6 + u * (2.6 + (i % 4) * 0.8), d = drift(i, c, 0.1); o.position.set(MAST[0] + Math.cos(a) * Math.cos(b) * r + d[0], MAST[1] + Math.sin(b) * r + d[1], MAST[2] + 0.8 + Math.sin(a) * Math.cos(b) * r * 0.5); o.scale.setScalar(u > 0 ? 0.15 : 0) }} />
  </group>
}

// ---------- 自身免疫病 ----------
const HEART: V3[] = [[X + 5.2, 1.9, Z], [X + 5.6, -2.5, Z + 0.2]], PLASMA2: V3 = [X - 0.6, -4.6, Z + 0.4]
/** 两串链球菌：每串五个球连成一条 */
const COCCI: V3[] = Array.from({ length: 10 }, (_, i) => { const s = i < 5 ? 0 : 1, k = i % 5; return [X - 8.2 + k * 0.92 + s * 1.2, (s ? -1.6 : 2.2) + Math.sin(k * 1.1 + s) * 0.35, Z + 0.6] })
/** 心肌细胞表面、和链球菌相似的分子：每个细胞四处 */
const KNOBS: V3[] = HEART.flatMap((h, c) => [[-1.9, 1.15], [-0.4, 1.4], [1.3, 1.3], [0.2, -1.4]].map(([dx, dy]) => [h[0] + dx, h[1] + dy * (c ? 0.95 : 1), h[2] + 1.0] as V3))
function Auto({ story }: { story: Story }) {
  const T = () => story.ref.current
  return <group>
    {HEART.map((p, i) => <Cell key={i} kind="heart" seed={i + 2} still f={() => ({ p, glow: 0.5 * smooth(4.6, 5.6, T()) })} />)}
    <Cell kind="plasma" seed={6} f={() => ({ p: PLASMA2, glow: 0.3 * smooth(0.4, 1.2, T()) * (1 - smooth(3, 4, T())) })} />
    <Swarm geo={GEO.dot()} n={10} color={COLOR.germ} glow={0.25} f={(i, o, c) => { const d = drift(i < 5 ? 0 : 1, c, 0.12); o.position.set(COCCI[i][0] + d[0], COCCI[i][1] + d[1], COCCI[i][2]); o.scale.setScalar(0.5) }} />
    {/* 链球菌表面的分子（橙色小突起），心肌细胞表面也有长得很像的 */}
    <Swarm geo={GEO.dot()} n={10 + KNOBS.length} color="#ff8f3d" glow={0.9} f={(i, o, c) => { if (i < 10) { const d = drift(i < 5 ? 0 : 1, c, 0.12); o.position.set(COCCI[i][0] + d[0], COCCI[i][1] + d[1] + 0.5, COCCI[i][2] + 0.25) } else o.position.set(...KNOBS[i - 10]); o.scale.setScalar(0.17) }} />
    <Swarm geo={GEO.antibody()} n={AUTO.antibodies} color={COLOR.antibody} glow={0.45} f={(i, o, c) => {
      const self = i >= AUTO.onGerm, u = smooth(1 + i * 0.16, 3.8 + i * 0.16, T())
      const d = drift(self ? 5 : i < 4 ? 0 : 1, c, self ? 0 : 0.12), tgt: V3 = self ? KNOBS[(i - AUTO.onGerm) * 2 % KNOBS.length] : [COCCI[[0, 2, 3, 4, 5, 6, 8, 9][i]][0] + d[0], COCCI[[0, 2, 3, 4, 5, 6, 8, 9][i]][1] + 0.5 + d[1], COCCI[0][2] + 0.25]
      const to: V3 = [tgt[0] + (self ? 0 : 0.1), tgt[1] + (self ? 0.25 : 0.95), tgt[2] + (self ? 1.0 : 0.2)]
      aim(o, mix([PLASMA2[0], PLASMA2[1] + 0.6, PLASMA2[2] + 1.4], to, u), tgt); o.scale.setScalar(u > 0 ? 0.9 : 0)
    }} />
  </group>
}

// ---------- 艾滋病 ----------
const TH: V3[] = Array.from({ length: 10 }, (_, i) => [X - 6.6 + (i % 5) * 3.4 + (i >= 5 ? 1.5 : 0), i < 5 ? 2.2 : -1.9, Z + (i >= 5 ? 0.8 : -0.4)])
/** 细胞死去的先后：编号大的先消失 */
function Hiv({ story }: { story: Story }) {
  const T = () => story.ref.current
  return <group>
    {TH.map((p, i) => <Cell key={i} kind="th" seed={i + 1} f={() => ({ p, s: clamp(hiv(T()).t / 100 - i + 0.5) })} />)}
    {/* HIV：个数跟着浓度走，每 5 个单位画一个 */}
    <Swarm geo={GEO.virus()} n={20} color={COLOR.hiv} f={(i, o, c) => { const k = clamp(hiv(T()).virus / 5 - i), cell = TH[(i * 3) % 10], a = i * 2.1, d = drift(i, c, 0.25); o.position.set(cell[0] + Math.cos(a) * 2.2 + d[0], cell[1] + Math.sin(a) * 2.0 + d[1] - (i % 3) * 0.5, cell[2] + 1.2 + d[2]); o.rotation.set(i, c * 0.5 + i, 0); o.scale.setScalar(0.8 * k) }} />
  </group>
}

export default function Lesson7() {
  const [kind, setKind] = useState<Disorder>('allergy')
  const [stage, setStage] = useState(0)
  const [seen, setSeen] = useState<string[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:7', TASKS)
  const end = END[kind], last = end.length - 1, t = story.now, arrived = !story.busy
  useEffect(() => {
    if (!arrived || stage === 0) return
    const id = kind === 'allergy' ? (stage === 1 ? 'a1' : 'a2') : kind
    if (!seen.includes(id)) setSeen([...seen, id])
  }, [arrived, stage])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => seen.includes(id)) }, [seen])   // eslint-disable-line react-hooks/exhaustive-deps
  const step = () => { if (story.busy || stage >= last) return; story.play(end[stage + 1], kind === 'hiv' ? 0.9 : 1); setStage(stage + 1) }
  const swap = (k: Disorder) => { setKind(k); setStage(0); story.reset() }
  const resetAll = () => { setKind('allergy'); setStage(0); setSeen([]); story.reset(); T.reset() }
  const task = T.current, need: Disorder | null = !task ? null : task.id === 'a1' || task.id === 'a2' ? 'allergy' : task.id as Disorder
  const h = hiv(kind === 'hiv' ? t : 0), al = allergy(kind === 'allergy' ? stage - (story.busy ? 1 : 0) : 0)
  const { hint, next, want }: { hint: string; next: 'step' | 'kind' | null; want?: Disorder } = (() => {
    if (story.busy) return { hint: kind === 'allergy' ? (stage === 1 ? '花粉里的过敏原进来了，浆细胞产生抗体…' : '同一种过敏原又来了，搭在细胞表面的抗体上…') : kind === 'auto' ? '浆细胞产生的抗体出动了…' : `感染后第 ${t.toFixed(1)} 年：辅助性 T 细胞 ${h.t} 个/μL`, next: null }
    if (!need) return { hint: '免疫过强或不足，都会生病。', next: null }
    if (kind !== need) return { hint: need === 'auto' ? `再次接触才发作。换成“自身免疫病”` : need === 'hiv' ? `${AUTO.antibodies} 个抗体里有 ${AUTO.onSelf} 个结合到了自身的细胞上。换成“艾滋病”` : '先换回“过敏”', next: 'kind', want: need }
    if (kind === 'allergy') return stage === 0 ? { hint: '黏膜下面有一个肥大细胞。按“下一步”，让人第一次接触花粉', next: 'step' } : { hint: `抗体吸附在了肥大细胞表面，一共 ${IGE} 个，人没有症状。按“下一步”，再接触一次`, next: 'step' }
    if (kind === 'auto') return { hint: '左边是链球菌，右边是心肌细胞，表面有长得很像的分子。按“下一步”，让浆细胞产生抗体', next: 'step' }
    return { hint: '这里有十个辅助性 T 细胞。按“下一步”，让 HIV 进来，快进十年', next: 'step' }
  })()
  const labels: Label[] = kind === 'allergy' ? [
    { id: 'ep', at: [X - 11, MUCOSA_Y + 2, Z], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '黏膜上皮' },
    { id: 'ma', at: [MAST[0], MAST[1] - 3.2, MAST[2]], ax: 0.5, className: 'scene-name', children: '肥大细胞' },
    { id: 'pl', at: [PLASMA[0], PLASMA[1] - 2.2, PLASMA[2]], ax: 0.5, className: 'scene-name', children: '浆细胞' },
    { id: 'ig', at: [MAST[0] + 3.0, MAST[1] + 2.4, MAST[2]], ax: 0, className: 'scene-tag transition-opacity', style: { opacity: t > 5 ? 1 : 0 }, children: <><small>吸附的抗体</small>{IGE} 个</> },
    { id: 'hi', at: [MAST[0] + 4.4, MAST[1] - 2.2, MAST[2]], ax: 0, className: 'scene-tag key transition-opacity', style: { opacity: t > 10.2 ? 1 : 0 }, children: '释放组胺等物质' },
  ] : kind === 'auto' ? [
    { id: 'co', at: [X - 6, 3.6, Z], ax: 0.5, className: 'scene-name -translate-y-full', children: '链球菌' },
    { id: 'he', at: [HEART[0][0], HEART[0][1] + 2.2, Z], ax: 0.5, className: 'scene-name -translate-y-full', children: '心肌细胞（自身的细胞）' },
    { id: 'pl', at: [PLASMA2[0], PLASMA2[1] - 2.1, PLASMA2[2]], ax: 0.5, className: 'scene-name', children: '浆细胞' },
    { id: 'g', at: [X - 6.4, -3.2, Z], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: t > 4.6 ? 1 : 0 }, children: <><small>结合病菌</small>{AUTO.onGerm} 个</> },
    { id: 's', at: [HEART[1][0] + 0.6, HEART[1][1] - 2.3, Z], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: t > 5.2 ? 1 : 0 }, children: <><small>结合自身细胞</small>{AUTO.onSelf} 个</> },
  ] : [
    { id: 'th', at: [TH[2][0], TH[2][1] + 2.2, Z], ax: 0.5, className: 'scene-name -translate-y-full', children: '辅助性 T 细胞' },
    { id: 'n', at: [X, -4.6, Z + 1], ax: 0.5, className: 'scene-tag key', children: <><small>辅助性 T 细胞</small>{h.t} 个/μL</> },
  ]
  const yrs = Array.from({ length: 81 }, (_, i) => i / 8).filter(y => y <= t + 1e-9)
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={DISORDERS[kind].name}
      stage={<Room at="seven" labels={labels}>{kind === 'allergy' ? <Allergy story={story} /> : kind === 'auto' ? <Auto story={story} /> : <Hiv story={story} />}</Room>}
      lesson={<LessonBlock no="7" title="免疫失调" concept="免疫过强或不足，都会生病" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">过敏反应</b>：已免疫的机体再次接触相同的抗原时发生的、引发组织损伤或功能紊乱的免疫反应。第一次接触过敏原时产生的抗体吸附在某些细胞表面；再次接触时，这些细胞释放出组胺等物质，引起毛细血管扩张、血管壁通透性增强、平滑肌收缩和腺体分泌增多。</p>
          <p className="mt-2"><b className="text-white">自身免疫病</b>：免疫系统对自身成分发生反应，造成组织和器官损伤，如风湿性心脏病、类风湿关节炎、系统性红斑狼疮。</p>
          <p className="mt-2"><b className="text-white">免疫缺陷病</b>：机体免疫功能不足或缺乏。艾滋病由人类免疫缺陷病毒（HIV）引起，HIV 主要侵染辅助性 T 细胞。主要通过性接触、血液和母婴三条途径传播。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种情况都看过了" title="免疫功能过强、敌我不分、不足，都是免疫失调" text={`过敏：第一次接触只留下吸附在细胞表面的抗体，再次接触才释放组胺。自身免疫病：抗体把自身细胞当成了病菌。艾滋病：辅助性 T 细胞从感染第 1 年的 ${hiv(1).t} 降到第 8 年的 ${hiv(8).t} 个/μL，体液免疫和细胞免疫都跟着垮掉。`} notes="细胞和抗体的个数是示意的；辅助性 T 细胞和 HIV 的两条曲线是简化的示意，各人的病程差别很大。" />}
      panel={
        <Glass className="px-4 py-4">
          {kind === 'allergy' && <>
            <Big label="细胞表面吸附的抗体" value={t > 5 ? IGE : 0} unit="个" />
            <H>两次接触</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="第一次接触" text={seen.includes('a1') || (stage >= 1 && arrived) ? '产生抗体，没有症状' : '—'} seen={seen.includes('a1')} on={stage === 1} />
              <Row wide name="再次接触" text={al.symptom || seen.includes('a2') ? '释放组胺，出现症状' : '—'} seen={al.symptom || seen.includes('a2')} on={stage === 2} />
            </div>
            <H>组胺等物质引起</H>
            <p className="rounded-xl bg-white/6 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">毛细血管扩张、血管壁通透性增强、平滑肌收缩、腺体分泌增多：打喷嚏、流鼻涕、起疹子。</p>
            <Legend items={[[COLOR.pollen, '过敏原（花粉）'], [COLOR.antibody, '抗体'], [COLOR.histamine, '组胺']]} />
          </>}
          {kind === 'auto' && <>
            <Big label="结合到自身细胞上的抗体" value={t > 5.2 ? AUTO.onSelf : 0} unit="个" />
            <H>{AUTO.antibodies} 个抗体的去向</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="结合链球菌" text={t > 4.6 ? `${AUTO.onGerm} 个` : '—'} seen={t > 4.6} />
              <Row wide name="结合心肌细胞" text={t > 5.2 ? `${AUTO.onSelf} 个` : '—'} seen={t > 5.2} on={t > 5.2} />
            </div>
            <H>为什么会认错</H>
            <p className="rounded-xl bg-white/6 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">链球菌表面的一种分子（橙色）和心脏瓣膜上的一种物质结构很像。针对链球菌的抗体，也结合到了自身的细胞上：风湿性心脏病。</p>
            <Legend items={[[COLOR.germ, '链球菌'], ['#e98a8a', '心肌细胞'], [COLOR.antibody, '抗体']]} />
          </>}
          {kind === 'hiv' && <>
            <Big label={`感染后第 ${t.toFixed(1)} 年 · 辅助性 T 细胞`} value={h.t} unit="个/μL" />
            <div className="mt-3"><Chart x={[0, HIV_YEARS]} y={[0, 1000]} yTicks={[0, 200, 500, 1000]} xTicks={[0, 2, 4, 6, 8, 10]} series={[{ pts: yrs.map(y => [y, hiv(y).t]), color: COLOR.th }, { pts: yrs.map(y => [y, hiv(y).virus * 10]), color: COLOR.hiv, dash: true }]} lines={[{ v: AIDS_LINE, label: `${AIDS_LINE}：艾滋病期` }]} dots={[stage ? [t, h.t] : null]} xLabel="感染后 / 年" yLabel="辅助性 T 细胞 / (个/μL)" /></div>
            <H>读曲线</H>
            <div className="flex flex-col gap-1.5">
              <Row wide name="第 1 年" text={t >= 1 ? `${hiv(1).t} 个/μL` : '—'} seen={t >= 1} />
              <Row wide name="第 8 年" text={t >= 8 ? `${hiv(8).t} 个/μL` : '—'} seen={t >= 8} on={t >= 8} />
              <Row wide name="第 10 年" text={t >= 10 ? `${hiv(10).t} 个/μL` : '—'} seen={t >= 10} />
            </div>
            <Legend items={[[COLOR.th, '辅助性 T 细胞'], [COLOR.hiv, 'HIV 浓度（虚线，相对值）']]} />
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'step'} onClick={step} disabled={story.busy || stage >= last}>下一步</LabButton>
      </>}
      extras={
        <Control label="哪一种免疫失调">
          <Segmented label="哪一种免疫失调" pulse={next === 'kind'} want={want ?? null} value={kind} disabled={story.busy} onChange={k => swap(k as Disorder)} options={KEYS.map(k => ({ value: k, label: DISORDERS[k].name }))} />
        </Control>
      }
    />
  )
}
