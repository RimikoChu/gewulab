// 化学反应与热能 · 第 6 课 燃烧热和选燃料：推进剂贮罐区前的样品台。台上四只样品（氢气小钢瓶、甲烷小钢瓶、乙醇试剂瓶、一盘石墨粉）、
// 一台燃烧量热仪（示意），后面立着一块条形图屏；背景是液氢球罐、液氧罐和液态甲烷罐。
// 四种燃料各烧 1 mol 读燃烧热，再换算成每克、每升：横条按三种比法重排。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, useSlide, useTasks, type Label } from '@/lab-kit'
import { BombCalorimeter, GraphiteDish, ReagentBottle, SmallCylinder } from './gear'
import { LESSONS, goLesson } from './lessons'
import { useRun } from './parts'
import { FUELS, fuelPerGram, fuelPerLitre, type FuelKey } from './physics'
import { SAMPLE, TANK, TOP, u, type V3 } from './layout'
import { resetLive } from './live'
import { FONT, canvas } from './mats'
import { Place } from './world'

const KEYS: FuelKey[] = ['h2', 'ch4', 'etoh', 'c']
type Mode = 'mol' | 'g' | 'L'
const TASKS: Task[] = [
  { id: 'burn', text: '四种燃料各烧 1 mol，记下燃烧热', note: '按每摩尔比：乙醇 1366.8 最多，氢气 285.8 最少（kJ/mol）' },
  { id: 'g', text: '换算成每克：找出每克放热最多的（氢气，142.9 kJ/g）', note: '氢气的摩尔质量只有 2 g/mol：每克放热 142.9 kJ，远远超过别的燃料' },
  { id: 'L', text: '换算成每升（液态）：氢气反而最少，说出原因', note: '液氢的密度很小，一升液氢的质量很少，所以每升放热反而最少：装同样多的热，液氢罐要大得多' },
  { id: 'def', text: '回答：2H₂(g) + O₂(g) = 2H₂O(g) ΔH = −483.6 kJ/mol，能不能说氢气的燃烧热是 241.8 kJ/mol', note: '不能：燃烧热要 1 mol 氢气完全燃烧、生成液态水，是 285.8 kJ/mol' },
]
const X0 = SAMPLE.x, Y = TOP, Z = SAMPLE.z
const AT: Record<FuelKey, V3> = { h2: [X0 - u(0.38), Y, Z + u(0.02)], ch4: [X0 - u(0.27), Y, Z + u(0.0)], etoh: [X0 - u(0.15), Y, Z + u(0.04)], c: [X0 - u(0.05), Y, Z + u(0.08)] }
const BOMB: V3 = [X0 + u(0.18), Y, Z + u(0.04)]
const value = (k: FuelKey, m: Mode) => m === 'mol' ? FUELS[k].dhc : m === 'g' ? fuelPerGram(k) : fuelPerLitre(k)

/** 条形图屏：每种燃料一行，横条的长短按当前的比法；行的上下顺序按大小重排。order 是每一行现在的位置（可以是小数，动画用） */
function useBars(mode: Mode, burnt: Record<FuelKey, boolean>, pos: Record<FuelKey, number>, len: Record<FuelKey, number>) {
  const { c, g, t } = useMemo(() => { const { c, g } = canvas(1400, 840); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g, t } }, [])
  useEffect(() => {
    const W = c.width, H = c.height
    g.fillStyle = '#0f1d26'; g.fillRect(0, 0, W, H)
    g.fillStyle = 'rgba(238,244,246,0.65)'; g.font = `600 40px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'
    g.fillText(mode === 'mol' ? '燃烧热 · 每摩尔（kJ/mol）' : mode === 'g' ? '每克放热（kJ/g）' : '每升放热（液态，按长短比）', 50, 60)
    const max = Math.max(...KEYS.map(k => value(k, mode)))
    KEYS.forEach(k => {
      const yy = 170 + pos[k] * 160, F = FUELS[k]
      g.fillStyle = '#eef4f6'; g.font = `700 46px ${FONT}`; g.textAlign = 'left'; g.fillText(F.name, 50, yy)
      if (!burnt[k]) { g.fillStyle = 'rgba(238,244,246,0.3)'; g.font = `500 34px ${FONT}`; g.fillText('还没测', 230, yy); return }
      const v = value(k, mode)
      if (mode === 'L' && !v) { g.fillStyle = 'rgba(238,244,246,0.45)'; g.font = `500 34px ${FONT}`; g.fillText('固体，不比每升', 230, yy); return }
      const w = Math.max(6, len[k] * 860)
      const q = g.createLinearGradient(230, 0, 230 + w, 0); q.addColorStop(0, k === 'h2' ? '#3fb8e6' : '#3fae9a'); q.addColorStop(1, k === 'h2' ? '#8fe0ff' : '#7fe3d4')
      g.fillStyle = q; g.fillRect(230, yy - 34, w, 68)
      if (mode !== 'L') { g.fillStyle = '#eef4f6'; g.font = `700 40px ${FONT}`; g.fillText(mode === 'mol' ? v.toFixed(1) : v.toFixed(1), 250 + w, yy) }
      void max
    })
    t.needsUpdate = true
  }, [mode, burnt, pos, len, c, g, t])
  return t
}

export default function Lesson6() {
  const [fuel, setFuel] = useState<FuelKey>('h2')
  const [burnt, setBurnt] = useState<Record<FuelKey, boolean>>({ h2: false, ch4: false, etoh: false, c: false })
  const [mode, setMode] = useState<Mode>('mol')
  const [answer, setAnswer] = useState<boolean | null>(null)
  const T = useTasks('gewu:enthalpy:6', TASKS)
  useEffect(() => { resetLive() }, [])
  const burn = useRun(2.6, () => { const b = { ...burnt, [fuel]: true }; setBurnt(b); if (KEYS.every(k => b[k])) T.check(id => id === 'burn') })
  const all = KEYS.every(k => burnt[k])
  const resetAll = () => { burn.snap(0); setFuel('h2'); setBurnt({ h2: false, ch4: false, etoh: false, c: false }); setMode('mol'); setAnswer(null); T.reset() }
  const toMode = (m: Mode) => { setMode(m); T.check(id => id === m) }
  const ask = (v: boolean) => { setAnswer(v); if (!v) T.check(id => id === 'def') }

  // 每一行的位置和横条的长短：都匀速滑过去
  const sorted = [...KEYS].sort((a, b) => value(b, mode) - value(a, mode))
  const rank = (k: FuelKey) => (all ? sorted.indexOf(k) : KEYS.indexOf(k))
  const max = Math.max(...KEYS.map(k => value(k, mode)))
  const p = { h2: useSlide(rank('h2'), 2.2), ch4: useSlide(rank('ch4'), 2.2), etoh: useSlide(rank('etoh'), 2.2), c: useSlide(rank('c'), 2.2) }
  const l = { h2: useSlide(value('h2', mode) / max, 1.1), ch4: useSlide(value('ch4', mode) / max, 1.1), etoh: useSlide(value('etoh', mode) / max, 1.1), c: useSlide(value('c', mode) / max, 1.1) }
  const tex = useBars(mode, burnt, p, l)

  const task = T.current
  const wantFuel = KEYS.find(k => !burnt[k]) ?? fuel
  const { hint, next }: { hint: string; next: 'burn' | 'g' | 'L' | 'fuel' | 'ask' | null } = !task ? { hint: '燃烧热是 1 摩尔纯物质完全燃烧放出的热。挑燃料还要看每克、每升能放多少。', next: null }
    : burn.busy ? { hint: `取 1 mol ${FUELS[fuel].name}，在燃烧量热仪里完全燃烧…`, next: null }
    : !all && fuel !== wantFuel ? { hint: `换成${FUELS[wantFuel].name}`, next: 'fuel' }
    : !all ? { hint: `烧 1 mol ${FUELS[fuel].name}，读它的燃烧热`, next: 'burn' }
    : mode === 'mol' ? { hint: '按每摩尔比，乙醇最多、氢气最少。换算成每克再比', next: 'g' }
    : mode === 'g' ? { hint: '每克放热，氢气远远领先。再换算成每升（液态）比一比', next: 'L' }
    : { hint: '2H₂(g) + O₂(g) = 2H₂O(g) ΔH = −483.6 kJ/mol，能不能说氢气的燃烧热是 241.8 kJ/mol？', next: 'ask' }

  const glow = burn.busy && burn.t > 0.4 && burn.t < 2.2
  const led = burn.busy ? (FUELS[fuel].dhc * Math.min(1, burn.t / 2)).toFixed(1) : burnt[fuel] ? FUELS[fuel].dhc.toFixed(1) : '0.0'
  const far = mode === 'L'
  const labels: Label[] = far ? [
    { id: 'h2', at: [TANK.h2.x, TANK.h2.y + TANK.h2.r + 4, TANK.h2.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液氢球罐' },
    { id: 'o2', at: [TANK.o2.x, TANK.o2.h + 14, TANK.o2.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液氧罐' },
    { id: 'ch4', at: [TANK.ch4.x, 26, TANK.ch4.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液态甲烷罐' },
  ] : [
    { id: 'sel', at: [AT[fuel][0], Y + u(fuel === 'c' ? 0.06 : fuel === 'etoh' ? 0.16 : 0.42), AT[fuel][2]], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>燃烧热</small>{burnt[fuel] ? `${FUELS[fuel].dhc.toFixed(1)} kJ/mol` : '？'}</> },
    { id: 'nb', at: [BOMB[0], Y - u(0.01), BOMB[2] + u(0.13)], ax: 0.5, name: true, className: 'scene-name', children: '燃烧量热仪' },
  ]
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="样品台"
      autoStep={() => { if (next === 'ask') { ask(false); return true } return false }}
      stage={<Place at={far ? 'l6far' : 'l6'} labels={labels}>
        {/* 样品台：不锈钢台面，四条方腿，下面一层搁板 */}
        <group position={[X0, 0, Z]}>
          <RoundedBox args={[u(0.9), u(0.03), u(0.5)]} radius={u(0.008)} smoothness={3} position-y={Y - u(0.015)} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
          {[-1, 1].flatMap(sx => [-1, 1].map(sz => <mesh key={`${sx}${sz}`} position={[sx * u(0.42), (Y - u(0.03)) / 2, sz * u(0.22)]} castShadow><boxGeometry args={[u(0.03), Y - u(0.03), u(0.03)]} /><Metal kind="stainless" grain="brushed" /></mesh>))}
          <mesh position-y={u(0.15)} receiveShadow><boxGeometry args={[u(0.84), u(0.012), u(0.44)]} /><Metal kind="stainless" grain="brushed" /></mesh>
        </group>
        <group position={AT.h2}><SmallCylinder color="#d4d9d6" label="氢气" /></group>
        <group position={AT.ch4}><SmallCylinder color="#8b6a4a" label="甲烷" /></group>
        <group position={AT.etoh}><ReagentBottle label="乙醇" band="#3c8f5a" /></group>
        <group position={AT.c}><GraphiteDish /></group>
        <group position={BOMB} rotation-y={-0.25} scale={0.8}><BombCalorimeter text={led} on={glow} /></group>
        {/* 条形图屏：立在样品台后面 */}
        <group position={[X0 - u(0.06), Y + u(0.34), Z - u(0.21)]}>
          <mesh><boxGeometry args={[u(0.74), u(0.45), u(0.03)]} /><meshPhysicalMaterial color="#15181b" roughness={0.35} clearcoat={0.6} /></mesh>
          <mesh position-z={u(0.016)}><planeGeometry args={[u(0.7), u(0.42)]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
          <mesh position={[0, -u(0.27), -u(0.01)]}><boxGeometry args={[u(0.04), u(0.1), u(0.03)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
          <mesh position={[0, -u(0.32), 0]}><boxGeometry args={[u(0.2), u(0.012), u(0.1)]} /><Metal kind="aluminum" grain="brushed" /></mesh>
        </group>
      </Place>}
      lesson={<LessonBlock no="6" title="燃烧热和选燃料" concept="燃烧热说的是 1 mol 完全燃烧" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>在 101 kPa 时，1 mol 纯物质完全燃烧生成指定产物时所放出的热量，叫做该物质的燃烧热，单位 kJ/mol。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>指定产物：碳元素变成 CO₂(g)，氢元素变成 H₂O(l)</li>
            {KEYS.map(k => <li key={k} className="font-formula">{FUELS[k].eq}　ΔH = −{FUELS[k].dhc.toFixed(1)} kJ/mol</li>)}
            <li>每克放热 = 燃烧热 ÷ 摩尔质量；每升放热还要乘液态时的密度</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">燃烧量热仪是示意的仪器。氢气、甲烷按气态燃料算，没有计入液态燃料气化要吸收的热。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四种燃料比完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">燃烧热是 1 摩尔纯物质完全燃烧放出的热。挑燃料还要看每克、每升能放多少</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">氢气每克放热最多，所以火箭愿意用它；但液氢太轻，同样多的热要一只大得多的罐子。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{FUELS[fuel].name}的燃烧热</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{burnt[fuel] ? FUELS[fuel].dhc.toFixed(1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">kJ/mol</span></div>
            <div className="mt-1 font-formula text-[13.5px] text-white/65">{FUELS[fuel].eq}</div>
          </div>
          <table className="mt-4 w-full text-[13.5px] tabular-nums">
            <thead><tr className="text-white/50"><th className="pb-1 text-left font-normal">燃料</th><th className="pb-1 text-right font-normal">kJ/mol</th><th className="pb-1 text-right font-normal">M</th><th className="pb-1 text-right font-normal">kJ/g</th></tr></thead>
            <tbody>{KEYS.map(k => <tr key={k} className={k === fuel ? 'text-white' : 'text-white/75'}>
              <td className="py-0.5">{FUELS[k].name}</td><td className="text-right">{burnt[k] ? FUELS[k].dhc.toFixed(1) : '—'}</td><td className="text-right">{FUELS[k].M}</td><td className="text-right">{mode !== 'mol' && burnt[k] ? fuelPerGram(k).toFixed(1) : '—'}</td>
            </tr>)}</tbody>
          </table>
          {mode !== 'mol' && <p className="hint-in mt-2 text-[13px] leading-relaxed text-white/65">{mode === 'g' ? '每克放热 = 燃烧热 ÷ 摩尔质量，例如 285.8 ÷ 2 = 142.9 kJ/g' : '每升放热 = 每克放热 × 每升液体的质量。液氢很轻，一升装不了多少'}</p>}
          {(next === 'ask' || answer !== null) && <div className="hint-in mt-4">
            <p className="text-[14px] leading-relaxed">能不能说氢气的燃烧热是 241.8 kJ/mol？</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => ask(true)} className={`h-11 rounded-xl text-[15px] ${answer === true ? 'bg-[#ff6b6b]/30' : 'bg-white/10 hover:bg-white/18'}`}>能</button>
              <button onClick={() => ask(false)} className={`h-11 rounded-xl text-[15px] ${answer === false ? 'bg-[#35c7b3]/30' : 'bg-white/10 hover:bg-white/18'}`}>不能</button>
            </div>
            {answer === true && <p className="mt-2 text-[13.5px] text-white/75">再看看：燃烧热要求生成的水是液态的。</p>}
          </div>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'burn'} pulse={next === 'burn'} onClick={() => { if (!burn.busy && !burnt[fuel]) burn.run() }} disabled={burn.busy || burnt[fuel]}>烧 1 mol</LabButton>
        <LabButton primary={next === 'g'} pulse={next === 'g'} onClick={() => toMode('g')} disabled={burn.busy || !all || mode === 'g'}>换算成每克</LabButton>
        <LabButton primary={next === 'L'} pulse={next === 'L'} onClick={() => toMode('L')} disabled={burn.busy || !all || mode === 'L' || !T.done.g}>换算成每升</LabButton>
      </>}
      extras={
        <Control label="燃料">
          <Segmented label="燃料" pulse={next === 'fuel'} want={wantFuel} value={fuel} disabled={burn.busy} onChange={v => setFuel(v as FuelKey)} options={KEYS.map(k => ({ value: k, label: FUELS[k].name }))} />
        </Control>
      }
    />
  )
}
