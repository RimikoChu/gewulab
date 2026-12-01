// 物质进出细胞 · 拓展：三件身边的事。输液为什么用生理盐水；泡在硝酸钾溶液里的洋葱细胞自己复原；施肥过多为什么“烧苗”。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { CellField } from './field'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { SALINE, kno3Ratio, rbcFate, wilts } from './physics'
import { Bench2, FIELD } from './scene2'
import { BenchX, DISHES, LENS_R, LENS_Y, POTS } from './scenex'
import { Chart, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, Place, ST, TOP } from './world'

type Case = 'rbc' | 'kno3' | 'plant'
const TASKS: Task[] = [
  { id: 'rbc', text: '把红细胞分别放进清水、生理盐水、浓盐水', note: '清水里吸水涨破，生理盐水里不变，浓盐水里失水皱缩' },
  { id: 'kno3', text: '用硝酸钾溶液引流，不换清水，等着看', note: '先质壁分离，过一会儿自己复原：细胞吸收了钾离子和硝酸根离子' },
  { id: 'plant', text: '给三盆绿萝分别浇清水、适量肥水、过量肥水', note: '浇过量肥水的蔫了：土壤溶液比根细胞的细胞液还浓，根失水' },
]
const NAME: Record<Case, string> = { rbc: '生理盐水', kno3: '自己复原', plant: '烧苗' }
const OX: V3 = [ST.x, TOP, BZ], O2: V3 = [ST.l2, TOP, BZ]
const N = 30

export default function LessonX() {
  const [kind, setKind] = useState<Case>('rbc')
  const [ran, setRan] = useState<Record<Case, boolean>>({ rbc: false, kno3: false, plant: false })
  const T = useTasks('gewu:membrane:x', TASKS)
  const run = useRun(kind === 'kno3' ? 9000 : 5200, () => { setRan(r => ({ ...r, [kind]: true })); T.check(id => id === kind) })
  useTick(run.busy, 70)
  const rbc = useRef(0)
  const k = run.busy ? run.p.current : ran[kind] ? 1 : 0
  rbc.current = kind === 'rbc' ? k : ran.rbc ? 1 : 0
  const resetAll = () => { run.stop(); setKind('rbc'); setRan({ rbc: false, kno3: false, plant: false }); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'go' | 'pick' | null } = (() => {
    if (!task) return { hint: '水进出细胞的道理，医院、实验室和田里都用得上。', next: null }
    if (run.busy) return { hint: kind === 'rbc' ? '红细胞放进去了，看它们怎么变…' : kind === 'kno3' ? '硝酸钾溶液流进来了，一直不换清水…' : '浇下去了，等一会儿…', next: null }
    if (task.id !== kind) return { hint: `换到“${NAME[task.id as Case]}”`, next: 'pick' }
    return { hint: kind === 'rbc' ? '三只培养皿：清水、0.9% 的氯化钠溶液、浓盐水。把红细胞放进去' : kind === 'kno3' ? '这次用硝酸钾溶液引流，引流以后不换清水' : '三盆绿萝，分别浇清水、适量肥水、过量肥水', next: 'go' }
  })()

  const t = kind === 'kno3' ? k : ran.kno3 ? 1 : 0, ratio = kno3Ratio(t)
  const curve = Array.from({ length: 41 }, (_, i) => ({ x: i / 40, y: kno3Ratio(i / 40) * 100 }))
  const labels: Label[] = kind === 'rbc' ? DISHES.map(d => ({ id: d.bath, at: [OX[0] + d.x, OX[1] + LENS_Y + LENS_R + 0.06, OX[2] + 0.3] as V3, ax: 0.5, className: `scene-tag -translate-y-full ${ran.rbc ? 'key' : ''}`, children: <><small>{d.name}</small>{ran.rbc ? { burst: '涨破', normal: '不变', shrink: '皱缩' }[rbcFate(d.bath)] : ''}</> }))
    : kind === 'plant' ? POTS.map(p => ({ id: p.feed, at: [OX[0] + p.x, OX[1] + 0.05, OX[2] + 0.8] as V3, ax: 0.5, className: `scene-tag translate-y-1 ${ran.plant && wilts(p.feed) ? 'key' : ''}`, children: <>{p.name}{ran.plant ? <small className="ml-2">{wilts(p.feed) ? '蔫了' : '挺着'}</small> : null}</> }))
    : [{ id: 'k', at: [O2[0] + FIELD.pos[0], O2[1] + FIELD.pos[1] - FIELD.R - 0.1, O2[2] + FIELD.pos[2] + 0.8] as V3, ax: 0.5, className: 'scene-tag key', children: <><small>硝酸钾溶液 · 液泡体积</small>{Math.round(ratio * 100)}%</> }]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="拓展"
      stage={<Place at={kind === 'rbc' ? 'rbc' : kind === 'plant' ? 'plant' : 'scope'} labels={labels}>
        <group position={OX}><BenchX rbc={rbc} droop={ran.plant ? 1 : kind === 'plant' ? k : 0} /></group>
        {kind === 'kno3' && <group position={O2}><Bench2 wet={k > 0 ? 1 : 0} liquid={k > 0 ? '#e6dcc0' : '#cfe6ee'}><CellField n={N} R={FIELD.R} ratios={Array.from({ length: N }, () => ratio)} speed={2} liquid={k > 0 ? '#e9dfc4' : '#d6ebf0'} /></Bench2></group>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="三件身边的事" concept="水进出细胞，看的都是两侧谁更浓" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">输液</b>：红细胞没有细胞壁，放在清水里会吸水涨破；放在比细胞质浓的溶液里会失水皱缩。0.9% 的氯化钠溶液是人的生理盐水，红细胞在里面能保持正常的形态。</p>
          <p className="mt-2"><b className="text-white">自己复原</b>：硝酸钾溶液里的钾离子和硝酸根离子可以被细胞主动吸收，细胞液浓度升高，细胞又吸水，质壁分离自动复原。</p>
          <p className="mt-2"><b className="text-white">烧苗</b>：一次施肥过多，土壤溶液的浓度超过根细胞的细胞液浓度，根反而失水，植物萎蔫。</p>
        </>} />}
      finale={T.finale && <Finale kicker="拓展" title="水总是往溶液浓度高的一侧渗透" text={`输液用 ${SALINE}% 的生理盐水，红细胞才不涨破、不皱缩；硝酸钾溶液里的细胞能自己复原；施肥过多，根反而失水。`} notes="硝酸钾溶液里的变化曲线是示意，没有标浓度和时间。" />}
      panel={
        <Glass className="px-4 py-4">
          {kind === 'kno3' ? <>
            <H>液泡体积—时间（示意）</H>
            <Chart xr={[0, 1]} yr={[0, 100]} xt={[0, 0.5, 1]} yt={[0, 50, 100]} fmtX={x => x === 0 ? '开始' : x === 0.5 ? '过一会儿' : '再过一会儿'} xLabel="时间" yLabel="液泡体积（%）"
              lines={[{ pts: curve.filter(p => p.x <= t + 1e-6), color: '#c48ad8' }, { pts: curve, color: '#c48ad8', dash: true }]} dots={t > 0 ? [{ x: t, y: ratio * 100, color: '#ffe9a8' }] : []} />
          </> : kind === 'rbc' ? <>
            <H>红细胞在三种液体里</H>
            <div className="flex flex-col gap-1.5">{DISHES.map(d => <Row key={d.bath} name={d.name.replace(' 氯化钠溶液', '')} text={ran.rbc ? { burst: '吸水涨破', normal: '形态正常', shrink: '失水皱缩' }[rbcFate(d.bath)] : '—'} on={ran.rbc && d.bath === 'saline'} />)}</div>
          </> : <>
            <H>三盆绿萝</H>
            <div className="flex flex-col gap-1.5">{POTS.map(p => <Row key={p.feed} name={p.name} text={ran.plant ? (wilts(p.feed) ? '叶子蔫了：根失水' : '叶子挺着') : '—'} on={ran.plant && wilts(p.feed)} />)}</div>
          </>}
          <H>做过的</H>
          <div className="flex flex-col gap-1.5">{(['rbc', 'kno3', 'plant'] as Case[]).map(c => <Row key={c} name={NAME[c]} text={T.done[c] ? '看过了' : '—'} seen={!!T.done[c]} on={c === kind} />)}</div>
        </Glass>
      }
      actions={<LabButton primary pulse={next === 'go'} disabled={run.busy || ran[kind]} onClick={() => run.start()}>{kind === 'rbc' ? '放进红细胞' : kind === 'kno3' ? '引流硝酸钾溶液' : '浇下去'}</LabButton>}
      extras={
        <Control label="看哪一件">
          <Segmented label="看哪一件" pulse={next === 'pick'} want={next === 'pick' ? (task!.id as Case) : null} value={kind} disabled={run.busy} onChange={v => setKind(v as Case)} options={(['rbc', 'kno3', 'plant'] as Case[]).map(c => ({ value: c, label: NAME[c] }))} />
        </Control>
      }
    />
  )
}
