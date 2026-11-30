// 物质的量和溶液配制 · 第 5 课 配一瓶溶液（样板课）：车间化验室的配制台。
// 配 100 mL 1.00 mol/L 的 NaCl 溶液：算用量 → 称 5.85 g → 在烧杯里加水溶解 → 沿玻璃棒转移进容量瓶 → 洗涤两次 → 加水到离刻度线 1~2 cm
// → 平视刻度线，用胶头滴管滴到凹液面和刻度线相切 → 盖塞摇匀 → 装瓶贴签。每一步都有过程，主按钮一个“做这一步”。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Balance, Beaker, Dropper, FLASK, Glove, GlassRod, LOOK, PAN_Y, PROFILES, Pile, ReagentBottle, VolFlask, WashBottle, levelFor } from './gear'
import { LESSONS, goLesson } from './lessons'
import { Fin, ease, lerp, seg, useRun } from './parts'
import { NACL_M, RESIDUE, TARGET, fix, inFlask, prepStandard } from './physics'
import { BENCH_Z, ST, TOP, W, Place, type V3 } from './world'

const BX = ST.prep.x, Y = TOP, Z = BENCH_Z
const BAL: V3 = [BX - 0.2, Y, Z - 0.03], PAN: V3 = [BAL[0], Y + PAN_Y, BAL[2] - 0.03]
const BEAK: V3 = [BX - 0.02, Y, Z + 0.05], FL: V3 = [BX + 0.13, Y, Z], BOT: V3 = [BX + 0.27, Y, Z - 0.05], WASH: V3 = [BX + 0.05, Y, Z - 0.16]
const P = prepStandard()
/** 每一步：按钮上的名称、过程多长（秒） */
const STEPS = [
  { b: '算用量', sec: 1.2 }, { b: '称 5.85 g', sec: 3 }, { b: '加水溶解', sec: 4 }, { b: '转移', sec: 4.2 }, { b: '洗涤一次', sec: 4.2 }, { b: '洗涤一次', sec: 4.2 },
  { b: '加水到近刻度线', sec: 3.2 }, { b: '滴到刻度线', sec: 3.6 }, { b: '摇匀', sec: 4.4 }, { b: '装瓶贴签', sec: 3.6 },
] as const
const HINTS = [
  '先算用量：配 100 mL 1.00 mol/L 要多少克 NaCl',
  '在天平上称出 5.85 g 氯化钠',
  '把氯化钠倒进烧杯，加水，用玻璃棒搅拌溶解',
  '沿玻璃棒把溶液转移进容量瓶',
  '洗涤烧杯和玻璃棒，洗涤液也转进容量瓶',
  '烧杯里还沾着一点溶质，再洗一次',
  '往容量瓶里加水，到离刻度线 1~2 cm 处停下',
  '平视刻度线：视线和刻度线一样高',
  '改用胶头滴管，滴到凹液面和刻度线相切',
  '盖好瓶塞，反复颠倒摇匀',
  '装进试剂瓶，贴上标签',
]
const TASKS: Task[] = [
  { id: 'weigh', text: '算出要称多少克氯化钠（5.85 g），在天平上称出来', note: 'm = c·V·M = 1.00 × 0.100 × 58.5 = 5.85 g' },
  { id: 'move', text: '在烧杯里溶解，沿玻璃棒转移进容量瓶', note: '容量瓶不能用来溶解，先在烧杯里溶好再转移' },
  { id: 'wash', text: '洗涤烧杯和玻璃棒，洗涤液也转进容量瓶，直到“留在烧杯里的溶质”为 0', note: '洗两次，5.85 g 溶质全部进了瓶' },
  { id: 'fix', text: '定容：加水到离刻度线 1~2 cm，改用胶头滴管，滴到凹液面和刻度线相切', note: '溶液体积正好 100.0 mL' },
  { id: 'done', text: '盖塞摇匀，装瓶贴签（NaCl 1.00 mol/L）', note: '摇匀后液面略低于刻度线，不要再加水' },
]
const fracH = (f: number) => levelFor(PROFILES.flask, FLASK.mark, f)

export default function Lesson5() {
  const T = useTasks('gewu:mole:5', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [s, setS] = useState(0)                 // 做到第几步（0 = 还没算用量）
  const [neck, setNeck] = useState(false)        // 镜头平视刻度线
  const finish = (k: number) => {
    setS(k + 1)
    if (k === 1) T.check(id => id === 'weigh'); if (k === 3) T.check(id => id === 'move'); if (k === 5) T.check(id => id === 'wash')
    if (k === 7) { T.check(id => id === 'fix'); setNeck(false) } if (k === 9) T.check(id => id === 'done')
  }
  const [step, setStep] = useState(-1)           // 正在做的那一步
  const run = useRun(3, () => finish(step))
  const go = () => { setStep(s); run.run(STEPS[s].sec) }
  const resetAll = () => { setS(0); setStep(-1); setNeck(false); run.snap(0); T.reset() }
  const busy = run.busy
  const k = busy ? run.k : 1
  const at = busy ? step : -1                    // 正在做的步骤
  const doneStep = (i: number) => s > i
  const task = T.current

  // ---------- 各件东西此刻的状态（只是画面，不是计算） ----------
  const pileOnPan = at === 1 ? 0.011 * ease(seg(k, 0.1, 0.8)) : doneStep(1) && !doneStep(2) ? 0.011 : 0
  const reading = at === 1 ? (P.m * ease(seg(k, 0.1, 0.85))).toFixed(2) : doneStep(1) && !doneStep(2) ? P.m.toFixed(2) : '0.00'
  const pileInBeaker = at === 2 ? 0.011 * (1 - ease(seg(k, 0.55, 0.95))) * (k > 0.2 ? 1 : 0) : 0
  // 烧杯液面（m）
  const bLevel = at === 2 ? 0.026 * ease(seg(k, 0.25, 0.6)) : at === 3 ? (k < 0.25 ? 0.026 : 0) : (at === 4 || at === 5) ? (k < 0.4 ? 0.01 * ease(seg(k, 0.05, 0.35)) : 0) : doneStep(2) && !doneStep(3) ? 0.026 : 0
  const washes = Math.max(0, Math.min(2, s - 4)) + 0
  const film = !doneStep(3) && at !== 3 ? 0 : at === 3 ? seg(k, 0.6, 1) : at === 4 ? 1 - 0.85 * seg(k, 0.5, 1) : at === 5 ? 0.15 * (1 - seg(k, 0.5, 1)) : washes === 1 ? 0.15 : washes >= 2 ? 0 : 1
  // 容量瓶液面（m）
  const h0 = fracH(0.4), h1 = fracH(0.5), h2 = fracH(0.6), hNear = FLASK.mark - 0.011, hMark = FLASK.mark, hShake = FLASK.mark - 0.0018
  const fLevel = at === 3 ? lerp(0, h0, ease(seg(k, 0.3, 0.85))) : at === 4 ? lerp(h0, h1, ease(seg(k, 0.55, 0.9))) : at === 5 ? lerp(h1, h2, ease(seg(k, 0.55, 0.9))) : at === 6 ? lerp(h2, hNear, ease(seg(k, 0.2, 0.85))) : at === 7 ? lerp(hNear, hMark, ease(seg(k, 0.15, 0.95))) : at === 8 ? (seg(k, 0.85, 1) > 0 ? hShake : hMark) : at === 9 ? lerp(hShake, 0.008, ease(seg(k, 0.3, 0.85)))
    : s >= 10 ? 0.008 : s >= 9 ? hShake : s >= 8 ? hMark : s >= 7 ? hNear : s >= 6 ? h2 : s >= 5 ? h1 : s >= 4 ? h0 : 0
  const nIn = s >= 6 || at === 5 && k > 0.9 ? inFlask(2) : s >= 5 || at === 4 && k > 0.9 ? inFlask(1) : s >= 4 || at === 3 && k > 0.85 ? inFlask(0) : 0
  const residue = s >= 6 ? RESIDUE[2] : s >= 5 ? RESIDUE[1] : s >= 4 ? RESIDUE[0] : null

  // 烧杯倒液：先举起移到容量瓶左上方，绕杯嘴倾倒，倒完放回
  const pourB = at === 3 || ((at === 4 || at === 5) && k >= 0.4)
  const pk = at === 3 ? k : (k - 0.4) / 0.6
  const lift = pourB ? ease(seg(pk, 0, 0.2)) * (1 - ease(seg(pk, 0.85, 1))) : 0, tilt = pourB ? -1.75 * ease(seg(pk, 0.18, 0.4)) * (1 - ease(seg(pk, 0.75, 0.9))) : 0
  const SPOUT: V3 = [0.0285, 0.0745, 0], ROD_LOW: V3 = [FL[0] - 0.002, Y + 0.112, FL[2]], RA = 0.35
  const spoutAt: V3 = [ROD_LOW[0] - Math.sin(RA) * 0.096 - 0.004, ROD_LOW[1] + Math.cos(RA) * 0.096, FL[2]]
  const bPos: V3 = [lerp(BEAK[0] + SPOUT[0], spoutAt[0], lift), lerp(BEAK[1] + SPOUT[1], spoutAt[1], lift), lerp(BEAK[2], FL[2], lift)]
  const streamB = pourB && tilt < -1.4
  // 玻璃棒：溶解时在烧杯里搅，转移时斜插进容量瓶颈，其余时候靠在烧杯里
  const stir = at === 2 && k > 0.55 ? (k * 40) % (Math.PI * 2) : 0
  const rodInFlask = pourB && lift > 0.6
  // 洗瓶：溶解、洗涤时往烧杯挤；加水到近刻度线时往容量瓶挤
  const squirtTo: V3 | null = at === 2 ? [BEAK[0], Y + 0.1, BEAK[2]] : (at === 4 || at === 5) ? [BEAK[0], Y + 0.1, BEAK[2]] : at === 6 ? [FL[0], Y + FLASK.top + 0.025, FL[2]] : null
  const wk = at === 2 ? seg(k, 0.15, 0.7) : at === 4 || at === 5 ? seg(k, 0, 0.42) : at === 6 ? seg(k, 0, 1) : 0
  const wl = squirtTo ? ease(seg(wk, 0, 0.2)) * (1 - ease(seg(wk, 0.85, 1))) : 0
  const washPos: V3 = squirtTo ? [lerp(WASH[0], squirtTo[0] + 0.19, wl), lerp(WASH[1], squirtTo[1] - 0.056, wl), lerp(WASH[2], squirtTo[2], wl)] : WASH
  const squirting = squirtTo && wk > 0.22 && wk < 0.82
  // 摇匀：盖上塞子，两只手捏住瓶塞和瓶底，颠倒两次
  const shaking = at === 8
  const flip = shaking ? Math.PI * (1 - Math.cos(seg(k, 0.15, 0.85) * Math.PI * 4)) / 2 : 0
  const fLift = shaking ? 0.09 * ease(seg(k, 0, 0.15)) * (1 - ease(seg(k, 0.85, 1))) : 0
  // 装瓶：容量瓶绕瓶口倾倒进试剂瓶
  const pourF = at === 9
  const fl2 = pourF ? ease(seg(k, 0, 0.2)) * (1 - ease(seg(k, 0.85, 1))) : 0, ftilt = pourF ? -1.9 * ease(seg(k, 0.15, 0.35)) * (1 - ease(seg(k, 0.8, 0.95))) : 0
  const mouthAt: V3 = [BOT[0] - 0.012, BOT[1] + 0.2, BOT[2]]
  const fMouth: V3 = [lerp(FL[0], mouthAt[0], fl2), lerp(FL[1] + FLASK.top, mouthAt[1], fl2), lerp(FL[2], mouthAt[2], fl2)]
  const botLevel = at === 9 ? 0.05 * ease(seg(k, 0.3, 0.85)) : s >= 10 ? 0.05 : 0
  const stopper = s >= 9 || shaking || (at === 9 && false)
  // 滴管：滴到刻度线时悬在瓶口上方，一滴一滴落下
  const dropping = at === 7

  const view = neck && !busy ? 'l5neck' : at === 7 && neck ? 'l5neck' : 'l5'
  const hint = !task ? '溶质全进瓶，液面到刻度，配成了 1.00 mol/L 的溶液。' : busy ? `${STEPS[at].b}…` : s === 7 && !neck ? HINTS[7] : HINTS[s >= 7 ? s + 1 : s]
  const next: 'step' | 'neck' | null = !task || busy ? null : s === 7 && !neck ? 'neck' : 'step'

  const labels: Label[] = [
    { id: 'bal', at: W(BAL[0], Y + 0.2, BAL[2] - 0.03), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '电子天平' },
    { id: 'fl', at: W(FL[0] + 0.04, Y + 0.05, FL[2]), name: true, className: 'scene-name -translate-y-1/2', children: '100 mL 容量瓶' },
    { id: 'bk', at: W(BEAK[0], Y - 0.004, BEAK[2] + 0.03), ax: 0.5, name: true, className: 'scene-name', children: '烧杯和玻璃棒' },
    { id: 'wb', at: W(WASH[0] + 0.04, Y + 0.16, WASH[2]), name: true, className: 'scene-name -translate-y-full', children: '洗瓶' },
    { id: 'rb', at: W(BOT[0], Y + 0.19, BOT[2]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '试剂瓶' },
    ...((at === 1 || (s === 2 && !busy)) ? [{ id: 'm', at: W(PAN[0], Y + 0.16, PAN[2]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>天平</small>{reading} g</> }] : []),
    ...(residue !== null && s <= 6 && view === 'l5' ? [{ id: 'res', at: W(BEAK[0] - 0.04, Y + 0.085, BEAK[2]), ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>留在烧杯里</small>{residue.toFixed(3)} mol</> }] : []),
    ...(view === 'l5neck' ? [
      { id: 'mk', at: W(FL[0] - 0.012, Y + FLASK.mark, FL[2]), ax: 1, className: 'scene-tag -translate-y-1/2', children: '刻度线' },
      { id: 'men', at: W(FL[0] + 0.012, Y + fLevel - 0.0016, FL[2]), className: 'scene-tag key -translate-y-1/2', children: s >= 8 && !busy ? '凹液面最低处和刻度线相切' : '凹液面最低处' },
    ] : []),
    ...(s === 9 && !busy && view === 'l5' ? [{ id: 'sh', at: W(FL[0] + 0.03, Y + FLASK.top, FL[2]), className: 'scene-tag key -translate-y-1/2', children: '液面略低于刻度线：浓度没变，不要再加水' }] : []),
  ]
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['5'], VOICE)} actionsLabel="配制 100 mL 1.00 mol/L NaCl 溶液"
      stage={<Place at={view} labels={labels}>
        <group position={BAL}><Balance reading={reading} shield>
          {/* 称量纸：一张对折过的方纸，上面一小堆氯化钠 */}
          {s >= 1 && s <= 2 && <group position-z={0}>
            <mesh position-y={0.0006} rotation-x={-Math.PI / 2}><planeGeometry args={[0.075, 0.075]} /><meshStandardMaterial color="#f6f5f0" roughness={0.9} side={2} /></mesh>
            <Pile r={pileOnPan} />
          </group>}
          {at === 1 && <Pile r={pileOnPan} />}
        </Balance></group>
        {/* 烧杯：在台上，或举起来倾倒 */}
        <group position={bPos} rotation-z={tilt}>
          <group position={[-SPOUT[0], -SPOUT[1], 0]}>
            <Beaker level={tilt < -0.5 ? 0 : bLevel} film={film}>
              {at === 2 && <group position-y={0.0013}><Pile r={pileInBeaker} /></group>}
            </Beaker>
            {!rodInFlask && <group position={[0.006 + Math.cos(stir) * 0.008, 0.002, Math.sin(stir) * 0.008]} rotation-z={0.32}><GlassRod len={0.19} /></group>}
            {lift > 0.05 && <group position={[-0.03, 0.035, -0.03]} rotation={[0, Math.PI, Math.PI / 2]}><Glove grip={0.85} sleeve={0.1} /></group>}
          </group>
        </group>
        {rodInFlask && <group position={ROD_LOW} rotation-z={RA}><GlassRod len={0.2} /></group>}
        {streamB && <mesh position={[(spoutAt[0] + ROD_LOW[0]) / 2 + 0.002, (spoutAt[1] + ROD_LOW[1]) / 2, FL[2] + 0.003]} rotation-z={RA}><cylinderGeometry args={[0.0018, 0.0018, 0.1, 8]} /><meshPhysicalMaterial color={LOOK.salt.color} transparent opacity={0.55} roughness={0.05} depthWrite={false} /></mesh>}
        {/* 容量瓶：在台上，或拿起来摇匀、倾倒 */}
        {!pourF ? <group position={[FL[0], FL[1] + fLift + 0.08, FL[2]]} rotation-z={flip}>
          <group position-y={-0.08}>
            <VolFlask level={flip > 0.35 ? 0 : fLevel} stopper={stopper} />
            {shaking && <>
              <group position={[0, FLASK.top + 0.04, 0.0]}><Glove grip={0.5} sleeve={0.12} /></group>
              <group position={[0, -0.02, 0]} rotation-x={Math.PI}><Glove grip={0.6} sleeve={0.12} /></group>
            </>}
          </group>
        </group> : <group position={fMouth} rotation-z={ftilt}>
          <group position-y={-FLASK.top}><VolFlask level={ftilt < -0.5 ? 0 : fLevel} stopper={false} /></group>
        </group>}
        {pourF && ftilt < -1.5 && <mesh position={[mouthAt[0] + 0.006, (mouthAt[1] + BOT[1] + botLevel) / 2, BOT[2]]}><cylinderGeometry args={[0.002, 0.0025, mouthAt[1] - BOT[1] - botLevel, 8]} /><meshPhysicalMaterial color={LOOK.salt.color} transparent opacity={0.55} roughness={0.05} depthWrite={false} /></mesh>}
        <group position={BOT}><ReagentBottle text={s >= 10 ? 'NaCl' : ''} sub={s >= 10 ? '1.00 mol/L' : ''} band="#0b8277" level={botLevel} /></group>
        {/* 洗瓶 */}
        <group position={washPos} rotation-z={0.9 * wl}><group scale-x={-1}>
          <WashBottle />
          {wl > 0.05 && <group position={[0, 0.07, -0.045]} rotation={[0, Math.PI, Math.PI / 2]}><Glove grip={0.8} sleeve={0.1} /></group>}
        </group></group>
        {squirting && squirtTo && <mesh position={[squirtTo[0], squirtTo[1] - 0.04, squirtTo[2]]}><cylinderGeometry args={[0.0011, 0.0014, 0.08, 6]} /><meshPhysicalMaterial color="#d8eef6" transparent opacity={0.6} depthWrite={false} /></mesh>}
        {/* 胶头滴管 */}
        {dropping ? <group position={[FL[0], Y + FLASK.top + 0.012, FL[2]]}>
          <Dropper fill={0.6 * (1 - k)} look={LOOK.water} />
          {[0, 1, 2].map(i => { const q = (k * 3 - i) % 1; return k * 3 > i && k * 3 < i + 1 ? <mesh key={i} position-y={-q * (FLASK.top + 0.012 - fLevel)}><sphereGeometry args={[0.0018, 10, 8]} /><meshPhysicalMaterial color="#d8eef6" transparent opacity={0.8} roughness={0.05} /></mesh> : null })}
        </group> : <group position={[BX + 0.2, Y + 0.004, Z + 0.11]} rotation-z={Math.PI / 2 - 0.04}><Dropper /></group>}
      </Place>}
      lesson={<LessonBlock no="5" title="配一瓶溶液" concept="溶质全进瓶，液面到刻度" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>配制一定物质的量浓度的溶液要用容量瓶。容量瓶上标着容积、温度和一条刻度线，只能在标定的温度下配一种体积，不能用来溶解，也不能长期存放溶液。</p>
          <p className="mt-2">步骤：计算、称量、溶解（冷却到室温）、转移、洗涤、定容、摇匀，最后装瓶贴签。</p>
          <ul className="mt-2 flex flex-col gap-1 text-[14px] text-white/80">
            <li>洗涤：烧杯和玻璃棒洗 2~3 次，洗涤液都转入容量瓶，溶质才一点不少</li>
            <li>定容：加水到离刻度线 1~2 cm，改用胶头滴管；视线和刻度线一样高，看凹液面的最低处</li>
            <li>摇匀后液面略低于刻度线，是沾在瓶塞和瓶颈上的缘故，不要再加水</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">烧杯壁上残留的溶质（0.002 mol、0.0002 mol）是为了看清洗涤的作用而设的示意量。</p>
        </>} />}
      finale={T.finale && <Fin tag="一瓶标准溶液配好了" big="配溶液就是守住两件事：溶质全部进瓶，溶液体积正好到刻度线">称 5.85 g NaCl，即 0.100 mol；定容到 100.0 mL。c = n / V = 0.100 mol ÷ 0.100 L = 1.00 mol/L。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">c = n / V</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{s >= 8 ? P.c.toFixed(2) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">mol/L</span></div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="m" value={s >= 1 ? P.m.toFixed(2) : '—'} unit="g · 要称的 NaCl" />
            <ParamTile symbol="M" value={String(NACL_M)} unit="g/mol" />
            <ParamTile symbol={<>n<sub>瓶</sub></>} value={nIn ? fix(nIn) : '—'} unit="mol · 进了容量瓶" />
            <ParamTile symbol="V" value={s >= 8 ? (TARGET.V * 1000).toFixed(1) : '—'} unit="mL · 溶液体积" />
          </div>
          <div className="mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/80">
            {s >= 1 ? <>m = c·V·M = 1.00 × 0.100 × 58.5 = <b className="text-white">{P.m.toFixed(2)} g</b></> : '先算出要称多少克'}
            {residue !== null && <div className="mt-1">留在烧杯里的溶质（示意）：<b className="text-white tabular-nums">{residue.toFixed(3)} mol</b></div>}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">步骤</h2>
          <ol className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[13px]">
            {['计算', '称量', '溶解', '转移', '洗涤', '洗涤', '定容', '定容', '摇匀', '装瓶'].map((n, i) => <li key={i} className={s > i ? 'text-[#7fe3d4]' : at === i ? 'text-white' : 'text-white/45'}>{i + 1}. {n}{i === 6 ? '（加水）' : i === 7 ? '（滴管）' : ''}</li>)}
          </ol>
        </Panel>
      }
      actions={<>
        <LabButton primary pulse={next === 'step'} onClick={go} disabled={busy || !task || next === 'neck'}>{STEPS[Math.min(s, STEPS.length - 1)].b}</LabButton>
        <LabButton pulse={next === 'neck'} onClick={() => setNeck(v => !v)} disabled={busy || s < 7}>{neck ? '回到台面' : '平视刻度线'}</LabButton>
      </>}
      extras={null}
    />
  )
}
