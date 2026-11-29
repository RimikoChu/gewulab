// 免疫调节 · 第 1 课 免疫系统的组成：从淋巴结外面一路看到里面的免疫细胞和免疫活性物质，再点亮能呈递抗原的细胞。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, GEO, Swarm, drift, type Kind } from './cells'
import type { V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { APC, PARTS, cellCount, type PartKey } from './physics'
import { Big, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { Room, ZN, type SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'organ', text: '看免疫器官：淋巴结', note: '免疫器官是免疫细胞生成、成熟或集中分布的场所' },
  { id: 'lymph', text: '认三种淋巴细胞', note: 'B 细胞、辅助性 T 细胞、细胞毒性 T 细胞都是淋巴细胞' },
  { id: 'apc', text: '认树突状细胞和巨噬细胞', note: '树突状细胞有很多突起，巨噬细胞能吞噬病原体' },
  { id: 'mol', text: '看三种免疫活性物质', note: '抗体、细胞因子、溶菌酶等都是免疫活性物质' },
  { id: 'lit', text: '点亮抗原呈递细胞，数一数有几种', note: `抗原呈递细胞 ${cellCount().apc} 种：${APC.join('、')}` },
]
const STOPS: SpotKey[] = ['all', 'node', 'lymph', 'apc', 'mol']
/** 排开的五种免疫细胞 */
export const LINEUP: { kind: Kind; name: string; at: V3; apc: boolean; dy: number }[] = [
  { kind: 'b', name: 'B 细胞', at: [-13, 0.4, ZN], apc: true, dy: 2.2 },
  { kind: 'th', name: '辅助性 T 细胞', at: [-9, 0.4, ZN], apc: false, dy: 2.2 },
  { kind: 'tc', name: '细胞毒性 T 细胞', at: [-5, 0.4, ZN], apc: false, dy: 2.2 },
  { kind: 'dc', name: '树突状细胞', at: [4.6, 0.7, ZN], apc: true, dy: 3.5 },
  { kind: 'macro', name: '巨噬细胞', at: [11, 0.2, ZN], apc: true, dy: 3.2 },
]
const MOL: V3 = [0, -7.4, ZN + 1]

export function Lineup({ lit }: { lit: boolean }) {
  return <group>
    {LINEUP.map((c, i) => <Cell key={c.kind} kind={c.kind} seed={i + 1} still={c.kind === 'dc'} f={() => ({ p: c.at, glow: lit && c.apc ? 0.75 : 0 })} />)}
    {/* 放大了的免疫活性物质：三个抗体、一小团细胞因子、几个溶菌酶 */}
    <Swarm geo={GEO.antibody()} n={3} color={COLOR.antibody} glow={0.4} f={(i, o, t) => { const d = drift(i, t, 0.06); o.position.set(MOL[0] - 3.3 + i * 0.75 + d[0], MOL[1] - 0.5 + (i % 2) * 0.5 + d[1], MOL[2] + d[2]); o.rotation.set(0, t * 0.3 + i * 2, (i - 1) * 0.3); o.scale.setScalar(1.15) }} />
    <Swarm geo={GEO.dot()} n={9} color={COLOR.cytokine} glow={1} f={(i, o, t) => { const d = drift(i, t, 0.1), a = i * 2.4; o.position.set(MOL[0] + Math.cos(a) * 0.5 * (1 + (i % 3) * 0.35) + d[0], MOL[1] + Math.sin(a) * 0.42 * (1 + (i % 2) * 0.4) + d[1], MOL[2] + d[2]); o.scale.setScalar(0.11) }} />
    <Swarm geo={GEO.lysozyme()} n={4} color={COLOR.lysozyme} f={(i, o, t) => { const d = drift(i + 5, t, 0.07); o.position.set(MOL[0] + 2.5 + (i % 2) * 0.8 + d[0], MOL[1] - 0.35 + (i >> 1) * 0.75 + d[1], MOL[2] + d[2]); o.rotation.set(i, t * 0.25 + i, 0); o.scale.setScalar(1.6) }} />
  </group>
}

export default function Lesson1() {
  const [at, setAt] = useState(0)
  const [lit, setLit] = useState(false)
  const T = useTasks('gewu:immune:1', TASKS)
  useEffect(() => { T.check(id => id === 'lit' ? lit : STOPS.indexOf(({ organ: 'node', lymph: 'lymph', apc: 'apc', mol: 'mol' } as Record<string, SpotKey>)[id]) <= at) }, [at, lit])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setAt(0); setLit(false); T.reset() }
  const task = T.current, n = cellCount()
  const hint = lit ? `五种免疫细胞里，能呈递抗原的有 ${n.apc} 种。` : [
    '这是放大了很多倍的人体内部，中间是一个剖开的淋巴结。按“看下一处”，走近它',
    '淋巴结是免疫器官，免疫细胞集中在这里。按“看下一处”，看里面的淋巴细胞',
    '这三个都是淋巴细胞：B 细胞、辅助性 T 细胞、细胞毒性 T 细胞。按“看下一处”',
    '树突状细胞有很多突起，巨噬细胞个头最大。按“看下一处”，看免疫活性物质',
    '抗体、细胞因子、溶菌酶都是免疫活性物质。按“点亮抗原呈递细胞”',
  ][at]
  const part: PartKey | null = at === 1 ? 'organ' : at === 2 || at === 3 ? 'cell' : at === 4 && !lit ? 'mol' : lit ? 'cell' : null
  const labels: Label[] = [
    ...LINEUP.map(c => ({ id: c.kind, at: [c.at[0], c.at[1] - c.dy, c.at[2]] as V3, ax: 0.5, className: lit && c.apc ? 'scene-tag key transition-opacity' : 'scene-name transition-opacity', style: { opacity: at >= 2 ? 1 : 0 }, children: c.name })),
    { id: 'ab', at: [MOL[0] - 2.6, MOL[1] - 1.1, MOL[2]], ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: at === 4 && !lit ? 1 : 0 }, children: '抗体' },
    { id: 'cy', at: [MOL[0], MOL[1] - 1.1, MOL[2]], ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: at === 4 && !lit ? 1 : 0 }, children: '细胞因子' },
    { id: 'ly', at: [MOL[0] + 2.9, MOL[1] - 1.1, MOL[2]], ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: at === 4 && !lit ? 1 : 0 }, children: '溶菌酶' },
    { id: 'node', at: [-4, 21.5, 0], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: at <= 1 ? 1 : 0 }, children: '淋巴结' },
    { id: 'in', at: [-44, 4.5, -7], ax: 0.5, className: 'scene-name -translate-y-full transition-opacity', style: { opacity: at <= 1 ? 1 : 0 }, children: '输入淋巴管' },
    { id: 'out', at: [26, -28, -8], ax: 0, className: 'scene-name transition-opacity', style: { opacity: at <= 1 ? 1 : 0 }, children: '输出淋巴管' },
    { id: 'skin', at: [-63, 1.5, -1], ax: 0, className: 'scene-name -translate-y-1/2 transition-opacity', style: { opacity: at === 0 ? 1 : 0 }, children: '皮肤' },
    { id: 'ves', at: [-36, -26, -24], ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: at <= 1 ? 1 : 0 }, children: '血管' },
    { id: 'fol', at: [3, 16.5, -13], ax: 0.5, className: 'scene-name -translate-y-full transition-opacity', style: { opacity: at === 1 ? 1 : 0 }, children: '淋巴滤泡' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="参观"
      stage={<Room at={lit ? 'five' : STOPS[at]} labels={labels}><Lineup lit={lit} /></Room>}
      lesson={<LessonBlock no="1" title="免疫系统的组成" concept="免疫器官、免疫细胞、免疫活性物质" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>免疫系统由<b className="text-white">免疫器官</b>、<b className="text-white">免疫细胞</b>和<b className="text-white">免疫活性物质</b>组成。</p>
          <p className="mt-2">免疫器官是免疫细胞生成、成熟或集中分布的场所，包括骨髓、胸腺、脾、淋巴结、扁桃体等。免疫细胞都来自骨髓的造血干细胞：B 细胞在骨髓里成熟，T 细胞迁移到胸腺里成熟。</p>
          <p className="mt-2">B 细胞、树突状细胞和巨噬细胞都能摄取和加工处理抗原，并且可以把抗原信息暴露在细胞表面，呈递给其他免疫细胞，统称为<b className="text-white">抗原呈递细胞</b>。</p>
          <p className="mt-2">免疫活性物质是由免疫细胞或其他细胞产生的、发挥免疫作用的物质，如抗体、细胞因子、溶菌酶等。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三类成员都认过了" title="免疫系统 = 免疫器官 + 免疫细胞 + 免疫活性物质" text={`淋巴结这样的免疫器官是免疫细胞集中的地方。画面里的五种免疫细胞，${n.lymph} 种是淋巴细胞；能把抗原呈递给别的免疫细胞的有 ${n.apc} 种：${APC.join('、')}。`} notes="细胞和分子的大小是示意：抗体、细胞因子实际上比细胞小得多。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label="抗原呈递细胞" value={lit ? n.apc : '—'} unit="种" />
          <H>免疫系统的组成</H>
          <div className="flex flex-col gap-1.5">
            {(Object.keys(PARTS) as PartKey[]).map(k => <Row key={k} wide name={PARTS[k].name} text={PARTS[k].items.join('、') + (k === 'cell' ? '' : ' 等')} on={part === k} seen={at >= (k === 'organ' ? 1 : k === 'cell' ? 2 : 4)} />)}
          </div>
          <H>现在看的是</H>
          <p className="rounded-xl bg-white/6 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">{part ? `${PARTS[part].name}：${PARTS[part].role}。` : '人体内部的全景：左边是皮肤，中间是淋巴结，后面是血管。'}</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={at < 4} pulse={at < 4} onClick={() => setAt(a => Math.min(4, a + 1))} disabled={at >= 4}>看下一处</LabButton>
        <LabButton primary={at >= 4} pulse={at >= 4 && !lit} onClick={() => setLit(true)} disabled={at < 4 || lit}>点亮抗原呈递细胞</LabButton>
      </>}
      extras={null}
    />
  )
}
