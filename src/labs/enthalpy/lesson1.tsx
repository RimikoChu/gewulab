// 化学反应与热能 · 第 1 课 放热和吸热：化验台西头。左边一只套着泡沫保温套的小烧杯，盛 50 mL 盐酸，插着温度计，旁边一段打磨过的镁条；
// 右边一只小烧杯垫在滴了水的小木片上，两瓶晶体（氢氧化钡、氯化铵）、一根玻璃棒、一条湿润的红色石蕊试纸。
// 镁条放进盐酸，温度计液柱上升；两种晶体混合搅拌，烧杯外壁结霜，提起烧杯，木片被冻在杯底一起提起来。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Beaker, FoamSleeve, GlassRod, Glove, LOOK, LitmusStrip, MgRibbon, ReagentBottle, SandPaper, Thermometer, WideJar, WoodChip } from './gear'
import { Bubbles, Puffs } from './fx'
import { LESSONS, goLesson } from './lessons'
import { ease, lerp, seg, useRun } from './parts'
import { C_W, MG_HCL, mgHeat, round } from './physics'
import { BZ, ST, TOP, u, type V3 } from './layout'
import { resetLive } from './live'
import { Place } from './world'

const X0 = ST.l1, Y = TOP, Z = BZ + 0.5
const MG_AT: V3 = [X0 - u(0.07), Y, Z + u(0.02)]           // 盐酸烧杯
const BA_AT: V3 = [X0 + u(0.1), Y, Z + u(0.02)]            // 晶体烧杯（木片上）
type Pair = 'mg' | 'ba'
const TASKS: Task[] = [
  { id: 'mg', text: '把镁条放进盐酸，读出温度升高了多少', note: '冒出大量气泡，温度计液柱明显上升：这个反应放出热量' },
  { id: 'q', text: '算一算：50 g 溶液升高 11.2 ℃，吸收了多少热', note: 'Q = cmΔt = 4.18 × 50 × 11.2 J = 2341 J，约 2.3 kJ' },
  { id: 'ba', text: '换成氢氧化钡晶体和氯化铵：搅拌，提起烧杯', note: '烧杯外壁结霜，木片被冻在杯底一起提起来：这个反应吸收热量' },
  { id: 'diagram', text: '看能量图：两个反应里，反应物和生成物谁的总能量高', note: '放热反应：反应物的总能量高；吸热反应：生成物的总能量高' },
  { id: 'ask', text: '回答：“要加热才能发生的反应一定是吸热反应”对不对', note: '不对：反应要不要加热，和它放热还是吸热没有必然联系' },
]

export default function Lesson1() {
  const [pair, setPair] = useState<Pair>('mg')
  const [mgIn, setMgIn] = useState(false), [mgRec, setMgRec] = useState(false), [mgQ, setMgQ] = useState(false)
  const [mixed, setMixed] = useState(false), [lifted, setLifted] = useState(false)
  const [seen, setSeen] = useState<Record<Pair, boolean>>({ mg: false, ba: false })
  const [show, setShow] = useState<Pair | null>(null)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const T = useTasks('gewu:enthalpy:1', TASKS)
  useEffect(() => { resetLive() }, [])
  const react = useRun(6, () => setMgIn(true))
  const mix = useRun(5, () => setMixed(true))
  const lift = useRun(2.2, () => { setLifted(true); T.check(id => id === 'ba') })
  const busy = react.busy || mix.busy || lift.busy
  const resetAll = () => { react.snap(0); mix.snap(0); lift.snap(0); setPair('mg'); setMgIn(false); setMgRec(false); setMgQ(false); setMixed(false); setLifted(false); setSeen({ mg: false, ba: false }); setShow(null); setAnswer(null); T.reset() }

  // 温度：镁条放进去以后匀速上升到最高点（示意），停在那里
  const rk = react.busy ? ease(seg(react.t, 0.6, 5.6)) : mgIn ? 1 : 0
  const temp = MG_HCL.t1 + MG_HCL.dt * rk
  const mk = mix.busy ? ease(seg(mix.t, 0.3, 4.8)) : mixed ? 1 : 0
  const lk = lift.busy ? ease(seg(lift.t, 0.4, 1.9)) : lifted ? 1 : 0

  const start = () => { if (busy) return; if (pair === 'mg') { if (!mgIn) react.run() } else if (!mixed) mix.run() }
  const second = () => {
    if (busy) return
    if (pair === 'mg') { if (!mgRec) { setMgRec(true); T.check(id => id === 'mg') } else if (!mgQ) { setMgQ(true); T.check(id => id === 'q') } }
    else if (mixed && !lifted) lift.run()
  }
  const diagram = () => { const s = { ...seen, [pair]: true }; setSeen(s); setShow(pair); if (s.mg && s.ba) T.check(id => id === 'diagram') }
  const ask = (v: boolean) => { setAnswer(v); if (!v) T.check(id => id === 'ask') }

  const task = T.current
  const want: Pair = !T.done.q || !seen.mg ? 'mg' : 'ba'
  const { hint, next }: { hint: string; next: 'start' | 'second' | 'diagram' | 'pair' | 'ask' | null } = !task ? { hint: '反应物的总能量比生成物高，反应放热；反过来，反应吸热。', next: null }
    : react.busy ? { hint: '镁条在盐酸里冒出大量气泡，看温度计…', next: null }
    : mix.busy ? { hint: '用玻璃棒快速搅拌两种晶体…', next: null }
    : lift.busy ? { hint: '提起烧杯…', next: null }
    : pair !== want ? { hint: want === 'ba' ? '选“氢氧化钡晶体和氯化铵”' : '选“镁和盐酸”', next: 'pair' }
    : pair === 'mg' && !mgIn ? { hint: '把打磨过的镁条放进盐酸里', next: 'start' }
    : pair === 'mg' && !mgRec ? { hint: '温度计的液柱停住了。记录温度', next: 'second' }
    : pair === 'mg' && !mgQ ? { hint: '用 Q = cmΔt 算出溶液吸收的热', next: 'second' }
    : pair === 'mg' && !seen.mg ? { hint: '看看这个反应的能量图', next: 'diagram' }
    : pair === 'ba' && !mixed ? { hint: '把两种晶体倒在一起，用玻璃棒搅拌', next: 'start' }
    : pair === 'ba' && !lifted ? { hint: '烧杯外壁结了一层霜。提起烧杯看看木片', next: 'second' }
    : pair === 'ba' && !seen.ba ? { hint: '再看看这个反应的能量图', next: 'diagram' }
    : { hint: '“要加热才能发生的反应一定是吸热反应”，对不对？', next: 'ask' }

  // ---------- 场景 ----------
  // 镁条：手套捏着放进烧杯，然后在液面下一边冒泡一边变短
  const drop = react.busy ? ease(seg(react.t, 0, 0.8)) : mgIn ? 1 : 0
  const mgLeft = react.busy ? 1 - seg(react.t, 0.8, 5.8) : mgIn ? 0 : 1
  const mgPos: V3 = [lerp(MG_AT[0] - u(0.07), MG_AT[0] + u(0.005), drop), lerp(Y + u(0.004), Y + u(0.008), drop), MG_AT[2] + u(0.012)]
  const handMg = react.busy && react.t < 1.2
  // 晶体烧杯：搅拌时玻璃棒在杯里画圈；提起时烧杯连木片一起升起
  const lyft = u(0.07) * lk
  const stirA = mix.t * 9
  const rodAt: V3 = [BA_AT[0] + Math.cos(stirA) * u(0.01), Y + u(0.012) + lyft, BA_AT[2] + Math.sin(stirA) * u(0.01)]
  const litK = mk
  const labels: Label[] = [
    { id: 't', at: [MG_AT[0] - u(0.01), Y + u(0.17), MG_AT[2]], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>温度</small>{mgIn || react.busy ? (rk > 0.98 ? '明显升高' : '在上升') : `${MG_HCL.t1.toFixed(1)} ℃`}</> },
    { id: 'n1', at: [MG_AT[0], Y - u(0.006), MG_AT[2] + u(0.045)], ax: 0.5, name: true, className: 'scene-name', children: '盐酸 50 mL' },
    { id: 'n2', at: [MG_AT[0] - u(0.07), Y + u(0.004), MG_AT[2] + u(0.04)], ax: 0.5, name: true, className: 'scene-name', children: '镁条' },
    { id: 'n3', at: [BA_AT[0], Y - u(0.006), BA_AT[2] + u(0.05)], ax: 0.5, name: true, className: 'scene-name', children: '小木片（滴了几滴水）' },
    { id: 'n4', at: [BA_AT[0] + u(0.1), Y + u(0.1), BA_AT[2] - u(0.04)], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '氢氧化钡晶体 · 氯化铵晶体' },
    ...(mixed ? [{ id: 'fr', at: [BA_AT[0] + u(0.035), Y + u(0.05) + lyft, BA_AT[2] + u(0.02)] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: lifted ? '木片冻在杯底' : '外壁结霜' }] : []),
  ]
  const mgLook = LOOK.clear
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel={pair === 'mg' ? '镁和盐酸' : '氢氧化钡和氯化铵'}
      autoStep={() => { if (next === 'ask') { ask(false); return true } return false }}
      stage={<Place at="l1" labels={labels}>
        {/* 镁和盐酸 */}
        <group position={MG_AT}>
          <FoamSleeve />
          <Beaker vol={100} level={0.0276} look={mgLook}>
            {mgLeft > 0.02 && drop > 0.99 && <group position={[u(0.005), u(0.004), u(0.006)]} scale={[mgLeft, 1, 1]}><MgRibbon len={0.035} /></group>}
          </Beaker>
          <group position={[u(0.008), u(0.003), -u(0.006)]} rotation={[0.08, 0, -0.1]}><Thermometer t={temp} len={0.22} /></group>
        </group>
        <Bubbles at={[MG_AT[0] + u(0.005), Y + u(0.008), MG_AT[2] + u(0.006)]} top={u(0.025)} on={react.busy && react.t > 0.8 && react.t < 5.6} rate={90} r={u(0.0013)} spread={u(0.012)} speed={u(0.05)} />
        {drop < 0.99 && <group position={mgPos} rotation-z={drop * 0.2}><MgRibbon len={0.035} /></group>}
        {handMg && <group position={[mgPos[0] - u(0.016), mgPos[1] + u(0.02), mgPos[2]]} rotation={[0.2, 0.4, 0.5]}><Glove s={u(0.0048)} /></group>}
        <group position={[MG_AT[0] - u(0.075), Y, MG_AT[2] + u(0.02)]}><SandPaper /></group>
        <group position={[MG_AT[0] - u(0.08), Y, MG_AT[2] - u(0.07)]}><ReagentBottle label="盐酸" band="#c23a3a" sub="1.0 mol/L" /></group>
        {/* 氢氧化钡晶体和氯化铵 */}
        <group position={[BA_AT[0], Y + lyft, BA_AT[2]]}>
          <WoodChip />
          <group position-y={u(0.006)}>
            <Beaker vol={100} frost={mk}>
              {(mix.busy || mixed) && <mesh position-y={u(0.008)} scale={[1, 0.36 + 0.2 * mk, 1]}><sphereGeometry args={[u(0.02), 28, 14]} /><meshStandardMaterial color="#f2f1ea" roughness={0.9 - 0.4 * mk} /></mesh>}
            </Beaker>
          </group>
        </group>
        {!mix.busy && !mixed && <group position={[BA_AT[0], Y + u(0.008), BA_AT[2]]}><mesh scale={[1, 0.3, 1]}><sphereGeometry args={[u(0.017), 24, 12]} /><meshStandardMaterial color="#f6f6f0" roughness={0.95} /></mesh></group>}
        <group position={mix.busy ? rodAt : [BA_AT[0] + u(0.05), Y + u(0.002), BA_AT[2] + u(0.045)]} rotation={mix.busy ? [0, 0, 0] : [0, 0.4, Math.PI / 2]}><GlassRod len={0.16} /></group>
        {mix.busy && <group position={[rodAt[0], rodAt[1] + u(0.125), rodAt[2]]} rotation={[0, 0.5, -Math.PI / 2]}><Glove s={u(0.0038)} /></group>}
        {lift.busy && <group position={[BA_AT[0] + u(0.035), Y + u(0.045) + lyft, BA_AT[2]]} rotation={[0, 0, -1.3]}><Glove s={u(0.006)} /></group>}
        <group position={[BA_AT[0] + u(0.0), Y + u(0.074) + lyft, BA_AT[2] + u(0.012)]} rotation-y={0.5}><LitmusStrip k={litK} /></group>
        <Puffs at={[BA_AT[0], Y + u(0.07) + lyft, BA_AT[2]]} on={mix.busy || (mixed && !lifted)} opt={{ rate: 5, life: 2.4, size: [u(0.02), u(0.06)], speed: u(0.03), color: '#f2f0e6', opacity: 0.22, spread: 0.4 }} />
        <group position={[BA_AT[0] + u(0.08), Y, BA_AT[2] - u(0.06)]}><WideJar label="氢氧化钡" band="#2f6fb3" /></group>
        <group position={[BA_AT[0] + u(0.15), Y, BA_AT[2] - u(0.05)]}><WideJar label="氯化铵" band="#3c8f5a" /></group>
      </Place>}
      lesson={<LessonBlock no="1" title="放热和吸热" concept="反应物能量高，反应就放热" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>化学反应总伴随着能量变化，通常表现为热量的变化。放出热量的反应叫放热反应，吸收热量的反应叫吸热反应。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>Mg + 2HCl = MgCl₂ + H₂↑：放热反应，溶液温度升高</li>
            <li>Ba(OH)₂·8H₂O + 2NH₄Cl = BaCl₂ + 2NH₃↑ + 10H₂O：吸热反应，烧杯外壁结霜；放出的氨气使湿润的红色石蕊试纸变蓝</li>
            <li>反应物的总能量高于生成物的总能量，反应放热；反之吸热</li>
            <li>溶液吸收的热量 Q = cmΔt，稀溶液的比热容按 4.18 J/(g·℃)、密度按 1 g/cm³ 算</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">计算时不计烧杯、镁条吸收的热，也不计散热。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-1 py-0">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两个反应都做完了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">反应物的总能量比生成物高，多出来的能量放出来，是放热反应；反过来就要吸热</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          {pair === 'mg' ? <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">温度计读数</div>
              <div className="mt-1 text-[34px] leading-none font-bold tracking-tight tabular-nums">{!mgIn && !react.busy ? `${MG_HCL.t1.toFixed(1)} ℃` : rk > 0.98 ? '明显升高' : '在上升'}</div>
              <div className="mt-1 text-[13px] text-white/60">起始温度 {MG_HCL.t1.toFixed(1)} ℃</div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              <ParamTile symbol="c" value={String(C_W)} unit="J/(g·℃)" />
              <ParamTile symbol="m" value={String(MG_HCL.m)} unit="g · 溶液" />
              <ParamTile symbol="Δt" value={mgRec ? MG_HCL.dt.toFixed(1) : '—'} unit="℃" />
            </div>
            {mgQ && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed">
              <div className="font-formula text-[16px] italic text-white/70">Q = c m Δt</div>
              <div className="tabular-nums">= {C_W} × {MG_HCL.m} × {MG_HCL.dt} J = {Math.round(mgHeat())} J</div>
              <div className="mt-0.5 text-[18px] font-bold tabular-nums">≈ {round(mgHeat() / 1000, 1)} kJ</div>
            </div>}
          </> : <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">烧杯外壁</div>
              <div className="mt-1 text-[34px] leading-none font-bold tracking-tight">{lifted ? '木片冻住了' : mixed ? '结了一层霜' : mix.busy ? '变凉' : '—'}</div>
              <div className="mt-1 text-[13px] text-white/60">{mk > 0.6 ? '有刺激性气味，湿润的红色石蕊试纸变蓝' : '两种白色晶体'}</div>
            </div>
          </>}
          {show && <EnergyBars kind={show} />}
          {next === 'ask' || answer !== null ? <div className="hint-in mt-4">
            <p className="text-[14.5px] leading-relaxed">“要加热才能发生的反应一定是吸热反应。”</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => ask(true)} className={`h-11 rounded-xl text-[15px] ${answer === true ? 'bg-[#ff6b6b]/30' : 'bg-white/10 hover:bg-white/18'}`}>对</button>
              <button onClick={() => ask(false)} className={`h-11 rounded-xl text-[15px] ${answer === false ? 'bg-[#35c7b3]/30' : 'bg-white/10 hover:bg-white/18'}`}>不对</button>
            </div>
            {answer === true && <p className="mt-2 text-[13.5px] text-white/75">再想想：很多放热反应也要先加热才能开始，比如木炭燃烧。</p>}
          </div> : null}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'start'} pulse={next === 'start'} onClick={start} disabled={busy || (pair === 'mg' ? mgIn : mixed)}>{pair === 'mg' ? '放入镁条' : '混合搅拌'}</LabButton>
        <LabButton primary={next === 'second'} pulse={next === 'second'} onClick={second} disabled={busy || (pair === 'mg' ? !mgIn || mgQ : !mixed || lifted)}>{pair === 'mg' ? (mgRec ? '算热量' : '记录温度') : '提起烧杯'}</LabButton>
        <LabButton pulse={next === 'diagram'} onClick={diagram} disabled={busy || (pair === 'mg' ? !mgQ : !lifted)}>看能量图</LabButton>
      </>}
      extras={
        <Control label="反应">
          <Segmented label="反应" pulse={next === 'pair'} want={want} value={pair} disabled={busy} onChange={v => { setPair(v as Pair); setShow(null) }} options={[{ value: 'mg', label: '镁和盐酸' }, { value: 'ba', label: '氢氧化钡晶体和氯化铵' }]} />
        </Control>
      }
    />
  )
}

/** 能量图：两条横线一高一低，一个箭头从反应物指到生成物。不标数值 */
function EnergyBars({ kind }: { kind: Pair }) {
  const exo = kind === 'mg', W = 286, H = 150
  const yR = exo ? 40 : 108, yP = exo ? 108 : 40
  return <div className="hint-in mt-4">
    <h2 className="text-[12.5px] text-white/55">能量图 · {exo ? '镁和盐酸' : '氢氧化钡晶体和氯化铵'}</h2>
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full">
      <line x1={22} x2={22} y1={H - 12} y2={10} stroke="rgb(255 255 255 / 0.5)" strokeWidth={1.5} markerEnd="url(#ax1)" />
      <defs><marker id="ax1" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="rgb(255 255 255 / 0.6)" /></marker>
        <marker id="ar1" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill="#ffe9a8" /></marker></defs>
      <text x={14} y={16} textAnchor="end" fontSize="11" fill="rgb(255 255 255 / 0.6)" transform={`rotate(-90 14 16)`}>能量</text>
      <line x1={40} x2={128} y1={yR} y2={yR} stroke="#7fe3d4" strokeWidth={3} />
      <text x={84} y={yR - 8} textAnchor="middle" fontSize="12" fill="white">反应物</text>
      <line x1={166} x2={260} y1={yP} y2={yP} stroke="#ffb27a" strokeWidth={3} />
      <text x={213} y={yP - 8} textAnchor="middle" fontSize="12" fill="white">生成物</text>
      <line x1={136} x2={158} y1={yR} y2={yP + (exo ? -6 : 6)} stroke="#ffe9a8" strokeWidth={2.2} markerEnd="url(#ar1)" />
      <text x={W / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="#ffe9a8">{exo ? '多出来的能量放出来：放热' : '要从周围吸收能量：吸热'}</text>
    </svg>
  </div>
}
