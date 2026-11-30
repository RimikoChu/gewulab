// 氧化还原反应 · 拓展课 消毒剂里的氧化还原：化验室东头的保洁间和小仓库，三个小专题。
// 一、两种清洁剂不能混：拖把池的台板上，玻璃罩下一只表面皿，各滴几滴 84 消毒液和洁厕灵，罩里挂的湿润淀粉碘化钾试纸变蓝。
// 二、哪种消毒剂更“能干”：货架上三种消毒剂，各算每克能得多少电子，折成氯气的倍数。
// 三、维生素 C 和铁：往加了硫氰化钾、显红色的氯化铁溶液里放一片维生素 C，红色褪去。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, disc, useTasks, type Label } from '@/lab-kit'
import { BellJar, Dropper, Glove, TestTube, WatchGlass } from './gear'
import { Puffs } from './fx'
import { LESSONS, goLesson } from './lessons'
import { bottleLabel, canvas, richCenter, sansF, serifF, tex } from './mats'
import { ease, liftPath, mixHex, seg, useRun, SOL } from './parts'
import { DISINFECT, availableChlorine, electrons, fix, type Disinfect, MIX } from './physics'
import { HALL, MOP, RACK, VITC, Place } from './world'
import { TOP, u, type V3 } from './units'

type Part = 'mix' | 'acl' | 'vc'
const PARTS: { value: Part; label: string }[] = [{ value: 'mix', label: '清洁剂不能混' }, { value: 'acl', label: '有效氯' }, { value: 'vc', label: '维生素 C' }]
const KEYS: Disinfect[] = ['cl2', 'clo2', 'naclo']
const AC = Object.fromEntries(KEYS.map(k => [k, availableChlorine(DISINFECT[k].M, DISINFECT[k].e)])) as Record<Disinfect, ReturnType<typeof availableChlorine>>
const TASKS: Task[] = [
  { id: 'mix', text: '在玻璃罩里把 84 消毒液和洁厕灵各滴几滴，看试纸', note: '试纸变蓝：生成了氯气。+1 价和 −1 价的氯一起变成了 0 价' },
  { id: 'acl', text: '氯气、二氧化氯、次氯酸钠，各算每克能得多少电子', note: `二氧化氯每克得电子最多，是氯气的 ${AC.clo2.ratio.toFixed(2)} 倍` },
  { id: 'vc', text: '往显红色的溶液里放一片维生素 C', note: '红色褪去：维生素 C 把 Fe³⁺ 变回了 Fe²⁺，它有还原性' },
]
const RIM = u(0.45), TRAY = { x: MOP.x, y: RIM + u(0.012), z: HALL.z0 + 1.15 }
const WG: V3 = [TRAY.x, TRAY.y, TRAY.z + u(0.01)]
const B84: V3 = [TRAY.x - u(0.2), TRAY.y, TRAY.z], BCL: V3 = [TRAY.x + u(0.2), TRAY.y, TRAY.z]
const TUBE: V3 = [VITC.x, TOP + u(0.03), VITC.z]

/** 一瓶家用清洁剂：塑料瓶身、斜口的盖子、一张标签 */
function CleanerBottle({ label, cap, sub }: { label: string; cap: string; sub: string }) {
  const g = useMemo(() => {
    const body = new THREE.LatheGeometry([[0, 0], [u(0.034), 0], [u(0.038), u(0.01)], [u(0.038), u(0.15)], [u(0.022), u(0.19)], [u(0.016), u(0.2)], [u(0.016), u(0.215)], [0, u(0.215)]].map(([a, b]) => new THREE.Vector2(a, b)), 40)
    return { body }
  }, [])
  return <group>
    <mesh geometry={g.body} castShadow><meshPhysicalMaterial color="#f2f3f0" roughness={0.38} clearcoat={0.5} /></mesh>
    <mesh position-y={u(0.23)} castShadow><cylinderGeometry args={[u(0.018), u(0.02), u(0.03), 24]} /><meshStandardMaterial color={cap} roughness={0.45} /></mesh>
    <mesh position={[0, u(0.09), 0]} rotation-y={0.1}><cylinderGeometry args={[u(0.0385), u(0.0385), u(0.08), 40, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel(label, cap, sub)} roughness={0.6} side={THREE.DoubleSide} /></mesh>
  </group>
}
/** 货架上挂的一张牌：消毒剂的名称和化学式 */
const cardCache = new Map<string, THREE.CanvasTexture>()
function shelfCard(k: Disinfect, hot: boolean) {
  const key = k + hot, hit = cardCache.get(key); if (hit) return hit
  const W = 384, H = 256, { c, g } = canvas(W, H), d = DISINFECT[k]
  g.fillStyle = hot ? '#fff3c4' : '#fbfaf6'; g.fillRect(0, 0, W, H); g.fillStyle = '#2a6f9e'; g.fillRect(0, 0, W, 14)
  g.fillStyle = '#1e2a33'; g.font = sansF(52); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.name, W / 2, 86)
  g.textBaseline = 'alphabetic'; richCenter(g, d.f, W / 2, 200, 72, serifF, '#3a3d42')
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; cardCache.set(key, t)
  return t
}

export default function LessonX() {
  const [part, setPart] = useState<Part>('mix')
  const [mixed, setMixed] = useState(false)
  const [calc, setCalc] = useState<Disinfect[]>([])
  const [vc, setVc] = useState(false)
  const T = useTasks('gewu:redox:x', TASKS)
  const mix = useRun(6, () => { setMixed(true); T.check(id => id === 'mix') })
  const drop = useRun(5, () => { setVc(true); T.check(id => id === 'vc') })
  const compute = () => { const n = KEYS.find(k => !calc.includes(k)); if (!n) return; const c = [...calc, n]; setCalc(c); T.check(id => id === 'acl' && c.length === KEYS.length) }
  const resetAll = () => { mix.snap(0); drop.snap(0); setPart('mix'); setMixed(false); setCalc([]); setVc(false); T.reset() }
  const busy = mix.busy || drop.busy

  const task = T.current
  const want: Part | null = task ? (task.id as Part) : null
  const nextCalc = KEYS.find(k => !calc.includes(k))
  const { hint, next }: { hint: string; next: 'mix' | 'calc' | 'vc' | 'part' | null } = !task ? { hint: '同一种元素不同价态之间也能发生氧化还原反应；消毒靠的是得电子的本事；维生素 C 有还原性。', next: null }
    : busy ? { hint: mix.busy ? '各滴几滴，盖上玻璃罩…' : '把一片维生素 C 放进试管…', next: null }
    : want && part !== want ? { hint: want === 'acl' ? '换到消毒剂仓库' : want === 'vc' ? '换到化验台，看维生素 C 和铁' : '回到拖把池', next: 'part' }
    : task.id === 'mix' ? { hint: '在玻璃罩里把两种清洁剂各滴几滴，看试纸', next: 'mix' }
    : task.id === 'acl' ? { hint: `算${DISINFECT[nextCalc!].name}：每克能得多少电子`, next: 'calc' }
    : { hint: '往红色的溶液里放一片维生素 C', next: 'vc' }

  // 一：罩子提起来，两支滴管各滴几滴，罩子放回去；罩里生成黄绿色的气体，试纸变蓝
  const mt = mix.t, lift = mix.busy ? ease(seg(mt, 0, 0.7)) - ease(seg(mt, 2.9, 3.5)) : 0
  const gasK = mixed ? 1 : mix.busy ? seg(mt, 3.2, 5.6) : 0
  const dropAt = (src: V3, a: number): V3 => liftPath([src[0], src[1] + u(0.25), src[2]], [WG[0] + (src[0] < WG[0] ? -u(0.01) : u(0.01)), WG[1] + u(0.07), WG[2]], WG[1] + u(0.12), ease(seg(mt, a, a + 0.6)) - ease(seg(mt, a + 0.9, a + 1.3)))
  const handA = mix.busy && mt > 0.6 && mt < 2.0, handB = mix.busy && mt > 1.5 && mt < 3.0
  // 三：维生素 C 片落进试管，红色慢慢褪
  const dt2 = drop.t, vk = vc ? 1 : drop.busy ? seg(dt2, 1.4, 4.8) : 0
  const tabletY = drop.busy ? (dt2 < 1.0 ? liftPath([TUBE[0] + u(0.06), TOP + u(0.004), TUBE[2] + u(0.02)], [TUBE[0], TUBE[1] + u(0.18), TUBE[2]], TUBE[1] + u(0.2), dt2) : [TUBE[0], Math.max(TUBE[1] + u(0.01), TUBE[1] + u(0.18) - (dt2 - 1.0) * u(0.4)), TUBE[2]] as V3) : null

  const at = part === 'mix' ? 'x1' : part === 'acl' ? 'x2' : 'x3'
  const labels: Label[] = part === 'mix' ? [
    { id: 'w', at: [WG[0], WG[1] + u(0.2), WG[2]], ax: 0.5, className: 'scene-tag -translate-y-full', children: '在家里不要这样做' },
    { id: 'n1', at: [B84[0], B84[1] + u(0.27), B84[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '84 消毒液' },
    { id: 'n2', at: [BCL[0], BCL[1] + u(0.27), BCL[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '洁厕灵' },
    ...(gasK > 0.6 ? [{ id: 'p', at: [WG[0] + u(0.04), WG[1] + u(0.06), WG[2] + u(0.03)] as V3, ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>淀粉碘化钾试纸</small>变蓝</> }] : []),
  ] : part === 'acl' ? KEYS.map((k, i) => ({ id: k, at: [RACK.x + u(-0.4 + i * 0.4), u(0.73), RACK.z + u(0.24)] as V3, ax: 0.5, className: `scene-tag -translate-y-full ${calc.includes(k) ? 'key' : ''}`, children: calc.includes(k) ? <><small>每克得电子</small>{AC[k].perGram.toFixed(4)} mol</> : DISINFECT[k].name }))
    : [{ id: 'n3', at: [TUBE[0] - u(0.03), TUBE[1] + u(0.04), TUBE[2]], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '氯化铁溶液 + 硫氰化钾溶液' }]

  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel="拓展"
      stage={<Place at={at} labels={labels}>
        {/* 拖把池上的不锈钢台板、两瓶清洁剂、表面皿、玻璃罩和试纸 */}
        <RoundedBox args={[u(0.68), u(0.012), u(0.22)]} radius={u(0.003)} position={[TRAY.x, RIM + u(0.006), TRAY.z]} castShadow receiveShadow><Metal kind="stainless" grain="brushed" /></RoundedBox>
        <group position={B84}><CleanerBottle label="84 消毒液" cap="#2a6f9e" sub="主要成分 次氯酸钠" /></group>
        <group position={BCL}><CleanerBottle label="洁厕灵" cap="#c2402c" sub="主要成分 盐酸" /></group>
        <group position={WG}><WatchGlass r={0.04}>{(mixed || mt > 1.3) && <mesh position-y={u(0.004)} rotation-x={-Math.PI / 2} renderOrder={6}><circleGeometry args={[u(0.02), 24]} /><meshStandardMaterial color={mixHex('#f2f0e4', '#e2e6a8', gasK)} transparent opacity={0.6} depthWrite={false} /></mesh>}</WatchGlass></group>
        <group position={[WG[0], WG[1] + lift * u(0.14), WG[2]]}>
          <BellJar r={0.07} h={0.11} />
          {/* 试纸：用一点胶带贴在罩子内壁上 */}
          <mesh position={[u(0.035), u(0.06), u(0.02)]} rotation-y={-0.6}><planeGeometry args={[u(0.012), u(0.05)]} /><meshStandardMaterial color={mixHex('#f4f1e6', '#28307a', gasK)} roughness={0.8} side={THREE.DoubleSide} /></mesh>
        </group>
        <Puffs at={[WG[0], WG[1] + u(0.01), WG[2]]} on={mix.busy && mt > 3.4} opt={{ rate: 6, life: 2.4, size: [0.08, 0.3], speed: 0.06, dir: [0, 1, 0], spread: 0.8, color: SOL.chlorine, opacity: 0.35, jitter: 0.1 }} />
        {(mixed || gasK > 0) && <mesh position={[WG[0], WG[1] + u(0.045), WG[2]]} renderOrder={4}><sphereGeometry args={[u(0.06), 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color={SOL.chlorine} transparent opacity={0.16 * gasK} depthWrite={false} /></mesh>}
        {handA && <group position={dropAt(B84, 0.6)}><Dropper fill={0.4} look={{ color: '#f2f3e8', opacity: 0.4, vivid: false }} /><group position={[0, u(0.1), 0]} rotation={[0.25, 0.3, 0.1]}><Glove s={u(0.0048)} /></group></group>}
        {handB && <group position={dropAt(BCL, 1.6)}><Dropper fill={0.4} look={{ color: '#e9eef0', opacity: 0.4, vivid: false }} /><group position={[0, u(0.1), 0]} rotation={[0.25, -0.3, -0.1]}><Glove s={u(0.0048)} /></group></group>}
        {/* 货架上挂着三张牌 */}
        {KEYS.map((k, i) => <mesh key={k} position={[RACK.x + u(-0.4 + i * 0.4), u(0.62), RACK.z + u(0.235)]} rotation-x={-0.08}><planeGeometry args={[u(0.3), u(0.2)]} /><meshStandardMaterial map={shelfCard(k, nextCalc === k && part === 'acl')} roughness={0.6} /></mesh>)}
        {/* 维生素 C：试管里红色的溶液，旁边一只小瓶和一片药 */}
        <TubeHolder at={[TUBE[0], TOP, TUBE[2]]} />
        <group position={TUBE}><TestTube fill={0.32} look={{ color: mixHex(SOL.scn, '#e6d9a6', vk), opacity: 0.7 - vk * 0.35 }}>{(vc || (drop.busy && dt2 > 2.4)) && <mesh position-y={u(0.006)} rotation-x={0.3}><cylinderGeometry args={[u(0.006), u(0.006), u(0.003), 20]} /><meshStandardMaterial color="#f3eccf" roughness={0.7} /></mesh>}</TestTube></group>
        {tabletY && dt2 < 2.4 && <mesh position={tabletY}><cylinderGeometry args={[u(0.006), u(0.006), u(0.003), 20]} /><meshStandardMaterial color="#f3eccf" roughness={0.7} /></mesh>}
        {!vc && !drop.busy && <mesh position={[TUBE[0] + u(0.06), TOP + u(0.0016), TUBE[2] + u(0.02)]}><cylinderGeometry args={[u(0.006), u(0.006), u(0.003), 20]} /><meshStandardMaterial color="#f3eccf" roughness={0.7} /></mesh>}
        <group position={[TUBE[0] + u(0.1), TOP, TUBE[2] - u(0.03)]}><VitBottle /></group>
        {drop.busy && dt2 < 1.1 && tabletY && <group position={[tabletY[0], tabletY[1] + u(0.02), tabletY[2]]} rotation={[0.25, 0.4, 0.1]}><Glove s={u(0.0044)} /></group>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="消毒剂里的氧化还原" concept="消毒靠得电子，维生素 C 能还原" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>84 消毒液的主要成分是次氯酸钠，洁厕灵的主要成分是盐酸。两者混在一起：NaClO + 2HCl = NaCl + Cl₂↑ + H₂O，+1 价和 −1 价的氯都变成 0 价，放出有毒的氯气。每生成 1 mol Cl₂ 转移 {electrons(MIX).n} mol 电子。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>每克消毒剂能得到多少电子，就是它的“消毒本事”。按得电子的能力折算成氯气，叫有效氯</li>
            <li>氯气：2 ÷ 71 = 0.0282 mol/g；二氧化氯（还原成 Cl⁻）：5 ÷ 67.5 = 0.0741 mol/g；次氯酸钠：2 ÷ 74.5 = 0.0268 mol/g</li>
            <li>维生素 C 有还原性，能把 Fe³⁺ 还原成 Fe²⁺，所以硫氰化铁的红色褪去</li>
          </ul>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">消毒剂靠得电子消毒，维生素 C 靠失电子“还原”</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">84 消毒液和洁厕灵混用会放出氯气；按得电子的能力折算，二氧化氯是氯气的 {AC.clo2.ratio.toFixed(2)} 倍。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          {part === 'mix' && <>
            <div className="text-[13px] text-white/60">NaClO + 2HCl = NaCl + Cl₂↑ + H₂O</div>
            <svg viewBox="0 0 286 150" className="mt-3 w-full">
              {[1, 0, -1].map((v, i) => <g key={v}><line x1={60} x2={270} y1={20 + i * 55} y2={20 + i * 55} stroke="rgb(255 255 255 / 0.14)" /><text x={46} y={25 + i * 55} textAnchor="end" fontSize="14" fill="rgb(255 255 255 / 0.7)">{v > 0 ? '+1' : v < 0 ? '−1' : '0'}</text></g>)}
              <circle cx={110} cy={20 + 55 * gasK} r={13} fill="#d98a2a" /><text x={110} y={25 + 55 * gasK} textAnchor="middle" fontSize="12" fill="#fff" fontWeight="700">Cl</text>
              <circle cx={210} cy={130 - 55 * gasK} r={13} fill="#5aa0d8" /><text x={210} y={135 - 55 * gasK} textAnchor="middle" fontSize="12" fill="#fff" fontWeight="700">Cl</text>
              <text x={110} y={148} textAnchor="middle" fontSize="12" fill="rgb(255 255 255 / 0.6)">NaClO 里的</text><text x={210} y={10} textAnchor="middle" fontSize="12" fill="rgb(255 255 255 / 0.6)">HCl 里的</text>
            </svg>
            <p className="mt-2 text-[14px] leading-relaxed text-white/80">{mixed ? '两种价态的氯向中间靠拢，都变成 0 价的氯气。试纸变蓝，说明有氯气生成。' : '看化合价轴上两个氯的记号会怎么走。'}</p>
            <p className="mt-2 rounded-lg bg-[#ff6b6b]/20 px-3 py-2 text-[14px] font-semibold text-white">在家里不要这样做：两种清洁剂不能混用</p>
          </>}
          {part === 'acl' && <>
            <div className="text-[13px] text-white/60">按得电子的能力折算成氯气</div>
            <div className="mt-2 flex flex-col gap-1.5">
              {KEYS.map(k => <div key={k} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 rounded-lg bg-white/8 px-3 py-2 text-[14.5px]">
                <span>{DISINFECT[k].name}</span>
                <span className="tabular-nums">{calc.includes(k) ? `${AC[k].perGram.toFixed(4)} mol/g` : '—'}</span>
                <span className="w-14 text-right font-semibold tabular-nums">{calc.includes(k) ? `${AC[k].ratio.toFixed(2)} 倍` : ''}</span>
              </div>)}
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/60">每克得电子 = 每摩尔得电子数 ÷ 摩尔质量；氯气 {fix(DISINFECT.cl2.M, 0)} g/mol 得 2 mol，二氧化氯 {DISINFECT.clo2.M} g/mol 得 5 mol，次氯酸钠 {DISINFECT.naclo.M} g/mol 得 2 mol。</p>
          </>}
          {part === 'vc' && <>
            <div className="text-[13px] text-white/60">氯化铁溶液里滴了硫氰化钾溶液</div>
            <p className="mt-1 text-[16px] leading-relaxed">{vc ? '红色褪去了：Fe³⁺ 变成了 Fe²⁺。维生素 C 失去电子，是还原剂。' : '溶液是红色的。放一片维生素 C 进去看看。'}</p>
          </>}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'mix'} pulse={next === 'mix'} onClick={() => mix.run()} disabled={busy || part !== 'mix' || mixed}>混合</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={compute} disabled={busy || part !== 'acl' || !nextCalc}>算这一种</LabButton>
        <LabButton primary={next === 'vc'} pulse={next === 'vc'} onClick={() => drop.run()} disabled={busy || part !== 'vc' || vc}>放入维生素 C</LabButton>
      </>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 'part'} want={want} value={part} disabled={busy} onChange={v => setPart(v as Part)} options={PARTS} />
        </Control>
      }
    />
  )
}

/** 一只小试管夹座：黑色圆底座、一根立杆、一只环 */
function TubeHolder({ at }: { at: V3 }) {
  const g = useMemo(() => disc(u(0.035), u(0.012), { chamfer: u(0.003) }), [])
  return <group position={at}>
    <mesh geometry={g} castShadow><meshPhysicalMaterial color="#1d2124" roughness={0.35} clearcoat={0.6} /></mesh>
    <mesh position={[0, u(0.06), -u(0.016)]}><cylinderGeometry args={[u(0.0035), u(0.0035), u(0.12), 10]} /><Metal kind="stainless" /></mesh>
    <mesh position={[0, u(0.1), -u(0.008)]} rotation-x={Math.PI / 2}><torusGeometry args={[u(0.011), u(0.0015), 8, 24]} /><Metal kind="stainless" /></mesh>
  </group>
}
/** 一小瓶维生素 C 片：棕色塑料瓶、白盖 */
function VitBottle() {
  return <group>
    <mesh position-y={u(0.03)} castShadow><cylinderGeometry args={[u(0.02), u(0.02), u(0.06), 28]} /><meshPhysicalMaterial color="#7a4a1c" roughness={0.3} clearcoat={0.6} /></mesh>
    <mesh position-y={u(0.066)}><cylinderGeometry args={[u(0.016), u(0.016), u(0.014), 24]} /><meshStandardMaterial color="#f2f2ee" roughness={0.5} /></mesh>
    <mesh position-y={u(0.03)} rotation-y={0.2}><cylinderGeometry args={[u(0.0205), u(0.0205), u(0.03), 28, 1, true, -0.9, 1.8]} /><meshStandardMaterial map={bottleLabel('维生素 C', '#e07b2a')} roughness={0.6} side={THREE.DoubleSide} /></mesh>
  </group>
}
