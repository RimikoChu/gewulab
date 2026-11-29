// 碳循环和碳中和 · 第 5 课 海水吸了，然后呢。海岸边的海水朝镜头剖开：海面上方的空气里飘着橙色的二氧化碳光点，
// 让海水和空气平衡，光点穿过海面进到水里；浮标的 pH 探头读数；换成冷水，同样的空气溶进去的多了将近一倍；海底的贝壳在更酸的水里长得慢。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Flow, GAS, Mist } from './flow'
import { rng, useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { SEA, seabedY } from './layout'
import { FONT, screenCanvas } from './mats'
import { WATER, c2co2, dissolved, f, globalYear, hRatio, OCEAN_PH } from './physics'
import { BUOY, REEF } from './coast'
import { Place } from './world'

type Ppm = '280' | '420'
const G = globalYear('now')
const TASKS: Task[] = [
  { id: 'a', text: '空气 280 ppm、水温 25 ℃：平衡，测 pH', note: `溶解的二氧化碳约 ${f(dissolved(280, 'warm'), 1)} μmol/L，pH 约 ${OCEAN_PH[280]}` },
  { id: 'b', text: '空气换成 420 ppm，再平衡，测 pH', note: `约 ${f(dissolved(420, 'warm'), 1)} μmol/L，pH 约 ${OCEAN_PH[420]}：氢离子是原来的 ${f(hRatio(8.2, 8.1), 2)} 倍` },
  { id: 'c', text: '水温换成 5 ℃（空气 420 ppm），再平衡', note: `约 ${f(dissolved(420, 'cold'), 1)} μmol/L：冷的海域吸得多` },
  { id: 'shell', text: '看贝壳：海水变酸以后', note: '二氧化碳多了，碳酸钙更容易溶解，贝类造壳更费劲' },
  { id: 'sum', text: '记一笔：海洋每年净吸收多少', note: `海洋每年净吸收 ${f(G.oceanSink, 1)} GtC，折合约 ${f(c2co2(G.oceanSink), 1)} Gt 二氧化碳，占人为排放的 ${f(G.oceanSink / G.emit * 100)}%` },
]
const X0 = 252, X1 = 304, ZF = SEA.cutZ + 0.25

/** 一片静止的光点（空气里或水里的二氧化碳分子）：在一个方框里随机撒 n 个，轻轻晃动 */
function Dots({ n, box, color, seed, size = 0.13 }: { n: number; box: [V3, V3]; color: string; seed: number; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null), N = 400
  const pts = useMemo(() => { const r = rng(seed); return Array.from({ length: N }, () => [r(), r(), r(), r() * 6] as [number, number, number, number]) }, [seed])
  useEffect(() => {
    const m = ref.current; if (!m) return
    const o = new THREE.Object3D(), [a, b] = box
    for (let i = 0; i < N; i++) { const [u, v, w] = pts[i]; o.position.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * w); o.scale.setScalar(i < n ? size : 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix) }
    m.instanceMatrix.needsUpdate = true
  }, [n, box, pts, size])
  return <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={6}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color={color} toneMapped={false} transparent opacity={0.95} depthWrite={false} /></instancedMesh>
}

/** 一只贝壳的剖面放大图（示意）：一圈圈生长纹，壳的边缘在更酸的水里长得薄 */
function ShellWindow({ acid, show }: { acid: boolean; show: boolean }) {
  const tex = useMemo(() => {
    const S = 512, { g, t } = screenCanvas(S, S)
    g.fillStyle = '#16384a'; g.fillRect(0, 0, S, S)
    g.save(); g.translate(S / 2, S * 0.56)
    for (let i = 9; i >= 0; i--) { const k = (i + 1) / 10, edge = i === 9 ? (acid ? 0.86 : 1) : 1; g.fillStyle = i % 2 ? '#d8cbb0' : '#c4b391'; g.beginPath(); g.ellipse(0, 0, 200 * k * edge, 120 * k * edge, 0, Math.PI, 0); g.closePath(); g.fill() }
    g.fillStyle = '#3c3a36'; g.beginPath(); g.ellipse(0, 6, 60, 26, 0, 0, Math.PI); g.fill()
    g.strokeStyle = acid ? '#ff8a6a' : '#7fe3d4'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 200 * (acid ? 0.86 : 1), 120 * (acid ? 0.86 : 1), 0, Math.PI * 1.05, Math.PI * 1.32); g.stroke()
    g.restore()
    g.fillStyle = '#ffffff'; g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.fillText(acid ? '420 ppm 时：边缘长得薄、长得慢' : '280 ppm 时的壳边缘', S / 2, 72)
    g.font = `500 24px ${FONT}`; g.fillText('贝壳剖面放大（示意）', S / 2, S - 48)
    const out = screenCanvas(S, S); out.g.save(); out.g.beginPath(); out.g.arc(S / 2, S / 2, S / 2 - 8, 0, 7); out.g.clip(); out.g.drawImage(g.canvas, 0, 0); out.g.restore()
    out.g.strokeStyle = '#ffffff'; out.g.lineWidth = 10; out.g.beginPath(); out.g.arc(S / 2, S / 2, S / 2 - 8, 0, 7); out.g.stroke()
    t.dispose(); out.t.needsUpdate = true; return out.t
  }, [acid])
  if (!show) return null
  return <mesh position={[REEF.x1 + 5.5, seabedY(REEF.x1) + 5.4, ZF + 0.4]} renderOrder={9}><circleGeometry args={[4.6, 48]} /><meshBasicMaterial map={tex} transparent toneMapped={false} depthTest={false} /></mesh>
}

export default function Lesson5() {
  const T = useTasks('gewu:carbonzero:5', TASKS)
  const [ppm, setPpm] = useState<Ppm>('280')
  const [cold, setCold] = useState(false)
  const [eqd, setEqd] = useState<string[]>([])
  const [ph, setPh] = useState<string[]>([])
  const [shell, setShell] = useState(false)
  const cond = `${ppm}-${cold ? 'c' : 'w'}`
  const eq = useRun(4.5, () => { const n = eqd.includes(cond) ? eqd : [...eqd, cond]; setEqd(n); T.check(id => id === 'c' && n.includes('420-c')) })
  const meter = useRun(1.6, () => { const n = [...ph, cond]; setPh(n); T.check(id => (id === 'a' ? n.includes('280-w') : id === 'b' ? n.includes('420-w') : false)) })
  const resetAll = () => { setPpm('280'); setCold(false); setEqd([]); setPh([]); setShell(false); eq.snap(0); meter.snap(0); T.reset() }
  const busy = eq.busy || meter.busy
  const pickShell = () => { setShell(true); T.check(id => id === 'shell' || id === 'sum') }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); pickShell() } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) })

  const task = T.current?.id
  const wantPpm: Ppm = task === 'a' ? '280' : '420', wantCold = task === 'c'
  const isEq = eqd.includes(cond)
  const next: 'seg' | 'cold' | 'eq' | 'ph' | 'shell' | null = !task || busy ? null
    : task === 'shell' || task === 'sum' ? 'shell'
    : ppm !== wantPpm ? 'seg' : cold !== wantCold ? 'cold' : !isEq ? 'eq' : task !== 'c' && !ph.includes(cond) ? 'ph' : null
  const hint = !task ? '海水吸了二氧化碳，自己变酸了。'
    : eq.busy ? '二氧化碳穿过海面溶进水里，直到进出一样多…'
    : meter.busy ? '浮标的 pH 探头在测…'
    : next === 'seg' ? `把空气里的二氧化碳换成 ${wantPpm} ppm`
    : next === 'cold' ? (wantCold ? '把海水换成冷水' : '把海水换回暖水')
    : next === 'eq' ? '让海水和空气平衡'
    : next === 'ph' ? '测一测海水的 pH'
    : '点一只贝壳，看看它的壳'

  const p = +ppm, sol = dissolved(p, cold ? 'cold' : 'warm'), k = isEq ? 1 : eq.busy ? eq.k : 0
  const pH = ph.includes(cond) ? OCEAN_PH[p] : null
  const seaTop = SEA.y - 0.25, bed = seabedY(X1) + 0.6
  const air: [V3, V3] = useMemo(() => [[X0, SEA.y + 0.8, ZF], [X1, SEA.y + 9, ZF + 0.1]], [])
  const water: [V3, V3] = useMemo(() => [[X0, bed, ZF], [X1, seaTop, ZF + 0.1]], [bed, seaTop])
  // 平衡时：一串光点从空气穿过海面往下走
  const drops = useMemo<V3[][]>(() => Array.from({ length: 9 }, (_, i) => [[X0 + 3 + i * 5.6, SEA.y + 7, ZF + 0.05], [X0 + 4 + i * 5.6, SEA.y - 6, ZF + 0.05]]), [])
  const nWater = Math.round(sol * 6 * k)
  const labels: Label[] = [
    { id: 'buoy', at: [BUOY[0] + 1.8, BUOY[1] + 3.6, BUOY[2]], ax: 0, className: `scene-tag ${pH ? 'key' : ''} -translate-y-1/2`, children: <><small>浮标的 pH 探头</small>{pH ? `pH 约 ${pH}` : meter.busy ? '测量中' : '—'}</> },
    { id: 'air', at: [X0 + 3, SEA.y + 6.5, ZF], ax: 0, className: 'scene-tag -translate-y-1/2', style: { borderLeft: `4px solid ${GAS.emit}` }, children: <><small>空气里的二氧化碳</small>{ppm} ppm</> },
    { id: 'sol', at: [X0 + 3, SEA.y - 2.2, ZF], ax: 0, className: `scene-tag ${isEq ? 'key' : ''} -translate-y-1/2`, children: <><small>水里溶解的二氧化碳 · {WATER[cold ? 'cold' : 'warm'].t} ℃</small>{k ? `约 ${f(sol * k, 1)} μmol/L` : '—'}</> },
    { id: 'reef', at: [REEF.x0 + 2, seabedY(REEF.x0) + 1.2, ZF], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '牡蛎、贻贝礁' },
    { id: 'cut', at: [X1 + 6, SEA.y - 10, ZF], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '海水剖面（竖直方向放大）' },
    ...(pH ? [0, 1, 2].map(i => ({ id: `h${i}`, at: [X0 + 10 + i * 13, SEA.y - 4 - i * 2.5, ZF] as V3, ax: 0.5, className: 'scene-tag -translate-y-1/2', style: { padding: '2px 8px', borderLeft: `3px solid ${GAS.h}` }, children: <>H⁺ + HCO₃⁻</> })) : []),
    ...(next === 'shell' && !shell ? [{ id: 'tip', at: [REEF.x1, seabedY(REEF.x1) + 1, ZF] as V3, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>提示</small>点一只贝壳，看看它的壳</> }] : []),
  ]
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="海水"
      autoStep={() => { if (next === 'shell') { pickShell(); return true } return false }}
      stage={<Place at="l5" labels={labels} cold={cold ? 1 : 0} cut>
        <Dots n={Math.round(p / 280 * 60)} box={air} color={GAS.emit} seed={3} />
        <Dots n={nWater} box={water} color="#ffb06a" seed={5} size={0.11} />
        <Flow paths={drops} density={1.2} speed={2.2} size={0.13} color={(u) => u < 0.55 ? GAS.emit : '#ffb06a'} on={eq.busy ? 1 : 0} />
        <Mist at={[(X0 + X1) / 2, SEA.y + 0.8, SEA.cutZ - 8]} size={[56, 1.6, 14]} n={40} r={2.2} rise={0.12} on={cold ? 0.7 : 0} opacity={0.1} color="#eef4fa" />
        {/* 贝壳：点它放大 */}
        <mesh position={[(REEF.x0 + REEF.x1) / 2, seabedY(REEF.x1) + 0.4, REEF.z - 2]} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); pickShell() }}><boxGeometry args={[REEF.x1 - REEF.x0, 1.4, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        <ShellWindow acid={ppm === '420'} show={shell} />
      </Place>}
      lesson={<LessonBlock no="5" title="海水吸了，然后呢" concept="海水吸了二氧化碳，自己变酸了" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>化学：气体在水里的溶解量和它在空气里的分压成正比，水温越高溶得越少。CO₂ + H₂O ⇌ H₂CO₃，H₂CO₃ ⇌ H⁺ + HCO₃⁻。pH 降 0.1，氢离子浓度变成原来的 10^0.1 ≈ 1.26 倍。</p>
          <p className="mt-3">CaCO₃ + CO₂ + H₂O ⇌ Ca²⁺ + 2HCO₃⁻：二氧化碳多了，平衡向右移，碳酸钙更容易溶解。生物：贝类、珊瑚用碳酸钙造壳和骨骼。地理：高纬的冷海水吸收二氧化碳，低纬的暖海水放出。</p>
          <p className="mt-3">溶解量按纯水的亨利常数算（25 ℃ 取 0.034、5 ℃ 取 0.064 mol/(L·atm)），海水里因为有盐会略小一些；pH 不由这个式子算出，取的是观测值的量级。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">海水吸了二氧化碳，自己变酸了</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">空气里的二氧化碳多了，溶进海水的也多；它和水生成碳酸，海水的 pH 从 8.2 降到 8.1，氢离子多了 {f((hRatio(8.2, 8.1) - 1) * 100)}%。海洋替我们吸掉了四分之一的排放，代价是贝类和珊瑚造壳更难。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">水里溶解的二氧化碳 · 空气 {ppm} ppm · {WATER[cold ? 'cold' : 'warm'].t} ℃</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{k ? `约 ${f(sol * k, 1)}` : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">μmol/L</span></div>
        <div className="mt-1 font-formula text-[16px] italic text-white/65">c = K · p</div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <ParamTile symbol="p" value={ppm} unit="ppm 空气" />
          <ParamTile symbol="t" value={String(WATER[cold ? 'cold' : 'warm'].t)} unit="℃ 水温" />
          <ParamTile symbol="K" value={String(WATER[cold ? 'cold' : 'warm'].K)} unit="mol/(L·atm)" />
        </div>
        <h2 className="mt-4 text-[12.5px] text-white/55">pH 只差 0.1 · 氢离子浓度</h2>
        <div className="relative mt-2 h-16 rounded-xl bg-white/[0.05] px-3">
          <div className="absolute inset-x-4 top-7 h-1 rounded bg-gradient-to-r from-[#ff8a6a] to-[#6fb3ff]" />
          {[8.0, 8.1, 8.2, 8.3].map(v => <div key={v} className="absolute top-4 -translate-x-1/2 text-center" style={{ left: `${8 + (v - 8.0) / 0.3 * 84}%` }}><div className="mx-auto h-3 w-0.5 bg-white/70" /><div className="mt-2 text-[12px] tabular-nums text-white/70">{v.toFixed(1)}</div></div>)}
          {ph.includes('420-w') && <div className="hint-in absolute top-0.5 -translate-x-1/2 text-[12.5px] font-semibold text-[#ffb37a]" style={{ left: `${8 + 0.15 / 0.3 * 84}%` }}>× {f(hRatio(8.2, 8.1), 2)}</div>}
        </div>
        <table className="mt-3 w-full border-separate border-spacing-y-1 text-[13px]">
          <thead><tr className="text-left text-[12px] text-white/50"><th className="pl-2.5 font-normal">条件</th><th className="text-right font-normal">溶解（约）</th><th className="pr-2 text-right font-normal">pH（约）</th></tr></thead>
          <tbody>{(['280-w', '420-w', '420-c'] as const).map(c => { const [pp, t] = c.split('-'), s = dissolved(+pp, t === 'c' ? 'cold' : 'warm'); return <tr key={c} className={c === cond ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]'}><td className="rounded-l-lg px-2.5 py-1.5">{pp} ppm · {t === 'c' ? 5 : 25} ℃</td><td className="text-right tabular-nums">{eqd.includes(c) ? f(s, 1) : '—'}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{t === 'c' ? '' : ph.includes(c) ? OCEAN_PH[+pp] : '—'}</td></tr> })}</tbody>
        </table>
        {shell && <div className="hint-in mt-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-[13.5px] leading-relaxed">CaCO₃ + CO₂ + H₂O ⇌ Ca²⁺ + 2HCO₃⁻<div className="mt-1 text-white/70">海洋每年净吸收 {f(G.oceanSink, 1)} GtC，约 {f(c2co2(G.oceanSink), 1)} Gt 二氧化碳，占人为排放的 {f(G.oceanSink / G.emit * 100)}%。</div></div>}
      </Panel>}
      actions={<>
        <LabButton primary={next === 'eq'} pulse={next === 'eq'} disabled={busy || isEq} onClick={() => eq.run()}>让海水和空气平衡</LabButton>
        <LabButton pulse={next === 'ph'} disabled={busy || !isEq || cold || ph.includes(cond)} onClick={() => meter.run()}>测 pH</LabButton>
        <LabButton pulse={next === 'cold'} disabled={busy} onClick={() => setCold(c => !c)}>{cold ? '换回暖水' : '换成冷水'}</LabButton>
      </>}
      extras={
        <Control label="空气里的二氧化碳">
          <Segmented label="空气里的二氧化碳" pulse={next === 'seg'} want={next === 'seg' ? wantPpm : null} disabled={busy} value={ppm} onChange={v => setPpm(v as Ppm)} options={[{ value: '280', label: '280 ppm' }, { value: '420', label: '420 ppm' }]} />
        </Control>
      }
    />
  )
}
