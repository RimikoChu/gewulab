// 氧化还原反应 · 第 1 课 化合价变了没有：化验室西头。台面上一只 100 mL 烧杯盛着硫酸铜溶液，旁边一根铁钉；
// 后墙上一面反应牌墙：左边一列九张反应牌，右上是按基本反应类型画的归类图，右下是一块读牌框（当前这张牌放大）。
// 先把铁钉放进硫酸铜溶液，再逐张给牌标化合价、判定，判定后牌飞进归类图。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import * as THREE from 'three'
import { Glass as Panel, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Beaker, Glove, Nail, NarrowBottle } from './gear'
import { LESSONS, goLesson } from './lessons'
import { canvas, drawEq, tex, FONT } from './mats'
import { ease, lerp, liftPath, mixHex, seg, useRun, SOL } from './parts'
import { CARDS, SP, basicType, changeText, changes, countRedox, fmtOx, isRedox } from './physics'
import { BZ, ST, WALL1, Place } from './world'
import { TOP, u, type V3 } from './units'

const TASKS: Task[] = [
  { id: 'nail', text: '把铁钉放进硫酸铜溶液，看现象', note: '铁钉表面出现红色的铜，溶液由蓝色慢慢变成浅绿色' },
  { id: 'mark', text: '给这个反应标化合价', note: '铁从 0 升到 +2，铜从 +2 降到 0：化合价有升有降' },
  { id: 'all', text: '其余八张牌逐张标化合价、判定', note: `九张里有 ${countRedox(CARDS.map((_, i) => i))} 张是氧化还原反应` },
  { id: 'map', text: '看归类图：置换反应、复分解反应各在哪', note: '置换反应都在“氧化还原”圈里，复分解反应都在圈外' },
]
// 反应牌墙上各块的位置（相对牌墙中心，画面单位）
const LIST = { x: -5.95, top: 5.12, step: 1.25, w: 3.25, h: 1.16 }
const MAP = { x: 2.85, y: 2.3, w: 10.4, h: 5.55, pw: 1200, ph: 640 }
const FRAME = { x: 2.85, y: -3.1, w: 10.4, h: 3.71 }
const FX = WALL1.x, FY = WALL1.y, FZ = WALL1.z + 0.26
/** 归类图上每张牌落在哪（图上的像素坐标） */
const SLOT: [number, number][] = [[612, 300], [668, 362], [412, 180], [290, 180], [412, 480], [290, 480], [1032, 330], [1090, 330], [585, 118]]
const slotAt = (i: number): V3 => [FX + MAP.x - MAP.w / 2 + SLOT[i][0] / MAP.pw * MAP.w, FY + MAP.y + MAP.h / 2 - SLOT[i][1] / MAP.ph * MAP.h, FZ + 0.02]
const listAt = (i: number): V3 => [FX + LIST.x, FY + LIST.top - i * LIST.step, FZ]
const verdict = (i: number) => isRedox(CARDS[i]).redox ? `${changeText(CARDS[i])}，是氧化还原反应` : '化合价都没有变，不是氧化还原反应'

/** 读牌框里的一张牌：上面“第几张”，中间方程式（marked 时标化合价），judged 时底下写结论和基本类型 */
const cardCache = new Map<string, THREE.CanvasTexture>()
function cardTex(i: number, marked: boolean, judged: boolean, only: string | null) {
  const k = `${i}${marked}${judged}${only}`, hit = cardCache.get(k); if (hit) return hit
  const W = 1400, H = 500, { c, g } = canvas(W, H), r = CARDS[i]
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#e4e1d8'; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8)
  g.fillStyle = '#5a5d62'; g.font = `600 40px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`第 ${i + 1} 张`, 44, 58)
  if (judged) { g.textAlign = 'right'; g.fillStyle = '#5a5d62'; g.fillText(`${basicType(r)}反应`.replace('都不是反应', '不属于四种基本类型'), W - 44, 58) }
  const size = 92, lay = drawEq(g, r, 0, 0, { size, marks: 'all', coefs: true }, false), s = Math.min(1, (W - 120) / lay.width)
  g.save(); g.translate((W - lay.width * s) / 2, 300); g.scale(s, s)
  drawEq(g, r, 0, 0, { size, marks: marked ? 'all' : 'none', coefs: true, only: only ?? undefined })
  g.restore()
  if (judged) {
    const red = isRedox(r).redox
    g.fillStyle = red ? '#c0392b' : '#4a4d52'; g.font = `700 40px ${FONT}`; g.textAlign = 'center'
    g.fillText(red ? `${changeText(r)}：是氧化还原反应` : '化合价都没有变：不是氧化还原反应', W / 2, 432, W - 80)
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; cardCache.set(k, t)
  return t
}
/** 左边一列的小牌：一个序号加缩小的方程式 */
const chipCache = new Map<string, THREE.CanvasTexture>()
function listTex(i: number, state: 'idle' | 'cur' | 'done') {
  const k = `${i}${state}`, hit = chipCache.get(k); if (hit) return hit
  const W = 520, H = 186, { c, g } = canvas(W, H), r = CARDS[i]
  g.fillStyle = state === 'cur' ? '#fff3c4' : state === 'done' ? '#e6e8e5' : '#fbfaf6'; g.fillRect(0, 0, W, H)
  g.fillStyle = state === 'done' ? '#9a9da2' : '#2a6f9e'; g.beginPath(); g.arc(44, H / 2, 32, 0, 7); g.fill()
  g.fillStyle = '#fff'; g.font = `700 42px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 44, H / 2 + 2)
  const lay = drawEq(g, r, 0, 0, { size: 84, coefs: true }, false), s = Math.min(1, (W - 104) / lay.width)
  g.save(); g.translate(88 + (W - 96 - lay.width * s) / 2, H / 2 + 28 * s + 4); g.scale(s, s); g.globalAlpha = state === 'done' ? 0.45 : 1; drawEq(g, r, 0, 0, { size: 84, coefs: true }); g.restore()
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; chipCache.set(k, t)
  return t
}
/** 归类图上的圆片：序号，氧化还原反应是红边 */
const discCache = new Map<string, THREE.CanvasTexture>()
function discTex(i: number) {
  const k = String(i), hit = discCache.get(k); if (hit) return hit
  const S = 128, { c, g } = canvas(S), red = isRedox(CARDS[i]).redox
  g.clearRect(0, 0, S, S); g.fillStyle = red ? '#c0392b' : '#5d6166'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill()
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill()
  g.fillStyle = red ? '#c0392b' : '#3a3d42'; g.font = `700 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), 64, 68)
  const t = tex(c); discCache.set(k, t)
  return t
}
/** 归类图：一个“氧化还原反应”的大椭圆，置换在里面、复分解在外面，化合和分解骑在边界上 */
let mapT: THREE.CanvasTexture | null = null
function mapTex() {
  if (mapT) return mapT
  const { c, g } = canvas(MAP.pw, MAP.ph)
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, MAP.pw, MAP.ph)
  g.fillStyle = 'rgba(192,57,43,0.08)'; g.strokeStyle = '#c0392b'; g.lineWidth = 6
  g.beginPath(); g.ellipse(600, 330, 275, 250, 0, 0, 7); g.fill(); g.stroke()
  g.fillStyle = '#c0392b'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.fillText('氧化还原反应', 760, 560)
  const circ = (x: number, y: number, r: number, name: string, ly: number) => { g.strokeStyle = '#2a6f9e'; g.lineWidth = 4; g.setLineDash([]); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.fillStyle = '#2a6f9e'; g.font = `700 30px ${FONT}`; g.fillText(name, x, ly) }
  circ(330, 180, 115, '化合反应', 52); circ(330, 480, 115, '分解反应', 628); circ(640, 330, 110, '置换反应', 252); circ(1060, 330, 110, '复分解反应', 202)
  g.fillStyle = '#6a6d72'; g.font = `500 24px ${FONT}`; g.fillText('不属于四种基本类型', 585, 172)
  mapT = tex(c); mapT.wrapS = mapT.wrapT = THREE.ClampToEdgeWrapping
  return mapT
}

export default function Lesson1() {
  const [nail, setNail] = useState(false)
  const [cur, setCur] = useState(0)
  const [marked, setMarked] = useState(false)
  const [judged, setJudged] = useState<number[]>([])
  const [mapView, setMapView] = useState(false)
  const [only, setOnly] = useState<string | null>(null)
  const T = useTasks('gewu:redox:1', TASKS)
  const drop = useRun(5.2, () => { setNail(true); T.check(id => id === 'nail') })
  const fly = useRun(1.2, () => {
    const next = [...judged, cur]; setJudged(next); setMarked(false); setOnly(null)
    const rest = CARDS.map((_, i) => i).filter(i => !next.includes(i))
    if (rest.length) setCur(rest[0])
    T.check(id => id === 'all' && next.length === CARDS.length)
  })
  const resetAll = () => { drop.snap(0); fly.snap(0); setNail(false); setCur(0); setMarked(false); setJudged([]); setMapView(false); setOnly(null); T.reset() }
  const mark = () => { setMarked(true); if (cur === 0) T.check(id => id === 'mark') }
  const allDone = judged.length === CARDS.length
  const lookMap = () => { setMapView(true); T.check(id => id === 'map') }

  const task = T.current
  const n = cur + 1
  const { hint, next }: { hint: string; next: 'nail' | 'mark' | 'judge' | 'map' | null } = !task ? { hint: '看一个反应是不是氧化还原反应，就看有没有元素的化合价变了。', next: null }
    : drop.busy ? { hint: '把铁钉放进硫酸铜溶液，看铁钉表面和溶液的颜色…', next: null }
    : fly.busy ? { hint: '这张牌飞进归类图…', next: null }
    : !nail ? { hint: '把铁钉放进硫酸铜溶液', next: 'nail' }
    : allDone ? { hint: '九张都判定了。看归类图', next: 'map' }
    : !marked ? { hint: `标出第 ${n} 张牌的化合价`, next: 'mark' }
    : { hint: `第 ${n} 张：${verdict(cur)}。判定，放进归类图`, next: 'judge' }

  // 放铁钉：手拿着铁钉从台面上提起、移到杯口、竖着放下去；溶液慢慢由蓝变浅绿，铁钉上长出红色的铜
  const BK: V3 = [ST.l1 - 6.2, TOP, BZ + 1.75], NAIL0: V3 = [BK[0] + u(0.065), TOP + u(0.004), BK[2] + u(0.035)]
  const dt = drop.t, k = drop.busy ? seg(dt, 0, 1.8) : nail ? 1 : 0
  const nailAt: V3 = k < 1 ? liftPath([NAIL0[0], NAIL0[1] + u(0.004), NAIL0[2]], [BK[0] + u(0.004), TOP + u(0.012), BK[2]], TOP + u(0.14), k) : [BK[0] + u(0.004), TOP + u(0.012), BK[2]]
  const lying = drop.busy ? 1 - ease(seg(dt, 0.1, 0.7)) : nail ? 0 : 1
  const react = drop.busy ? seg(dt, 1.8, 5.2) : nail ? 1 : 0
  const look = { color: mixHex('#0838d6', '#6fb3a0', react * 0.7), opacity: 0.93 - react * 0.25, vivid: true }
  const hand = drop.busy && dt < 2.4

  // 判定后：读牌框里的牌缩小、飞进归类图
  const fk = ease(fly.k), from: V3 = [FX + FRAME.x, FY + FRAME.y, FZ + 0.03], to = slotAt(cur)
  const flyPos: V3 = fly.busy ? [lerp(from[0], to[0], fk), lerp(from[1], to[1], fk), FZ + 0.05 + Math.sin(fk * Math.PI) * 0.8] : from
  const flyS = fly.busy ? lerp(1, 0.06, fk) : 1
  const ch = changes(CARDS[cur])
  const elements = [...new Set(CARDS[cur].left.concat(CARDS[cur].right).flatMap(([, sp]) => Object.keys(SP[sp].atoms)))]
  const where: 'beaker' | 'wall' | 'map' = !nail ? 'beaker' : mapView ? 'map' : 'wall'
  const redoxN = countRedox(judged)

  const labels: Label[] = where === 'beaker' ? [
    { id: 'n1', at: [BK[0] - u(0.03), TOP + u(0.05), BK[2]] as V3, ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '硫酸铜溶液' },
    { id: 'n2', at: [NAIL0[0] + u(0.035), NAIL0[1], NAIL0[2]] as V3, ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '铁钉' },
    ...(react > 0.6 ? [{ id: 'cu', at: [BK[0] + u(0.03), TOP + u(0.035), BK[2]] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>铁钉表面</small>红色的铜</> }] : []),
  ] : [
    { id: 'cnt', at: [FX + FRAME.x + FRAME.w / 2, FY + FRAME.y - FRAME.h / 2 - 0.1, FZ] as V3, ax: 1, className: 'scene-tag key', children: <><small>已判定</small>{judged.length} / 9<small className="ml-2">氧化还原</small>{redoxN}</> },
    ...(mapView ? [
      { id: 'h4', at: [slotAt(3)[0], slotAt(3)[1] + 0.45, slotAt(3)[2]] as V3, ax: 0.3, className: 'scene-tag -translate-y-full', children: <><small>没有单质参加的化合反应</small>4</> },
      { id: 'h5', at: [slotAt(4)[0] + 0.45, slotAt(4)[1], slotAt(4)[2]] as V3, ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>有单质生成的分解反应</small>5</> },
    ] : []),
  ]

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="1" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['1'], VOICE)} actionsLabel="反应牌"
      stage={<Place at={where === 'beaker' ? 'l1a' : where === 'map' ? 'l1z' : 'l1'} labels={labels}>
        {/* 烧杯、铁钉、手 */}
        <group position={BK}><Beaker vol={100} level={0.045} look={look} /></group>
        <group position={[BK[0] - u(0.07), TOP, BK[2] - u(0.04)]} rotation-y={0.5}><NarrowBottle label="硫酸铜溶液" band="#2f6fb3" look={{ color: '#0838d6', opacity: 0.93 }} /></group>
        <group position={nailAt} rotation-z={lying * Math.PI / 2} rotation-y={lying * 0.4}><group rotation-x={nail || dt > 1.8 ? 0.22 : 0}><Nail copper={react * 0.85} /></group></group>
        {hand && <group position={[nailAt[0], nailAt[1] + u(0.055), nailAt[2]]} rotation={[0.15, 0.3, 0]}><Glove s={u(0.0048)} /></group>}
        {/* 左边一列反应牌：点一张换成当前牌 */}
        {CARDS.map((_, i) => {
          const st = judged.includes(i) ? 'done' : i === cur && nail ? 'cur' : 'idle'
          return <mesh key={i} position={listAt(i)} onClick={e => { e.stopPropagation(); if (!judged.includes(i) && nail && !fly.busy) { setCur(i); setMarked(false); setOnly(null) } }}>
            <planeGeometry args={[LIST.w, LIST.h]} /><meshStandardMaterial map={listTex(i, st)} roughness={0.7} />
          </mesh>
        })}
        {/* 归类图和已经判定的牌 */}
        <mesh position={[FX + MAP.x, FY + MAP.y, FZ]}><planeGeometry args={[MAP.w, MAP.h]} /><meshStandardMaterial map={mapTex()} roughness={0.7} /></mesh>
        {judged.map(i => <mesh key={i} position={slotAt(i)}><circleGeometry args={[0.27, 32]} /><meshStandardMaterial map={discTex(i)} transparent roughness={0.6} /></mesh>)}
        {mapView && [3, 4].map(i => <mesh key={i} position={[slotAt(i)[0], slotAt(i)[1], FZ + 0.03]}><ringGeometry args={[0.32, 0.4, 40]} /><meshBasicMaterial color="#f2b600" toneMapped={false} /></mesh>)}
        {/* 读牌框：铝框里一张大牌 */}
        <mesh position={[FX + FRAME.x, FY + FRAME.y, FZ - 0.02]}><boxGeometry args={[FRAME.w + 0.24, FRAME.h + 0.24, 0.06]} /><meshStandardMaterial color="#9ca3a8" metalness={0.8} roughness={0.35} /></mesh>
        {!allDone && <mesh position={flyPos} scale={flyS}><planeGeometry args={[FRAME.w, FRAME.h]} /><meshStandardMaterial map={cardTex(cur, marked, fly.busy, only)} roughness={0.6} /></mesh>}
        {allDone && <mesh position={[FX + FRAME.x, FY + FRAME.y, FZ + 0.03]}><planeGeometry args={[FRAME.w, FRAME.h]} /><meshStandardMaterial map={doneTex()} roughness={0.6} /></mesh>}
      </Place>}
      lesson={<LessonBlock no="1" title="化合价变了没有" concept="化合价有升有降，就是氧化还原反应" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>物质所含元素化合价升高的反应是氧化反应，化合价降低的反应是还原反应。一个反应里有元素的化合价升降，这个反应就是氧化还原反应。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>标化合价：单质为 0；化合物里正负化合价的代数和为 0，H 一般为 +1、O 一般为 −2（过氧化氢里的 O 为 −1）</li>
            <li>置换反应一定是氧化还原反应，复分解反应一定不是</li>
            <li>化合反应、分解反应：有单质参加的化合反应、有单质生成的分解反应是氧化还原反应</li>
            <li>一氧化碳还原氧化铁不属于四种基本反应类型，却是氧化还原反应</li>
          </ul>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">看一个反应是不是氧化还原反应，就看有没有元素的化合价变了</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">九张牌里 {countRedox(CARDS.map((_, i) => i))} 张是氧化还原反应。置换反应全是，复分解反应全不是；化合、分解反应有的是、有的不是。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          {!nail ? <>
            <div className="text-[13px] text-white/60">烧杯里</div>
            <p className="mt-1 text-[16px] leading-relaxed">100 mL 烧杯，盛着蓝色的硫酸铜溶液。{react > 0.6 ? '铁钉表面出现红色固体，溶液的蓝色变浅、带一点绿。' : '把铁钉放进去看看。'}</p>
          </> : <>
            <div className="flex items-baseline justify-between text-[13px] text-white/60"><span>{allDone ? '九张都判定了' : `当前牌 · 第 ${n} 张`}</span><span className="tabular-nums">已判定 {judged.length} / 9</span></div>
            {!allDone && <>
              <div className="mt-2 flex flex-col gap-1.5">
                {marked ? (ch.length ? ch.map(x => <div key={x.el} className="flex items-center justify-between rounded-lg bg-white/8 px-3 py-2 text-[15px]">
                  <span className="font-semibold">{x.el}</span>
                  <span className="tabular-nums">{x.from.map(fmtOx).join('、')} → {x.to.filter(v => !x.from.includes(v) || x.to.length === 1).map(fmtOx).join('、')}</span>
                  <span className={x.up && x.down ? 'text-[#d79be8]' : x.up ? 'text-[#ff8a7a]' : 'text-[#8fb4ff]'}>{x.up && x.down ? '有升有降' : x.up ? `升 ${x.perUp} 价` : `降 ${x.perDown} 价`}</span>
                </div>) : <div className="rounded-lg bg-white/8 px-3 py-2 text-[15px] text-white/80">每种元素的化合价都没有变</div>) : <div className="rounded-lg bg-white/8 px-3 py-2 text-[15px] text-white/60">还没标化合价</div>}
              </div>
              {marked && <div className="mt-3">
                <div className="text-[12.5px] text-white/55">只看一种元素</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[null, ...elements].map(e => <button key={e ?? 'all'} onClick={() => setOnly(e)} className={`h-9 min-w-11 rounded-lg px-2.5 text-[14px] ${only === e ? 'bg-white text-[#10151a] font-semibold' : 'bg-white/10 hover:bg-white/18'}`}>{e ?? '全部'}</button>)}
                </div>
              </div>}
            </>}
            <div className="mt-4 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/8 py-2"><div className="text-[12.5px] text-white/55">氧化还原反应</div><div className="text-[26px] font-bold tabular-nums">{redoxN}</div></div>
              <div className="rounded-xl bg-white/8 py-2"><div className="text-[12.5px] text-white/55">不是</div><div className="text-[26px] font-bold tabular-nums">{judged.length - redoxN}</div></div>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/55">化合价升高标红，降低标蓝。点牌墙左边的小牌，可以换一张先做。</p>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'nail'} pulse={next === 'nail'} onClick={() => drop.run()} disabled={drop.busy || nail}>放入铁钉</LabButton>
        <LabButton primary={next === 'mark'} pulse={next === 'mark'} onClick={mark} disabled={!nail || marked || allDone || fly.busy}>标出化合价</LabButton>
        <LabButton primary={next === 'judge' || next === 'map'} pulse={next === 'judge' || next === 'map'} onClick={() => allDone ? lookMap() : fly.run()} disabled={allDone ? mapView : !marked || fly.busy}>{allDone ? '看归类图' : '判定，下一张'}</LabButton>
      </>}
      extras={null}
    />
  )
}

/** 九张都判定完：读牌框里写一句总结 */
let doneT: THREE.CanvasTexture | null = null
function doneTex() {
  if (doneT) return doneT
  const W = 1400, H = 500, { c, g } = canvas(W, H)
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#2a2b2d'; g.font = `700 60px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(`九张牌里，${countRedox(CARDS.map((_, i) => i))} 张是氧化还原反应`, W / 2, 200)
  g.font = `500 40px ${FONT}`; g.fillStyle = '#5a5d62'; g.fillText('红边的圆片是氧化还原反应', W / 2, 310)
  doneT = tex(c); doneT.wrapS = doneT.wrapT = THREE.ClampToEdgeWrapping
  return doneT
}
