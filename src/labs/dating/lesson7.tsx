// 给地球测年龄 · 第 7 课 年代表：沿 46 m 的长廊放上五件大事，再压成一天，最后把峡谷的岩层也放上来。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { SHOW } from './exhibits'
import { ERA_COL, ERA_NAME, eraOf } from './gallery'
import { onRim, type SpotKey } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { EARTH, ERAS, EVENTS, MEASURED, PHANEROZOIC, clockOfDay, galleryM, type EKey } from './physics'
import { OnRim } from './rim'
import Scene7, { CLOCK, EK, onClock } from './scene7'
import { Big, Fin, H, Line, Note, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'zircon', text: '放上“已知最老的矿物”', note: '约 44 亿年前，离今天 44 m' },
  { id: 'dino', text: '放上生命迹象、寒武纪、恐龙灭绝', note: '约 35 亿、5.39 亿、0.66 亿年前' },
  { id: 'sapiens', text: '放上“智人出现”', note: '约 30 万年前，离今天只有 3 mm' },
  { id: 'day', text: '压成一天，看各是几点', note: `寒武纪 ${clockOfDay(EVENTS.cambrian.t)}，智人在${clockOfDay(EVENTS.sapiens.t)}` },
  { id: 'rocks', text: '把峡谷的岩层也放上来', note: `基底 ${clockOfDay(MEASURED.base)}：岩壁只记下了后三分之一` },
]
const metre = (t: number) => { const m = galleryM(t); return m < 0.01 ? `${(m * 1000).toFixed(0)} mm` : m < 1 ? `${(m * 100).toFixed(0)} cm` : `${+m.toFixed(2)} m` }
const DAY_SEC = 6
const SHOW_NAME = { trilobite: ['三叶虫', 1.02], fern: ['蕨类', 0.96], track: ['恐龙脚印', 0.24], tool: ['石器', 0.74] } as const
export default function Lesson7() {
  const [put, setPut] = useState<EKey[]>([]), [sel, setSel] = useState<EKey | null>(null), [run, setRun] = useState(false), [day, setDay] = useState(false), [rocks, setRocks] = useState(false), [look, setLook] = useState<SpotKey>('l7'), [cursor, setCursor] = useState<number | null>(null), [now, setNow] = useState(0), hour = useRef(0)
  const T = useTasks('gewu:dating:7', TASKS), todo = EK.find(k => !put.includes(k)) ?? null
  useEffect(() => {
    if (!run) return; const t0 = performance.now(); let id = 0, last = -1
    const f = (t: number) => { const u = Math.min(1, (t - t0) / 1000 / DAY_SEC); hour.current = 24 * u; const q = Math.floor(u * 60); if (q !== last) { last = q; setNow(24 * u) } if (u < 1) id = requestAnimationFrame(f); else { setRun(false); setDay(true); T.check(x => x === 'day') } }
    id = requestAnimationFrame(f); return () => cancelAnimationFrame(id)
  }, [run])   // eslint-disable-line react-hooks/exhaustive-deps
  const place = () => { if (!todo || run) return; const n = [...put, todo]; setPut(n); setSel(todo); setCursor(null); setLook(EVENTS[todo].t > 20 ? 'l7a' : EVENTS[todo].t > 1 ? 'l7' : 'l7b'); T.check(id => id === todo) }
  const press = () => { if (run || todo) return; setSel(null); setCursor(null); hour.current = 0; setLook('l7d'); setRun(true) }
  const canyon = () => { if (!day || run) return; setRocks(true); setSel(null); setCursor(null); setLook('l7c'); T.check(id => id === 'rocks') }
  const resetAll = () => { setPut([]); setSel(null); setRun(false); setDay(false); setRocks(false); setLook('l7'); setCursor(null); hour.current = 0; T.reset() }
  const { hint, next }: { hint: string; next: 'place' | 'press' | 'canyon' | null } = run ? { hint: '46 亿年压成一天，大钟开始走…', next: null }
    : todo ? { hint: put.length ? `放上下一件事：${EVENTS[todo].name}，${EVENTS[todo].say}` : `1 m 代表 1 亿年。放上第一件事：${EVENTS[todo].name}，${EVENTS[todo].say}`, next: 'place' }
      : !day ? { hint: '五件事都放好了：把 46 亿年压成一天', next: 'press' } : !rocks ? { hint: '把峡谷里量出年龄的岩层也放上来', next: 'canyon' } : { hint: '点长廊上任意一处，读那是多少年前。', next: null }
  useSpace(() => { if (next === 'place') place(); else if (next === 'press') press(); else if (next === 'canyon') canyon() })
  const g = (x: number, y: number, z: number) => onRim('gallery', x, y, z), L = (id: string, at: [number, number, number], children: React.ReactNode, key = false, ax = 0.5, cls = ''): Label => ({ id, at: g(...at), ax, className: `scene-tag -translate-y-full${key ? ' key' : ''} ${cls}`, style: { fontSize: 14 }, children })
  const dial = look === 'l7d'
  const SHOWN = (Object.keys(SHOW) as (keyof typeof SHOW)[]).map(k => L(`s${k}`, [SHOW[k][0], SHOW_NAME[k][1], SHOW[k][2] + (k === 'track' ? 0.4 : 0)], SHOW_NAME[k][0], false, 0.5, k === 'fern' ? 'max-lg:!hidden' : ''))
  const labels: Label[] = dial ? [
    ...(run ? [L('now', [CLOCK.x, CLOCK.y + 1.12, CLOCK.z], <b className="tabular-nums">{`${Math.floor(now)}:${String(Math.floor(now % 1 * 60)).padStart(2, '0')}`}</b>, true)] : []),
    ...(['zircon', 'life', 'cambrian', 'dino'] as const).filter(k => day || now / 24 >= 1 - EVENTS[k].t / EARTH).map((k): Label => { const p = onClock(EVENTS[k].t, k === 'dino' ? 1.22 : 1.14), r = k === 'zircon' || k === 'life'; return { id: k, at: g(...p), ax: r ? 0 : 1, className: 'scene-tag -translate-y-1/2', style: { fontSize: 14 }, children: <>{EVENTS[k].name}<small className="ml-1.5 mr-0!">{clockOfDay(EVENTS[k].t)}</small></> } }),
    ...(day ? [{ id: 'sap', at: g(CLOCK.x - CLOCK.sub - 0.12, CLOCK.suby, CLOCK.z + 0.1), ax: 1, className: 'scene-tag -translate-y-1/2', style: { fontSize: 14 }, children: <>智人出现<small className="ml-1.5 mr-0!">{clockOfDay(EVENTS.sapiens.t)}</small></> }] as Label[] : []),
  ] : [
    ...(look === 'l7' ? [L('pre', [0, 0.9, -24], ERA_NAME.pre, true), L('pal', [0.45, 0.16, -3.9], ERA_NAME.pal), L('mes', [0.45, 0.16, -1.5], ERA_NAME.mes), ...SHOWN, L('earth', [-1.3, 0.6, -EARTH], '地球形成', false, 1)] : []),
    ...(look === 'l7b' ? [L('cen', [0.1, 0.12, -0.33], ERA_NAME.cen), L('mes', [0.1, 0.12, -1.5], ERA_NAME.mes)] : []),
    ...(look === 'l7a' ? [] : []),
    ...(cursor !== null ? [L('cur', [0, 0.72, -cursor], <><b>{cursor.toFixed(1)} 亿年前</b><small className="ml-1.5 mr-0!">{ERA_NAME[eraOf(cursor)]} · {clockOfDay(cursor)}</small></>, true)] : []),
  ]
  const E = sel && EVENTS[sel]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="年代长廊"
      stage={<Place spot={look} labels={labels}><OnRim place="gallery"><Scene7 put={put} day={day} rocks={rocks} hour={hour} cursor={cursor} />
        <mesh position={[0, 0.07, -EARTH / 2]} rotation-x={-Math.PI / 2} onClick={e => { if (e.delta > 6 || run) return; e.stopPropagation(); setSel(null); setCursor(Math.min(EARTH, Math.max(0, -e.eventObject.parent!.worldToLocal(e.point.clone()).z))) }}><planeGeometry args={[2, EARTH]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
      </OnRim></Place>}
      lesson={<LessonBlock no="7" title="地球的年代表" concept="把 46 亿年压成一天，人类在最后几秒" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>把各地的岩层都这样排先后、量年龄，就得到地质年代表。{EARTH} 亿年里，寒武纪以前的一大段叫前寒武纪，以后依次是古生代、中生代、新生代。</p>
          <p className="mt-3">三条界线约在 {ERAS.map(e => e.t).join(' 亿、')} 亿年前。古生代早期海里的无脊椎动物空前繁盛，晚期蕨类植物繁盛；中生代是恐龙的时代；新生代哺乳动物和被子植物繁盛。</p>
          <p className="mt-3">压成一天：时刻 = 24 时 × (1 − 距今年数 ÷ 46 亿)。</p>
          <p className="mt-3">地球约 46 亿年的年龄，是用和地球同时形成的陨石量出来的。</p>
        </>} />}
      finale={T.finale && <Fin top="年代表排好了" big={`地球约有 46 亿年的历史，将近九成是前寒武纪`} again="再看看长廊" onAgain={() => T.setFinale(false)}>我们熟悉的那些化石，三叶虫、恐龙、哺乳动物，都挤在最后的五亿多年里。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          {cursor !== null ? <Big sym={ERA_NAME[eraOf(cursor)]} value={cursor.toFixed(1)} unit="亿年前" /> : E ? <Big sym={E.name} value={E.t < 0.01 ? '30' : E.t < 1 ? '6600' : String(E.t)} unit={E.t < 1 ? '万年前（约）' : '亿年前（约）'} /> : rocks ? <Big sym="峡谷的基底" value={clockOfDay(MEASURED.base)} unit="一天里的时刻" /> : <Big sym="地球的年龄" value={String(EARTH)} unit="亿年（约）" />}
          {(E || cursor !== null) && <div className="mt-4 grid grid-cols-2 gap-2"><ParamTile symbol="离今天" value={metre(E ? E.t : cursor!)} unit="1 m = 1 亿年" /><ParamTile symbol="压成一天" value={day ? clockOfDay(E ? E.t : cursor!) : '—'} unit="地球形成是 0:00" /></div>}
          {sel === 'zircon' && <Note>找到的最老的矿物约 44 亿年，更老的岩石早被地壳的运动和风化翻新了。地球 46 亿年的年龄，是用和地球同时形成的陨石量出来的。</Note>}
          {rocks && cursor === null && <Note>600 m 高的岩壁，最底下的基底也只有 {MEASURED.base.toFixed(1)} 亿年。它只记下了地球后三分之一的历史，中间还缺了许多。</Note>}
          <H>四段各占多少</H>
          <div className="flex h-6 overflow-hidden rounded-lg">{([['pre', EARTH, ERAS[0].t], ['pal', ERAS[0].t, ERAS[1].t], ['mes', ERAS[1].t, ERAS[2].t], ['cen', ERAS[2].t, 0]] as const).map(([k, a, b]) => <span key={k} style={{ width: `${(a - b) / EARTH * 100}%`, background: ERA_COL[k] }} className="grid place-items-center overflow-hidden text-[12px] whitespace-nowrap text-white">{k === 'pre' ? `前寒武纪 ${(100 * (1 - PHANEROZOIC)).toFixed(0)}%` : ''}</span>)}</div>
          <div className="mt-1.5 flex justify-end gap-3 text-[12px] text-white/70">{(['pal', 'mes', 'cen'] as const).map(k => <span key={k} className="flex items-center gap-1"><i className="inline-block size-2.5 rounded-sm" style={{ background: ERA_COL[k] }} />{ERA_NAME[k]}</span>)}</div>
          {day && !E && cursor === null && !rocks && <><H>压成一天</H><div className="flex flex-col gap-1">{EK.map(k => <Line key={k} className="flex justify-between py-1!"><span>{EVENTS[k].name}</span><b className="text-[#7fe3d4]">{clockOfDay(EVENTS[k].t)}</b></Line>)}</div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'place'} pulse={next === 'place'} onClick={place} disabled={!todo || run}>放上下一件事</LabButton>
        <LabButton primary={next === 'press'} pulse={next === 'press'} onClick={press} disabled={!!todo || run}>压成一天</LabButton>
        <LabButton primary={next === 'canyon'} pulse={next === 'canyon'} onClick={canyon} disabled={!day || run || rocks}>放上峡谷的岩层</LabButton>
      </>}
      extras={<Control label="看哪儿"><Segmented<SpotKey> label="看哪儿" value={look === 'l7c' ? 'l7' : look} disabled={run} onChange={v => { setLook(v); setSel(null); setCursor(null) }} options={[{ value: 'l7', label: '长廊' }, { value: 'l7a', label: '远端' }, { value: 'l7b', label: '近端' }, { value: 'l7d', label: '大钟' }]} /></Control>}
    />
  )
}
