// 海水里的化学 · 第 5 课 氯水和漂白液。化验楼的漂白台（左手边是朝阳的窗）：两只串联的广口瓶各挂一张红纸条（一干一湿），通干燥的氯气；
// 往新制氯水里滴石蕊溶液、滴硝酸银溶液；把一瓶氯水放到窗台上晒，面板画三条曲线；最后飞到漂白液工段的碱液吸收塔，把氯气通进氢氧化钠溶液。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useMemo, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { shell, useTasks, type Label } from '@/lab-kit'
import { Beaker, DropBottle, Dropper, GasFill, Glass, GlassTube, GripV, Rack, Reagent, Stopper, TestTube, TinyBubbles, TubeGas, TubeLiquid } from './gear'
import { BLEACH, BZ, ST, TOP, WIN } from './layout'
import { LESSONS, goLesson } from './lessons'
import { along, seg, useRun, type V3 } from './parts'
import { bleach, f2, fix, sig3 } from './physics'
import { Ask, Row, Trend } from './ui'
import { Place } from './world'

const X = ST.bleach, Y = TOP, Z = BZ + 0.06
const CL = '#c3d23c'
type Exp = 'paper' | 'water' | 'sun'
const EXP: Record<Exp, string> = { paper: '红纸条', water: '氯水', sun: '晒氯水' }
const BL = bleach(0.1)
const TASKS: Task[] = [
  { id: 'paper', text: '通氯气：干、湿两张红纸条，哪张褪色', note: '干燥的不褪色，湿润的褪色：漂白的不是氯气，是它和水生成的次氯酸' },
  { id: 'water', text: '往氯水里滴石蕊溶液、硝酸银溶液', note: '石蕊先变红后褪色：有 H⁺ 和 HClO；白色沉淀：有 Cl⁻' },
  { id: 'sun', text: '把氯水放到窗边晒：看气泡，读三条曲线', note: '2HClO =(光照) 2HCl + O₂↑：氧气增多，Cl⁻ 增多，pH 变小' },
  { id: 'tower', text: '把 0.100 mol 氯气通进氢氧化钠溶液', note: '生成次氯酸钠 7.45 g：Cl₂ + 2NaOH = NaCl + NaClO + H₂O' },
  { id: 'ask', text: '回答：久置的氯水还能不能漂白', note: '不能：次氯酸见光分解完了，剩下的是稀盐酸' },
]
const PARTS = [
  { k: 'Cl₂', why: '氯水是浅黄绿色的' }, { k: 'H₂O', why: '溶剂' }, { k: 'HClO', why: '石蕊变红以后又褪色；湿纸条褪色' },
  { k: 'H⁺', why: '石蕊变红' }, { k: 'Cl⁻', why: '滴硝酸银溶液有白色沉淀，加稀硝酸不溶' }, { k: 'ClO⁻', why: '次氯酸电离出来的，很少' },
]
// 器材的位置
const J1: V3 = [X - 0.2, Y, Z], J2: V3 = [X + 0.0, Y, Z], NB: V3 = [X + 0.18, Y, Z + 0.02]
const RACK: V3 = [X + 0.02, Y, Z + 0.02], CW: V3 = [X - 0.18, Y, Z - 0.06], LIT: V3 = [X + 0.2, Y, Z - 0.1], AG: V3 = [X + 0.3, Y, Z - 0.1]
const SUN0: V3 = [X - 0.3, Y, Z + 0.02], SILL: V3 = [WIN.x + 0.25, WIN.y0 - 0.02, -9 + 0.12]

/** 广口瓶：里面挂一张红纸条（湿的颜色深一点），塞子上一长一短两根导管。bleach 0–1 纸条褪成白色的程度，gas 0–1 瓶里的氯气 */
function StripJar({ wet, bleach: b, gas }: { wet: boolean; bleach: number; gas: number }) {
  const g = useMemo(() => shell([[0, 0], [0.034, 0], [0.038, 0.004], [0.038, 0.1], [0.028, 0.114], [0.026, 0.116], [0.026, 0.126]], 0.0024, { segs: 44 }), [])
  const red = new THREE.Color(wet ? '#b8202c' : '#d23440').lerp(new THREE.Color('#f2efe6'), b)
  return <group>
    <group position-y={0.003}><GasFill r={0.034} h={0.11 * gas} color={CL} opacity={0.4} /></group>
    <mesh position={[0.006, 0.07, 0]} rotation-y={0.3}><planeGeometry args={[0.014, 0.075]} /><meshStandardMaterial color={red} roughness={wet ? 0.45 : 0.9} side={THREE.DoubleSide} /></mesh>
    <mesh position={[0.006, 0.11, 0]}><cylinderGeometry args={[0.0008, 0.0008, 0.012, 6]} /><meshStandardMaterial color="#d9d4c4" /></mesh>
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.17} /></mesh>
    <group position-y={0.122}><Stopper r0={0.024} r1={0.028} h={0.02} /></group>
  </group>
}
/** 窗台上一只透明的细口瓶，插着一支传感器（示意）；color 氯水的颜色，fizz 冒泡的程度 */
function SunBottle({ color, fizz }: { color: string; fizz: number }) {
  const g = useMemo(() => shell([[0, 0], [0.034, 0], [0.038, 0.004], [0.038, 0.1], [0.016, 0.122], [0.016, 0.14], [0.018, 0.142]], 0.0022, { segs: 44 }), [])
  return <group>
    <mesh position-y={0.055} renderOrder={5}><cylinderGeometry args={[0.035, 0.035, 0.1, 36]} /><meshStandardMaterial color={color} transparent opacity={0.5} roughness={0.1} depthWrite={false} /></mesh>
    <TinyBubbles at={[0, 0.01, 0]} h={0.09} on={fizz} spread={0.02} n={22} size={0.0012} />
    <mesh geometry={g} renderOrder={8}><Glass opacity={0.16} /></mesh>
    <mesh position-y={0.12}><cylinderGeometry args={[0.005, 0.005, 0.2, 12]} /><meshStandardMaterial color="#1d2024" roughness={0.4} /></mesh>
    <mesh position-y={0.235}><cylinderGeometry args={[0.012, 0.012, 0.04, 16]} /><meshStandardMaterial color="#2a5f9e" roughness={0.4} /></mesh>
  </group>
}

export default function Lesson5() {
  const [exp, setExp] = useState<Exp>('paper')
  const [st, setSt] = useState<Record<Exp, { run: boolean; rec: boolean }>>({ paper: { run: false, rec: false }, water: { run: false, rec: false }, sun: { run: false, rec: false } })
  const [tower, setTower] = useState(false)
  const [part, setPart] = useState<string | null>(null)
  const T = useTasks('gewu:seawater:5', TASKS)
  const set = (e: Exp, k: 'run' | 'rec') => setSt(s => ({ ...s, [e]: { ...s[e], [k]: true } }))
  const runP = useRun(6.0, () => set('paper', 'run'))
  const runW = useRun(7.0, () => set('water', 'run'))
  const runS = useRun(7.0, () => set('sun', 'run'))
  const runT = useRun(7.5, () => { setTower(true); T.check(id => id === 'tower') })
  const busy = runP.busy || runW.busy || runS.busy || runT.busy
  const resetAll = () => { for (const r of [runP, runW, runS, runT]) r.snap(0); setExp('paper'); setSt({ paper: { run: false, rec: false }, water: { run: false, rec: false }, sun: { run: false, rec: false } }); setTower(false); setPart(null); T.reset() }
  const record = () => { set(exp, 'rec'); T.check(id => id === exp) }
  const s = st[exp], task = T.current
  const wantExp: Exp = task?.id === 'paper' || task?.id === 'water' || task?.id === 'sun' ? task.id : exp
  const atTower = runT.busy || (tower && (task?.id === 'ask' || !task))

  const { hint, next }: { hint: string; next: 'run' | 'rec' | 'tower' | 'exp' | 'ask' | null } = (() => {
    if (!task) return { hint: '漂白、杀菌靠的是次氯酸；通进碱里变成次氯酸盐才好存放。', next: null }
    if (runP.busy) return { hint: '干燥的氯气先后经过两张红纸条…', next: null }
    if (runW.busy) return { hint: '往两支试管里各滴几滴氯水…', next: null }
    if (runS.busy) return { hint: '阳光照着这瓶氯水…', next: null }
    if (runT.busy) return { hint: '氯气从塔底进去，往上走…', next: null }
    if (task.id === 'tower') return { hint: '到吸收塔，把氯气通进氢氧化钠溶液', next: 'tower' }
    if (task.id === 'ask') return { hint: '回答：久置的氯水还能不能漂白', next: 'ask' }
    if (exp !== wantExp) return { hint: `选“${EXP[wantExp]}”`, next: 'exp' }
    if (!s.run) return exp === 'paper' ? { hint: '通入干燥的氯气', next: 'run' } : exp === 'water' ? { hint: '往石蕊溶液和硝酸银溶液里滴加氯水', next: 'run' } : { hint: '把这瓶氯水放到窗边晒', next: 'run' }
    return { hint: `记录“${EXP[exp]}”看到的现象`, next: 'rec' }
  })()

  // 红纸条
  const pk = runP.busy ? runP.k : st.paper.run ? 1 : 0
  const g1 = seg(pk, 0.1, 0.45), g2 = seg(pk, 0.35, 0.7), wetB = seg(pk, 0.55, 1)
  // 氯水：两支试管，左边石蕊（紫 → 红 → 褪色），右边硝酸银（白色沉淀）
  const wk = runW.busy ? runW.k : st.water.run ? 1 : 0
  const litmus = wk < 0.3 ? '#7b4aa8' : wk < 0.55 ? `#${new THREE.Color('#7b4aa8').lerp(new THREE.Color('#d8344a'), seg(wk, 0.3, 0.45)).getHexString()}` : `#${new THREE.Color('#d8344a').lerp(new THREE.Color('#efe9e2'), seg(wk, 0.6, 0.95)).getHexString()}`
  const ppt = seg(wk, 0.62, 0.9)
  const dropAt: V3 = runW.busy ? along([0, 0.12, 0.25, 0.4, 0.5, 0.6, 0.7, 0.85, 1], [[CW[0], Y + 0.12, CW[2]], [CW[0], Y + 0.18, CW[2]], [RACK[0] - 0.02, Y + 0.18, RACK[2]], [RACK[0] - 0.02, Y + 0.18, RACK[2]], [RACK[0] + 0.02, Y + 0.18, RACK[2]], [RACK[0] + 0.02, Y + 0.18, RACK[2]], [RACK[0] + 0.02, Y + 0.18, RACK[2]], [CW[0], Y + 0.18, CW[2]], [CW[0], Y + 0.12, CW[2]]], wk) : [CW[0], Y + 0.12, CW[2]]
  // 晒氯水
  const sk = runS.busy ? runS.k : st.sun.run ? 1 : 0
  const sunAt: V3 = runS.busy || st.sun.run ? along([0, 0.15, 0.35, 1], [SUN0, [SUN0[0], Y + 0.25, SUN0[2]], SILL, SILL], sk) : SUN0
  const onSill = sk > 0.35
  const fade = seg(sk, 0.4, 1)
  const cwColor = `#${new THREE.Color('#d8e27a').lerp(new THREE.Color('#e8eee6'), fade).getHexString()}`
  const tk = runT.busy ? runT.k : tower ? 1 : 0

  const labels: Label[] = atTower ? [
    { id: 't1', at: [BLEACH.x + BLEACH.r + 0.6, 2.4, BLEACH.z + 0.6], ax: 0, className: 'scene-name', children: '氯气从塔底进' },
    { id: 't2', at: [BLEACH.x + BLEACH.r + 0.6, 9.0, BLEACH.z + 0.6], ax: 0, className: 'scene-name', children: '塔顶淋氢氧化钠溶液' },
    ...(tk > 0.4 ? [{ id: 't3', at: [BLEACH.x - BLEACH.r - 0.4, 5.0, BLEACH.z + 0.6] as V3, ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>走到一半</small>黄绿色没了</> }] : []),
  ] : exp === 'paper' ? [
    { id: 'p1', at: [J1[0], Y - 0.005, Z + 0.06], ax: 0.5, className: 'scene-tag', children: <><small>干燥的红纸条</small>{st.paper.run || pk > 0.6 ? '不褪色' : '—'}</> },
    { id: 'p2', at: [J2[0], Y - 0.005, Z + 0.06], ax: 0.5, className: `scene-tag ${wetB > 0.5 ? 'key' : ''}`, children: <><small>湿润的红纸条</small>{wetB > 0.5 ? '褪色了' : '—'}</> },
    { id: 'p3', at: [NB[0], Y - 0.005, NB[2] + 0.05], ax: 0.5, name: true, className: 'scene-name', children: '吸收尾气' },
  ] : exp === 'water' ? [
    { id: 'w1', at: [RACK[0] - 0.02, Y + 0.17, RACK[2]], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>石蕊</small>{wk < 0.3 ? '紫色' : wk < 0.6 ? '变红' : '褪色'}</> },
    { id: 'w2', at: [RACK[0] + 0.02, Y + 0.17, RACK[2]], ax: 0, className: 'scene-tag -translate-y-1/2', children: <><small>硝酸银</small>{ppt > 0.3 ? '白色沉淀' : '—'}</> },
  ] : [
    { id: 's1', at: [sunAt[0] + 0.05, sunAt[1] + 0.12, sunAt[2]], ax: 0, className: 'scene-tag -translate-y-1/2', children: onSill ? (fade > 0.3 ? '冒出小气泡，颜色变浅' : '阳光照着') : '新制的氯水' },
  ]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="氯水和漂白液"
      stage={<Place at={atTower ? 'l5t' : 'l5'} labels={labels} sun={exp === 'sun' && onSill} cut="bleach" bl={tk}>
        {!atTower && <>
          {/* 红纸条：从左边来的干燥氯气，两只瓶串联，最后进烧杯 */}
          <group position={J1}><StripJar wet={false} bleach={0} gas={g1} /></group>
          <group position={J2}><StripJar wet bleach={wetB} gas={g2} /></group>
          <group position={NB}><Beaker r={0.03} h={0.08} fill={0.05} color="#e8eef0" /></group>
          {([[[J1[0] - 0.24, Y + 0.17, Z], [J1[0] - 0.012, Y + 0.17, Z], [J1[0] - 0.012, Y + 0.02, Z]], [[J1[0] + 0.012, Y + 0.12, Z], [J1[0] + 0.012, Y + 0.18, Z], [J2[0] - 0.012, Y + 0.18, Z], [J2[0] - 0.012, Y + 0.02, Z]], [[J2[0] + 0.012, Y + 0.12, Z], [J2[0] + 0.012, Y + 0.19, Z], [NB[0], Y + 0.19, Z], [NB[0], Y + 0.03, NB[2]]]] as V3[][]).map((pts, i) => <group key={i}><GlassTube pts={pts} /><TubeGas pts={pts} k={seg(pk, i * 0.25, i * 0.25 + 0.2)} color={CL} r={0.002} /></group>)}
          {/* 氯水：棕色试剂瓶、试管架上的两支试管、石蕊和硝酸银的滴瓶 */}
          <group position={CW}><Reagent name="新制氯水" brown band="#3a7d4f" liquid="#d8e27a" k={0.85} /></group>
          <group position={RACK}><Rack n={2} gap={0.04} /></group>
          {[-0.02, 0.02].map((dx, i) => <group key={i} position={[RACK[0] + dx, Y + 0.01, RACK[2]]}><TestTube r={0.009} len={0.14}>
            <TubeLiquid h={0.05} color={i === 0 ? litmus : '#eef0ee'} opacity={i === 0 ? 0.85 : 0.5} glow={i === 0 ? 0.2 : 0} />
            {i === 1 && ppt > 0 && <mesh position-y={0.012} renderOrder={7}><cylinderGeometry args={[0.0075, 0.0075, 0.016 * ppt + 0.001, 16]} /><meshStandardMaterial color="#f4f3ee" roughness={1} /></mesh>}
          </TestTube></group>)}
          <group position={LIT}><DropBottle name="石蕊" brown={false} liquid="#7b4aa8" band="#7b4aa8" /></group>
          <group position={AG}><DropBottle name="硝酸银" liquid="#e8e6df" /></group>
          {runW.busy && <group position={dropAt}><Dropper full={0.5} color="#d8e27a" /><group position-y={0.09}><GripV /></group></group>}
          {/* 晒氯水：桌上一只透明细口瓶，放到窗台上晒 */}
          <group position={sunAt}><SunBottle color={cwColor} fizz={onSill ? 0.4 + 0.6 * fade : 0} /></group>
          {runS.busy && sk > 0.04 && sk < 0.36 && <group position={[sunAt[0], sunAt[1] + 0.13, sunAt[2]]}><GripV /></group>}
          {/* 漂白台边的一只烧杯，盛着氢氧化钠溶液（标签） */}
          <group position={[X + 0.34, Y, Z + 0.06]}><Reagent name="NaOH 溶液" band="#3a7d4f" k={0.75} /></group>
        </>}
      </Place>}
      lesson={<LessonBlock no="5" title="氯水和漂白液" concept="漂白的是次氯酸，不是氯气" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>氯气溶在水里，一部分和水反应：</p>
          <p className="mt-1 font-formula text-[14px] text-white/85">Cl₂ + H₂O ⇌ HCl + HClO</p>
          <p className="mt-3">次氯酸有强氧化性，能漂白、杀菌；它不稳定，见光分解：2HClO =(光照) 2HCl + O₂↑。所以氯水要现用现配，存放在棕色瓶里。</p>
          <p className="mt-3">把氯气通进氢氧化钠溶液，得到漂白液，有效成分是次氯酸钠；通进石灰乳，得到漂白粉，有效成分是次氯酸钙：</p>
          <ul className="mt-2 flex flex-col gap-1 font-formula text-[14px] text-white/85"><li>Cl₂ + 2NaOH = NaCl + NaClO + H₂O</li><li>2Cl₂ + 2Ca(OH)₂ = CaCl₂ + Ca(ClO)₂ + 2H₂O</li></ul>
          <p className="mt-3">检验 Cl⁻：滴硝酸银溶液，生成白色沉淀，再加稀硝酸沉淀不溶。家里的 84 消毒液，有效成分就是次氯酸钠。</p>
          <p className="mt-3 text-[13.5px] text-white/65">光照分解在几秒内演完；三条曲线是示意，只画走向。吸收塔的读数是 0.100 mol 这份小样的量。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">氯水和漂白液都看过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">漂白、杀菌靠的是次氯酸</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">氯气溶在水里，一部分变成盐酸和次氯酸。次氯酸见光就分解；通进碱里变成次氯酸盐，才好存放。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          {atTower ? <>
            <div className="text-center"><div className="text-[13px] text-white/60">0.100 mol 氯气生成次氯酸钠</div><div className="mt-1 text-[46px] leading-none font-bold tabular-nums">{tower ? f2(BL.mNaClO) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">g</span></div></div>
            <div className="mt-3 flex flex-col">
              <Row name="氯气" value={`${sig3(0.1)} mol（${fix(BL.vCl2, 2)} L）`} />
              <Row name="消耗 NaOH" value={tower ? `${sig3(BL.nNaOH)} mol（${f1s(BL.mNaOH)} g）` : '—'} />
              <Row name="生成 NaCl" value={tower ? `${sig3(BL.nNaCl)} mol（${f2(BL.mNaCl)} g）` : '—'} />
              <Row name="转移的电子" value={tower ? sig3(BL.e) : '—'} unit="mol" />
            </div>
            <p className="mt-2 font-formula text-[13.5px] text-white/65">Cl₂ + 2NaOH = NaCl + NaClO + H₂O</p>
          </> : exp === 'sun' ? <>
            <h2 className="text-[13px] text-white/60">窗台上这瓶氯水（示意）</h2>
            <Trend t={sk > 0.35 ? seg(sk, 0.35, 1) : 0} lines={[{ name: '氧气', color: '#7fe3d4', up: true }, { name: 'Cl⁻', color: '#ffd35c', up: true }, { name: 'pH', color: '#ff8a8a', up: false }]} />
            <p className="mt-2 font-formula text-[13.5px] text-white/65">2HClO =(光照) 2HCl + O₂↑</p>
          </> : <>
            <h2 className="text-[13px] text-white/60">氯水里有什么（点一种看依据）</h2>
            <div className="mt-1 flex flex-col">{PARTS.map(p => <Row key={p.k} name={p.k} value={part === p.k ? '' : ''} hi={part === p.k} onClick={() => setPart(x => x === p.k ? null : p.k)} />)}</div>
            {part && <p className="hint-in mt-2 rounded-lg bg-white/8 px-3 py-2 text-[13.5px] text-white/85">{part}：{PARTS.find(p => p.k === part)!.why}</p>}
          </>}
          <h2 className="mt-4 text-[12.5px] text-white/55">记录</h2>
          <div className="mt-1 flex flex-col">
            <Row name="红纸条" value={st.paper.rec ? '湿的褪色' : '—'} dim={!st.paper.rec} />
            <Row name="氯水" value={st.water.rec ? '先红后褪；白色沉淀' : '—'} dim={!st.water.rec} />
            <Row name="晒氯水" value={st.sun.rec ? '放出氧气，酸性变强' : '—'} dim={!st.sun.rec} />
          </div>
          {tower && <Ask q="在空气里放了很久的氯水，还能不能漂白？" options={['能', '不能']} answer={1} done={!!T.done.ask} pulse={next === 'ask'} onRight={() => T.check(id => id === 'ask')} why="不能。次氯酸见光分解成盐酸和氧气，久置的氯水成了稀盐酸。" />}
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'run'} pulse={next === 'run'} onClick={() => (exp === 'paper' ? runP : exp === 'water' ? runW : runS).run()} disabled={busy || s.run || atTower}>{exp === 'paper' ? '通入氯气' : exp === 'water' ? '滴加试剂' : '放到窗边'}</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={busy || !s.run || s.rec || atTower}>记录</LabButton>
        <LabButton primary={next === 'tower'} pulse={next === 'tower'} onClick={() => runT.run()} disabled={busy || tower || !(st.paper.rec && st.water.rec && st.sun.rec)}>去吸收塔</LabButton>
      </>}
      extras={
        <Control label="实验">
          <Segmented label="实验" pulse={next === 'exp'} want={wantExp} value={exp} disabled={busy || atTower} onChange={k => setExp(k as Exp)} options={(['paper', 'water', 'sun'] as Exp[]).map(k => ({ value: k, label: EXP[k] }))} />
        </Control>
      }
    />
  )
}
const f1s = (x: number) => fix(x, 1)
