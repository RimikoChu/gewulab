// 牛顿运动定律 · 拓展课：三个小实验共用一页。
// 1 槽码拉小车（调试间的小实验台）：槽码的重力只在槽码比小车轻得多时才近似等于细线的拉力；
// 2 跌落试验（检测角）：包裹和秤一起自由下落，秤的示数是零；3 爬坡皮带：包裹能不能被带上坡，看摩擦因数和坡度。
import { useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { BOARD, DropTester, HangerBoard, RAMP_A, RampLine, dropTop } from './belt'
import { Carton, useRun } from './gear'
import { Desk } from './idle'
import { useSpace } from './keys'
import { DESK, DROPP, RAMPP, type SpotKey, type V3 } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DROP, G, HANGER, RAMP, fallTime, hangTime, rampAt, rampBelt, stringTension } from './physics'
import { Finale, Row, num } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Exp = 'hang' | 'drop' | 'ramp'
const EXP: Record<Exp, { name: string; cases: [string, string]; spot: SpotKey }> = {
  hang: { name: '槽码拉小车', cases: ['20 g 槽码', '200 g 槽码'], spot: 'xa' },
  drop: { name: '跌落试验', cases: ['托臂静止', '松开托臂'], spot: 'xb' },
  ramp: { name: '爬坡皮带', cases: ['光面皮带', '花纹皮带'], spot: 'xc' },
}
const L = stringTension(HANGER.M, HANGER.light), H = stringTension(HANGER.M, HANGER.heavy), F = fallTime(DROP.h)
const pct = (x: ReturnType<typeof stringTension>) => (x.W - x.T) / x.W * 100
const TASKS: Task[] = [
  { id: 'hang0', text: '20 g 的槽码拉一次：槽码的重力和细线的拉力差多少', note: `${num(L.W, 3)} N 和 ${num(L.T, 3)} N，只差 ${num(pct(L), 1)}%` },
  { id: 'hang1', text: '换 200 g 的槽码再拉一次', note: `${num(H.W)} N 和 ${num(H.T)} N，差了 ${num(pct(H), 0)}%：槽码不够轻，就不能拿它的重力当拉力` },
  { id: 'drop0', text: '跌落试验机：托臂静止时读秤', note: `${DROP.m} kg 的包裹，秤的示数 ${num(DROP.m * G, 1)} N` },
  { id: 'drop1', text: `松开托臂，包裹和秤一起从 ${num(DROP.h, 2)} m 落下，再读秤`, note: `下落 ${num(F.t)} s，示数一直是 0：完全失重` },
  { id: 'ramp0', text: '爬坡皮带，光面皮带：放上包裹', note: `μ = ${RAMP.smooth} 比 tanα 小：包裹沿皮带向下加速，a = ${num(-rampBelt(RAMP.smooth))} m/s²` },
  { id: 'ramp1', text: '换花纹皮带再放一次', note: `向上加速 ${num(rampBelt(RAMP.ribbed))} m/s²，${num(RAMP.v / rampBelt(RAMP.ribbed))} s 后跟上皮带，靠静摩擦力匀速上坡` },
]
const ORDER: Exp[] = ['hang', 'drop', 'ramp']
/** 跌落太快看不清：画面慢放 4 倍（读数不变） */
const SLOW = 4
const RAMP_S0 = 2.6

function Scene({ exp, c, run, onDone, tags }: { exp: Exp; c: 0 | 1; run: number; onDone: () => void; tags: Record<string, V3> }) {
  const [hx, setHx] = useState(0), [drop, setDrop] = useState(0)
  const parcel = useRef<THREE.Group>(null), off = useRef(0), sent = useRef(0)
  useFrame((_, d) => { off.current += RAMP.v * Math.min(d, 1 / 30) })
  useRun(run, t => {
    if (!run) { if (hx) setHx(0); if (drop) setDrop(0); placeParcel(RAMP_S0); return }
    if (exp === 'hang') { const m = c ? HANGER.heavy : HANGER.light, T1 = hangTime(HANGER.M, m, 0.6), k = Math.min(t, T1), x = 0.5 * stringTension(HANGER.M, m).a * k * k; setHx(x); if (t >= T1 + 0.3) end() }
    else if (exp === 'drop') { if (c === 0) { if (t > 1.2) end(); return } const k = Math.min(t / SLOW, F.t); setDrop(0.5 * G * k * k); if (t / SLOW >= F.t + 0.25) end() }
    else { const q = rampAt(c ? RAMP.ribbed : RAMP.smooth, Math.min(t, 3)); placeParcel(Math.max(-0.4, RAMP_S0 + q.s)); if (t >= 3.2) end() }
  })
  function end() { if (sent.current !== run) { sent.current = run; onDone() } }
  function placeParcel(s: number) {
    const x = RAMPP.x - s * Math.cos(RAMP_A), y = RAMPP.y + s * Math.sin(RAMP_A)
    parcel.current?.position.set(x, y, RAMPP.z); tags.ramp[0] = x; tags.ramp[1] = y + 0.7
  }
  const dropReading = exp === 'drop' && c === 1 && run && drop > 0 && drop < DROP.h - 1e-3 ? '0.0' : num(DROP.m * G, 1)
  tags.drop[1] = dropTop() + 0.6 - drop
  return <>
    <Desk><HangerBoard x={exp === 'hang' ? hx : 0} drop={exp === 'hang' ? hx : 0} heavy={exp === 'hang' && c === 1} reading={exp === 'hang' && run ? num(c ? H.T : L.T, 2) : '0.00'} /></Desk>
    <group position={[DROPP.x, 0, DROPP.z]}>
      <DropTester drop={exp === 'drop' ? drop : 0} reading={dropReading} />
      <group position={[0, dropTop() - (exp === 'drop' ? drop : 0), 0.05]}><Carton size={[0.3, 0.22, 0.26]} seed={1} /></group>
    </group>
    <group position={[RAMPP.x, RAMPP.y, RAMPP.z]}><RampLine ribbed={exp === 'ramp' ? c === 1 : true} off={off} /></group>
    <group ref={parcel} position={[RAMPP.x - RAMP_S0 * Math.cos(RAMP_A), RAMPP.y + RAMP_S0 * Math.sin(RAMP_A), RAMPP.z]}><group rotation-y={Math.PI}><group rotation-z={RAMP_A}><Carton size={[0.4, 0.26, 0.32]} seed={3} /></group></group></group>
  </>
}

export default function LessonX() {
  const T = useTasks('gewu:newton:x', TASKS)
  const [exp, setExp] = useState<Exp>('hang')
  const [c, setC] = useState<0 | 1>(0)
  const [run, setRun] = useState(0), n = useRef(0)
  const [phase, setPhase] = useState<'ready' | 'run' | 'stop'>('ready')
  const tags = useRef<Record<string, V3>>({ drop: [DROPP.x + 0.45, 1.8, DROPP.z + 0.1], ramp: [RAMPP.x - 2.5, RAMPP.y + 1.4, RAMPP.z] }).current
  const go = () => { if (phase !== 'ready') return; setRun(++n.current); setPhase('run') }
  const record = () => { if (phase !== 'stop') return; const id = `${exp}${c}`; setRun(0); setPhase('ready'); T.check(x => x === id) }
  const pick = (e: Exp) => { if (phase === 'run') return; setExp(e); setC(0); setRun(0); setPhase('ready') }
  const resetAll = () => { setExp('hang'); setC(0); setRun(0); setPhase('ready'); T.reset() }
  useSpace(() => phase === 'stop' ? record() : go())

  const task = T.current
  const wantE = task ? task.id.slice(0, -1) as Exp : null, wantC = task ? Number(task.id.slice(-1)) as 0 | 1 : 0
  const next: 'exp' | 'case' | 'go' | 'rec' | null = !task || phase === 'run' ? null : phase === 'stop' ? 'rec' : wantE !== exp ? 'exp' : wantC !== c ? 'case' : 'go'
  const goLabel = exp === 'hang' ? '释放小车' : exp === 'drop' ? (c ? '松开托臂' : '读秤') : '放上包裹'
  const hint = !task ? '课本上的近似、完全失重、能不能爬坡，都由 F合 = ma 决定。'
    : phase === 'run' ? (exp === 'hang' ? '小车被槽码拉着加速…' : exp === 'drop' ? (c ? `包裹和秤一起下落（画面慢放 ${SLOW} 倍）…` : '读秤…') : '看包裹往哪边走…')
    : next === 'rec' ? '记录这一次'
    : next === 'exp' ? `换到“${EXP[wantE!].name}”`
    : next === 'case' ? `换成${EXP[exp].cases[1]}`
    : exp === 'hang' ? `释放小车：用 ${c ? '200' : '20'} g 的槽码拉它` : exp === 'drop' ? (c ? '松开托臂，让包裹和秤一起落下' : '托臂不动，先读一次秤') : `把包裹放上${EXP[exp].cases[c]}`
  const st = c ? H : L
  const labels: Label[] = exp === 'hang' ? [
    { id: 'w', at: [DESK.x - 0.62 + BOARD.pulley + 0.05, DESK.top - 0.12, DESK.z + 0.12], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>槽码重力</small>{c ? num(H.W) : num(L.W, 3)} N</> },
    { id: 't', at: [DESK.x - 0.4, DESK.top + 0.2, DESK.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>细线拉力</small>{phase === 'ready' ? '—' : c ? num(H.T) : num(L.T, 3)} N</> },
  ] : exp === 'drop' ? [
    { id: 'd', at: tags.drop, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>秤的示数</small>{phase === 'run' && c === 1 ? '0.0' : num(DROP.m * G, 1)} N</> },
  ] : [
    { id: 'r', at: tags.ramp, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>{EXP.ramp.cases[c]} · μ = {c ? RAMP.ribbed : RAMP.smooth}</small>{phase === 'ready' ? '—' : `a = ${num(rampBelt(c ? RAMP.ribbed : RAMP.smooth))} m/s²`}</> },
    { id: 'dir', at: [RAMPP.x - 1.2, RAMPP.y - 0.2, RAMPP.z + 0.5], ax: 0.5, name: true, className: 'scene-name', children: `皮带向上走 · ${num(RAMP.v, 1)} m/s` },
  ]
  return (
    <LabShell title="牛顿运动定律" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={EXP[exp].name}
      stage={<Place at={EXP[exp].spot} cur={['desk', 'drop', 'ramp']} labels={labels}><Scene exp={exp} c={c} run={run} onDone={() => setPhase('stop')} tags={tags} /></Place>}
      lesson={<LessonBlock no="拓展" title="槽码 · 跌落 · 爬坡" concept="课本上的近似、完全失重、爬坡，都是 F合 = ma" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">槽码拉小车</b>：槽码也在加速，它受的合力 mg − T = ma，所以 T 比 mg 小。整体看 a = mg/(M + m)，T = Mmg/(M + m)。m 比 M 小得多时 T ≈ mg，课本上才能用槽码的重力当拉力。</p>
          <p className="mt-3"><b className="text-white">完全失重</b>：包裹和秤一起只受重力下落，加速度是 g，向下。对包裹 mg − N = mg，N = 0，秤的示数是零。重力还是 {num(DROP.m * G, 1)} N。</p>
          <p className="mt-3"><b className="text-white">爬坡皮带</b>：沿斜面向上为正，a = g(μcosα − sinα)。μ 比 tanα 小，摩擦力拉不住，包裹往下滑；μ 大，包裹先加速到带速，之后靠静摩擦力匀速上坡。这条皮带每前进 {RAMP.run} m 升高 {RAMP.rise} m，sinα = {RAMP.sin}，cosα = {RAMP.cos}。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三个小实验都做完了" title="槽码要远比小车轻；一起自由下落时秤的示数是零；μ 不够大的皮带带不上坡" more={`20 g 槽码只差 ${num(pct(L), 1)}%，200 g 差了 ${num(pct(H), 0)}%。跌落时示数从 ${num(DROP.m * G, 1)} N 变成 0。光面皮带上包裹往下滑，花纹皮带上 ${num(RAMP.v / rampBelt(RAMP.ribbed))} s 就跟上了皮带。`} />}
      panel={
        <Glass className="px-4 py-4">
          {exp === 'hang' && <>
            <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">T = Mmg / (M + m)</div>
              <div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{phase === 'ready' ? '—' : `${num(pct(st), c ? 0 : 1)}%`}</div><p className="text-[12.5px] text-white/55">槽码的重力比拉力多出</p></div>
            <div className="mt-3 grid grid-cols-3 gap-2"><ParamTile symbol="M" value={num(HANGER.M, 3)} unit="kg · 小车" /><ParamTile symbol="m" value={num(c ? HANGER.heavy : HANGER.light, 3)} unit="kg · 槽码" /><ParamTile symbol="a" value={phase === 'ready' ? '—' : num(st.a)} unit="m/s²" /></div>
            <Row k="槽码的重力 mg" v={`${num(st.W, 3)} N`} /><Row k="细线的拉力 T（传感器）" v={phase === 'ready' ? '—' : `${num(st.T, 3)} N`} />
          </>}
          {exp === 'drop' && <>
            <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">mg − N = ma</div>
              <div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{phase === 'run' && c === 1 ? '0.0' : num(DROP.m * G, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">N</span></div><p className="text-[12.5px] text-white/55">秤的示数</p></div>
            <div className="mt-3 grid grid-cols-3 gap-2"><ParamTile symbol="m" value={String(DROP.m)} unit="kg · 包裹" /><ParamTile symbol="h" value={num(DROP.h)} unit="m" /><ParamTile symbol="a" value={c && phase !== 'ready' ? num(G, 1) : '0'} unit="m/s² · 向下" /></div>
            {c === 1 && phase !== 'ready' && <><Row k="下落时间" v={`${num(F.t)} s`} /><Row k="落地前的速度" v={`${num(F.v)} m/s`} /></>}
          </>}
          {exp === 'ramp' && <>
            <div className="text-center"><div className="font-formula text-[17px] italic text-white/65">a = g(μcosα − sinα)</div>
              <div className="mt-1 text-[42px] leading-none font-bold tabular-nums">{phase === 'ready' ? '—' : num(rampBelt(c ? RAMP.ribbed : RAMP.smooth))}<span className="ml-1 text-[15px] font-medium text-white/55">m/s²</span></div><p className="text-[12.5px] text-white/55">沿皮带向上为正</p></div>
            <div className="mt-3 grid grid-cols-3 gap-2"><ParamTile symbol="μ" value={String(c ? RAMP.ribbed : RAMP.smooth)} unit={EXP.ramp.cases[c]} /><ParamTile symbol="tanα" value="0.29" unit={`sinα = ${RAMP.sin}`} /><ParamTile symbol="v带" value={num(RAMP.v, 1)} unit="m/s" /></div>
            {c === 1 && phase !== 'ready' && <Row k="跟上皮带要" v={`${num(RAMP.v / rampBelt(RAMP.ribbed))} s`} />}
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={go} disabled={phase !== 'ready'}>{goLabel}</LabButton>
        <LabButton pulse={next === 'case'} onClick={() => setC(x => x ? 0 : 1)} disabled={phase !== 'ready'}>{`换成${EXP[exp].cases[c ? 0 : 1]}`}</LabButton>
        <LabButton pulse={next === 'rec'} onClick={record} disabled={phase !== 'stop'}>记录</LabButton>
      </>}
      extras={<Control label="小实验"><Segmented label="小实验" pulse={next === 'exp'} want={next === 'exp' ? wantE : null} value={exp} disabled={phase === 'run'} onChange={pick} options={ORDER.map(k => ({ value: k, label: EXP[k].name }))} /></Control>}
    />
  )
}
