// 免疫调节 · 第 3 课 体液免疫：病原体和 B 细胞接触是第一个信号；树突状细胞把抗原呈递给辅助性 T 细胞，
// 辅助性 T 细胞和 B 细胞结合是第二个信号，还分泌细胞因子；B 细胞分裂、分化成浆细胞和记忆 B 细胞；浆细胞产生抗体。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, DC_TIPS, GEO, Swarm, aim, drift, type Pose } from './cells'
import { clamp, mix, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { B_DIVISIONS, humoral } from './physics'
import { Big, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room, ZN } from './world'

type Helper = 'yes' | 'no'
const TASKS: Task[] = [
  { id: 's1', text: '放进病原体，看 B 细胞得到第一个信号', note: '病原体和 B 细胞接触：第一个信号' },
  { id: 's2', text: '看辅助性 T 细胞给出第二个信号', note: '辅助性 T 细胞表面的特定分子发生变化并与 B 细胞结合：第二个信号' },
  { id: 'div', text: `让 B 细胞分裂 ${B_DIVISIONS} 次，数一数有几个`, note: `分裂 ${B_DIVISIONS} 次得 ${humoral(true).cells} 个：${humoral(true).plasma} 个浆细胞，${humoral(true).memory} 个记忆 B 细胞` },
  { id: 'ab', text: '看浆细胞产生抗体', note: '浆细胞产生抗体，抗体和病原体结合，抑制它增殖和对细胞的黏附' },
  { id: 'no', text: '去掉辅助性 T 细胞，再走一遍', note: '没有第二个信号和细胞因子，B 细胞不能活化' },
]
/** 每一步走到故事时间的哪一刻 */
const END = [0, 4, 8, 12, 18, 24.5], END_NO = [0, 4, 8, 10.5]
const B0: V3 = [-7, -0.6, ZN], DC0: V3 = [-15.2, 0.6, ZN - 0.4], DC1: V3 = [-14.2, 1.7, ZN - 0.4], TH0: V3 = [-10.2, 4.1, ZN - 0.2], TH1: V3 = [-8.7, 1.95, ZN - 0.1], MAC0: V3 = [1.6, -3.9, ZN + 0.6], MAC1: V3 = [-9.2, -4.9, ZN + 0.6]
/** 分裂完的 16 个细胞摆在哪：前后两层，每层两排四列 */
const FINAL: V3[] = Array.from({ length: 16 }, (_, i) => { const col = i % 4, row = (i >> 2) & 1, layer = i >> 3; return [-7.4 + col * 3.15 + layer * 1.5, (row ? -1.45 : 1.75) + layer * 1.0, ZN - layer * 3.1] })
const MEMORY = new Set([6, 7, 14, 15])
/** 第 d 代第 j 个细胞在哪：它的后代最后位置的平均 */
const gen = (d: number, j: number): V3 => {
  if (d === 0) return B0
  const mine = FINAL.filter((_, i) => (i >> (4 - d)) === j)
  return [0, 1, 2].map(k => mine.reduce((s, p) => s + p[k], 0) / mine.length) as V3
}
const T_DIV = 12.3, DIV_GAP = 1.3
/** 第 i 个位置上的细胞此刻在哪、画不画、变成浆细胞（或记忆细胞）多少了 */
function slot(i: number, t: number) {
  const d = t < T_DIV ? 0 : Math.min(4, Math.floor((t - T_DIV) / DIV_GAP) + 1)
  if (i % (1 << (4 - d)) !== 0) return { p: B0, show: false, morph: 0, d }
  const u = d === 0 ? 1 : smooth(0, 1, (t - (T_DIV + (d - 1) * DIV_GAP)) / 1.0)
  return { p: d === 0 ? B0 : mix(gen(d - 1, i >> (5 - d)), gen(d, i >> (4 - d)), u), show: true, morph: smooth(17.3, 18, t), d }
}
const dcAt = (t: number) => mix(DC0, DC1, smooth(6.2, 7.5, t) * (1 - smooth(12, 13.6, t)))
const thAt = (t: number) => mix(mix(TH0, TH1, smooth(8, 9.5, t)), [TH0[0] - 1.4, TH0[1] + 0.6, TH0[2]], smooth(12, 13.6, t))
const macAt = (t: number) => mix(MAC0, MAC1, smooth(20.6, 22.6, t))
const CLUMP: V3 = [-11.6, -4.9, ZN + 0.5]
const LOW: V3[] = [[-13.4, -4.3, ZN + 0.4], [-11.2, -5.3, ZN + 0.8], [-15.6, -5.0, ZN], [-9.6, -4.0, ZN + 0.2]]
/** 第 i 个病毒此刻在哪、多大。0、1 去找 B 细胞，2、3 被树突状细胞吞掉，4、5 在一旁飘着 */
function virusAt(i: number, t: number, helper: boolean): { p: V3; s: number } {
  const from: V3 = [-25 - i * 0.6, -3 + i * 1.3, ZN + 0.5], inT = smooth(0.2 + i * 0.15, 2.4 + i * 0.15, t)
  if (i < 2) {
    const dock: V3 = [B0[0] + (i ? -1.95 : -1.5), B0[1] + (i ? -0.65 : 1.35), B0[2] + 0.5], low = LOW[i]
    const k = helper ? smooth(12, 13.6, t) : 0
    return { p: clumped(mix(mix(from, dock, inT), low, k), i, t), s: eaten(t) }
  }
  if (i < 4) { const near: V3 = [DC0[0] + 3.2, DC0[1] + (i === 2 ? -1.6 : 1.3), DC0[2] + 0.6]; return { p: mix(mix(from, near, inT), DC0, smooth(4.2, 5.4, t)), s: 1 - smooth(4.8, 5.5, t) } }
  return { p: clumped(mix(from, LOW[i - 2], inT), i - 2, t), s: eaten(t) }
}
/** 被抗体结合以后凑成一团，再被巨噬细胞吞掉 */
const clumped = (p: V3, j: number, t: number): V3 => mix(mix(p, [CLUMP[0] + (j % 2 ? 0.7 : -0.7), CLUMP[1] + (j > 1 ? 0.6 : -0.5), CLUMP[2]], smooth(20.8, 22.2, t)), MAC1, smooth(22.8, 23.8, t))
const eaten = (t: number) => 1 - smooth(23.1, 23.9, t)
const BOUND = [0, 1, 4, 5]       // 在细胞外、等着被抗体结合的四个病毒
const PLASMA = Array.from({ length: 16 }, (_, i) => i).filter(i => !MEMORY.has(i))

function Scene3({ story, helper }: { story: Story; helper: boolean }) {
  const T = () => story.ref.current
  const pose = (i: number, special: boolean) => (): Pose => { const q = slot(i, T()), sc = 1 - 0.14 * smooth(T_DIV, 17, T()); return { p: q.p, s: q.show ? sc * (special ? q.morph : 1 - q.morph) : 0, glow: special ? 0.1 : 0.5 * smooth(2.4, 3, T()) * (1 - smooth(3.6, 4.4, T())) + 0.45 * smooth(9.4, 10.2, T()) * (1 - smooth(17, 18, T())) } }
  return <group>
    {Array.from({ length: 16 }, (_, i) => <Cell key={'b' + i} kind="b" seed={i + 1} f={pose(i, false)} />)}
    {Array.from({ length: 16 }, (_, i) => <Cell key={'s' + i} kind={MEMORY.has(i) ? 'memB' : 'plasma'} seed={i + 30} f={pose(i, true)} />)}
    <Cell kind="dc" still f={() => ({ p: dcAt(T()), glow: 0.35 * smooth(5.2, 6.2, T()) * (1 - smooth(12, 13, T())) })} />
    {helper && <Cell kind="th" seed={4} f={() => ({ p: thAt(T()), glow: 0.65 * smooth(7.3, 8, T()) * (1 - smooth(12.5, 14, T())) })} />}
    <Cell kind="macro" seed={2} f={() => ({ p: macAt(T()) })} />
    <Swarm geo={GEO.virus()} n={6} color={COLOR.virus} f={(i, o, c) => { const v = virusAt(i, T(), helper), d = drift(i, c, T() > 2.6 && i >= 4 ? 0.14 : 0.03); o.position.set(v.p[0] + d[0], v.p[1] + d[1], v.p[2] + d[2]); o.rotation.set(c * 0.4 + i, c * 0.3, 0); o.scale.setScalar(v.s * 1.15) }} />
    {/* 树突状细胞处理完病原体，把抗原碎片露在突起的末端 */}
    <Swarm geo={GEO.dot()} n={6} color={COLOR.virus} glow={0.9} f={(i, o) => { const c = dcAt(T()), p = DC_TIPS[i * 2 % DC_TIPS.length]; o.position.set(c[0] + p[0], c[1] + p[1], c[2] + p[2]); o.scale.setScalar(0.17 * smooth(5.4 + i * 0.12, 6.2 + i * 0.12, T())) }} />
    {/* 细胞因子：从辅助性 T 细胞流向 B 细胞 */}
    {helper && <Swarm geo={GEO.dot()} n={10} color={COLOR.cytokine} glow={1.1} f={(i, o, c) => { const u = (c * 0.45 + i / 10) % 1, a = thAt(T()), p = mix([a[0] + 0.6, a[1] - 0.9, a[2] + 0.9], [B0[0] - 0.2 + Math.sin(i * 2.4) * 0.7, B0[1] + 0.9, B0[2] + 1.2], u), d = drift(i, c, 0.12); o.position.set(p[0] + d[0], p[1] + d[1] + Math.sin(u * Math.PI) * 0.5, p[2] + d[2]); o.scale.setScalar(0.1 * Math.sin(u * Math.PI) * smooth(9.7, 10.4, T()) * (1 - smooth(12.6, 13.4, T()))) }} />}
    {/* 抗体：每个浆细胞放出两个。一半去抓细胞外的病毒，一半随着淋巴流走 */}
    <Swarm geo={GEO.antibody()} n={24} color={COLOR.antibody} glow={0.45} f={(k, o, c) => {
      const t = T(), from = slot(PLASMA[k % 12], t).p, u = smooth(18.3 + (k % 12) * 0.1, 20.6 + (k % 12) * 0.1, t)
      if (k < 12) {
        const v = virusAt(BOUND[k % 4], t, helper), a = (k % 3) * 2.094 + k, to: V3 = [v.p[0] + Math.cos(a) * 0.95, v.p[1] + Math.sin(a) * 0.95, v.p[2] + 0.25], p = mix([from[0], from[1], from[2] + 1.6], to, u)
        aim(o, p, v.p); o.scale.setScalar(0.85 * smooth(18.2, 18.8, t) * v.s)
      } else {
        const j = k - 12, to: V3 = [4.4 + (j % 3) * 0.55, -4.6 + j * 0.78, ZN + 1.4 + (j % 2) * 0.8], d = drift(k, c, 0.22), p = mix([from[0], from[1], from[2] + 1.6], to, u)
        o.position.set(p[0] + d[0] + smooth(21, 24.5, t) * 1.2, p[1] + d[1], p[2] + d[2]); o.rotation.set(0, c * 0.3 + k, Math.sin(c * 0.5 + k) * 0.5 + k); o.scale.setScalar(0.85 * smooth(18.2, 18.8, t))
      }
    }} />
  </group>
}

export default function Lesson3() {
  const [helper, setHelper] = useState<Helper>('yes')
  const [stage, setStage] = useState(0)
  const [seen, setSeen] = useState<string[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:3', TASKS)
  const yes = helper === 'yes', end = yes ? END : END_NO, last = end.length - 1
  const t = story.now, arrived = !story.busy
  useEffect(() => {
    if (!arrived) return
    const got = [...seen]
    const add = (id: string, ok: boolean) => { if (ok && !got.includes(id)) got.push(id) }
    add('s1', stage >= 1); add('s2', yes && stage >= 3); add('div', yes && stage >= 4); add('ab', yes && stage >= 5); add('no', !yes && stage >= 3)
    if (got.length !== seen.length) setSeen(got)
  }, [arrived, stage])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => seen.includes(id)) }, [seen])   // eslint-disable-line react-hooks/exhaustive-deps
  const step = () => { if (story.busy || stage >= last) return; story.play(end[stage + 1]); setStage(stage + 1) }
  const swap = (h: Helper) => { setHelper(h); setStage(0); story.reset() }
  const resetAll = () => { setHelper('yes'); setStage(0); setSeen([]); story.reset(); T.reset() }
  const r = humoral(yes), task = T.current
  const cells = slot(0, t).d, count = 1 << cells
  const { hint, next, want }: { hint: string; next: 'step' | 'helper' | null; want?: Helper } = (() => {
    if (story.busy) return { hint: yes ? ['', '病原体顺着淋巴流进了淋巴结…', '树突状细胞把病原体吞进去处理…', '辅助性 T 细胞靠向 B 细胞…', `B 细胞在分裂：现在 ${count} 个…`, '浆细胞放出抗体…'][stage] : ['', '病原体顺着淋巴流进了淋巴结…', '树突状细胞把病原体吞进去处理…', 'B 细胞等着第二个信号…'][stage], next: null }
    if (!task) return { hint: '两个信号加上细胞因子，B 细胞才活化。', next: null }
    if (task.id === 'no' && yes) return { hint: '把辅助性 T 细胞换成“没有”，再走一遍', next: 'helper', want: 'no' }
    if (task.id !== 'no' && !yes) return { hint: '先把辅助性 T 细胞换回“有”', next: 'helper', want: 'yes' }
    if (!yes) return { hint: ['这一次没有辅助性 T 细胞。按“下一步”，放进病原体', 'B 细胞照样得到了第一个信号。按“下一步”，看树突状细胞', '树突状细胞露出了抗原，可是没有辅助性 T 细胞来接。按“下一步”', '没有第二个信号和细胞因子，B 细胞不能活化。'][stage], next: stage < last ? 'step' : null }
    return { hint: [
      'B 细胞、辅助性 T 细胞、树突状细胞都在淋巴结里等着。按“下一步”，放进病原体',
      '一些病原体和 B 细胞接触：这是激活 B 细胞的第一个信号。按“下一步”，看树突状细胞',
      '树突状细胞摄取、处理了病原体，把抗原呈递给辅助性 T 细胞。按“下一步”',
      '辅助性 T 细胞和 B 细胞结合：第二个信号。它还分泌细胞因子。按“下一步”，看 B 细胞',
      `B 细胞分裂了 ${B_DIVISIONS} 次，一共 ${r.cells} 个：${r.plasma} 个浆细胞，${r.memory} 个记忆 B 细胞。按“下一步”`,
      '抗体和病原体结合，凑成一团，被巨噬细胞吞掉了。',
    ][stage], next: stage < last ? 'step' : null }
  })()
  const on = (a: number, b = 99) => ({ opacity: t > a && t < b ? 1 : 0 })
  const bp = slot(0, t).p, dc = dcAt(t), th = thAt(t), mac = macAt(t)
  const labels: Label[] = [
    { id: 'nB', at: [bp[0], bp[1] - 2.0, bp[2]], ax: 0.5, className: 'scene-name transition-opacity', style: on(-1, T_DIV), children: 'B 细胞' },
    { id: 'nDC', at: [dc[0] - 0.6, dc[1] - 3.3, dc[2]], ax: 0.5, className: 'scene-name', children: '树突状细胞' },
    ...(yes ? [{ id: 'nTH', at: [th[0], th[1] + 2.5, th[2]] as V3, ax: 0.5, className: 'scene-name -translate-y-full', children: '辅助性 T 细胞' }] : []),
    { id: 'nM', at: [mac[0], mac[1] - 3.0, mac[2]], ax: 0.5, className: 'scene-name', children: '巨噬细胞' },
    { id: 's1', at: [B0[0] - 2.6, B0[1] - 1.0, B0[2] + 0.5], ax: 1, className: 'scene-tag key transition-opacity', style: on(2.5, T_DIV), children: '第一个信号' },
    { id: 's2', at: [TH1[0] + 1.6, TH1[1] + 0.2, TH1[2] + 1], ax: 0, className: 'scene-tag key transition-opacity', style: on(9.5, T_DIV), children: '第二个信号' },
    { id: 'cy', at: [TH1[0] + 2.6, TH1[1] - 1.0, TH1[2] + 1], ax: 0, className: 'scene-tag transition-opacity', style: on(10.2, T_DIV), children: '细胞因子' },
    { id: 'pr', at: [dc[0] + 2.2, dc[1] + 3.2, dc[2]], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: on(6.2, 12), children: '呈递抗原' },
    { id: 'pl', at: [FINAL[1][0] + 0.4, FINAL[9][1] + 2.4, ZN - 1.5], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: on(17.8), children: <><small>浆细胞</small>{r.plasma} 个</> },
    { id: 'me', at: [FINAL[7][0] + 0.3, FINAL[7][1] - 1.9, ZN], ax: 0.5, className: 'scene-tag transition-opacity', style: on(17.8), children: <><small>记忆 B 细胞</small>{r.memory} 个</> },
    { id: 'ab', at: [-12.4, -6.6, ZN + 0.5], ax: 0.5, className: 'scene-tag transition-opacity', style: on(20.6, 22.8), children: '抗体和病原体结合' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="体液免疫的过程"
      stage={<Room at="three" labels={labels}><Scene3 story={story} helper={yes} /></Room>}
      lesson={<LessonBlock no="3" title="体液免疫" concept="两个信号加细胞因子，B 细胞才活化" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>一些病原体和 B 细胞接触，这为激活 B 细胞提供了<b className="text-white">第一个信号</b>。一些病原体被树突状细胞、B 细胞等<b className="text-white">抗原呈递细胞</b>摄取、处理后，抗原呈递在细胞表面，传递给辅助性 T 细胞。</p>
          <p className="mt-2">辅助性 T 细胞表面的特定分子发生变化并与 B 细胞结合，这是激活 B 细胞的<b className="text-white">第二个信号</b>；辅助性 T 细胞开始分裂、分化，并分泌<b className="text-white">细胞因子</b>。</p>
          <p className="mt-2">B 细胞受到两个信号的刺激后开始分裂、分化，大部分分化为<b className="text-white">浆细胞</b>，小部分分化为<b className="text-white">记忆 B 细胞</b>，细胞因子能促进这一过程。浆细胞产生并分泌抗体。抗体与病原体结合，可以抑制病原体的增殖或对人体细胞的黏附。</p>
          <p className="mt-2 text-white/60">图中记忆细胞外面的金色细环是为了区分画的标记，细胞上没有这个结构。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两种情况都走完了" title="体液免疫：两个信号加细胞因子，B 细胞才活化" text={`有辅助性 T 细胞时，B 细胞分裂 ${B_DIVISIONS} 次得 ${humoral(true).cells} 个，${humoral(true).plasma} 个浆细胞产生抗体，${humoral(true).memory} 个记忆 B 细胞留下来。没有辅助性 T 细胞，B 细胞只得到第一个信号，不能活化，也就没有抗体。`} notes="细胞、抗体、病毒的大小和个数是示意：抗体和病毒实际上比细胞小得多。过程慢放过。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label="B 细胞和它的后代" value={count} unit="个" />
          <H>B 细胞得到了什么</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="第一个信号" text={t > 2.5 ? '有：病原体和它接触' : '—'} seen={t > 2.5} on={t > 2.5 && t < 8} />
            <Row wide name="第二个信号" text={t > 9.5 ? '有：辅助性 T 细胞和它结合' : !yes && stage >= 3 && arrived ? '没有' : '—'} seen={t > 9.5 || (!yes && stage >= 3 && arrived)} on={t > 9.5 && t < 12} />
            <Row wide name="细胞因子" text={t > 10.2 ? '有：辅助性 T 细胞分泌' : !yes && stage >= 3 && arrived ? '没有' : '—'} seen={t > 10.2 || (!yes && stage >= 3 && arrived)} on={t > 10.2 && t < 12} />
          </div>
          <H>分裂、分化的结果</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="分裂次数" text={`${cells} 次`} seen={cells > 0} />
            <Row wide name="浆细胞" text={t >= 18 ? `${r.plasma} 个` : !yes && stage >= 3 && arrived ? '0 个' : '—'} seen={t >= 18 || (!yes && stage >= 3 && arrived)} />
            <Row wide name="记忆 B 细胞" text={t >= 18 ? `${r.memory} 个` : !yes && stage >= 3 && arrived ? '0 个' : '—'} seen={t >= 18 || (!yes && stage >= 3 && arrived)} />
            <Row wide name="抗体" text={t > 19 ? '有' : !yes && stage >= 3 && arrived ? '没有' : '—'} seen={t > 19 || (!yes && stage >= 3 && arrived)} on={t > 19} />
          </div>
          <Legend items={[[COLOR.b, 'B 细胞'], [COLOR.th, '辅助性 T 细胞'], [COLOR.dc, '树突状细胞'], [COLOR.plasma, '浆细胞'], [COLOR.antibody, '抗体'], [COLOR.virus, '病原体']]} />
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'step'} onClick={step} disabled={story.busy || stage >= last}>下一步</LabButton>
      </>}
      extras={
        <Control label="辅助性 T 细胞">
          <Segmented label="辅助性 T 细胞" pulse={next === 'helper'} want={want ?? null} value={helper} disabled={story.busy} onChange={h => swap(h as Helper)} options={[{ value: 'yes', label: '有' }, { value: 'no', label: '没有' }]} />
        </Control>
      }
    />
  )
}
