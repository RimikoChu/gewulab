// 酶和细胞呼吸 · 拓展：呼吸原理用在哪。三个小实验共用一页：果蔬冷库里的氧气、酸奶罐为什么不鼓、慢跑和冲刺。随堂检测不考。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { O2_LEVELS, lactate, releasesGas, storage, storageMin, type Microbe } from './physics'
import { COLD, YOG } from './plant'
import { ColdMeter, Needles, Runner } from './scenex'
import { Chart, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { Place, ST } from './world'

type Case = 'cold' | 'yog' | 'run'
const TASKS: Task[] = [
  { id: 'cold', text: '把冷库里的氧气浓度依次调到 0、5%、21%，读二氧化碳释放总量', note: '低氧时二氧化碳释放总量最少：有机物消耗得少' },
  { id: 'yog', text: '一罐接种酵母菌、一罐接种乳酸菌，都密封，看压力表', note: '只有酵母菌那罐的压力上升：乳酸菌的无氧呼吸不放出气体' },
  { id: 'run', text: '让跑道上的人先慢跑、再冲刺，看腿部肌肉里的乳酸', note: '冲刺时氧气供应不上，部分肌细胞进行无氧呼吸，产生乳酸' },
]
const NAME: Record<Case, string> = { cold: '冷库', yog: '酸奶罐', run: '跑道' }
const f1 = (x: number) => x.toFixed(1)

export default function LessonX() {
  const [kind, setKind] = useState<Case>('cold')
  const [o2s, setO2s] = useState<number[]>([]), [o2, setO2] = useState<number | null>(null)
  const [sealed, setSealed] = useState(false), [runs, setRuns] = useState<('jog' | 'sprint')[]>([]), [pace, setPace] = useState<'jog' | 'sprint' | null>(null)
  const T = useTasks('gewu:respire:x', TASKS)
  const settle = useRun(2600, () => {
    if (kind === 'cold' && o2 !== null) { const n = o2s.includes(o2) ? o2s : [...o2s, o2]; setO2s(n); if (O2_LEVELS.every(x => n.includes(x))) T.check(id => id === 'cold') }
    if (kind === 'yog') { setSealed(true); T.check(id => id === 'yog') }
    if (kind === 'run' && pace) { const n = runs.includes(pace) ? runs : [...runs, pace]; setRuns(n); if (n.includes('jog') && n.includes('sprint')) T.check(id => id === 'run') }
  })
  useTick(settle.busy, 120)
  const resetAll = () => { settle.stop(); setKind('cold'); setO2s([]); setO2(null); setSealed(false); setRuns([]); setPace(null); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: string | null; want?: Case } = (() => {
    if (!task) return { hint: '控制氧气，就控制了呼吸作用的方式和强弱。', next: null }
    if (settle.busy) return { hint: kind === 'cold' ? '调好了，等库里的气体稳定…' : kind === 'yog' ? '两罐都密封了，发酵中…' : '跑起来了…', next: null }
    if (task.id !== kind) return { hint: `换到“${NAME[task.id as Case]}”`, next: 'pick', want: task.id as Case }
    if (kind === 'cold') { const x = O2_LEVELS.find(v => !o2s.includes(v))!; return { hint: x === 0 ? '冷库里一箱箱苹果。先把氧气浓度调到 0' : `再调到 ${x}%，读二氧化碳释放总量`, next: `o${x}` } }
    if (kind === 'yog') return { hint: '左边接种酵母菌，右边接种乳酸菌。两罐都密封', next: 'seal' }
    return runs.includes('jog') ? { hint: '慢跑时乳酸很少。现在冲刺', next: 'sprint' } : { hint: '先让他慢跑', next: 'jog' }
  })()

  const st = o2 !== null ? storage(o2) : null, min = storageMin()
  const curve = Array.from({ length: 43 }, (_, i) => ({ x: i * 0.5, y: storage(i * 0.5).total }))
  const coldReady = o2 !== null && !settle.busy
  const acid = pace && (runs.includes(pace) || settle.busy) ? lactate(pace) / 2 * (settle.busy ? settle.p.current : 1) : 0
  const labels: Label[] = kind === 'cold' ? [
    { id: 'c', at: [COLD.x + COLD.w / 2 - 1.3, 5.6, COLD.z - COLD.d / 2 + 0.6], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>氧气 {o2 ?? '—'}{o2 !== null ? '%' : ''}</small>{coldReady && st ? `二氧化碳释放 约 ${f1(st.total)}` : '—'}</> },
    { id: 'n', at: [COLD.x - 2.6, 3.6, COLD.z + 1.4], ax: 0.5, name: true, className: 'scene-name', children: '苹果' },
  ] : kind === 'yog' ? YOG.xs.map((x, i) => ({ id: `y${i}`, at: [x, YOG.h + 2.15, YOG.z + 0.2] as [number, number, number], ax: 0.5, className: `scene-tag -translate-y-full ${sealed ? 'key' : ''}`, children: <><small>{i ? '乳酸菌' : '酵母菌'}</small>{sealed ? (releasesGas(i ? 'lacto' : 'yeast') ? '压力上升' : '压力不变') : '—'}</> }))
    : [{ id: 'r', at: [ST.run, 8.3, 2], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{pace === 'sprint' ? '冲刺' : pace === 'jog' ? '慢跑' : '站着'} · 腿部肌肉</small>{pace && runs.includes(pace) ? (lactate(pace) ? '乳酸很多' : '乳酸很少') : '—'}</> }]
  const microbes: Microbe[] = ['yeast', 'lacto']
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={NAME[kind]}
      stage={<Place at={kind} labels={labels}>
        {kind === 'cold' && <ColdMeter text={o2 === null ? '--' : `O2 ${o2}%`} />}
        {kind === 'yog' && <Needles rise={sealed || settle.busy ? [releasesGas('yeast') ? (sealed ? 1 : settle.p.current) * 0.7 : 0, 0] : [0, 0]} />}
        {kind === 'run' && <Runner speed={pace === 'sprint' ? 2 : pace === 'jog' ? 1 : 0} acid={acid} />}
      </Place>}
      lesson={<LessonBlock no="拓展" title="呼吸原理用在哪" concept="控制氧气，就控制了呼吸的方式和强弱" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">果蔬储藏</b>：氧气多时有氧呼吸旺盛，一点氧气都没有时无氧呼吸旺盛。低氧时二氧化碳释放总量最少，这时有机物消耗得少。储藏还要低温、保持一定湿度。</p>
          <p className="mt-2"><b className="text-white">酸奶</b>：乳酸菌是厌氧菌，无氧呼吸只产生乳酸，不产生气体，所以密封的酸奶罐不会鼓起来；酵母菌无氧呼吸放出二氧化碳。</p>
          <p className="mt-2"><b className="text-white">慢跑和冲刺</b>：慢跑时肌细胞主要靠有氧呼吸供能；剧烈运动时氧气供应不足，部分肌细胞进行无氧呼吸，产生乳酸。吸进来的氧最后用在线粒体内膜上。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三件事都看过了" title="控制氧气，就控制了呼吸的方式和强弱" text="冷库要低氧、低温；酸奶靠乳酸菌在无氧条件下发酵；提倡慢跑这类有氧运动。" notes="冷库的曲线来自示意模型，二氧化碳释放量是相对值。" />}
      panel={
        <Glass className="px-4 py-4">
          {kind === 'cold' && <>
            <H>二氧化碳释放总量（模型，相对值）</H>
            <Chart xr={[0, 21]} yr={[0, 12]} xt={[0, 5, 10, 15, 21]} yt={[0, 4, 8, 12]} xLabel="氧气浓度（%）" yLabel="CO₂ 释放量" lines={[{ pts: curve, color: '#c48ad8', dash: true }]}
              mark={o2s.length === 3 ? { x: min.x, text: '最少' } : null} dots={o2s.map(x => ({ x, y: storage(x).total, color: '#7fe3d4' }))} />
            <div className="flex flex-col gap-1.5">
              {O2_LEVELS.map(x => { const s = storage(x), seen = o2s.includes(x); return <Row key={x} name={`氧气 ${x}%`} seen={seen} on={o2 === x} text={seen ? `有氧 约 ${f1(s.aer)} + 无氧 约 ${f1(s.ana)} = 约 ${f1(s.total)}` : '—'} /> })}
            </div>
          </>}
          {kind === 'yog' && <>
            <H>两罐都密封</H>
            <div className="flex flex-col gap-1.5">{microbes.map(m => <Row key={m} name={m === 'yeast' ? '酵母菌' : '乳酸菌'} seen={sealed} text={sealed ? (releasesGas(m) ? '放出二氧化碳，压力上升' : '只产生乳酸，压力不变') : '—'} />)}</div>
          </>}
          {kind === 'run' && <>
            <H>腿部肌肉</H>
            <div className="flex flex-col gap-1.5">
              <Row name="慢跑" seen={runs.includes('jog')} text={runs.includes('jog') ? '主要靠有氧呼吸，乳酸很少' : '—'} />
              <Row name="冲刺" seen={runs.includes('sprint')} text={runs.includes('sprint') ? '部分肌细胞无氧呼吸，乳酸很多' : '—'} />
            </div>
          </>}
        </Glass>
      }
      actions={<>
        {kind === 'cold' && O2_LEVELS.map(x => <LabButton key={x} primary={next === `o${x}`} pulse={next === `o${x}`} disabled={settle.busy} onClick={() => { setO2(x); settle.start() }}>氧气 {x}%</LabButton>)}
        {kind === 'yog' && <LabButton primary pulse={next === 'seal'} disabled={settle.busy || sealed} onClick={() => settle.start(4000)}>两罐都密封</LabButton>}
        {kind === 'run' && (['jog', 'sprint'] as const).map(p => <LabButton key={p} primary={next === p} pulse={next === p} disabled={settle.busy} onClick={() => { setPace(p); settle.start(3600) }}>{p === 'jog' ? '慢跑' : '冲刺'}</LabButton>)}
      </>}
      extras={
        <Control label="拓展">
          <Segmented label="拓展" pulse={next === 'pick'} want={want ?? null} value={kind} disabled={settle.busy} onChange={v => setKind(v as Case)} options={(['cold', 'yog', 'run'] as Case[]).map(k => ({ value: k, label: NAME[k] }))} />
        </Control>
      }
    />
  )
}
