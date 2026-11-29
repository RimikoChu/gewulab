// 免疫调节 · 第 4 课 细胞免疫：病毒钻进了细胞，抗体够不着。细胞毒性 T 细胞识别靶细胞、分裂、把靶细胞裂解，病毒暴露出来再由抗体结合、被吞噬。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, GEO, Swarm, aim, drift, type Pose } from './cells'
import { mix, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BURST, FREE_VIRUS, INFECTED, T_DIVISIONS, cellular, type Agent } from './physics'
import { Big, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room, TISSUE_X } from './world'

const C = cellular('ctl'), A = cellular('antibody')
const TASKS: Task[] = [
  { id: 'ab', text: '先派抗体去，数被感染的细胞还剩几个', note: `抗体结合了细胞外的 ${A.bound} 个病毒，可是进不了细胞：被感染的还是 ${A.infectedLeft} 个` },
  { id: 'rec', text: '换细胞毒性 T 细胞，让它识别靶细胞', note: '靶细胞膜表面的某些分子发生了变化，细胞毒性 T 细胞识别这个信号' },
  { id: 'div', text: `让它分裂 ${T_DIVISIONS} 次，数一数有几个`, note: `${C.ctl} 个：${C.killers} 个新的细胞毒性 T 细胞，${C.memory} 个记忆 T 细胞` },
  { id: 'lyse', text: '裂解靶细胞', note: `${C.lysed} 个靶细胞裂解，里面的病毒暴露出来` },
  { id: 'clean', text: '让抗体结合暴露出来的病毒', note: '抗体和病毒结合，再被巨噬细胞吞噬' },
]
const X = TISSUE_X, Z = -1.6
const END: Record<Agent, number[]> = { antibody: [0, 5], ctl: [0, 4, 9.2, 15, 21.5] }
/** 六个被感染的细胞：两排三列 */
const TARGET: V3[] = Array.from({ length: INFECTED }, (_, i) => [X - 2.2 + (i % 3) * 5.1, i < 3 ? 2.35 : -2.35, Z])
const CTL0: V3 = [X - 9.6, -0.8, Z + 0.6], TH: V3 = [X - 12.8, -4.6, Z - 0.4], MAC0: V3 = [X + 7.8, -5.4, Z + 1.2], MAC1: V3 = [X + 2.6, -5.9, Z + 1.8]
/** 分裂出来的八个细胞毒性 T 细胞先排在左边：上下两排各四个，第一次分裂分成上下两排；下排右边两个是记忆 T 细胞 */
const STAGE: V3[] = Array.from({ length: 8 }, (_, i) => [X - 14.4 + (i % 4) * 2.75, i < 4 ? 3.7 : 0.6, Z + 0.6 - (i % 2) * 0.35])
const gen = (d: number, j: number): V3 => { if (d === 0) return CTL0; const mine = STAGE.filter((_, i) => (i >> (3 - d)) === j); return [0, 1, 2].map(k => mine.reduce((s, p) => s + p[k], 0) / mine.length) as V3 }
const T_DIV = 5.2, GAP = 1.2
/** 贴上靶细胞时停在哪：在它朝镜头这一面的左上方 */
const dock = (i: number): V3 => [TARGET[i][0] - 1.3, TARGET[i][1] + 0.9, TARGET[i][2] + 2.5]
function ctlAt(i: number, t: number): { p: V3; show: boolean; morph: number; d: number } {
  const d = t < T_DIV ? 0 : Math.min(3, Math.floor((t - T_DIV) / GAP) + 1)
  if (i % (1 << (3 - d)) !== 0) return { p: CTL0, show: false, morph: 0, d }
  if (d === 0) return { p: mix(CTL0, [TARGET[0][0] - 2.9, TARGET[0][1] + 0.1, Z + 1.4], smooth(0.6, 2.6, t) * (1 - smooth(4.2, 5.2, t))), show: true, morph: 0, d }
  let p = mix(gen(d - 1, i >> (4 - d)), gen(d, i >> (3 - d)), smooth(0, 1, (t - (T_DIV + (d - 1) * GAP)) / 0.95))
  // 裂解以后，它就留在原来靶细胞的位置上（往里让一点，让出前面的病毒）
  if (i < 6) p = mix(mix(p, dock(i), smooth(9.4 + i * 0.12, 11.2 + i * 0.12, t)), [TARGET[i][0] - 0.3, TARGET[i][1] + 0.2, Z + 0.2], smooth(13.8 + i * 0.15, 15.6 + i * 0.15, t))
  return { p, show: true, morph: i >= 6 ? smooth(8.5, 9.2, t) : 0, d }
}
const lysis = (i: number, t: number) => smooth(11.8 + i * 0.15, 13.6 + i * 0.15, t)
/** 细胞外游离的八个病毒在哪 */
const FREE: V3[] = Array.from({ length: FREE_VIRUS }, (_, i) => [i > 5 ? X - 5.6 + (i - 6) * 1.7 : X + 6.2 + (i % 2) * 1.7, i > 5 ? -5.6 + (i - 6) * 0.5 : 5.0 - (i >> 1) * 2.7 + (i % 2) * 0.9, Z + 1.6 + (i % 2) * 1.0])
/** 靶细胞裂解后，原来在里面的病毒（每个细胞两个）散到哪 */
const inside = (k: number): V3 => { const c = TARGET[k >> 1]; return [c[0] + (k % 2 ? 0.75 : -0.55), c[1] + (k % 2 ? -0.5 : 0.4), c[2] + 0.5] }
const outside = (k: number): V3 => { const c = TARGET[k >> 1]; return [c[0] + (k % 2 ? 1.5 : -1.3), c[1] + (k % 2 ? -1.0 : 1.1), c[2] + 2.6] }
function insideAt(k: number, t: number): { p: V3; s: number } {
  const i = k >> 1, p = mix(inside(k), outside(k), lysis(i, t))
  return { p: mix(p, MAC1, smooth(19.4, 20.8, t)), s: 1 - smooth(20.2, 21, t) }
}

function Scene4({ story, agent, bound }: { story: Story; agent: Agent; bound: boolean }) {
  const T = () => story.ref.current, ctl = agent === 'ctl'
  const tc = (i: number, special: boolean) => (): Pose => { const q = ctlAt(i, ctl ? T() : 0); return { p: q.p, s: q.show ? (special ? q.morph : 1 - q.morph) : 0, glow: !ctl ? 0 : 0.5 * smooth(2.4, 3.2, T()) * (1 - smooth(4.4, 5.2, T())) + (i < 6 ? 0.4 * smooth(11, 11.8, T()) * (1 - smooth(14, 15, T())) : 0) } }
  // 细胞外那八个病毒上的抗体：派抗体那一回飞过来；换成细胞毒性 T 细胞时已经结合好了
  const k1 = () => bound ? 1 : agent === 'antibody' ? smooth(0.5, 3.6, T()) : 0
  return <group>
    {TARGET.map((p, i) => <Cell key={i} kind="tissue" seed={i + 3} still f={() => { const L = ctl ? lysis(i, T()) : 0; return { p, fade: L, squash: L * 0.8, glow: 0.12 + (ctl && i === 0 ? 0.3 * smooth(2.4, 3.2, T()) * (1 - smooth(4.4, 5.2, T())) : 0) } }} />)}
    {Array.from({ length: 8 }, (_, i) => <Cell key={'t' + i} kind="tc" seed={i + 11} f={tc(i, false)} />)}
    {[6, 7].map(i => <Cell key={'m' + i} kind="memT" seed={i + 40} f={tc(i, true)} />)}
    <Cell kind="th" seed={9} f={() => ({ p: TH, glow: ctl ? 0.5 * smooth(3.6, 4.4, T()) * (1 - smooth(8.6, 9.4, T())) : 0 })} />
    <Cell kind="macro" seed={3} f={() => ({ p: mix(MAC0, MAC1, ctl ? smooth(17.2, 19.2, T()) : 0) })} />
    {/* 靶细胞表面变化了的分子：细胞毒性 T 细胞认的就是它 */}
    <Swarm geo={GEO.dot()} n={INFECTED * 5} color="#ff3b5c" glow={1} f={(k, o) => { const i = Math.floor(k / 5), j = k % 5, c = TARGET[i], a = j * 1.257 + i; o.position.set(c[0] + Math.cos(a) * 1.35, c[1] + Math.sin(a) * 1.15, c[2] + 1.92); o.scale.setScalar(0.15 * (1 - (ctl ? lysis(i, T()) : 0))) }} />
    {/* 细胞里面的病毒；靶细胞裂解后散出来 */}
    <Swarm geo={GEO.virus()} n={INFECTED * BURST} color={COLOR.virus} f={(k, o, c) => { const v = insideAt(k, ctl ? T() : 0), d = drift(k, c, 0.06); o.position.set(v.p[0] + d[0], v.p[1] + d[1], v.p[2]); o.rotation.set(k, c * 0.3 + k, 0); o.scale.setScalar(0.8 * v.s) }} />
    <Swarm geo={GEO.virus()} n={FREE_VIRUS} color={COLOR.virus} f={(i, o, c) => { const d = drift(i + 20, c, 0.1 * (1 - k1())); o.position.set(FREE[i][0] + d[0], FREE[i][1] + d[1], FREE[i][2] + d[2]); o.rotation.set(i, c * 0.3 * (1 - k1()) + i, 0) }} />
    <Swarm geo={GEO.antibody()} n={FREE_VIRUS * 3} color={COLOR.antibody} glow={0.45} f={(k, o) => {
      const v = FREE[k % FREE_VIRUS], a = Math.floor(k / FREE_VIRUS) * 2.094 + k, to: V3 = [v[0] + Math.cos(a) * 0.95, v[1] + Math.sin(a) * 0.95, v[2] + 0.3]
      const u = bound ? 1 : agent === 'antibody' ? smooth(0.4 + (k % 8) * 0.12, 2.6 + (k % 8) * 0.12, T()) : 0
      aim(o, mix([X + 15, 9 - (k % 5) * 1.5, Z + 3], to, u), v); o.scale.setScalar(u > 0 ? 0.85 : 0)
    }} />
    {/* 细胞因子：辅助性 T 细胞放出来，促进细胞毒性 T 细胞分裂、分化 */}
    <Swarm geo={GEO.dot()} n={10} color={COLOR.cytokine} glow={1.1} f={(i, o, c) => { const u = (c * 0.45 + i / 10) % 1, to = ctlAt(0, T()).p, p = mix([TH[0] + 0.3, TH[1] - 1.2, TH[2] + 0.8], [to[0], to[1] + 1, to[2] + 0.8], u), d = drift(i, c, 0.12); o.position.set(p[0] + d[0], p[1] + d[1], p[2] + d[2]); o.scale.setScalar(ctl ? 0.1 * Math.sin(u * Math.PI) * smooth(3.8, 4.4, T()) * (1 - smooth(8.6, 9.2, T())) : 0) }} />
    {/* 第二批抗体：结合裂解后暴露出来的病毒，每个病毒两个 */}
    <Swarm geo={GEO.antibody()} n={INFECTED * BURST * 2} color={COLOR.antibody} glow={0.45} f={(k, o) => {
      const t = ctl ? T() : 0, v = insideAt(k >> 1, t), a = (k % 2) * 3.14 + k, to: V3 = [v.p[0] + Math.cos(a) * 0.9, v.p[1] + Math.sin(a) * 0.9, v.p[2] + 0.3], u = smooth(15.2 + (k % 6) * 0.15, 17.4 + (k % 6) * 0.15, t)
      aim(o, mix([X + 15, 8 - (k % 6) * 2.4, Z + 3.5], to, u), v.p); o.scale.setScalar(u > 0 ? 0.85 * v.s : 0)
    }} />
    {/* 靶细胞裂解时散开的碎片 */}
    <Swarm geo={GEO.dot()} n={INFECTED * 5} color={COLOR.tissue} glow={0.2} f={(k, o) => { const i = Math.floor(k / 5), L = ctl ? lysis(i, T()) : 0, c = TARGET[i], a = k * 2.4; o.position.set(c[0] + Math.cos(a) * 2.6 * L, c[1] + Math.sin(a) * 2.2 * L - L * L * 0.8, c[2] + 1 + Math.sin(k) * L); o.scale.setScalar(0.2 * Math.sin(Math.min(1, L * 1.0) * Math.PI) * (1 - smooth(14, 15, T()))) }} />
  </group>
}

export default function Lesson4() {
  const [agent, setAgent] = useState<Agent>('antibody')
  const [stage, setStage] = useState(0)
  const [seen, setSeen] = useState<string[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:4', TASKS)
  const ctl = agent === 'ctl', end = END[agent], last = end.length - 1, t = story.now, arrived = !story.busy
  useEffect(() => {
    if (!arrived) return
    const got = [...seen], add = (id: string, ok: boolean) => { if (ok && !got.includes(id)) got.push(id) }
    add('ab', !ctl && stage >= 1); add('rec', ctl && stage >= 1); add('div', ctl && stage >= 2); add('lyse', ctl && stage >= 3); add('clean', ctl && stage >= 4)
    if (got.length !== seen.length) setSeen(got)
  }, [arrived, stage])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => seen.includes(id)) }, [seen])   // eslint-disable-line react-hooks/exhaustive-deps
  const step = () => { if (story.busy || stage >= last) return; story.play(end[stage + 1]); setStage(stage + 1) }
  const swap = (a: Agent) => { setAgent(a); setStage(0); story.reset() }
  const resetAll = () => { setAgent('antibody'); setStage(0); setSeen([]); story.reset(); T.reset() }
  const task = T.current
  const tt = ctl ? t : 0, nCtl = 1 << ctlAt(0, tt).d
  const infected = ctl ? INFECTED - TARGET.filter((_, i) => lysis(i, t) > 0.6).length : INFECTED
  const free = ctl ? (t > 12.5 && t < 17.5 ? C.released : 0) : t > 3.6 ? 0 : FREE_VIRUS
  const { hint, next, want }: { hint: string; next: 'step' | 'agent' | null; want?: Agent } = (() => {
    if (story.busy) return { hint: !ctl ? '抗体从血液里赶来了…' : ['', '细胞毒性 T 细胞靠上去，摸一摸细胞表面…', `辅助性 T 细胞放出细胞因子，细胞毒性 T 细胞在分裂：现在 ${nCtl} 个…`, '新的细胞毒性 T 细胞各找一个靶细胞贴上去…', '抗体赶来抓住病毒，巨噬细胞过来吞掉…'][stage], next: null }
    if (!task) return { hint: '细胞毒性 T 细胞裂解靶细胞，抗体收拾暴露出来的病原体。', next: null }
    if (task.id === 'ab') return ctl ? { hint: '先派抗体去试试', next: 'agent', want: 'antibody' } : { hint: `${INFECTED} 个细胞被病毒感染了，细胞外还有 ${FREE_VIRUS} 个病毒。按“下一步”，先派抗体去`, next: 'step' }
    if (!ctl) return { hint: `细胞外的病毒都被抗体结合了，被感染的细胞还是 ${INFECTED} 个。换细胞毒性 T 细胞去`, next: 'agent', want: 'ctl' }
    return { hint: [
      '靶细胞表面有些分子变了（红点）。按“下一步”，让细胞毒性 T 细胞去识别',
      '它认出了靶细胞。按“下一步”，看它在细胞因子的促进下分裂',
      `分裂 ${T_DIVISIONS} 次，一共 ${C.ctl} 个：${C.killers} 个新的细胞毒性 T 细胞，${C.memory} 个记忆 T 细胞。按“下一步”，去裂解靶细胞`,
      `${C.lysed} 个靶细胞都裂解了，放出 ${C.released} 个病毒。按“下一步”，让抗体来`,
      '暴露出来的病毒被抗体结合，又被巨噬细胞吞掉了。',
    ][stage], next: stage < last ? 'step' : null }
  })()
  const on = (a: number, b = 99) => ({ opacity: ctl && t > a && t < b ? 1 : 0 })
  const c0 = ctlAt(0, tt).p
  const labels: Label[] = [
    { id: 'tg', at: [TARGET[1][0], TARGET[1][1] + 2.6, Z], ax: 0.5, className: 'scene-name -translate-y-full transition-opacity', style: { opacity: infected > 0 ? 1 : 0 }, children: '被病毒感染的细胞（靶细胞）' },
    { id: 'tc', at: [c0[0], c0[1] - 2.1, c0[2]], ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: tt < T_DIV ? 1 : 0 }, children: '细胞毒性 T 细胞' },
    { id: 'th', at: [TH[0], TH[1] + 2.2, TH[2]], ax: 0.5, className: 'scene-name -translate-y-full', children: '辅助性 T 细胞' },
    { id: 'fv', at: [FREE[2][0] + 1.2, FREE[2][1] - 1.2, FREE[2][2]], ax: 0.5, className: 'scene-name', children: bound(agent, t) ? '被抗体结合的病毒' : '细胞外的病毒' },
    { id: 'no', at: [TARGET[4][0], TARGET[4][1] - 2.7, Z + 2], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: !ctl && t > 3.8 ? 1 : 0 }, children: '抗体进不了细胞' },
    { id: 'rec', at: [TARGET[0][0] - 3.2, TARGET[0][1] + 2.4, Z + 1.4], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: on(2.6, 5), children: '识别' },
    { id: 'cy', at: [TH[0] + 2.4, TH[1] + 0.4, TH[2] + 1], ax: 0, className: 'scene-tag transition-opacity', style: on(4, 9), children: '细胞因子' },
    { id: 'n', at: [(STAGE[0][0] + STAGE[3][0]) / 2, STAGE[0][1] + 2.0, Z], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: on(8.8, 10.2), children: <><small>新的细胞毒性 T 细胞</small>{C.killers} 个</> },
    { id: 'mem', at: [(STAGE[6][0] + STAGE[7][0]) / 2, STAGE[6][1] - 1.9, Z], ax: 0.5, className: 'scene-tag transition-opacity', style: on(8.8), children: <><small>记忆 T 细胞</small>{C.memory} 个</> },
    { id: 'ly', at: [TARGET[1][0], TARGET[1][1] + 2.9, Z + 2], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: on(12, 15.2), children: '靶细胞裂解，病毒暴露' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="细胞免疫的过程"
      stage={<Room at="four" labels={labels}><Scene4 story={story} agent={agent} bound={ctl} /></Room>}
      lesson={<LessonBlock no="4" title="细胞免疫" concept="细胞毒性 T 细胞裂解靶细胞，抗体收拾残局" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>病原体一旦进入细胞，抗体就对它无能为力了：抗体不能进入细胞。这时要靠<b className="text-white">细胞免疫</b>。</p>
          <p className="mt-2">被病原体感染的宿主细胞（<b className="text-white">靶细胞</b>）膜表面的某些分子发生变化，细胞毒性 T 细胞识别变化的信号，分裂并分化，形成新的<b className="text-white">细胞毒性 T 细胞</b>和<b className="text-white">记忆 T 细胞</b>。辅助性 T 细胞分泌的细胞因子能加速这一过程。</p>
          <p className="mt-2">新形成的细胞毒性 T 细胞在体液中循环，识别并接触、裂解被同样病原体感染的靶细胞。靶细胞裂解、死亡后，病原体暴露出来，抗体可以与之结合，或被其他细胞吞噬掉。</p>
          <p className="mt-2 text-white/60">图中记忆细胞外面的金色细环是为了区分画的标记，细胞上没有这个结构。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两种办法都试过了" title="细胞免疫和体液免疫配合，才能清除细胞里的病原体" text={`抗体只结合了细胞外的 ${A.bound} 个病毒，被感染的 ${INFECTED} 个细胞一个没少。细胞毒性 T 细胞分裂 ${T_DIVISIONS} 次变成 ${C.ctl} 个，裂解了 ${C.lysed} 个靶细胞；暴露出来的 ${C.released} 个病毒再由抗体结合、被巨噬细胞吞噬。`} notes="细胞和病毒的个数、大小是示意的；过程慢放过。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label="被感染的细胞" value={infected} unit="个" />
          <H>现在的情况</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="游离的病毒" text={`${free} 个`} on={free > 0} />
            <Row wide name="细胞毒性 T 细胞" text={ctl ? `${tt >= 8.8 ? C.killers : nCtl} 个` : '1 个（没出动）'} on={ctl && stage >= 1} />
            <Row wide name="记忆 T 细胞" text={ctl && tt >= 8.8 ? `${C.memory} 个` : '—'} seen={ctl && tt >= 8.8} />
            <Row wide name="分裂次数" text={ctl ? `${ctlAt(0, tt).d} 次` : '—'} seen={ctl && tt > T_DIV} />
          </div>
          <H>两种办法的结果</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="只派抗体" text={seen.includes('ab') ? `被感染的细胞仍 ${A.infectedLeft} 个` : '—'} seen={seen.includes('ab')} />
            <Row wide name="细胞毒性 T 细胞" text={seen.includes('lyse') ? `裂解 ${C.lysed} 个，剩 ${C.infectedLeft} 个` : '—'} seen={seen.includes('lyse')} />
          </div>
          <Legend items={[[COLOR.tc, '细胞毒性 T 细胞'], [COLOR.th, '辅助性 T 细胞'], [COLOR.tissue, '组织细胞'], [COLOR.antibody, '抗体'], [COLOR.virus, '病毒'], [COLOR.cytokine, '细胞因子']]} />
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'step'} onClick={step} disabled={story.busy || stage >= last}>下一步</LabButton>
      </>}
      extras={
        <Control label="派谁去">
          <Segmented label="派谁去" pulse={next === 'agent'} want={want ?? null} value={agent} disabled={story.busy} onChange={a => swap(a as Agent)} options={[{ value: 'antibody', label: '抗体' }, { value: 'ctl', label: '细胞毒性 T 细胞' }]} />
        </Control>
      }
    />
  )
}
const bound = (agent: Agent, t: number) => agent === 'ctl' || t > 3.6
