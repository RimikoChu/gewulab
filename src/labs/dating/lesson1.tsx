// 给地球测年龄 · 第 1 课 谁先谁后：四对“谁先形成”，把整段历史重演一遍，再用厚度估一次时间。
import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { ACTS, REPLAY_SEC, actAt } from './canyon'
import { S, faultX, rockAt, wallZ, type Rock, type V3 } from './geo'
import { LESSONS, TITLE, goLesson } from './lessons'
import { PickWall, Staff, Trace } from './marks'
import { NARRATION } from './narration'
import { BODY, FAULT_DROP, LAYERS, LKEYS, RATE, TOTAL_THICK, order, sedimentTime, thick, type Body } from './physics'
import { Ask, Big, Fin, H, Line, Note, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

/** 四对：哪两样、先形成的理由、接触处在哪里（一串点，m）、对应岩石编号 */
const PAIRS: { a: Body; b: Body; why: string; rule: string; id: [number, number]; line: [number, number][] }[] = [
  { a: 'l3', b: 'l1', rule: '下老上新', why: '第 1 层在下面。沉积物一层层往上盖，下面的先形成。', id: [1, 3], line: [[-330, 220], [-330, 330]] },
  { a: 'l3', b: 'dyke', rule: '切过别人的比被切的新', why: '岩脉切穿了第 3 层，所以第 3 层先在那里。', id: [3, 7], line: Array.from({ length: 9 }, (_, i) => [20 + i * 0.6, 300 + i * 14]) },
  { a: 'fault', b: 'dyke', rule: '被错开的先形成', why: '断层把岩脉错成了两截，所以岩脉先在那里。', id: [7, 8], line: Array.from({ length: 9 }, (_, i) => [faultX(170 + i * 20), 170 + i * 20]) },
  { a: 'l4', b: 'fault', rule: '盖住别人的比被盖的新', why: '第 4 层盖在断层上面，没有被错开，所以断层先形成。', id: [4, 8], line: Array.from({ length: 13 }, (_, i) => [-260 + i * 30, 422]) },
]
const TASKS: Task[] = [
  { id: 'p0', text: '第 1 层和第 3 层，谁先形成？', note: '第 1 层：它在下面' },
  { id: 'p1', text: '第 3 层和岩脉，谁先？', note: '第 3 层：岩脉切穿了它' },
  { id: 'p2', text: '岩脉和断层，谁先？', note: '岩脉：断层把它错开了' },
  { id: 'p3', text: '断层和第 4 层，谁先？', note: '断层：第 4 层盖在上面，没有被错开' },
  { id: 'est', text: '重演一遍，再用厚度估一次时间', note: `石灰岩 ${thick('l2')} m，要 ${sedimentTime(thick('l2')) / 1e4} 万年` },
]
const TO_BODY: Record<Rock, Body> = { base: 'base', l1: 'l1', ashA: 'ashA', l2: 'l2', l3: 'l3', l4: 'l4', ashB: 'ashB', l5: 'l5', dyke: 'dyke', fault: 'fault' }

function Clock({ t, on, onAct, onDone }: { t: React.RefObject<number>; on: boolean; onAct: (k: number) => void; onDone: () => void }) {
  const last = useRef(-1), fin = useRef(false)
  useFrame((_, dt) => {
    if (!on) { last.current = -1; fin.current = false; return }
    if (fin.current) return
    t.current = Math.min(REPLAY_SEC, (t.current ?? 0) + Math.min(dt, 1 / 15)); const k = actAt(t.current).k
    if (k !== last.current) { last.current = k; onAct(k) }
    if (t.current >= REPLAY_SEC) { fin.current = true; t.current = -1; onDone() }
  })
  return null
}

export default function Lesson1() {
  const [pair, setPair] = useState(0), [pick, setPick] = useState<Body | ''>(''), [play, setPlay] = useState(false), [act, setAct] = useState(0), [played, setPlayed] = useState(false), [est, setEst] = useState(false), [miss, setMiss] = useState('')
  const t = useRef(-1), T = useTasks('gewu:dating:1', TASKS), P = PAIRS[pair], right = pick !== '' && pick === order(P.a, P.b)
  const choose = (b: Body) => {
    if (play || right) return
    if (b !== P.a && b !== P.b) { setMiss(`这一题只比${BODY[P.a]}和${BODY[P.b]}`); return }
    setMiss(''); setPick(b)
    if (b === order(P.a, P.b)) T.check(id => id === `p${pair}`)
  }
  const nextPair = () => { if (!right || pair >= 3) return; setPair(pair + 1); setPick('') }
  const replay = () => { if (play) return; t.current = 0; setAct(0); setEst(false); setPlay(true) }
  const estimate = () => { if (play) return; setEst(true); if (played) T.check(id => id === 'est') }
  const resetAll = () => { setPair(0); setPick(''); setPlay(false); t.current = -1; setPlayed(false); setEst(false); setMiss(''); T.reset() }
  useEffect(() => { if (!miss) return; const k = setTimeout(() => setMiss(''), 2600); return () => clearTimeout(k) }, [miss])

  const all = pair === 3 && right
  const { hint, next }: { hint: string; next: 'pick' | 'pair' | 'replay' | 'est' | null } = (() => {
    if (miss) return { hint: miss, next: null }
    if (play) return { hint: ACTS[act].say, next: null }
    if (!right && pick) return { hint: '再看看它们接触的地方：谁切过谁，谁盖住谁？', next: 'pick' }
    if (!right) return { hint: `${BODY[P.a]}和${BODY[P.b]}，哪个先形成？在岩壁上点它，或在下面选`, next: 'pick' }
    if (!all) return { hint: `对。${P.rule}。看下一对`, next: 'pair' }
    if (!played) return { hint: '四对都排好了：把整段历史重演一遍', next: 'replay' }
    if (!est) return { hint: '先后有了。试试用岩层的厚度估一估时间', next: 'est' }
    return { hint: '可以再重演一遍。', next: null }
  })()
  useSpace(() => { if (next === 'pair') nextPair(); else if (next === 'replay') replay(); else if (next === 'est') estimate() })

  const XL = -262, tag = (x: number, y: number): V3 => [x * S, y * S, wallZ(x, y) + 0.5]
  const labels: Label[] = [
    ...LKEYS.map((k): Label => ({ id: k, at: tag(XL, (LAYERS[k].y0 + LAYERS[k].y1) / 2), className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: play ? 0 : 1, fontSize: 15 }, children: <>{LAYERS[k].name}<small className="ml-1.5 mr-0! max-lg:hidden">{LAYERS[k].rock}</small></> })),
    { id: 'base', at: tag(XL, 62), className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: play ? 0 : 1, fontSize: 15 }, children: <>基底<small className="ml-1.5 mr-0! max-lg:hidden">花岗岩</small></> },
    { id: 'dyke', at: tag(36, 392), className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: play ? 0 : 1, fontSize: 15 }, children: '岩脉' },
    { id: 'fault', at: tag(faultX(196) + 22, 196), className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: play ? 0 : 1, fontSize: 15 }, children: '断层' },
    { id: 'drop', at: tag(120, 140), className: 'scene-name -translate-y-1/2', style: { opacity: !play && pair >= 2 ? 1 : 0 }, children: `错开约 ${FAULT_DROP} m` },
    { id: 'ashA', at: tag(212, 190), name: true, className: 'scene-name -translate-y-1/2 max-lg:!hidden', children: '火山灰层甲（画厚了）' }, { id: 'ashB', at: tag(212, 492), name: true, className: 'scene-name -translate-y-1/2 max-lg:!hidden', children: '火山灰层乙（画厚了）' },
    { id: 'why', at: [P.line[P.line.length >> 1][0] * S, P.line[P.line.length - 1][1] * S + 0.5, wallZ(0, 400) + 1], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: right && !play && !est ? 1 : 0 }, children: P.rule },
    { id: 'act', at: [0.4, 14.6, 2], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: play ? 1 : 0 }, children: ACTS[act].say },
    { id: 'est', at: tag(-120, 275), ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: est ? 1 : 0 }, children: <><small>厚 {thick('l2')} m</small>要 {sedimentTime(thick('l2')) / 1e4} 万年</> },
    { id: 'm6', at: [-290 * S, 14.7, 2], ax: 0, className: 'scene-name -translate-y-1/2', style: { opacity: play ? 0 : 1 }, children: '600 m' }, { id: 'm3', at: [-290 * S, 7.5, 2], ax: 0, className: 'scene-name -translate-y-1/2 max-lg:!hidden', style: { opacity: play ? 0 : 1 }, children: '300 m' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="岩壁"
      stage={<Place spot={play ? 'l1r' : pair >= 1 && !all ? 'l1x' : 'l1'} labels={labels} canyon={{ replay: t, mark: play || est ? (est ? [2, 0] : [0, 0]) : P.id }}>
        <PickWall x0={-420} x1={420} onPick={(x, y) => choose(TO_BODY[rockAt(x, y).r])} />
        <Clock t={t} on={play} onAct={setAct} onDone={() => { setPlay(false); setPlayed(true) }} />
        {right && !play && !est && <Trace pts={P.line} />}
        {!play && <Staff x={-296} />}
      </Place>}
      lesson={<LessonBlock no="1" title="谁先谁后" concept="下面的先来，切过别人的后到" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>沉积岩是一层一层沉积出来的。没有被翻转过的话，<b className="text-white">下面的先形成，上面的后形成</b>。</p>
          <p className="mt-3">岩浆挤进岩石里凝成岩脉，岩脉比它切穿的岩石新。断层比被它错开的岩石新。盖在断层上面、没有被错开的岩层，又比断层新。</p>
          <p className="mt-3">花岗岩和第 1 层之间有一道凹凸不平的面，叫<b className="text-white">不整合面</b>：花岗岩露出地面、被削平以后，才盖上沉积岩。这中间有一大段时间没有留下记录。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这是一道示意的峡谷，岩层的厚度和次序是为了看得清楚编排的。</p>
        </>} />}
      finale={T.finale && <Fin top="先后排好了" big="下老上新；切过别人的比被切的新；盖住别人的比被盖的新" again="再看看岩壁" onAgain={() => T.setFinale(false)}>三条规则能排出先后，却说不出各是多少年前。用厚度估时间也靠不住：大部分时间没有留下沉积，或者留下的又被冲走了。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          {est ? <Big sym="时间 = 厚度 ÷ 沉积速率" value={String(sedimentTime(thick('l2')) / 1e4)} unit="万年" /> : <Big sym="先形成的是" value={<span className="text-[30px]">{right ? BODY[pick as Body] : '？'}</span>} unit="" />}
          {right && !est && <div className="mt-4"><Line>{P.why}</Line></div>}
          {est && <>
            <H>第 2 层石灰岩</H>
            <div className="grid grid-cols-2 gap-2"><ParamTile symbol="h" value={String(thick('l2'))} unit="m · 厚度" /><ParamTile symbol="v" value={String(RATE)} unit="cm/千年 · 沉积速率（示意）" /></div>
            <Note>按同样的速率，五套沉积岩一共 {TOTAL_THICK} m，只要 {sedimentTime(TOTAL_THICK) / 1e4} 万年。后面会量出来，它们其实跨了约五亿年。用厚度估时间，只能估出一个偏小的数。</Note>
          </>}
          <H>排好的先后（从老到新）</H>
          <ol className="flex flex-col gap-1.5 text-[14px]">
            {PAIRS.map((p, i) => { const ok = i < pair || (i === pair && right), a = order(p.a, p.b), b = a === p.a ? p.b : p.a; return <li key={i} className={`flex items-center justify-between rounded-xl bg-white/8 px-3 py-2 ${ok ? '' : 'opacity-45'}`}><span>{ok ? <><b className="text-[#7fe3d4]">{BODY[a]}</b><span className="mx-1.5 text-white/50">早于</span>{BODY[b]}</> : `${BODY[p.a]} 和 ${BODY[p.b]}`}</span></li> })}
          </ol>
          {!est && <><H>各层的厚度</H><div className="grid grid-cols-5 gap-1.5 text-center text-[12px] text-white/60">{LKEYS.map(k => <div key={k} className="rounded-lg bg-white/8 py-1.5"><div className="text-[15px] font-semibold text-white tabular-nums">{thick(k)}</div>第 {k[1]} 层</div>)}</div><p className="mt-1 text-right text-[12px] text-white/50">单位 m</p></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'pair'} pulse={next === 'pair'} onClick={nextPair} disabled={!right || pair >= 3 || play}>下一对</LabButton>
        <LabButton primary={next === 'replay'} pulse={next === 'replay'} onClick={replay} disabled={play}>重演一遍</LabButton>
        <LabButton primary={next === 'est'} pulse={next === 'est'} onClick={estimate} disabled={play}>用厚度估时间</LabButton>
      </>}
      extras={<Control label="哪个先形成"><Ask on={next === 'pick'} any><Segmented label="哪个先形成" pulse={next === 'pick'} want={next === 'pick' ? order(P.a, P.b) : null} value={pick} disabled={play || right} onChange={k => choose(k as Body)} options={[P.a, P.b].map(k => ({ value: k, label: BODY[k] }))} /></Ask></Control>}
    />
  )
}
