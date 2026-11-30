// 物质的量和溶液配制 · 第 4 课 一升里有几摩尔：车间化验室西头的试剂架前。
// 从一瓶 1.00 mol/L 的 NaCl 溶液里量取 100 mL，再用移液管吸 10.0 mL：浓度不变，溶质的物质的量随体积变。
// 把 58.5 g 盐倒进 1 L 水里，液面升到 1 L 刻度线以上——V 说的是溶液；最后把生理盐水瓶签上的 9 g/L 换成 0.154 mol/L。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Beaker, Glove, IVBottle, LOOK, MeasCyl, Pile, Pipette, ReagentBottle, SuctionBulb, cylAt } from './gear'
import { LESSONS, goLesson } from './lessons'
import { Fin, Table, ease, lerp, seg, useRun } from './parts'
import { NACL_M, SALINE, STOCK, fix, saline, take } from './physics'
import { BENCH_Z, ST, TOP, W, Place, type V3 } from './world'

const RX = ST.rack.x, Y = TOP, Z = BENCH_Z
const BOT: V3 = [RX - 0.3, Y, Z - 0.02], C100: V3 = [RX - 0.12, Y, Z + 0.02], C1L: V3 = [RX + 0.16, Y, Z], IV: V3 = [RX + 0.37, Y, Z + 0.02]
type Case = 'std' | 'salt' | 'sal'
const CASES: { v: Case; label: string }[] = [{ v: 'std', label: '1.00 mol/L 的溶液' }, { v: 'salt', label: '58.5 g 加 1 L 水' }, { v: 'sal', label: '生理盐水' }]
type Row = 't100' | 't10' | 'salt' | 'sal'
const TASKS: Task[] = [
  { id: 't100', text: '从试剂瓶量取 100 mL，读出里面有多少摩尔氯化钠', note: 'n = c·V = 1.00 mol/L × 0.100 L = 0.100 mol' },
  { id: 't10', text: '再从量筒里吸出 10.0 mL：浓度变没变，溶质有多少', note: '浓度还是 1.00 mol/L，溶质只有 0.0100 mol' },
  { id: 'salt', text: '换到“58.5 g 加 1 L 水”：看液面在哪，说出它为什么不是 1.00 mol/L', note: '溶液的体积比 1 L 多一点，浓度比 1.00 mol/L 小一点' },
  { id: 'sal', text: '换到生理盐水：把每升 9.0 g 换算成 mol/L', note: '9.0 g/L ÷ 58.5 g/mol = 0.154 mol/L' },
]
const SAL = saline()

export default function Lesson4() {
  const T = useTasks('gewu:mole:4', TASKS)
  // 场景状态不存，进页面时把本课进度一起清掉，任务勾和画面才对得上
  useEffect(() => { T.reset() }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const [cs, setCs] = useState<Case>('std')
  const [did, setDid] = useState<Row[]>([])           // 做过的动作
  const [rows, setRows] = useState<Row[]>([])
  const [act, setAct] = useState<Row | null>(null)
  const run = useRun(3, () => { if (act) setDid(d => d.includes(act) ? d : [...d, act]); setAct(null) })
  const resetAll = () => { setCs('std'); setDid([]); setRows([]); setAct(null); run.snap(0); T.reset() }
  const busy = run.busy, k = busy ? run.k : 1
  const task = T.current
  const last: Row | null = cs === 'std' ? (did.includes('t10') ? 't10' : did.includes('t100') ? 't100' : null) : cs === 'salt' ? (did.includes('salt') ? 'salt' : null) : did.includes('sal') ? 'sal' : null
  const canRec = !!last && !rows.includes(last) && !busy
  const record = () => { if (!last || rows.includes(last)) return; const n = [...rows, last]; setRows(n); T.check(id => n.includes(id as Row)) }
  const want: Case | null = !task ? null : task.id === 't100' || task.id === 't10' ? 'std' : task.id === 'salt' ? 'salt' : 'sal'
  const doMain = () => { const a: Row = cs === 'std' ? 't100' : cs === 'salt' ? 'salt' : 'sal'; setAct(a); run.run(cs === 'sal' ? 2.2 : 3.2) }
  const doPip = () => { setAct('t10'); run.run(3.6) }

  type Next = 'main' | 'pip' | 'rec' | 'case' | null
  const { hint, next }: { hint: string; next: Next } = (() => {
    if (!task) return { hint: '物质的量浓度说的是每升溶液里溶质的物质的量。', next: null }
    if (busy) return { hint: act === 't10' ? '移液管吸液…' : act === 'salt' ? '盐倒进水里，搅拌溶解…' : act === 'sal' ? '换算…' : '往量筒里倒…', next: null }
    if (want && cs !== want) return { hint: want === 'salt' ? '换一种情形：选“58.5 g 加 1 L 水”' : '换一种情形：选“生理盐水”', next: 'case' }
    if (canRec) return { hint: last === 't100' ? '量筒里是 100 mL：记录' : last === 't10' ? '移液管里是 10.0 mL：记录' : last === 'salt' ? '液面高出了 1 L 刻度线：记录' : '换算好了：记录', next: 'rec' }
    if (task.id === 't100') return { hint: '从试剂瓶量取 100 mL 溶液', next: 'main' }
    if (task.id === 't10') return { hint: '用移液管从量筒里再吸 10.0 mL', next: 'pip' }
    if (task.id === 'salt') return { hint: '把 58.5 g 氯化钠倒进装着 1 L 水的量筒', next: 'main' }
    return { hint: '把瓶签上的每升 9.0 g 换算成物质的量浓度', next: 'main' }
  })()

  // ---------- 画面状态 ----------
  // 试剂瓶：举到量筒上方倾倒
  const pour100 = act === 't100' && busy
  const bl = pour100 ? ease(seg(k, 0, 0.2)) * (1 - ease(seg(k, 0.85, 1))) : 0, btilt = pour100 ? -1.9 * ease(seg(k, 0.15, 0.35)) * (1 - ease(seg(k, 0.75, 0.9))) : 0
  const mouthAt: V3 = [C100[0] - 0.024, Y + 0.3, C100[2]]
  const bPos: V3 = [lerp(BOT[0], mouthAt[0], bl), lerp(BOT[1] + 0.17, mouthAt[1], bl), lerp(BOT[2], mouthAt[2], bl)]
  const v100 = pour100 ? 100 * ease(seg(k, 0.3, 0.8)) : act === 't10' && busy ? 100 - 10 * ease(seg(k, 0.35, 0.7)) : did.includes('t10') ? 90 : did.includes('t100') ? 100 : 0
  // 移液管：插进量筒吸液，提出来停在量筒上方
  const pipK = act === 't10' && busy ? k : did.includes('t10') ? 1 : 0
  const pipDown = act === 't10' && busy ? ease(seg(k, 0, 0.25)) * (1 - ease(seg(k, 0.75, 1))) : 0
  const pipFill = act === 't10' && busy ? ease(seg(k, 0.35, 0.7)) : did.includes('t10') ? 1 : 0
  const SMALL: V3 = [C100[0] + 0.1, Y, C100[2] + 0.06]
  const park = did.includes('t10') && !(act === 't10' && busy)
  const pipPos: V3 = park ? [SMALL[0] - 0.01, Y + 0.008, SMALL[2]] : [C100[0], Y + lerp(0.3, 0.07, pipDown), C100[2]]
  // 1 L 量筒：先装着 1000 mL 水；盐倒进去后液面升高一截（只表示“多一点”）
  const saltK = act === 'salt' && busy ? k : did.includes('salt') ? 1 : 0
  const v1L = 1000 + 22 * ease(seg(saltK, 0.35, 0.9))
  const paperPos: V3 = [C1L[0] - 0.035, Y + 0.5, C1L[2]], paperTilt = act === 'salt' && busy ? 1.1 * ease(seg(k, 0.1, 0.3)) * (1 - ease(seg(k, 0.8, 0.95))) : 0
  const pileR = 0.022 * (1 - ease(seg(saltK, 0.25, 0.6)))
  const salK = act === 'sal' && busy ? k : did.includes('sal') ? 1 : 0

  const R100 = take(STOCK.c, 0.1), R10 = take(STOCK.c, 0.01)
  const view = cs === 'std' ? (did.includes('t10') ? R10 : did.includes('t100') ? R100 : take(STOCK.c, STOCK.V)) : null
  const labels: Label[] = [
    { id: 'rb', at: W(BOT[0], Y + 0.2, BOT[2]), ax: 0.5, className: 'scene-tag -translate-y-full', style: { opacity: bl > 0.1 ? 0 : 1 }, children: <><small>试剂瓶 500 mL</small>1.00 mol/L</> },
    ...(v100 > 1 ? [{ id: 'c100', at: W(C100[0] + 0.03, Y + cylAt(100, v100), C100[2]), className: 'scene-tag -translate-y-1/2', children: <><small>{Math.round(v100)} mL</small>{fix(take(1, v100 / 1000).n)} mol</> }] : []),
    ...(pipFill > 0.95 && !(act === 't10' && busy) ? [{ id: 'pip', at: W(SMALL[0] - 0.08, Y + 0.3, SMALL[2]), ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>移液管 10.0 mL</small>{fix(R10.n)} mol · 1.00 mol/L</> }] : []),
    { id: 'c1l', at: W(C1L[0] + 0.05, Y + cylAt(1000, 1000), C1L[2]), className: 'scene-tag -translate-y-1/2', children: <><small>1 L 刻度线</small>{saltK > 0.9 ? '液面高出一截' : '1000 mL 水'}</> },
    { id: 'iv', at: W(IV[0], Y + 0.22, IV[2]), ax: 0.5, className: `scene-tag -translate-y-full ${salK > 0.9 ? 'key' : ''}`, children: salK > 0.9 ? <><small>9.0 g/L ÷ 58.5 g/mol</small>{fix(SAL.c)} mol/L</> : <><small>生理盐水</small>0.9%</> },
    { id: 'n100', at: W(C100[0], Y - 0.004, C100[2] + 0.04), ax: 0.5, name: true, className: 'scene-name', children: '100 mL 量筒' },
    { id: 'n1l', at: W(C1L[0], Y - 0.004, C1L[2] + 0.06), ax: 0.5, name: true, className: 'scene-name', children: '1 L 量筒' },
  ]
  const rowOf = (r: Row) => r === 't100' ? ['量取 100 mL', '1.00', '100 mL', fix(R100.n)] : r === 't10' ? ['吸 10.0 mL', '1.00', '10.0 mL', fix(R10.n)] : r === 'salt' ? ['58.5 g 加 1 L 水', '小于 1.00', '多于 1 L', '1.00'] : ['生理盐水', fix(SAL.c), '每升', fix(SAL.c)]
  const big = cs === 'std' ? STOCK.c.toFixed(2) : cs === 'salt' ? (saltK > 0.9 ? '< 1.00' : '—') : salK > 0.9 ? fix(SAL.c) : '—'
  return (
    <LabShell title="物质的量和溶液配制" lessons={LESSONS} current="4" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['4'], VOICE)} actionsLabel="试剂架"
      stage={<Place at="l4" labels={labels}>
        {/* 试剂瓶：在台上，或举起来往量筒里倒 */}
        <group position={bPos} rotation-z={btilt}><group position-y={-0.17}>
          <ReagentBottle text="NaCl" sub="1.00 mol/L" band="#0b8277" level={btilt < -0.5 ? 0 : 0.1 - 0.02 * (did.includes('t100') || pour100 && k > 0.5 ? 1 : 0)} plug={bl < 0.05} />
          {bl > 0.05 && <group position={[0, 0.07, -0.05]} rotation={[0, Math.PI, Math.PI / 2]}><Glove grip={0.85} sleeve={0.1} /></group>}
        </group></group>
        {pour100 && btilt < -1.5 && <mesh position={[mouthAt[0] + 0.004, (mouthAt[1] + Y + cylAt(100, v100)) / 2, C100[2]]}><cylinderGeometry args={[0.0022, 0.0028, mouthAt[1] - Y - cylAt(100, v100), 8]} /><meshPhysicalMaterial color={LOOK.salt.color} transparent opacity={0.6} roughness={0.05} depthWrite={false} /></mesh>}
        <group position={C100}><MeasCyl size={100} mL={v100} /></group>
        {/* 移液管和洗耳球 */}
        {did.includes('t10') && <group position={SMALL}><Beaker /></group>}
        {(pipK > 0 || act === 't10') ? <group position={pipPos} rotation-z={park ? 0.28 : 0}>
          <Pipette fill={pipFill} />
          {!park && <group position-y={0.42 + 0.01}><SuctionBulb squeeze={act === 't10' && busy ? 1 - seg(k, 0.35, 0.7) : 0} /></group>}
        </group> : <group position={[RX - 0.02, Y + 0.006, Z + 0.1]} rotation={[0, 0.15, Math.PI / 2]}><Pipette /></group>}
        <group position={C1L}><MeasCyl size={1000} mL={v1L} look={saltK > 0.3 ? LOOK.salt : LOOK.water} /></group>
        {/* 称量纸上的 58.5 g 氯化钠，倒进 1 L 量筒 */}
        {(cs === 'salt' || saltK > 0) && saltK < 1 && <group position={paperPos} rotation-z={-paperTilt}>
          <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[0.1, 0.1]} /><meshStandardMaterial color="#f6f5f0" roughness={0.9} side={2} /></mesh>
          <Pile r={pileR} />
        </group>}
        {act === 'salt' && busy && k > 0.25 && k < 0.6 && <mesh position={[C1L[0] - 0.005, Y + 0.47, C1L[2]]}><cylinderGeometry args={[0.006, 0.003, 0.06, 8]} /><meshStandardMaterial color="#f2f2ee" roughness={0.95} transparent opacity={0.8} /></mesh>}
        <group position={IV}><IVBottle /></group>
      </Place>}
      lesson={<LessonBlock no="4" title="一升里有几摩尔" concept="浓度乘体积，就是溶质的物质的量" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>以单位体积溶液里所含溶质 B 的物质的量来表示溶液组成的物理量，叫做溶质 B 的物质的量浓度，符号 c<sub>B</sub>，常用单位 mol/L。</p>
          <p className="mt-2 font-formula text-[16px]">c<sub>B</sub> = n<sub>B</sub> / V</p>
          <p className="mt-2">V 是溶液的体积，不是溶剂的体积。从一瓶溶液里取出任意一部分，浓度不变，溶质的物质的量随取出的体积变。</p>
          <p className="mt-3 text-[13.5px] text-white/65">58.5 g 氯化钠溶进 1 L 水后体积到底是多少，这里只画出“比 1 L 多一点”。生理盐水按每升含氯化钠 9.0 g 算。</p>
        </>} />}
      finale={T.finale && <Fin tag="四件事都做完了" big="物质的量浓度是每升溶液里溶质的物质的量；取出多少浓度都不变">一升说的是溶液，不是水。生理盐水每升 9.0 g 氯化钠，是 {fix(SAL.c)} mol/L；一瓶 500 mL 含 {SAL.m} g、{fix(SAL.n)} mol。</Fin>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] italic text-white/65">n = c · V</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{big}<span className="ml-1 text-[15px] font-medium text-white/55">mol/L</span></div>
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <ParamTile symbol="c" value={cs === 'sal' ? (salK > 0.9 ? fix(SAL.c) : '—') : cs === 'salt' ? '—' : STOCK.c.toFixed(2)} unit="mol/L" />
            <ParamTile symbol="V" value={cs === 'std' ? (view === R10 ? '10.0' : view === R100 ? '100' : '500') : cs === 'salt' ? '> 1000' : String(SALINE.bottle * 1000)} unit="mL · 溶液" />
            <ParamTile symbol="n" value={cs === 'std' && view ? fix(view.n) : cs === 'salt' ? '1.00' : salK > 0.9 ? fix(SAL.n) : '—'} unit="mol · 溶质" />
            <ParamTile symbol="m" value={cs === 'std' && view ? view.m.toFixed(view === R10 ? 3 : 2) : cs === 'salt' ? '58.5' : SAL.m.toFixed(1)} unit={`g · M = ${NACL_M} g/mol`} />
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">数据表</h2>
          <Table head={['情形', 'c（mol/L）', 'V', 'n（mol）']} hi={rows.includes('t10') ? [[rows.indexOf('t10'), 1]] : []} rows={rows.map(rowOf)} />
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'main'} pulse={next === 'main'} onClick={doMain} disabled={busy || (cs === 'std' && did.includes('t100')) || (cs === 'salt' && did.includes('salt')) || (cs === 'sal' && did.includes('sal'))}>{cs === 'std' ? '量取 100 mL' : cs === 'salt' ? '把盐倒进水里' : '换算浓度'}</LabButton>
        <LabButton primary={next === 'pip'} pulse={next === 'pip'} onClick={doPip} disabled={busy || cs !== 'std' || !did.includes('t100') || did.includes('t10') || !rows.includes('t100')}>再吸 10.0 mL</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={!canRec}>记录</LabButton>
      </>}
      extras={
        <Control label="情形">
          <Segmented label="情形" pulse={next === 'case'} want={want} value={cs} disabled={busy} onChange={setCs} options={CASES.map(c => ({ value: c.v, label: c.label }))} />
        </Control>
      }
    />
  )
}
