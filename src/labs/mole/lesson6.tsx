// 物质的量和溶液配制 · 第 6 课 哪一步会配错：车间化验室东头的检测台。
// 一排六只 100 mL 容量瓶，按六种做法各配一瓶（标准、没洗涤、仰视、俯视、摇匀后补水、瓶里原有水），送到浓度检测仪上测，
// 看是进瓶的 n 变了还是溶液的 V 变了。仰视、俯视时瓶颈旁画一只眼睛和一条视线，液面偏离刻度线的量画大了一些。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import * as THREE from 'three'
import { Beaker, FLASK, Meter, PROFILES, Probe, VolFlask, levelFor } from './gear'
import { LESSONS, goLesson } from './lessons'
import { Fin, Table, ease, lerp, seg, useRun } from './parts'
import { WAYS, WAY_KEYS, prep, type Way } from './physics'
import { BENCH_Z, ST, TOP, W, Place, type V3 } from './world'

const TX = ST.test.x, Y = TOP, Z = BENCH_Z
const fx = (w: Way) => TX - 0.25 + WAY_KEYS.indexOf(w) * 0.085
const METER: V3 = [TX + 0.05, Y, Z - 0.22]
/** 液面相对刻度线画多高（m）：偏差放大到看得清，只是示意 */
const OFF: Record<Way, number> = { std: 0, nowash: 0, up: 0.01, down: -0.01, shake: 0.006, wet: 0 }
const TASKS: Task[] = [
  { id: 'std', text: '按标准做法配一瓶，送检：1.00 mol/L', note: '标准做法：n = 0.100 mol，V = 100.0 mL' },
  { id: 'nowash', text: '按“没洗涤”配一瓶，送检：说出是 n 少了', note: '溶质留在烧杯里，n 偏小，c 偏低' },
  { id: 'updown', text: '仰视、俯视各配一瓶，送检：说出 V 一个大了、一个小了', note: '仰视 V 偏大 c 偏低；俯视 V 偏小 c 偏高' },
  { id: 'shake', text: '按“摇匀后补水”配一瓶，送检', note: '补的水让 V 偏大，c 偏低' },
  { id: 'wet', text: '按“瓶里原有少量水”配一瓶：浓度没变，说出为什么', note: '定容总要加水到刻度线，n、V 都没变' },
]
const taskOf = (w: Way) => w === 'up' || w === 'down' ? 'updown' : w
const pct = (d: number) => Math.abs(d) < 1e-9 ? '没有偏差' : `${d > 0 ? '偏高' : '偏低'} ${(Math.abs(d) * 100).toFixed(1).replace(/\.0$/, '')}%`
const cStr = (w: Way) => w === 'shake' ? prep(w).c.toFixed(3) : prep(w).c.toFixed(2)

export default function Lesson6() {
  const T = useTasks('gewu:mole:6', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [way, setWay] = useState<Way>('std')
  const [made, setMade] = useState<Way[]>([])
  const [tested, setTested] = useState<Way[]>([])
  const [rows, setRows] = useState<Way[]>([])
  const [act, setAct] = useState<'make' | 'test' | null>(null)
  const run = useRun(3, () => { if (act === 'make') setMade(m => [...m, way]); if (act === 'test') setTested(t => [...t, way]); setAct(null) })
  const resetAll = () => { setWay('std'); setMade([]); setTested([]); setRows([]); setAct(null); run.snap(0); T.reset() }
  const busy = run.busy, k = busy ? run.k : 1
  const task = T.current
  const want: Way | null = task ? (WAY_KEYS.find(w => taskOf(w) === task.id && !rows.includes(w)) ?? null) : null
  const record = () => { if (rows.includes(way)) return; const n = [...rows, way]; setRows(n); T.check(id => id === 'updown' ? n.includes('up') && n.includes('down') : n.includes(id as Way)) }

  type Next = 'make' | 'test' | 'rec' | 'way' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '先问 n 变没变，再问 V 变没变。', next: null }
    if (busy) return { hint: act === 'make' ? '配制中…' : '检测仪在测…', next: null }
    if (want && way !== want) return { hint: `换一种做法：选“${WAYS[want].name}”`, next: 'way' }
    if (!made.includes(way)) return { hint: `按“${WAYS[way].name}”的做法配一瓶`, next: 'make' }
    if (!tested.includes(way)) return { hint: '把这一瓶送到检测仪上测浓度', next: 'test' }
    return { hint: `${WAYS[way].name}：测得 ${cStr(way)} mol/L，记录`, next: 'rec' }
  })()

  const P = prep(way), changed = WAYS[way].what
  const lvl = (w: Way) => FLASK.mark + OFF[w]
  const flaskLevel = (w: Way) => {
    if (act === 'make' && busy && w === way) { const wet0 = w === 'wet' ? levelFor(PROFILES.flask, FLASK.mark, 0.06) : 0; return w === 'shake' && k > 0.75 ? lerp(FLASK.mark - 0.002, lvl(w), seg(k, 0.8, 0.95)) : lerp(wet0, w === 'shake' ? FLASK.mark - 0.002 : lvl(w), ease(seg(k, 0.1, 0.75))) }
    if (made.includes(w)) return lvl(w)
    return w === 'wet' ? levelFor(PROFILES.flask, FLASK.mark, 0.06) : 0
  }
  // 探头：从检测仪的架子上移到这一瓶的瓶口里
  const probeK = act === 'test' && busy ? Math.sin(Math.min(1, k * 1.15) * Math.PI) : 0
  const probeAt: V3 = [lerp(METER[0] + 0.13, fx(way), ease(probeK)), Y + lerp(0.13, FLASK.top - 0.02, ease(probeK)) + Math.sin(probeK * Math.PI) * 0.08, lerp(METER[2], Z, ease(probeK))]
  const reading = tested.includes(way) ? `${cStr(way)}` : act === 'test' && busy ? '---' : '0.00'
  // 眼睛和视线：仰视在刻度线下方往上看，俯视在上方往下看
  const eye = (way === 'up' || way === 'down') && (made.includes(way) || (act === 'make' && busy)) ? way : null
  const eyeP: V3 = [fx(way) - 0.075, Y + FLASK.mark + (eye === 'up' ? -0.035 : 0.035), Z + 0.02]
  const seen: V3 = [fx(way) + 0.007, Y + flaskLevel(way), Z]

  const labels: Label[] = [
    ...WAY_KEYS.map(w => ({ id: `n${w}`, at: W(fx(w), Y - 0.004, Z + 0.04), ax: 0.5, className: `scene-name ${w === way ? '!bg-white/85 !text-[#10151a]' : ''}`, children: WAYS[w].name })),
    ...tested.filter(w => w !== way || !busy).map(w => ({ id: `c${w}`, at: W(fx(w), Y + FLASK.top + 0.015, Z), ax: 0.5, className: `scene-tag -translate-y-full ${w === way ? 'key' : ''}`, children: <>{cStr(w)}</> })),
    { id: 'm', at: W(METER[0], Y + 0.2, METER[2]), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>浓度检测仪</small>{reading} mol/L</> },
    ...(eye && !busy ? [{ id: 'eye', at: W(fx(way) + 0.025, Y + FLASK.mark + 0.02, Z), ax: 0, className: 'scene-tag key -translate-y-1/2', children: eye === 'up' ? '仰视：液面已高出刻度线' : '俯视：液面还没到刻度线' }] : []),
    ...(way === 'nowash' && made.includes('nowash') ? [{ id: 'bk', at: W(fx('nowash'), Y + 0.08, Z - 0.1), ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>烧杯壁上</small>还沾着溶质</> }] : []),
  ]
  const tile = (sym: string, v: string, unit: string, hot: boolean) => <div className={`rounded-xl px-3 py-2.5 ${hot ? 'bg-[#ffe9a8]/20 ring-1 ring-[#ffe9a8]/60' : 'bg-white/8'}`}><div className="font-formula text-[17px] italic text-white/65">{sym}</div><div className="mt-0.5 text-[20px] leading-tight font-bold tabular-nums">{v}</div><div className="text-[12px] text-white/55">{unit}</div></div>
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="检测台"
      stage={<Place at="l6" labels={labels}>
        {WAY_KEYS.map(w => <group key={w} position={[fx(w), Y, Z]}><VolFlask level={flaskLevel(w)} stopper={made.includes(w) && !(act === 'test' && busy && w === way)} /></group>)}
        {/* 没洗涤的那只烧杯：壁上一层残留的溶液 */}
        {(way === 'nowash' && (made.includes('nowash') || act === 'make' && busy)) && <group position={[fx('nowash'), Y, Z - 0.1]}><Beaker film={1} /></group>}
        <group position={METER}><Meter lines={['浓度 mol/L', reading]} /></group>
        <group position={probeAt}><Probe /></group>
        {eye && <group position={eyeP} scale={1.5}>
          <mesh scale={[1, 0.62, 0.8]}><sphereGeometry args={[0.011, 24, 16]} /><meshStandardMaterial color="#f7f7f2" roughness={0.3} /></mesh>
          <mesh position-x={0.008} rotation-z={-Math.PI / 2}><cylinderGeometry args={[0.0058, 0.0058, 0.002, 20]} /><meshStandardMaterial color="#2a4b6e" roughness={0.3} /></mesh>
          <SightLine from={[0, 0, 0]} to={[(seen[0] - eyeP[0]) / 1.5, (seen[1] - eyeP[1]) / 1.5, (seen[2] - eyeP[2]) / 1.5]} />
        </group>}
      </Place>}
      lesson={<LessonBlock no="6" title="哪一步会配错" concept="先问 n 变没变，再问 V 变没变" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>误差分析都从 c = n / V 出发：溶质的物质的量 n 偏小，浓度偏低；溶液的体积 V 偏大，浓度偏低；V 偏小，浓度偏高。</p>
          <ul className="mt-2 flex flex-col gap-1 text-[14px] text-white/80">
            <li>没洗涤烧杯和玻璃棒、转移时洒出：n 偏小，c 偏低</li>
            <li>定容时仰视刻度线：加的水多了，V 偏大，c 偏低</li>
            <li>定容时俯视刻度线：加的水少了，V 偏小，c 偏高</li>
            <li>摇匀后液面低于刻度线又补水：V 偏大，c 偏低</li>
            <li>容量瓶里原有少量蒸馏水：定容时总要加水到刻度线，无影响</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">残留 2%、多加或少加 1.0 mL、补水 0.5 mL 都是为了能比较而设的示意量。浓度检测仪是示意的仪器，直接给出按 c = n / V 算出的结果。</p>
        </>} />}
      finale={T.finale && <Fin tag="六瓶都测完了" big="溶质少了浓度偏低；溶液多了浓度偏低；溶液少了浓度偏高">瓶里原来有水不要紧：定容时总归要加水到刻度线。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">c = n / V</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{tested.includes(way) ? cStr(way) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mol/L</span></div>
            <div className="mt-1 text-[13px] text-white/60">{tested.includes(way) ? pct(P.dev) : ' '}</div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">这一瓶（示意量）</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {tile('n', made.includes(way) ? P.n.toFixed(3) : '—', 'mol · 进瓶的溶质', made.includes(way) && changed === 'n')}
            {tile('V', made.includes(way) ? P.V.toFixed(1) : '—', 'mL · 溶液体积', made.includes(way) && changed === 'V')}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">数据表</h2>
          <Table head={['做法', 'n', 'V', 'c', '偏差']} hi={rows.flatMap((w, i) => WAYS[w].what === 'n' ? [[i, 1] as [number, number]] : WAYS[w].what === 'V' ? [[i, 2] as [number, number]] : [])}
            rows={rows.map(w => { const p = prep(w); return [WAYS[w].name, p.n.toFixed(3), p.V.toFixed(1), cStr(w), pct(p.dev)] })} />
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'make'} pulse={next === 'make'} onClick={() => { setAct('make'); run.run(3.2) }} disabled={busy || made.includes(way)}>配一瓶</LabButton>
        <LabButton primary={next === 'test'} pulse={next === 'test'} onClick={() => { setAct('test'); run.run(2.6) }} disabled={busy || !made.includes(way) || tested.includes(way)}>送检</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !tested.includes(way) || rows.includes(way)}>记录</LabButton>
      </>}
      extras={
        <Control label="做法">
          <Segmented label="做法" pulse={next === 'way'} want={want} value={way} disabled={busy} onChange={setWay} options={WAY_KEYS.map(w => ({ value: w, label: WAYS[w].name }))} />
        </Control>
      }
    />
  )
}
/** 视线：从眼睛到看的地方一条细线，再往前延长一截 */
function SightLine({ from, to }: { from: V3; to: V3 }) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = b.clone().sub(a), len = d.length() * 1.35
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize())
  return <mesh position={a.clone().addScaledVector(d, len / 2).toArray()} quaternion={q} renderOrder={10}><boxGeometry args={[len, 0.0009, 0.0009]} /><meshBasicMaterial color="#ffe9a8" depthTest={false} transparent toneMapped={false} /></mesh>
}
