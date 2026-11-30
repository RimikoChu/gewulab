// 氧化还原反应 · 第 3 课 氧化剂和还原剂：蚀刻车间。水平喷淋蚀刻机朝镜头剖开，一块覆铜板（线路部分盖着蓝色抗蚀膜）
// 沿传送辊走过喷淋区，没被盖住的铜一点点溶掉；机旁看板台上方一块屏，在上面给蚀刻反应画双线桥、认出两剂两产物，
// 再换成一氧化碳还原氧化铁、二氧化锰和浓盐酸各画一次。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { canvas, drawBridge, drawEq, tex, FONT, rng } from './mats'
import { ease, mixHex, seg, useRun, SOL } from './parts'
import { L3_REACT, SP, bridge, etchBoard, fix, mnHcl, roles, type SpKey } from './physics'
import { BOARD3, ETCH } from './plant'
import { Place } from './world'
import { u, type V3 } from './units'

type Rx = keyof typeof L3_REACT
const RXS: { value: Rx; label: string }[] = [{ value: 'etch', label: '2FeCl₃ + Cu' }, { value: 'blast', label: 'Fe₂O₃ + 3CO' }, { value: 'mn', label: 'MnO₂ + 4HCl' }]
const EB = etchBoard(6.4), MN = mnHcl(1)
const TASKS: Task[] = [
  { id: 'etch', text: '开蚀刻机，看铜箔被溶掉', note: '没被抗蚀膜盖住的铜溶掉了，留下的铜线就是电路' },
  { id: 'bridge', text: '给 2FeCl₃ + Cu = 2FeCl₂ + CuCl₂ 画双线桥，认出两剂两产物', note: '氯化铁得电子，是氧化剂；铜失电子，是还原剂' },
  { id: 'rec', text: '记录：蚀掉的铜、用掉的氯化铁、转移的电子', note: `蚀掉 ${fix(6.4, 1)} g 铜，用掉 ${fix(EB.nFeCl3, 3)} mol 氯化铁，转移 ${fix(EB.eMol, 3)} mol 电子` },
  { id: 'blast', text: '换成 Fe₂O₃ + 3CO，再画一次', note: '氧化铁是氧化剂，一氧化碳是还原剂：Fe 得 2×3e⁻，C 失 3×2e⁻' },
  { id: 'mn', text: '换成 MnO₂ + 4HCl（浓），找出 4 份氯化氢各去了哪', note: '4 份氯化氢里只有 2 份被氧化成氯气，另外 2 份留在氯化锰里，化合价没变' },
]
const ROLE_NAME = { oxidant: '氧化剂', reductant: '还原剂', oxProduct: '氧化产物', redProduct: '还原产物' } as const
const ROLE_COLOR = { oxidant: '#2b62c8', redProduct: '#2b62c8', reductant: '#d23d2c', oxProduct: '#d23d2c' } as const

/** 看板台上方的屏：方程式、双线桥（按进度画出来）、两剂两产物的标签 */
const scrCache = new Map<string, THREE.CanvasTexture>()
function screenTex(rx: Rx, k: number, rec: boolean) {
  const kq = Math.round(k * 24) / 24, key = `${rx}${kq}${rec}`, hit = scrCache.get(key); if (hit) return hit
  const W = 1600, H = 900, { c, g } = canvas(W, H), r = L3_REACT[rx]
  g.fillStyle = '#0f1a22'; g.fillRect(0, 0, W, H)
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#f4f6f3'); bg.addColorStop(1, '#e8ebe7'); g.fillStyle = bg; g.fillRect(16, 16, W - 32, H - 32)
  g.fillStyle = '#2a6f9e'; g.fillRect(16, 16, W - 32, 70)
  g.fillStyle = '#fff'; g.font = `700 38px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('双线桥 · 两剂两产物', 48, 52)
  const size = 92, lay0 = drawEq(g, r, 0, 0, { size, coefs: true, marks: 'changed' }, false), s = Math.min(1, (W - 160) / lay0.width), x0 = (W - lay0.width * s) / 2, y0 = 470
  g.save(); g.translate(x0, y0); g.scale(s, s)
  const lay = drawEq(g, r, 0, 0, { size, coefs: true, marks: k > 0 ? 'changed' : 'none' })
  const b = bridge(r), at = (k2: SpKey, el: string) => { const p = lay.sp.find(q => q.k === k2 && (q.side === 'L') === r.left.some(([, x]) => x === k2))!; return p.els[el] }
  if (k > 0) {
    drawBridge(g, at(b.lose.from, b.lose.el), lay.sp.find(q => q.k === b.lose.to && q.side === 'R')!.els[b.lose.el], -size * 1.45, size * 0.95, -1, b.lose.text, '#d23d2c', size * 0.72, ease(seg(k, 0, 0.5)))
    drawBridge(g, at(b.gain.from, b.gain.el), lay.sp.find(q => q.k === b.gain.to && q.side === 'R')!.els[b.gain.el], size * 0.25, size * 0.95, 1, b.gain.text, '#2b62c8', size * 0.72, ease(seg(k, 0.4, 0.9)))
  }
  g.restore()
  if (k >= 1) {
    const ro = roles(r)
    for (const [role, sp] of Object.entries(ro) as [keyof typeof ROLE_NAME, SpKey][]) {
      const p = lay.sp.find(q => q.k === sp && (role === 'oxidant' || role === 'reductant' ? q.side === 'L' : q.side === 'R'))!
      const cx = x0 + (p.x0 + p.x1) / 2 * s, y = 790
      g.font = `700 40px ${FONT}`; const tw = g.measureText(ROLE_NAME[role]).width + 36
      g.fillStyle = ROLE_COLOR[role]; g.beginPath(); g.roundRect(cx - tw / 2, y - 30, tw, 60, 12); g.fill()
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ROLE_NAME[role], cx, y + 2)
      g.strokeStyle = ROLE_COLOR[role]; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(cx, y - 32); g.lineTo(cx, y0 + size * 1.5 * s + 6); g.stroke(); g.setLineDash([])
    }
  }
  if (rec && rx === 'mn') {
    g.fillStyle = '#2a2b2d'; g.font = `600 36px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(`4 份 HCl：${MN.oxidized} 份被氧化成 Cl₂，${MN.acid} 份留在 MnCl₂ 里，化合价没变`, W / 2, 150)
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; scrCache.set(key, t)
  return t
}

// ---------- 覆铜板 ----------
const BW = 0.4, BD = 0.3       // 板子 0.4 m × 0.3 m
/** 线路图：几条走线和焊盘（白色是线路），按板子画一张遮罩 */
const traceMask = (() => {
  let m: HTMLCanvasElement | null = null
  return () => {
    if (m) return m
    const { c, g } = canvas(512, 384), r = rng(41)
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 384); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round'
    for (let i = 0; i < 14; i++) {
      let x = 40 + r() * 432, y = 30 + r() * 324; g.lineWidth = 6 + r() * 6; g.beginPath(); g.moveTo(x, y)
      for (let j = 0; j < 3; j++) { if (r() < 0.5) x = Math.max(30, Math.min(482, x + (r() - 0.5) * 300)); else y = Math.max(30, Math.min(354, y + (r() - 0.5) * 240)); g.lineTo(x, y) }
      g.stroke(); g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill()
    }
    // 一块芯片的焊盘
    for (let i = 0; i < 8; i++) { g.fillRect(200 + i * 16, 150, 9, 26); g.fillRect(200 + i * 16, 222, 9, 26) }
    g.lineWidth = 10; g.strokeRect(14, 14, 484, 356)
    m = c; return m
  }
})()
/** 铜箔的透明度贴图：线路处一直在；别处按 k 一片片溶掉（用噪声决定先后） */
const cuCache = new Map<number, THREE.CanvasTexture>()
function copperAlpha(k: number) {
  const kq = Math.round(k * 16) / 16, hit = cuCache.get(kq); if (hit) return hit
  const { c, g } = canvas(512, 384), mask = traceMask(), r = rng(7)
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 384)
  // 噪声：几百个软斑叠出一张“溶得快慢不一”的图，阈值随 k 抬高
  const n = canvas(128, 96); n.g.fillStyle = '#808080'; n.g.fillRect(0, 0, 128, 96)
  for (let i = 0; i < 260; i++) { const x = r() * 128, y = r() * 96, R = 4 + r() * 14, v = r() < 0.5 ? 0 : 255; const q = n.g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(${v},${v},${v},0.35)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); n.g.fillStyle = q; n.g.fillRect(x - R, y - R, R * 2, R * 2) }
  const nd = n.g.getImageData(0, 0, 128, 96).data, img = g.getImageData(0, 0, 512, 384)
  for (let y = 0; y < 384; y++) for (let x = 0; x < 512; x++) { const v = nd[((y >> 2) * 128 + (x >> 2)) * 4] / 255, i = (y * 512 + x) * 4; const on = v > kq * 1.15 - 0.05 ? 255 : 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = on; img.data[i + 3] = 255 }
  g.putImageData(img, 0, 0); g.globalCompositeOperation = 'lighter'; g.drawImage(mask, 0, 0)
  const t = tex(c, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; cuCache.set(kq, t)
  return t
}
let resistT: THREE.CanvasTexture | null = null
const resistAlpha = () => { if (!resistT) { resistT = tex(traceMask(), false); resistT.wrapS = resistT.wrapT = THREE.ClampToEdgeWrapping } return resistT }
/** 一块覆铜板：浅黄的玻纤基板、上面一层铜箔（k 溶掉了多少）、线路上的蓝色抗蚀膜。原点在板的底面正中，板面朝上 */
export function CopperBoard({ k }: { k: number }) {
  const W = u(BW), D = u(BD), T = u(0.0016)
  return <group>
    <mesh position-y={T / 2} castShadow receiveShadow><boxGeometry args={[W, T, D]} /><meshStandardMaterial color="#d9cf8e" roughness={0.6} /></mesh>
    <mesh position-y={T + 0.002} rotation-x={-Math.PI / 2}><planeGeometry args={[W, D]} /><meshStandardMaterial color="#c4683f" metalness={0.85} roughness={0.3} alphaMap={copperAlpha(k)} transparent alphaTest={0.5} /></mesh>
    <mesh position-y={T + 0.004} rotation-x={-Math.PI / 2}><planeGeometry args={[W, D]} /><meshStandardMaterial color="#2e5fb0" roughness={0.45} alphaMap={resistAlpha()} transparent alphaTest={0.5} /></mesh>
  </group>
}

export default function Lesson3() {
  const [rx, setRx] = useState<Rx>('etch')
  const [etched, setEtched] = useState(false)
  const [drawn, setDrawn] = useState<Record<Rx, boolean>>({ etch: false, blast: false, mn: false })
  const [rec, setRec] = useState<Record<Rx, boolean>>({ etch: false, blast: false, mn: false })
  const [screen, setScreen] = useState(false)
  const T = useTasks('gewu:redox:3', TASKS)
  const run = useRun(6.5, () => { setEtched(true); T.check(id => id === 'etch') })
  const draw = useRun(3.2, () => { const d = { ...drawn, [rx]: true }; setDrawn(d); T.check(id => (id === 'bridge' && d.etch) || (id === 'blast' && d.blast)) })
  const record = () => { const r = { ...rec, [rx]: true }; setRec(r); T.check(id => (id === 'rec' && r.etch) || (id === 'mn' && r.mn && drawn.mn)) }
  const resetAll = () => { run.snap(0); draw.snap(0); setRx('etch'); setEtched(false); setDrawn({ etch: false, blast: false, mn: false }); setRec({ etch: false, blast: false, mn: false }); setScreen(false); T.reset() }
  const busy = run.busy || draw.busy

  const task = T.current
  const want: Rx | null = task?.id === 'blast' ? 'blast' : task?.id === 'mn' ? 'mn' : task ? 'etch' : null
  const { hint, next }: { hint: string; next: 'etch' | 'draw' | 'rec' | 'rx' | null } = !task ? { hint: '化合价降低的是氧化剂，它得电子、被还原；化合价升高的是还原剂，它失电子、被氧化。', next: null }
    : run.busy ? { hint: '覆铜板走过喷淋区，蚀刻液喷在板上…', next: null }
    : draw.busy ? { hint: '一条线桥连失电子的元素，一条连得电子的元素…', next: null }
    : want && rx !== want ? { hint: want === 'blast' ? '换成一氧化碳还原氧化铁' : want === 'mn' ? '换成二氧化锰和浓盐酸' : '换回蚀刻反应', next: 'rx' }
    : task.id === 'etch' ? { hint: '开蚀刻机，看铜箔被溶掉', next: 'etch' }
    : task.id === 'bridge' ? { hint: '给蚀刻反应画双线桥', next: 'draw' }
    : task.id === 'rec' ? { hint: '记下蚀掉的铜、用掉的氯化铁和转移的电子', next: 'rec' }
    : task.id === 'blast' ? { hint: '给一氧化碳还原氧化铁画双线桥', next: 'draw' }
    : !drawn.mn ? { hint: '给二氧化锰和浓盐酸的反应画双线桥', next: 'draw' }
    : { hint: '记下：4 份氯化氢里有几份被氧化', next: 'rec' }

  // 板子沿传送方向走：从进板辊道到出板辊道；走过喷淋区时铜一点点溶掉
  const X0B = -ETCH.L / 2 + u(0.12), X1B = ETCH.L / 2 + u(0.3)
  const rt = run.t, x = run.busy ? X0B + (X1B - X0B) * seg(rt, 0.2, 6.3) : etched ? X1B : X0B
  const k = Math.max(0, Math.min(1, (x + ETCH.L / 2 - u(0.25)) / (ETCH.L - u(0.6))))
  const boardNode = <group position={[x, ETCH.roll, 0]}><CopperBoard k={etched ? 1 : k} /></group>
  const sump = mixHex(SOL.fe3, '#6f9a5a', (etched ? 1 : run.busy ? k : 0) * 0.55)
  const want3 = useMemo(() => ({ sump, spray: run.busy && rt > 0.6 && rt < 6.0, etchBoard: boardNode }), [sump, run.busy, rt > 0.6 && rt < 6.0, x, etched])   // eslint-disable-line react-hooks/exhaustive-deps
  const bk = draw.busy ? draw.k : drawn[rx] ? 1 : 0
  const showScreen = screen || (etched && !run.busy)
  const SX = BOARD3.x, SY = BOARD3.screenY, SZ = BOARD3.z - u(0.26)

  const labels: Label[] = showScreen ? [] : [
    { id: 'n1', at: [ETCH.x - ETCH.L / 2 + u(0.12), ETCH.roll + u(0.3), ETCH.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '覆铜板' },
    { id: 'n2', at: [ETCH.x, ETCH.roll + u(0.44), ETCH.z - u(0.3)], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '喷淋室：上下两排喷嘴' },
    { id: 'n3', at: [ETCH.x + ETCH.L * 0.3, u(0.3), ETCH.z + ETCH.W / 2], ax: 0.5, name: true, className: 'scene-name', children: '储液槽：氯化铁溶液' },
    ...(run.busy && k > 0.05 && k < 0.98 ? [{ id: 'k', at: [ETCH.x + x, ETCH.roll + u(0.62), ETCH.z] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>Cu → Cu²⁺</small>铜被氧化</> }] : []),
  ]

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="蚀刻机和双线桥"
      stage={<Place at={showScreen ? 'l3s' : 'l3'} labels={labels} want={want3}>
        {/* 屏：一块黑边框的显示屏，挂在立柱上 */}
        <group position={[SX, SY, SZ]}>
          <mesh position-z={-0.06}><boxGeometry args={[BOARD3.sw + 0.2, BOARD3.sh + 0.2, 0.1]} /><meshStandardMaterial color="#17191b" roughness={0.45} /></mesh>
          <mesh position-z={0.001}><planeGeometry args={[BOARD3.sw, BOARD3.sh]} /><meshBasicMaterial map={screenTex(rx, bk, rec[rx])} toneMapped={false} /></mesh>
        </group>
        {/* 看板台上：蚀刻前、蚀刻后的两块板 */}
        <group position={[SX - u(0.32), u(0.9) + 0.01, BOARD3.z + u(0.05)]} rotation-y={0.08}><CopperBoard k={0} /></group>
        <group position={[SX + u(0.32), u(0.9) + 0.01, BOARD3.z + u(0.05)]} rotation-y={-0.06}><CopperBoard k={1} /></group>
      </Place>}
      lesson={<LessonBlock no="3" title="氧化剂和还原剂" concept="氧化剂得电子，还原剂失电子" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>得到电子（所含元素化合价降低）的反应物是氧化剂，它被还原，得到还原产物；失去电子（所含元素化合价升高）的反应物是还原剂，它被氧化，得到氧化产物。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>双线桥：两条线都从反应物里的某种元素连到产物里的同一种元素，线上写得失电子的数目</li>
            <li>“得 2×e⁻”：2 个原子，每个得 1 个电子；“失 3×2e⁻”：3 个原子，每个失 2 个电子</li>
            <li>同一种物质可以只有一部分变价：MnO₂ + 4HCl(浓) 里只有 2 个 Cl 变成了 Cl₂</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">蚀刻过程放慢到约 5 秒；真实的蚀刻机还要控制温度、喷淋压力和蚀刻液的比重，这里没有画出来。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">化合价降低的是氧化剂，它得电子、被还原；化合价升高的是还原剂，它失电子、被氧化</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">蚀刻反应里氯化铁是氧化剂、铜是还原剂；MnO₂ + 4HCl 里 4 份氯化氢只有 2 份被氧化。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-[13px] text-white/60">{RXS.find(o => o.value === rx)!.label}</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(Object.keys(ROLE_NAME) as (keyof typeof ROLE_NAME)[]).map(role => <div key={role} className="rounded-xl bg-white/8 px-3 py-2">
              <div className="text-[12.5px] text-white/55">{ROLE_NAME[role]}</div>
              <div className="mt-0.5 text-[20px] font-semibold" style={{ color: drawn[rx] ? (role === 'oxidant' || role === 'redProduct' ? '#8fb4ff' : '#ff8a7a') : undefined }}>{drawn[rx] ? SP[roles(L3_REACT[rx])[role]].f : '—'}</div>
            </div>)}
          </div>
          {drawn[rx] && <div className="mt-3 flex flex-col gap-1 text-[14px] text-white/80">
            <div><span className="text-[#ff8a7a]">{bridge(L3_REACT[rx]).lose.text}</span>：{bridge(L3_REACT[rx]).lose.el} 的化合价升高，被氧化</div>
            <div><span className="text-[#8fb4ff]">{bridge(L3_REACT[rx]).gain.text}</span>：{bridge(L3_REACT[rx]).gain.el} 的化合价降低，被还原</div>
          </div>}
          {rx === 'etch' && <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="Cu" value={rec.etch ? fix(6.4, 1) : '—'} unit="g · 蚀掉" />
            <ParamTile symbol="FeCl₃" value={rec.etch ? fix(EB.nFeCl3, 3) : '—'} unit="mol" />
            <ParamTile symbol="e⁻" value={rec.etch ? fix(EB.eMol, 3) : '—'} unit="mol" />
          </div>}
          {rx === 'mn' && <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="被氧化" value={rec.mn ? String(MN.oxidized) : '—'} unit="mol HCl" />
            <ParamTile symbol="起酸作用" value={rec.mn ? String(MN.acid) : '—'} unit="mol HCl" />
            <ParamTile symbol="Cl₂" value={rec.mn ? fix(MN.vCl2, 1) : '—'} unit="L · 标准状况" />
          </div>}
          {rx === 'mn' && <p className="mt-2 text-[13px] text-white/55">按 1 mol MnO₂ 完全反应算。</p>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'etch'} pulse={next === 'etch'} onClick={() => { setScreen(false); run.run() }} disabled={busy || etched}>开蚀刻机</LabButton>
        <LabButton primary={next === 'draw'} pulse={next === 'draw'} onClick={() => { setScreen(true); draw.run() }} disabled={busy || !etched || drawn[rx]}>画双线桥</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !drawn[rx] || rec[rx] || rx === 'blast'}>记录</LabButton>
      </>}
      extras={
        <Control label="反应">
          <Segmented label="反应" pulse={next === 'rx'} want={want} value={rx} disabled={busy || !etched} onChange={v => { setRx(v as Rx); setScreen(true) }} options={RXS} />
        </Control>
      }
    />
  )
}
