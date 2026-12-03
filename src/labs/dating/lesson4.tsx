// 给地球测年龄 · 第 4 课 碳十四：四件样品各取一点，测碳-14 还剩现代水平的百分之几，算年龄；再看曲线的尽头。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { onRim } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { C14, MEASURED, T_C14, c14Age, tens, type CKey } from './physics'
import { OnRim } from './rim'
import Scene4, { CK, SRC, type Data4 } from './scene4'
import { Ask, Big, Fin, H, Line, Note, Nu, useArrows, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'twig', text: '测一根刚折下的树枝', note: '100%，年龄是 0' },
  { id: 'log', text: '测洞口的古木', note: `剩 78%，约 ${tens(c14Age('log'))} 年` },
  { id: 'coal', text: '测火塘里的炭屑', note: `剩 25%，两个半衰期，${c14Age('coal')} 年` },
  { id: 'bone', text: '测第 4 层里的恐龙骨头', note: '测不出碳-14' },
  { id: 'end', text: '看曲线的尽头：剩 0.1% 时过了多久', note: '约 5.7 万年，再老就量不准了' },
]
const ageText = (k: CKey) => (C14[k].f === 0 ? '测不出' : `${k === 'log' ? '约 ' : ''}${tens(c14Age(k))} 年`)
/** 碳-14 从哪儿来：高空生成，进叶子，进动物，死后只减不增 */
function Source() {
  const t = { fill: 'rgb(255 255 255 / 0.82)', fontSize: 12.5 }, a = { stroke: 'rgb(255 255 255 / 0.5)', strokeWidth: 1.6, markerEnd: 'url(#dt-ar)', fill: 'none' }
  return <svg viewBox="0 0 330 132" className="w-full" role="img" aria-label="碳-14 在高空生成，经光合作用进入植物，再进入动物">
    <defs><marker id="dt-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8Z" fill="rgb(255 255 255 / 0.6)" /></marker></defs>
    <circle cx="26" cy="22" r="4" fill="#cfd8dc" /><path d="M33 23 62 27" {...a} /><text x="6" y="11" {...t}>中子</text>
    <circle cx="82" cy="30" r="14" fill="#5a8fd8" /><text x="82" y="34.5" textAnchor="middle" {...t} fill="#fff" fontSize={12}>¹⁴N</text><path d="M99 30h34" {...a} />
    <circle cx="152" cy="30" r="14" fill="#f0a63c" /><text x="152" y="34.5" textAnchor="middle" {...t} fill="#2a1a04" fontSize={12}>¹⁴C</text><text x="176" y="26" {...t}>在高空生成，</text><text x="176" y="42" {...t}>变成二氧化碳</text>
    <path d="M146 46 112 72" {...a} /><path d="M60 98c0-18 16-28 40-28 2 22-10 36-32 34M62 102c8-12 18-20 30-26" fill="#6f9a44" fillOpacity="0.85" stroke="#b8d98a" strokeWidth="1.4" /><text x="78" y="124" textAnchor="middle" {...t}>光合作用</text>
    <path d="M108 92h40" {...a} /><path d="M160 112V96c0-6 4-9 10-9h22l8-11 3-7 3 7 7 2-5 6-5 13v15M170 112V98M194 112V98" fill="none" stroke="#e2c59a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><text x="184" y="127" textAnchor="middle" {...t}>沿食物链</text>
    <text x="226" y="92" {...t} fill="#ffe9a8">活着：不断补充</text><text x="226" y="110" {...t} fill="#ffe9a8">死后：只减不增</text>
  </svg>
}

export default function Lesson4() {
  const [k, setK] = useState<CKey>('twig'), [busy, setBusy] = useState(false), [run, setRun] = useState(0), [measured, setMeasured] = useState<CKey[]>([]), [aged, setAged] = useState<CKey[]>([]), [rows, setRows] = useState<CKey[]>([]), [end, setEnd] = useState(false), [cursor, setCursor] = useState<number | null>(null)
  const T = useTasks('gewu:dating:4', TASKS), m = measured.includes(k), a = aged.includes(k), r = rows.includes(k), dead = C14[k].f === 0, all = rows.length === 4
  useEffect(() => { if (cursor === null) return; const t = setTimeout(() => setCursor(null), 4000); return () => clearTimeout(t) }, [cursor])
  const pick = (v: CKey) => { if (!busy) setK(v) }
  const take = () => { if (busy || m) return; setRun(n => n + 1); setBusy(true) }
  const taken = () => { setBusy(false); setMeasured(v => (v.includes(k) ? v : [...v, k])) }
  const calc = () => { if (m && !a && !dead) setAged(v => [...v, k]) }
  const third = () => { if (!all) { if (r || !(a || (dead && m))) return; const n = [...rows, k]; setRows(n); T.check(id => n.includes(id as CKey)); return } setEnd(true); T.check(id => id === 'end') }
  const resetAll = () => { setK('twig'); setBusy(false); setMeasured([]); setAged([]); setRows([]); setEnd(false); setCursor(null); T.reset() }
  const want = CK.find(x => !rows.includes(x)) ?? null, S = C14[k]
  const { hint, next }: { hint: string; next: 'pick' | 'take' | 'calc' | 'third' | null } = (() => {
    if (busy) return { hint: '取样，送去数碳-14…', next: null }
    if (all) return end ? { hint: '可以在屏幕上点曲线，读任意一点。', next: null } : { hint: '看曲线的尽头：剩 0.1% 时过了多久', next: 'third' }
    if (want && r) return { hint: `换成${C14[want].long}`, next: 'pick' }
    if (!m) return { hint: `取一点${S.long}，测碳-14 还剩多少`, next: 'take' }
    if (dead) return { hint: '一个碳-14 也数不到。记录下来', next: 'third' }
    if (!a) return { hint: `还剩现代水平的 ${S.f * 100}%：算出年龄`, next: 'calc' }
    return { hint: `${ageText(k)}，记录下来`, next: 'third' }
  })()
  useSpace(() => { if (next === 'take') take(); else if (next === 'calc') calc(); else if (next === 'third') third() }); useArrows(CK, k, pick)
  const d: Data4 = { k, measured, aged, end, cursor }, up: Record<CKey, number> = { twig: 0.3, log: 0.3, coal: 0.2, bone: 0.12 }
  const labels: Label[] = CK.map((x): Label => ({ id: x, at: onRim('cave', SRC[x][0], SRC[x][1] + up[x], SRC[x][2]), ax: 0.5, className: 'scene-tag -translate-y-full', style: { fontSize: 15, ...(x === k ? { background: '#ffe9a8' } : null) }, children: <>{x === 'twig' ? '活树的枝' : x === 'bone' ? '恐龙骨（第 4 层）' : C14[x].name}{rows.includes(x) && <small className="ml-1.5 mr-0!">{ageText(x)}</small>}</> }))
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="取样和测量"
      stage={<Place spot="l4" labels={labels} env={0.6} sun={4.2} light={{ key: 0, fill: 0.9, wash: 0, warm: { at: onRim('cave', 0.4, 2.3, 2.6), power: 42, color: '#ffdcb0', dist: 18 } }}><OnRim place="cave"><Scene4 d={d} run={run} busy={busy} onDone={taken} onPick={pick} onRead={setCursor} /></OnRim></Place>}
      lesson={<LessonBlock no="4" title="碳十四：管几万年" concept="生物一死，碳十四的钟开始走" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>宇宙射线里的中子打到大气里的氮-14 上，生成碳-14：<Nu a={14} s="N" /> + n → <Nu a={14} s="C" /> + <Nu a={1} s="H" />。碳-14 会衰变，又变回氮-14：<Nu a={14} s="C" /> → <Nu a={14} s="N" /> + e。</p>
          <p className="mt-3">植物光合作用吸进二氧化碳，动物吃植物，所以活着的生物体里碳-14 占的比例和大气里一样。死后不再交换，碳-14 只减不增，每 {T_C14} 年少一半。</p>
          <p className="mt-3">由剩下的比例 f 求年龄，取对数：t = {T_C14} × lg(1/f) ÷ lg 2。</p>
          <p className="mt-3 text-[13.5px] text-white/65">适合量约五万年以内的、曾经活过的东西。几件样品的比例是示意值。</p>
        </>} />}
      finale={T.finale && <Fin top="四件样品都测过了" big="碳十四的钟从生物死亡的那一刻开始走" again="再看看曲线" onAgain={() => T.setFinale(false)}>它适合量几百年到约五万年。更老的东西里碳-14 早就测不出来了，要换半衰期长得多的钟。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <Big sym={a ? 't = 5730 × lg(1/f) ÷ lg 2' : 'f'} value={!m ? '—' : dead ? <span className="text-[30px]">测不出</span> : a ? tens(c14Age(k)) : S.f * 100} unit={!m || dead ? '' : a ? '年' : '% · 现代水平'} />
          <H>{S.long}</H>
          <div className="grid grid-cols-2 gap-2"><ParamTile symbol="f" value={!m ? '—' : dead ? '< 0.1%' : `${S.f * 100}%`} unit="碳-14 还剩多少" /><ParamTile symbol="t / T" value={a ? String(+(c14Age(k) / T_C14).toFixed(2)) : '—'} unit={`过了几个半衰期（T = ${T_C14} 年）`} /></div>
          {dead && m && <Note>这一层约 {MEASURED.ashB.toFixed(2)} 亿年，是两万八千多个碳-14 的半衰期，一个原子也剩不下。岩石更不行：它从来没有活过。碳十四只能量曾经活过的东西。</Note>}
          {rows.length > 0 && <><H>记录</H><div className="flex flex-col gap-1">{rows.map(x => <Line key={x} className="flex justify-between py-1!"><span>{C14[x].name}</span><span><span className="mr-3 text-white/60">{C14[x].f ? `${C14[x].f * 100}%` : '—'}</span><b className="text-[#7fe3d4]">{ageText(x)}</b></span></Line>)}</div></>}
          {!(dead && m) && <><H>碳-14 从哪儿来</H><div className="rounded-xl bg-white/8 px-2 py-2"><Source /></div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'take'} pulse={next === 'take'} onClick={take} disabled={busy || m}>取样测量</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={calc} disabled={busy || !m || a || dead}>算出年龄</LabButton>
        <LabButton primary={next === 'third'} pulse={next === 'third'} onClick={third} disabled={busy || (all ? end : r || !(a || (dead && m)))}>{all ? '看曲线的尽头' : '记录'}</LabButton>
      </>}
      extras={<Control label="样品"><Ask on={next === 'pick'}><Segmented label="样品" pulse={next === 'pick'} want={next === 'pick' ? want : null} value={k} disabled={busy} onChange={pick} options={CK.map(x => ({ value: x, label: C14[x].name }))} /></Ask></Control>}
    />
  )
}
