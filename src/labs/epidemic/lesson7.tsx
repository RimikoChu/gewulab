// 传染病和数学模型 · 第 7 课 由数据反推 R₀：疾控中心二楼数据室的大桌上摊着一张普通坐标纸和一张半对数坐标纸，墙上的软木板钉着五张病例数的纸条。
// 描点 → 换到对数坐标连成直线 → 取两点算每天的倍数 q 和 R₀；换乙城再算；回到甲城叠上后来的数据，看点落到直线下面。
import { useCallback, useMemo, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { FONT, NUM } from './board'
import { DESK } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CITY, DATA_DAYS, LATER, cityData, doublingDays, predictA, r0FromRatio, ratioFromData, type CityKey } from './physics'
import { canvasTex } from './parts'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const DATA = { a: cityData('a'), b: cityData('b') }, PRED = predictA()
const Q = (k: CityKey) => ratioFromData(DATA[k][1], DATA[k][2], 5)
/** 界面上的 q 取两位小数（甲城 1.20、乙城 1.10），R₀ 由它算 */
const Qr = (k: CityKey) => Math.round(Q(k) * 100) / 100
const TASKS: Task[] = [
  { id: 'plot', text: '把甲城五天的病例数描到坐标纸上', note: '10、25、62、153、379：一个比一个高得多，看不出规律' },
  { id: 'log', text: '换成对数坐标，连成直线', note: '五个点排成一条直线：每天乘同一个数' },
  { id: 'calc', text: '取第 5 天和第 10 天两个点，算 q 和 R₀', note: 'q = (62 ÷ 25)^(1/5) = 1.2，R₀ = 1 + 0.2 × 5 = 2' },
  { id: 'b', text: '换成乙城，描点再算', note: 'q = (26 ÷ 16)^(1/5) = 1.1，R₀ = 1.5：直线平缓一些' },
  { id: 'later', text: '回到甲城，叠上第 25、30 天的数据', note: '700、1150 都落在直线下面：城里的情况变了' },
]
// ---------- 坐标纸 ----------
const PW = 1.04, PH = 0.74, PX = 1024, PY = Math.round(1024 * PH / PW)
/** 纸上的坐标：天 0–30 → 横向；纵向普通坐标 0–400 人，对数坐标 1–10000 人 */
const U = (d: number) => 0.13 + d / 30 * 0.8
const V = (v: number, log: boolean) => (log ? 0.1 + Math.log10(Math.max(1, v)) / 4 * 0.82 : 0.1 + v / 400 * 0.82)
function drawPaper(g: CanvasRenderingContext2D, log: boolean, pts: [number, number, string][], extra: (g: CanvasRenderingContext2D) => void) {
  g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, PX, PY)
  const x = (u: number) => u * PX, y = (v: number) => PY - v * PY
  g.lineWidth = 1
  for (let d = 0; d <= 30; d++) { g.strokeStyle = d % 5 ? 'rgba(220,120,90,0.28)' : 'rgba(200,90,60,0.6)'; g.beginPath(); g.moveTo(x(U(d)), y(0.1)); g.lineTo(x(U(d)), y(0.92)); g.stroke() }
  if (log) for (let e = 0; e < 4; e++) for (let k = 1; k <= 10; k++) { const v = k * 10 ** e; g.strokeStyle = k === 1 || k === 10 ? 'rgba(200,90,60,0.65)' : 'rgba(220,120,90,0.3)'; g.beginPath(); g.moveTo(x(U(0)), y(V(v, true))); g.lineTo(x(U(30)), y(V(v, true))); g.stroke() }
  else for (let v = 0; v <= 400; v += 20) { g.strokeStyle = v % 100 ? 'rgba(220,120,90,0.28)' : 'rgba(200,90,60,0.6)'; g.beginPath(); g.moveTo(x(U(0)), y(V(v, false))); g.lineTo(x(U(30)), y(V(v, false))); g.stroke() }
  g.strokeStyle = '#2b2b2b'; g.lineWidth = 3; g.beginPath(); g.moveTo(x(U(0)), y(0.95)); g.lineTo(x(U(0)), y(0.1)); g.lineTo(x(0.96), y(0.1)); g.stroke()
  g.fillStyle = '#2b2b2b'; g.font = `600 34px ${NUM}`; g.textAlign = 'center'; g.textBaseline = 'top'
  for (let d = 0; d <= 30; d += 5) g.fillText(String(d), x(U(d)), y(0.1) + 6)
  g.textAlign = 'right'; g.textBaseline = 'middle'
  for (const v of log ? [1, 10, 100, 1000, 10000] : [0, 100, 200, 300, 400]) g.fillText(String(v), x(U(0)) - 8, y(V(v, log)))
  g.font = `700 36px ${FONT}`; g.textAlign = 'left'; g.fillText(log ? '病例数（对数坐标）' : '病例数', x(U(0)) + 10, y(0.96)); g.textAlign = 'right'; g.fillText('天', x(0.97), y(0.06))
  for (const [d, v, col] of pts) { g.fillStyle = col; g.beginPath(); g.arc(x(U(d)), y(V(Math.min(v, log ? 1e4 : 420), log)), 14, 0, 7); g.fill(); g.font = `700 34px ${NUM}`; g.textAlign = 'left'; g.textBaseline = 'bottom'; g.fillText(String(v), x(U(d)) + 10, y(V(Math.min(v, log ? 1e4 : 420), log)) - 4) }
  extra(g)
}
function Paper({ log, pts, extra, dep, pos }: { log: boolean; pts: [number, number, string][]; extra: (g: CanvasRenderingContext2D) => void; dep: unknown; pos: [number, number, number] }) {
  const { tex, g } = useMemo(() => { const c = document.createElement('canvas'); c.width = PX; c.height = PY; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, g: c.getContext('2d')! } }, [])
  useMemo(() => { drawPaper(g, log, pts, extra); tex.needsUpdate = true }, [dep])   // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh position={pos} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[PW, PH]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
}
/** 纸上 (u, v) 处在场景里的位置 */
const onPaper = (c: [number, number, number], u: number, v: number): [number, number, number] => [c[0] - PW / 2 + u * PW, c[1] + 0.003, c[2] + PH / 2 - v * PH]

export default function Lesson7() {
  const [city, setCity] = useState<CityKey>('a'), [log, setLog] = useState(false)
  const [plotted, setPlotted] = useState<Record<CityKey, boolean>>({ a: false, b: false }), [calc, setCalc] = useState<CityKey[]>([]), [later, setLater] = useState(false)
  const T = useTasks('gewu:epidemic:7', TASKS)
  const P = useRun(() => { setPlotted(p => ({ ...p, [city]: true })); if (city === 'a') T.check(id => id === 'plot') })
  const n = plotted[city] ? 5 : Math.floor(P.v + 1e-6), data = DATA[city]
  const task = T.current
  const plot = () => { if (P.running || plotted[city]) return; P.set(0); P.go(5, 3) }
  const toggleLog = () => { setLog(l => !l); if (!log) T.check(id => id === 'log') }
  const third = () => {
    if (task?.id === 'later' || (calc.includes('a') && calc.includes('b') && city === 'a')) { setLater(true); T.check(id => id === 'later'); return }
    if (!plotted[city] || !log || calc.includes(city)) return
    setCalc(c => [...c, city]); T.check(id => id === (city === 'a' ? 'calc' : 'b'))
  }
  const choose = (k: CityKey) => { if (P.running) return; setCity(k); P.set(0) }
  const resetAll = () => { setCity('a'); setLog(false); setPlotted({ a: false, b: false }); setCalc([]); setLater(false); P.set(0); T.reset() }
  const isLater = task?.id === 'later' || (!task && later)

  const { hint, nx }: { hint: string; nx: 'plot' | 'log' | 'calc' | 'city' | null } = (() => {
    if (!task) return { hint: '对数坐标上直线越陡，传得越快。', nx: null }
    if (P.running) return { hint: '描点…', nx: null }
    if (task.id === 'plot') return { hint: '报告板上钉着甲城五天的病例数。按“描点”', nx: 'plot' }
    if (task.id === 'log') return { hint: '点一个比一个高得多，看不出规律。按“换成对数坐标”', nx: 'log' }
    if (task.id === 'calc') return { hint: '五个点排成了一条直线。取第 5 天和第 10 天两个点，按“算出 R₀”', nx: 'calc' }
    if (task.id === 'b') {
      if (city !== 'b') return { hint: '换另一座城的数据：选“乙城”', nx: 'city' }
      if (!plotted.b) return { hint: '乙城：按“描点”', nx: 'plot' }
      return { hint: '乙城的直线平缓一些。按“算出 R₀”', nx: 'calc' }
    }
    if (city !== 'a') return { hint: '回到“甲城”', nx: 'city' }
    return { hint: '后来又报上来第 25、30 天的数。按“叠上新数据”', nx: 'calc' }
  })()

  const C0: [number, number, number] = [DESK.x - 0.56, DESK.y, DESK.z + 0.1], C1: [number, number, number] = [DESK.x + 0.56, DESK.y, DESK.z + 0.1]
  const pts = (): [number, number, string][] => DATA_DAYS.slice(0, n).map((d, i) => [d, data[i], city === 'a' ? '#c0392b' : '#1f5f9f'])
  const done = calc.includes(city)
  const extraLog = useCallback((g: CanvasRenderingContext2D) => {
    const x = (u: number) => u * PX, y = (v: number) => PY - v * PY
    if (!log || n < 5) return
    // 选中的两点和“隔 5 天、乘几”
    if (done || isLater) {
      const a = [5, data[1]], b = [10, data[2]]
      g.strokeStyle = '#1b7f5a'; g.lineWidth = 4; g.beginPath(); g.arc(x(U(a[0])), y(V(a[1], true)), 24, 0, 7); g.stroke(); g.beginPath(); g.arc(x(U(b[0])), y(V(b[1], true)), 24, 0, 7); g.stroke()
      g.fillStyle = '#1b7f5a'; g.font = `700 36px ${FONT}`; g.textAlign = 'center'; g.fillText(`隔 5 天、乘 ${(data[2] / data[1]).toFixed(2)}`, x(U(7.5)), y(V(b[1], true)) - 60)
    }
    if (isLater && city === 'a') {
      for (const [i, d] of [25, 30].entries()) { g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.arc(x(U(d)), y(V(PRED[i], true)), 14, 0, 7); g.stroke(); g.fillStyle = '#555'; g.font = `600 30px ${NUM}`; g.textAlign = 'left'; g.fillText(`${PRED[i]}`, x(U(d)) + 12, y(V(PRED[i], true)) - 6) }
      for (const [d, v] of LATER) { g.fillStyle = '#e08a1e'; g.beginPath(); g.arc(x(U(d)), y(V(v, true)), 15, 0, 7); g.fill(); g.font = `700 32px ${NUM}`; g.textAlign = 'left'; g.fillText(String(v), x(U(d)) + 16, y(V(v, true)) + 36) }
    }
  }, [log, n, done, isLater, city, data])
  // 直尺：压在对数坐标纸上，过第 0 天和第 20 天两点（甲城延长到第 30 天）
  const ruler = useMemo(() => {
    if (!log || n < 5) return null
    const q = Q(city), d1 = city === 'a' && isLater ? 30 : 24, a = onPaper(C1, U(-0.6), V(data[0] / q ** 0.6, true)), b = onPaper(C1, U(d1), V(data[0] * q ** d1, true))
    const mid: [number, number, number] = [(a[0] + b[0]) / 2, a[1] + 0.004, (a[2] + b[2]) / 2], len = Math.hypot(b[0] - a[0], b[2] - a[2]), ang = Math.atan2(-(b[2] - a[2]), b[0] - a[0])
    return { mid, len, ang }
  }, [log, n, city, isLater, data])   // eslint-disable-line react-hooks/exhaustive-deps
  const notes = useMemo(() => (['a', 'b'] as CityKey[]).map(k => canvasTex(256, 200, g => {
    g.fillStyle = k === 'a' ? '#fff6c8' : '#d9ecff'; g.fillRect(0, 0, 256, 200); g.fillStyle = '#333'; g.font = `700 28px ${FONT}`; g.textAlign = 'center'
    g.fillText(`${CITY[k].name} · 示意数据`, 128, 34); g.font = `600 26px ${NUM}`
    DATA_DAYS.forEach((d, i) => g.fillText(`第 ${d} 天　${DATA[k][i]}`, 128, 66 + i * 27))
  })), [])

  const labels: Label[] = [
    nameTag('n0', [C0[0], DESK.y + 0.02, C0[2] - PH / 2 - 0.02], '普通坐标纸'),
    nameTag('n1', [C1[0], DESK.y + 0.02, C1[2] - PH / 2 - 0.02], '半对数坐标纸'),
  ]
  const q = Qr(city)
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="坐标纸"
      stage={<Place at="s7" labels={labels}>
        {/* 大桌：实木桌面、钢腿 */}
        <group position={[DESK.x, DESK.y, DESK.z]}>
          <RoundedBox args={[2.8, 0.05, 1.5]} radius={0.015} position={[0, -0.025, 0]} castShadow receiveShadow><meshStandardMaterial color="#8a6a4c" roughness={0.6} /></RoundedBox>
          {[[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65]].map(([x, z], i) => <mesh key={i} position={[x, -0.4, z]}><boxGeometry args={[0.05, 0.72, 0.05]} /><Metal kind="steel" grain="brushed" /></mesh>)}
          {/* 电脑 */}
          <group position={[1.12, 0, -0.55]} rotation-y={-0.45}>
            <mesh position={[0, 0.005, 0]}><boxGeometry args={[0.22, 0.01, 0.16]} /><Metal kind="aluminum" /></mesh>
            <mesh position={[0, 0.16, -0.02]}><boxGeometry args={[0.04, 0.3, 0.02]} /><Metal kind="aluminum" grain="brushed" /></mesh>
            <mesh position={[0, 0.32, 0]}><boxGeometry args={[0.56, 0.34, 0.025]} /><meshStandardMaterial color="#1a1c1f" roughness={0.4} /></mesh>
            <mesh position={[0, 0.32, 0.014]}><planeGeometry args={[0.53, 0.31]} /><meshBasicMaterial color="#1c3a52" toneMapped={false} /></mesh>
          </group>
          <mesh position={[0.75, 0.008, -0.6]}><boxGeometry args={[0.36, 0.015, 0.12]} /><meshStandardMaterial color="#e6e6e2" /></mesh>
          {/* 笔 */}
          {[0, 1, 2].map(i => <mesh key={i} position={[-1.25 + i * 0.05, 0.006, 0.5]} rotation={[Math.PI / 2, 0, 0.2]}><cylinderGeometry args={[0.005, 0.005, 0.14, 8]} /><meshStandardMaterial color={['#c0392b', '#1f5f9f', '#222'][i]} /></mesh>)}
        </group>
        <Paper log={false} pts={pts()} extra={() => {}} dep={`${city}${n}`} pos={[C0[0], DESK.y + 0.002, C0[2]]} />
        <Paper log pts={log && n >= 5 ? pts() : []} extra={extraLog} dep={`${city}${n}${done}${isLater}${log}`} pos={[C1[0], DESK.y + 0.002, C1[2]]} />
        {ruler && <mesh position={ruler.mid} rotation-y={ruler.ang} renderOrder={6}><boxGeometry args={[ruler.len, 0.004, 0.05]} /><meshStandardMaterial color="#e8f6ff" transparent opacity={0.45} roughness={0.1} depthWrite={false} /></mesh>}
        {/* 这一座城的纸条：从报告板上取下来，放在坐标纸的左上角 */}
        <mesh position={[C0[0] - PW / 2 + 0.05, DESK.y + 0.004, C0[2] - PH / 2 + 0.02]} rotation={[-Math.PI / 2, 0, 0.12]}><planeGeometry args={[0.36, 0.28]} /><meshStandardMaterial map={notes[city === 'a' ? 0 : 1]} roughness={0.9} /></mesh>
        {/* 墙上的软木报告板：两座城的纸条 */}
        <group position={[DESK.x, DESK.y + 0.62, DESK.z - 0.95]}>
          <mesh castShadow><boxGeometry args={[1.9, 0.9, 0.03]} /><meshStandardMaterial color="#b58a5a" roughness={0.95} /></mesh>
          {(['a', 'b'] as CityKey[]).map((k, i) => <mesh key={k} position={[-0.45 + i * 0.9, 0, 0.017]} rotation-z={i ? 0.04 : -0.03}><planeGeometry args={[0.5, 0.39]} /><meshStandardMaterial map={notes[i]} roughness={0.9} /></mesh>)}
        </group>
      </Place>}
      lesson={<LessonBlock no="7" title="由数据反推 R₀" concept="对数坐标上直线越陡，传得越快" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>流行早期病例数是等比数列 I<sub>n</sub> = I<sub>0</sub>q<sup>n</sup>。由相隔 n 天的两项求公比：q = (I₂ ÷ I₁)<sup>1/n</sup>，也可以用对数算：lg q = (lg I₂ − lg I₁) ÷ n。对数坐标上直线的斜率就是 lg q。</p>
          <p className="mt-2">在我们的模型里 q = 1 + β − γ、R₀ = β ÷ γ，γ = 1/D，所以 <b>R₀ = 1 + (q − 1) × D</b>。这条式子只对这个按天递推的模型成立，真实的估算方法复杂得多。</p>
          <p className="mt-2">从被感染到出现症状有潜伏期，有的感染者没有症状，报告上来的病例数比真实的感染要晚、要少。模型都有假设：人们开始戴口罩、少出门，参数就变了，要用新的参数重新算。</p>
          <p className="mt-2 text-white/60">两座城的数是由模型生成的示意数据；“后来报告的”700、1150 是为了说明偏离取的示意值。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两座城都算过了" title="早期病例数取对数后近似是一条直线，由它的陡缓能估出 R₀" text="甲城每天乘 1.2，R₀ = 2；乙城每天乘 1.1，R₀ = 1.5。后来的点落到直线下面，不是模型错了，是城里的情况变了：模型假设每个人的行为一直不变，这一条不成立了。" notes="R₀ = 1 + (q − 1) × D 只对本实验室按天递推的模型成立。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="R₀ = 1 + (q − 1) × D" value={done ? String(+r0FromRatio(q, 5).toFixed(2)) : '—'} />
          <H>{CITY[city].name}（示意数据）</H>
          <div className="grid grid-cols-5 gap-1 text-center">
            {DATA_DAYS.map((d, i) => <div key={d} className={`rounded-lg px-1 py-1.5 ${i < n ? 'bg-white/12' : 'bg-white/5 text-white/40'}`}><div className="text-[11.5px] text-white/55">第 {d} 天</div><div className="text-[16px] font-bold tabular-nums">{data[i]}</div></div>)}
          </div>
          <H>关键参数</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="q" value={done ? q.toFixed(2) : '—'} unit="每天乘几" />
            <ParamTile symbol="D" value="5" unit="天 · 传染期" />
            <ParamTile symbol="倍增" value={done ? `${doublingDays(q).toFixed(1)}` : '—'} unit="天" />
          </div>
          <H>算一算</H>
          <div className="flex flex-col gap-1.5">
            <Row name="q = (I₁₀ ÷ I₅)^(1/5)" value={done ? `(${data[2]} ÷ ${data[1]})^0.2 = ${Q(city).toFixed(3)}` : '—'} dim={!done} />
            <Row name="甲城 R₀" dim={!calc.includes('a')} value={calc.includes('a') ? `${+r0FromRatio(Qr('a'), 5).toFixed(2)}` : '—'} />
            <Row name="乙城 R₀" dim={!calc.includes('b')} value={calc.includes('b') ? `${+r0FromRatio(Qr('b'), 5).toFixed(2)}` : '—'} />
            <Row name="甲城第 25、30 天：预测 / 报告" dim={!later} value={later ? `${PRED[0]}、${PRED[1]} / ${LATER[0][1]}、${LATER[1][1]}` : '—'} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'plot'} onClick={plot} disabled={P.running || plotted[city]}>描点</LabButton>
        <LabButton pulse={nx === 'log'} onClick={toggleLog}>{log ? '换回普通坐标' : '换成对数坐标'}</LabButton>
        <LabButton pulse={nx === 'calc'} onClick={third} disabled={P.running}>{isLater || (calc.includes('a') && calc.includes('b')) ? '叠上新数据' : '算出 R₀'}</LabButton>
      </>}
      extras={<Control label="数据"><Segmented label="数据" pulse={nx === 'city'} want={nx === 'city' ? (task?.id === 'b' ? 'b' : 'a') : null} value={city} disabled={P.running} onChange={choose} options={[{ value: 'a' as CityKey, label: '甲城' }, { value: 'b' as CityKey, label: '乙城' }]} /></Control>}
    />
  )
}
