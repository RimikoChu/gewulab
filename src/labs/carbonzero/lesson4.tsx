// 碳循环和碳中和 · 第 4 课 一片林子一年吸多少。西边山坡的人工林，林缘朝镜头挖开：青色的光点从空气流进树冠（光合），
// 橙色的从树干、树根流出来（呼吸），从落叶层和土壤里冒出来（分解）。给三种林龄各记一年的账，再算抵掉电厂要多少林。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Flow, GAS } from './flow'
import { useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { FLUX, FOREST, SOIL } from './layout'
import { ringTex } from './mats'
import { AGE, PARK_HA, f, forestNeeded, forestYear, parkForest, plantYear, woodCO2, type Age } from './physics'
import { CHAMBER } from './forest'
import { Place } from './world'

const M = forestYear('mid'), NEED = forestNeeded(plantYear('gas') * 1e4)
const TASKS: Task[] = [
  { id: 'mid', text: '中龄林过一年，记账', note: `光合 ${M.photo}、植物呼吸 ${M.resp}、分解 ${M.decay}：净吸收 ${f(M.net, 1)} tC，折合 ${f(M.co2, 1)} t 二氧化碳` },
  { id: 'ages', text: '换幼龄林、成熟林各记一年', note: `净吸收 ${f(forestYear('young').net, 1)} 和 ${f(forestYear('old').net, 1)} tC：成熟林不怎么再吸了，可它身上存着的碳最多` },
  { id: 'park', text: '园区 200 公顷中龄林，一年吸多少', note: `一年吸 ${f(PARK_HA * M.co2)} t 二氧化碳，只有电厂排放的 ${f(parkForest() / plantYear('gas') * 100, 1)}%` },
  { id: 'need', text: '算一算：抵掉电厂一年的排放要多少林', note: `要 ${f(NEED, -2)} 公顷这样的林子（${f(NEED / 100)} 平方千米）` },
]
const ORDER: Age[] = ['young', 'mid', 'old']
const BLOCK: Record<Age, keyof typeof FOREST> = { young: 'young', mid: 'mid', old: 'old' }
const centerX = (a: Age) => { const b = FOREST[BLOCK[a]] as { x0: number; x1: number }; return (b.x0 + b.x1) / 2 }
const heightOf = (a: Age) => (FOREST[BLOCK[a]] as { h: number }).h
type Info = 'tree' | 'litter'

export default function Lesson4() {
  const T = useTasks('gewu:carbonzero:4', TASKS)
  const [age, setAge] = useState<Age>('mid')
  const [ran, setRan] = useState<Age[]>([])
  const [rec, setRec] = useState<Age[]>([])
  const [high, setHigh] = useState(false)
  const [info, setInfo] = useState<Info | null>(null)
  const [tip, setTip] = useState(true)
  const year = useRun(5.5, () => setRan(r => (r.includes(age) ? r : [...r, age])))
  const need = useRun(3.5, () => { setHigh(true); T.check(id => id === 'park' || id === 'need') })
  const resetAll = () => { setAge('mid'); setRan([]); setRec([]); setHigh(false); setInfo(null); setTip(true); year.snap(0); need.snap(0); T.reset() }
  const busy = year.busy || need.busy
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setTip(false); setInfo(i => (i === 'tree' ? 'litter' : 'tree')) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])
  const record = () => { const n = [...rec, age]; setRec(n); T.check(id => (id === 'mid' ? n.includes('mid') : id === 'ages' ? n.includes('young') && n.includes('old') : false)) }

  const task = T.current?.id
  const wantAge: Age = task === 'ages' ? (rec.includes('young') ? 'old' : 'young') : 'mid'
  const next: 'seg' | 'year' | 'rec' | 'need' | null = !task || busy ? null : age !== wantAge ? 'seg' : task === 'park' || task === 'need' ? 'need' : !ran.includes(age) ? 'year' : !rec.includes(age) ? 'rec' : null
  const hint = !task ? '净吸收 = 光合 − 呼吸 − 分解。'
    : year.busy ? '过一年：光合吸进来，呼吸和分解放出去…'
    : need.busy ? '镜头升高：抵掉电厂的排放要多大一片林…'
    : next === 'seg' ? `把林龄换成“${AGE[wantAge].name}”`
    : next === 'year' ? `让${AGE[age].name}过一年`
    : next === 'rec' ? '一年过完了，记账'
    : '算一算抵掉电厂要多少林'

  const d = forestYear(age), done = ran.includes(age), k = done ? 1 : year.busy ? year.k : 0
  const cx = centerX(age), h = heightOf(age), z1 = FOREST.z1
  // 光点：青色从空中落进树冠；橙色从树干和树根出来，从落叶层冒出来
  const paths = useMemo(() => {
    const p = (a: V3, b: V3) => [a, b] as V3[]
    const canopy: V3[][] = [-1, 0, 1].map(i => p([cx + i * 6, h + 12, z1 - 2], [cx + i * 6 + 1, h * 0.7, z1 - 2]))
    const resp: V3[][] = [-1, 1].map(i => p([cx + i * 4, h * 0.35, z1 - 0.5], [cx + i * 4 - 2, h + 8, z1 - 1]))
    const decay: V3[][] = [-1.5, 0, 1.5].map(i => p([cx + i * 5, 0.2, z1 + 0.2], [cx + i * 5 + 1, 6, z1 + 1]))
    return { canopy, resp, decay }
  }, [cx, h, z1])
  const fl = year.busy ? 1 : 0
  const ring = useMemo(() => ringTex(12 + (ran.includes('mid') ? 1 : 0)), [ran])
  const grow = ran.includes('mid') ? 1.05 : year.busy && age === 'mid' ? 1 + 0.05 * year.k : 1
  const bigSq = Math.sqrt(NEED * 1e4), parkSq = Math.sqrt(PARK_HA * 1e4)
  const labels: Label[] = high || need.busy ? [
    { id: 'p', at: [-420, 40, -120], ax: 0.5, className: 'scene-tag -translate-y-full', style: { borderLeft: '4px solid #7fd36a' }, children: <><small>园区的林</small>{PARK_HA} 公顷</> },
    { id: 'n', at: [-500, 80, -300 + bigSq * 0.25], ax: 0.5, className: 'scene-tag key', style: { borderLeft: '4px solid #3fd8d0' }, children: <><small>抵掉电厂一年的排放要的中龄林</small>约 {f(NEED, -2)} 公顷 · 约 {f(Math.sqrt(NEED / 100), 1)} km 见方</> },
  ] : [
    ...ORDER.map(a => ({ id: a, at: [centerX(a), Math.min(heightOf(a) + 2, 11), z1 - 2] as V3, ax: 0.5, className: `scene-tag ${a === age ? 'key' : ''} -translate-y-full`, children: <><small>{AGE[a].name} · 净吸收</small>{rec.includes(a) ? `${f(forestYear(a).net, 1)} tC/公顷·年` : '—'}</> })),
    { id: 'tw', at: [FLUX.x + 2, FLUX.h + 1, FLUX.z], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '通量观测塔' },
    { id: 'ch', at: [CHAMBER[0] + 1.5, 0.6, CHAMBER[2]], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '土壤呼吸箱' },
    { id: 'soil', at: [SOIL.x0 + 1, -1.6, SOIL.z0], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '林缘的土壤剖面' },
    ...(year.busy ? [
      { id: 'f1', at: [cx + 7, h + 6, z1 - 2] as V3, ax: 0, className: 'scene-tag', style: { borderLeft: `4px solid ${GAS.sink}` }, children: <><small>光合固定</small>{f(d.photo * k, 1)} tC</> },
      { id: 'f2', at: [cx - 8, h * 0.45, z1] as V3, ax: 1, className: 'scene-tag', style: { borderLeft: `4px solid ${GAS.emit}` }, children: <><small>植物呼吸</small>{f(d.resp * k, 1)} tC</> },
      { id: 'f3', at: [cx + 9, 2.2, z1 + 1] as V3, ax: 0, className: 'scene-tag', style: { borderLeft: `4px solid ${GAS.emit}` }, children: <><small>分解放出</small>{f(d.decay * k, 1)} tC</> },
    ] : []),
    ...(tip && !year.busy ? [{ id: 'tip', at: [SOIL.x1 - 2, 1.2, SOIL.z0 + 2] as V3, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>提示</small>点树干或落叶，看碳在哪儿</> }] : []),
  ]
  const pick = (i: Info) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); setInfo(i); setTip(false) }
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="林子的账"
      stage={<Place at={high || need.busy ? 'l4h' : 'l4'} labels={labels} grow={grow} blink={year.busy} glow={high ? 0.6 : 0}>
        <Flow paths={paths.canopy} density={1.4} speed={3} size={0.16} jitter={1.2} color={() => GAS.sink} on={fl} />
        <Flow paths={paths.resp} density={d.resp / 8} speed={2.2} size={0.14} jitter={0.8} color={() => GAS.emit} on={fl} />
        <Flow paths={paths.decay} density={d.decay / 6} speed={1.6} size={0.12} jitter={0.6} color={() => GAS.emit} on={fl} />
        {/* 点得到的东西：前排的树干、林缘的落叶层（看不见的拾取框） */}
        <mesh position={[centerX('mid'), 3, z1 - 1]} onClick={pick('tree')}><boxGeometry args={[30, 6, 2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <mesh position={[centerX('mid'), 0.1, z1 + 0.2]} onClick={pick('litter')}><boxGeometry args={[30, 0.3, 1.6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        {/* 林缘一截锯开的树桩：横截面上一圈圈年轮，过一年多一圈 */}
        <group position={[SOIL.x1 + 1.4, 0, SOIL.z0 + 0.8]}>
          <mesh position-y={0.25} castShadow><cylinderGeometry args={[0.34, 0.4, 0.5, 28]} /><meshStandardMaterial color="#5b4330" roughness={0.95} /></mesh>
          <mesh position-y={0.505} rotation-x={-Math.PI / 2}><circleGeometry args={[0.34, 40]} /><meshStandardMaterial map={ring} roughness={0.9} /></mesh>
        </group>
        {(high || need.busy) && <>
          <mesh rotation-x={-Math.PI / 2} position={[-420, 60, -120]} renderOrder={6}><planeGeometry args={[parkSq, parkSq]} /><meshBasicMaterial color="#7fd36a" transparent opacity={0.7} depthWrite={false} toneMapped={false} /></mesh>
          <mesh rotation-x={-Math.PI / 2} position={[-500, 80, -300]} renderOrder={5}><planeGeometry args={[bigSq, bigSq]} /><meshBasicMaterial color="#3fd8d0" transparent opacity={0.22 * Math.min(1, need.busy ? need.k * 1.5 : 1)} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} /></mesh>
        </>}
      </Place>}
      lesson={<LessonBlock no="4" title="一片林子一年吸多少" concept="净吸收 = 光合 − 呼吸 − 分解" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>生物：生产者通过光合作用固定碳，自身的呼吸作用消耗掉一部分，剩下的用来生长（生物量增加）；枯枝落叶被分解者分解，碳又回到大气。成熟的森林光合固定的和“呼吸加分解”放出的接近平衡。</p>
          <p className="mt-3">化学：6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂（光照、叶绿体）。1 t 碳对应 44/12 ≈ 3.67 t 二氧化碳。</p>
          <p className="mt-3">图上是这片林子的记录（每公顷一年，示意值），真实的数随树种、气候差别很大。树干长粗的样子放大了画。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">净吸收 = 光合 − 呼吸 − 分解</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">一公顷中龄林一年光合固定 {M.photo} 吨碳，自己呼吸放掉 {M.resp} 吨，落叶分解放掉 {M.decay} 吨，净吸收 {f(M.net)} 吨碳，也就是 {f(M.co2)} 吨二氧化碳。园区的 {PARK_HA} 公顷只能抵电厂排放的 {f(parkForest() / plantYear('gas') * 100, 1)}%。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">{AGE[age].name} · 每公顷一年的净吸收</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{done ? f(d.net, 1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">tC</span><span className="ml-3 text-[16px] font-medium text-white/60 tabular-nums">{done ? `= ${f(d.co2, 1)} t CO₂` : ''}</span></div>
        <div className="mt-4 flex h-36 items-end gap-3 px-1">
          {[{ n: '光合固定', v: d.photo, c: GAS.sink }, { n: '植物呼吸', v: d.resp, c: GAS.emit }, { n: '分解放出', v: d.decay, c: '#d9732e' }].map(b => <div key={b.n} className="flex flex-1 flex-col items-center gap-1"><span className="text-[13px] font-semibold tabular-nums">{k ? f(b.v * k, 1) : '—'}</span><div className="w-full rounded-t-md transition-all" style={{ height: `${b.v * k / 20 * 96}px`, background: b.c }} /><span className="text-[12px] text-white/60">{b.n}</span></div>)}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <ParamTile symbol="净" value={done ? f(d.net, 1) : '—'} unit="tC/公顷·年" />
          <ParamTile symbol="×44/12" value={done ? f(d.co2, 1) : '—'} unit="t CO₂/公顷·年" />
          <ParamTile symbol="A" value={String(PARK_HA)} unit="公顷 园区林" />
        </div>
        {info && <div className="hint-in mt-3 rounded-xl bg-[#35c7b3]/15 px-3 py-2.5 text-[13.5px] leading-relaxed">{info === 'tree' ? `树干：一吨干木材含碳约 0.5 吨，折合 ${f(woodCO2(1), 2)} 吨二氧化碳。` : '落叶层：分解者把落叶里的碳变回二氧化碳。'}</div>}
        {(high || need.busy) && <div className="hint-in mt-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[13.5px] leading-relaxed">
          园区 {PARK_HA} 公顷：{PARK_HA} × {f(M.co2, 1)} = <b>{f(PARK_HA * M.co2)} t</b>，只有电厂 {f(plantYear('gas'), 2)} 万吨的 {f(parkForest() / plantYear('gas') * 100, 1)}%。
          <div className="mt-1">要全部抵掉：{f(plantYear('gas') * 1e4, -2)} ÷ {f(M.co2, 1)} ≈ <b className="text-[#7fe3d4]">{f(NEED, -2)} 公顷</b>（{f(NEED / 100)} 平方千米）</div>
        </div>}
      </Panel>}
      actions={<>
        <LabButton primary={next === 'year'} pulse={next === 'year'} disabled={busy || ran.includes(age) || high} onClick={() => year.run()}>过一年</LabButton>
        <LabButton pulse={next === 'rec'} disabled={busy || !ran.includes(age) || rec.includes(age)} onClick={record}>记账</LabButton>
        <LabButton pulse={next === 'need'} disabled={busy || high || age !== 'mid' || rec.length < 3} onClick={() => need.run()}>算要多少林</LabButton>
      </>}
      extras={
        <Control label="林龄">
          <Segmented label="林龄" pulse={next === 'seg'} want={next === 'seg' ? wantAge : null} disabled={busy || high} value={age} onChange={v => setAge(v as Age)} options={ORDER.map(a => ({ value: a, label: AGE[a].name }))} />
        </Control>
      }
    />
  )
}
