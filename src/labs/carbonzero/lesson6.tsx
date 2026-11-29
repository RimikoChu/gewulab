// 碳循环和碳中和 · 第 6 课 把它抓回来，送到地下。碳捕集装置：剖开的吸收塔里，烟气从下往上走，溶液从上往下淋，
// 二氧化碳被溶液带走；吸饱了的溶液泵进再生塔，塔底一加热又放出来。纯的二氧化碳压进注入井，镜头沉到地下剖面，选三个深度注入。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { Flow, GAS, mix } from './flow'
import { useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { CCS, PIT, PIT_DEPTH, depthY } from './layout'
import { STRATA } from './mats'
import { CAPTURE, CRIT, captureNet, critDepth, f, outletPct, reservoir } from './physics'
import { ABS_IN, Plume, PoreWindow, Rulers } from './ccs'
import { Place } from './world'

type Depth = '500' | '800' | '1500'
const C1 = captureNet(1, 1)
const TASKS: Task[] = [
  { id: 'abs', text: '让烟气进吸收塔（40 ℃）', note: `二氧化碳从 ${CAPTURE.inPct}% 降到约 ${f(outletPct(), 1)}%，捕到九成` },
  { id: 'reg', text: '加热再生（120 ℃）', note: '溶液把二氧化碳放出来，自己流回吸收塔接着用' },
  { id: 'cost', text: '算代价：捕 1 吨要花多少热、多排多少', note: `每捕 1 吨要 ${CAPTURE.heatGJ} GJ 的热，烧天然气供这些热又排 ${f(C1.extra, 2)} 吨，净减少 ${f(C1.net, 2)} 吨` },
  { id: 'gas', text: '注入：先选 500 m', note: `${f(reservoir(500).p, 1)} MPa、${f(reservoir(500).T)} ℃：没到临界点，二氧化碳还是气体，占了一大片` },
  { id: 'sc', text: '再选 800 m 和 1500 m 各注一次', note: `${f(reservoir(800).p, 1)} MPa、${f(reservoir(800).T)} ℃ 和 ${f(reservoir(1500).p, 1)} MPa、${f(reservoir(1500).T)} ℃：都超过临界点，成了超临界` },
]
const A = CCS.abs, R = CCS.reg, W = CCS.well

/** 沿井筒拖读数框：按住井筒上下拖，深度跟着变 */
function DragWell({ onDepth }: { onDepth: (d: number) => void }) {
  const { gl } = useThree(), drag = useRef(false)
  const at = (e: ThreeEvent<PointerEvent>) => onDepth(Math.round(Math.min(1500, Math.max(0, -e.point.y * PIT.scale)) / 10) * 10)
  return <mesh position={[W.x, depthY(PIT_DEPTH) / 2, PIT.z0 + 0.4]}
    onPointerDown={e => { e.stopPropagation(); drag.current = true; (e.target as Element).setPointerCapture?.(e.pointerId); at(e) }}
    onPointerMove={e => { if (drag.current) at(e) }} onPointerUp={() => { drag.current = false }} onPointerCancel={() => { drag.current = false }}
    onPointerOver={() => { gl.domElement.style.cursor = 'ns-resize' }} onPointerOut={() => { gl.domElement.style.cursor = '' }}>
    <planeGeometry args={[5, -depthY(PIT_DEPTH)]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>
}

export default function Lesson6() {
  const T = useTasks('gewu:carbonzero:6', TASKS)
  const [absd, setAbsd] = useState(false)
  const [regd, setRegd] = useState(false)
  const [depth, setDepth] = useState<Depth>('500')
  const [inj, setInj] = useState<Depth[]>([])
  const [probe, setProbe] = useState(500)
  const [touched, setTouched] = useState(false)
  const ab = useRun(5, () => { setAbsd(true); T.check(id => id === 'abs') })
  const rg = useRun(5, () => { setRegd(true); T.check(id => id === 'reg' || id === 'cost') })
  const ij = useRun(4, () => { const n = [...inj, depth]; setInj(n); T.check(id => (id === 'gas' ? n.includes('500') : id === 'sc' ? n.includes('800') && n.includes('1500') : false)) })
  const resetAll = () => { setAbsd(false); setRegd(false); setDepth('500'); setInj([]); setProbe(500); setTouched(false); ab.snap(0); rg.snap(0); ij.snap(0); T.reset() }
  const busy = ab.busy || rg.busy || ij.busy
  const down = regd && !rg.busy
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setTouched(true); setProbe(p => Math.min(1500, Math.max(0, p + (e.key === 'ArrowDown' ? 100 : -100)))) } }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id
  const wantDepth: Depth = task === 'gas' ? '500' : inj.includes('800') ? '1500' : '800'
  const next: 'abs' | 'reg' | 'seg' | 'inj' | null = !task || busy ? null : !absd ? 'abs' : !regd ? 'reg' : depth !== wantDepth ? 'seg' : !inj.includes(depth) ? 'inj' : null
  const hint = !task ? '低温吸收，加热放出，溶液循环用。'
    : ab.busy ? '烟气从下往上，溶液从上往下，二氧化碳被溶液带走…'
    : rg.busy ? '再沸器加热，二氧化碳从溶液里冒出来…'
    : ij.busy ? '压缩机把二氧化碳压进井里…'
    : next === 'abs' ? '让烟气进吸收塔'
    : next === 'reg' ? '把吸饱的溶液送去加热再生'
    : next === 'seg' ? `把注入深度换成 ${wantDepth} m`
    : `把二氧化碳注到 ${depth} m`

  const r = reservoir(+depth), rp = reservoir(probe)
  const kA = absd ? 1 : ab.busy ? ab.k : 0, kR = regd ? 1 : rg.busy ? rg.k : 0
  // 吸收塔里：烟气（橙）从下往上，九成在半路被溶液带走（变成溶液的颜色）；溶液（浅蓝）从上往下，越往下越深
  const inside = useMemo(() => {
    const zf = A.z + 0.35, y0 = A.y0 + 2.2, y1 = A.y1 - 1.5
    const gas: V3[][] = [-1.8, -0.9, 0, 0.9, 1.8].map(dx => [[A.x + dx, y0, zf], [A.x + dx * 0.9, y1, zf]])
    const liq: V3[][] = [-1.4, -0.45, 0.45, 1.4].map(dx => [[A.x + dx, ABS_IN.dist[1] - 0.3, zf + 0.1], [A.x + dx, ABS_IN.pool + 0.3, zf + 0.1]])
    const co2: V3[][] = [[[R.x, R.y1 + 1.4, R.z + 0.6], [R.x, R.y1 + 2.8, R.z + 0.6], [R.x + 6, R.y1 + 2.8, R.z + 0.6], [CCS.comp.x - 4, 8.2, CCS.comp.z + 2.5]]]
    const rich: V3[][] = [[[A.x + A.r + 0.6, 3.0, A.z + 0.4], [A.x + 4.2, 3.0, A.z + 0.4], [A.x + 4.2, 1.6, A.z + 5.3], [(A.x + R.x) / 2 + 1.5, 4.0, A.z + 5.7], [(A.x + R.x) / 2 + 1.5, 22.8, R.z + 0.4], [R.x - R.r - 0.6, 22.8, R.z + 0.4]]]
    const lean: V3[][] = [[[R.x - 3.8, 1.9, A.z + 5.6], [A.x + A.r + 1.6, 2.0, A.z + 6.1], [A.x + A.r + 1.6, 23.8, A.z + 0.4], [A.x + A.r + 0.6, 23.8, A.z + 0.4]]]
    return { gas, liq, co2, rich, lean }
  }, [])
  const gasCol = (u: number, _p: number, i: number) => (i % 10 !== 0 && u > 0.12 + 0.5 * ((i * 7) % 10) / 10 ? mix(GAS.lean, GAS.rich, 0.4) : GAS.emit)
  const liqCol = (u: number) => mix(GAS.lean, GAS.rich, u)
  const sx = W.x - 22
  const labels: Label[] = !down ? [
    { id: 'n1', at: [A.x, A.y1 + 3, A.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '吸收塔（剖开）' },
    { id: 'n2', at: [R.x, R.y1 + 3, R.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '再生塔' },
    { id: 'n3', at: [R.x + 5.2, 0.6, R.z + 2], ax: 0.5, name: true, className: 'scene-name', children: '再沸器' },
    { id: 'n4', at: [(A.x + R.x) / 2, 3.4, A.z + 5.5], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '贫富液换热器' },
    { id: 'in', at: [A.x - A.r - 1.2, 5.4, A.z], ax: 1, className: 'scene-tag -translate-y-1/2', style: { borderLeft: `4px solid ${GAS.emit}` }, children: <><small>进塔烟气 · 二氧化碳</small>{CAPTURE.inPct}%</> },
    { id: 'out', at: [A.x - 1, A.y1 + 7.6, A.z], ax: 1, className: `scene-tag ${absd ? 'key' : ''} -translate-y-1/2`, children: <><small>出塔烟气 · 二氧化碳</small>{kA ? `约 ${f(CAPTURE.inPct - (CAPTURE.inPct - outletPct()) * kA, 1)}%` : '—'}</> },
    { id: 'ta', at: [A.x + A.r + 0.4, 15, A.z], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>吸收塔</small>{CAPTURE.tAbs} ℃</> },
    { id: 'tr', at: [R.x + R.r + 0.4, 12, R.z], ax: 0, className: `scene-tag ${kR ? 'key' : ''} -translate-y-1/2`, children: <><small>再生塔底</small>{kR ? `${f(CAPTURE.tAbs + (CAPTURE.tReg - CAPTURE.tAbs) * kR)} ℃` : '—'}</> },
  ] : [
    ...STRATA.map(s => ({ id: s.name, at: [PIT.x1 - 4, depthY((s.d0 + Math.min(s.d1, 1500)) / 2), PIT.z0] as V3, ax: 1, className: 'scene-name -translate-y-1/2', children: s.name })),
    { id: 'probe', at: [W.x + 1.2, depthY(probe), PIT.z0 + 0.3], ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>{probe} m</small>{f(rp.p, 1)} MPa · {f(rp.T)} ℃ · {rp.super ? '超临界' : '气体'}</> },
    ...(!touched ? [{ id: 'tip', at: [W.x - 1.2, depthY(probe) - 3, PIT.z0 + 0.3] as V3, ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>提示</small>沿着井筒往下拖，看到多深才行</> }] : []),
    { id: 'well', at: [W.x, 2.2, W.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '注入井口' },
  ]
  const P = useMemo(() => ({ p: (d: number) => reservoir(d).p, T: (d: number) => reservoir(d).T }), [])
  const showDepth = inj.includes(depth) || ij.busy
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="碳捕集和封存"
      stage={<Place at={down ? 'l6d' : 'l6'} labels={labels} rich={absd ? 0.85 : 0.2 + 0.65 * kA} reboil={rg.busy ? 1 : regd ? 0.4 : 0} capture>
        <Flow paths={inside.gas} density={2.2} speed={3} size={0.14} color={gasCol} on={ab.busy || (absd && !down) ? 1 : 0} />
        <Flow paths={inside.liq} density={2.2} speed={2.2} size={0.12} color={liqCol} on={ab.busy || (absd && !down) ? 1 : 0} />
        <Flow paths={inside.rich} density={1.2} speed={4} size={0.16} color={() => GAS.rich} on={rg.busy ? 1 : 0} />
        <Flow paths={inside.lean} density={1.2} speed={4} size={0.16} color={() => GAS.lean} on={rg.busy ? 1 : 0} />
        <Flow paths={inside.co2} density={2} speed={5} size={0.2} color={() => GAS.emit} on={rg.busy ? 1 : 0} />
        {down && <>
          <Rulers x={sx} p={P.p} T={P.T} />
          {(['500', '800', '1500'] as Depth[]).map(d => { const rr = reservoir(+d), k = inj.includes(d) ? 1 : ij.busy && depth === d ? ij.k : 0; return <Plume key={d} depth={+d} sup={rr.super} k={k} /> })}
          <PoreWindow x={W.x + 16} y={depthY(1050)} sup={showDepth ? r.super : null} show={showDepth} />
          <DragWell onDepth={d => { setProbe(d); setTouched(true) }} />
          {/* 临界深度的一道虚线 */}
          <mesh position={[(sx + W.x) / 2 + 4, depthY(critDepth()), PIT.z0 + 0.06]}><planeGeometry args={[W.x - sx + 6, 0.3]} /><meshBasicMaterial color="#ffd24a" toneMapped={false} /></mesh>
          {/* 读数框在井筒上的位置 */}
          <mesh position={[W.x, depthY(probe), PIT.z0 + 0.35]}><torusGeometry args={[0.75, 0.12, 10, 32]} /><meshBasicMaterial color="#35c7b3" toneMapped={false} /></mesh>
        </>}
      </Place>}
      lesson={<LessonBlock no="6" title="把它抓回来，送到地下" concept="低温吸收，加热放出，溶液循环用" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>化学：二氧化碳是酸性氧化物，能被碱性溶液吸收，K₂CO₃ + CO₂ + H₂O ⇌ 2KHCO₃（正反应放热）。低温有利于吸收；加热使平衡向放出二氧化碳的方向移动，溶液可以循环使用。工业上处理烟气更常用有机胺溶液，道理一样，这里每吨要的热取的是胺法的典型值。</p>
          <p className="mt-3">物理：加热要能量，这些能量如果来自烧天然气，又会排出一部分二氧化碳。地下的压强 p = p₀ + ρgh（p₀ 取 0.1 MPa，ρ 取 1.0 × 10³ kg/m³）；地温每往下 1000 m 约升高 30 ℃。二氧化碳的临界点是 31.0 ℃、7.38 MPa，温度和压强都超过它就成为超临界流体，同样的质量占的体积小得多。</p>
          <p className="mt-3">地理：储层上面要有一层不透水的岩石（盖层），二氧化碳顶在它下面不再往上走。剖面在竖直方向压缩了，深度看标尺。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">低温吸收，加热放出，溶液循环用</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">碱性溶液在低温下吸收二氧化碳，加热又把它放出来，溶液循环使用。每捕 1 吨要花 {CAPTURE.heatGJ} GJ 的热，净减少约 {f(C1.net, 2)} 吨。注到 800 米以下，压强和温度都超过临界点，二氧化碳缩成浓稠的一团，被上面的泥岩盖住。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        {!down ? <>
          <div className="text-[13px] text-white/60">出塔烟气里的二氧化碳</div>
          <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{kA ? `${f(CAPTURE.inPct - (CAPTURE.inPct - outletPct()) * kA, 1)}` : CAPTURE.inPct}<span className="ml-1 text-[15px] font-medium text-white/55">%</span></div>
          <div className="mt-3 rounded-xl bg-white/[0.06] px-3 py-2.5 text-center text-[15px] tabular-nums">
            K₂CO₃ + CO₂ + H₂O <span className={cn('mx-1 inline-block', ab.busy && 'font-bold text-[#7fe3d4]', rg.busy && 'font-bold text-[#ffb37a]')}>{ab.busy ? '⟶' : rg.busy ? '⟵' : '⇌'}</span> 2KHCO₃
            <div className="mt-1 text-[12px] text-white/55">{ab.busy ? '40 ℃：向右，吸收' : rg.busy ? '120 ℃：向左，放出' : '低温吸收，加热放出'}</div>
          </div>
        </> : <>
          <div className="text-[13px] text-white/60">注入深度 {depth} m 处</div>
          <div className="mt-1 text-[40px] leading-none font-bold tabular-nums">{f(r.p, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">MPa</span><span className="ml-3">{f(r.T)}</span><span className="ml-1 text-[15px] font-medium text-white/55">℃</span></div>
          <div className={cn('mt-2 inline-block rounded-lg px-2.5 py-1 text-[14px] font-semibold', r.super ? 'bg-[#ff8a3d]/30 text-[#ffd2b0]' : 'bg-white/10')}>{showDepth ? (r.super ? '超临界：浓稠的一小团' : '气体：稀薄的一大片') : '还没有注入'}</div>
          <div className="mt-2 font-formula text-[15px] italic text-white/65">p = p₀ + ρgh</div>
          <p className="mt-1 text-[13px] text-white/60 tabular-nums">临界点 {CRIT.T} ℃、{CRIT.p} MPa；压强约在 {f(critDepth())} m 处达到 {CRIT.p} MPa（黄线）</p>
        </>}
        <h2 className="mt-4 text-[12.5px] text-white/55">捕 1 吨二氧化碳的代价</h2>
        <div className="mt-2 flex h-8 overflow-hidden rounded-lg text-[12.5px] font-medium">
          <div className="flex items-center justify-center bg-[#3fd8d0] text-[#06231f]" style={{ width: `${C1.net * 100}%` }}>净减少 {regd ? f(C1.net, 2) : '—'}</div>
          <div className="flex flex-1 items-center justify-center bg-[#ff8a3d] text-[#2a1200]">多排 {regd ? f(C1.extra, 2) : '—'}</div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <ParamTile symbol="η" value="90%" unit="捕集率" />
          <ParamTile symbol="Q" value={String(CAPTURE.heatGJ)} unit="GJ/吨 再生热" />
          <ParamTile symbol="Δm" value={regd ? f(C1.extra, 2) : '—'} unit="吨 多排" />
        </div>
      </Panel>}
      actions={<>
        <LabButton primary={next === 'abs'} pulse={next === 'abs'} disabled={busy || absd} onClick={() => ab.run()}>吸收</LabButton>
        <LabButton pulse={next === 'reg'} disabled={busy || !absd || regd} onClick={() => rg.run()}>加热再生</LabButton>
        <LabButton pulse={next === 'inj'} disabled={busy || !regd || inj.includes(depth)} onClick={() => { setProbe(+depth); ij.run() }}>注入</LabButton>
      </>}
      extras={
        <Control label="注入深度">
          <Segmented label="注入深度" pulse={next === 'seg'} want={next === 'seg' ? wantDepth : null} disabled={busy || !regd} value={depth} onChange={v => { setDepth(v as Depth); setProbe(+v) }} options={[{ value: '500', label: '500 m' }, { value: '800', label: '800 m' }, { value: '1500', label: '1500 m' }]} />
        </Control>
      }
    />
  )
}
