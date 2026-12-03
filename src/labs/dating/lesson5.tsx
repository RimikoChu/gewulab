// 给地球测年龄 · 第 5 课 铀铅：先数衰变链有几次 α、几次 β；再从五处样品各挑一粒锆石，测铅和铀的原子数之比，算年龄。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { inRoom } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CHAIN238, T_U235, T_U238, UPB, age235, age238, decayCounts, yi, type UKey } from './physics'
import Scene5, { LENS, LR, MIC, MS, UK } from './scene5'
import { Ask, Big, Fin, H, Line, Note, useArrows, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const N = decayCounts(92, 238, 82, 206), THREE3: UKey[] = ['ashA', 'dyke', 'ashB']
const TASKS: Task[] = [
  { id: 'chain', text: '数铀-238 到铅-206 有几次衰变', note: `${N.alpha} 次 α，${N.beta} 次 β` },
  { id: 'base', text: '测基底的锆石，用两只钟算年龄', note: `都是 ${yi(age238('base'))} 亿年` },
  { id: 'three', text: '测火山灰甲、岩脉、火山灰乙', note: THREE3.map(k => yi(age238(k))).join('、') + ' 亿年' },
  { id: 'sand', text: '测第 1 层砂岩里的一粒锆石', note: `也是 ${yi(age238('sand'))} 亿年` },
  { id: 'ask', text: '砂岩是 16.9 亿年前沉积的吗？', note: '不是，锆石是从基底冲下来的' },
]
/** 钟归零：左边锆石正在岩浆里长，铀进得去、铅进不去；右边过了很久，里面的铀有一部分变成了铅 */
function Zero({ ratio }: { ratio: number }) {
  const t = { fill: 'rgb(255 255 255 / 0.82)', fontSize: 12.5 }, box = 'M0 -44 24 -24V24L0 44-24 24V-24Z', dots = [[0, -28], [-11, -15], [11, -15], [-11, 1], [11, 1], [0, 13], [0, -7], [-11, 22], [11, 22], [0, 31]], pb = Math.round(dots.length * ratio / (1 + ratio))
  return <svg viewBox="0 0 300 128" className="w-full" role="img" aria-label="锆石结晶时收进铀，把铅挡在外面；后来晶体里的铀逐渐变成铅">
    <rect x="4" y="4" width="132" height="104" rx="10" fill="#a8401c" fillOpacity="0.55" /><g transform="translate(70 56)"><path d={box} fill="#f0cf92" fillOpacity="0.35" stroke="#f6dfb2" strokeWidth="1.6" />{dots.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="#8ff06a" />)}</g>
    {[[18, 30], [22, 74], [118, 24], [122, 64], [108, 94]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="#c3ccd1" />)}<path d="M112 48 98 52M100 46l-3 6.500 6.500 2.500" stroke="#8ff06a" strokeWidth="1.6" fill="none" /><circle cx="118" cy="46" r="4" fill="#8ff06a" />
    <path d="M144 56h24m-7-6 7 6-7 6" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1.8" fill="none" /><g transform="translate(212 56)"><path d={box} fill="#f0cf92" fillOpacity="0.35" stroke="#f6dfb2" strokeWidth="1.6" />{dots.map(([x, y], i) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill={i < pb ? '#c3ccd1' : '#8ff06a'} />)}</g>
    <circle cx="252" cy="40" r="4" fill="#8ff06a" /><text x="261" y="44.500" {...t}>铀</text><circle cx="252" cy="64" r="4" fill="#c3ccd1" /><text x="261" y="68.500" {...t}>铅</text><text x="70" y="123" textAnchor="middle" {...t}>结晶：钟归零</text><text x="212" y="123" textAnchor="middle" {...t}>后来：铀变成铅</text>
  </svg>
}
const order = [...UK]

export default function Lesson5() {
  const [k, setK] = useState<UKey>('base'), [lit, setLit] = useState(0), [counting, setCounting] = useState(false), [sel, setSel] = useState<number | null>(null), [look, setLook] = useState(false)
  const [busy, setBusy] = useState<0 | 1 | 2>(0), [run, setRun] = useState(0), [measured, setMeasured] = useState<UKey[]>([]), [aged, setAged] = useState<UKey[]>([]), [checked, setChecked] = useState<UKey[]>([]), [ans, setAns] = useState<'' | 'yes' | 'no'>('')
  const T = useTasks('gewu:dating:5', TASKS), chain = lit === CHAIN238.length, m = measured.includes(k), a = aged.includes(k), c = checked.includes(k), ask = aged.length === UK.length, S = UPB[k]
  useEffect(() => { if (!counting) return; const t = setInterval(() => setLit(n => { if (n + 1 >= CHAIN238.length) { clearInterval(t); setCounting(false) } return Math.min(CHAIN238.length, n + 1) }), 330); return () => clearInterval(t) }, [counting])
  useEffect(() => { if (chain) T.check(id => id === 'chain') }, [chain])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!busy) return; const t = setTimeout(() => { if (busy === 1) setBusy(2); else { setBusy(0); setMeasured(v => (v.includes(k) ? v : [...v, k])) } }, busy === 1 ? 1700 : 1500); return () => clearTimeout(t) }, [busy, k])
  const count = () => { setLook(true); setSel(null); setLit(0); setCounting(true) }
  const pick = (v: UKey) => { if (!busy) { setK(v); setLook(false) } }
  const take = () => { if (busy || m || counting) return; setLook(false); setRun(n => n + 1); setBusy(1) }
  const calc = () => { if (!m || a) return; const n = [...aged, k]; setAged(n); T.check(id => (id === 'three' && THREE3.every(x => n.includes(x))) || (id === 'sand' && n.includes('sand'))) }
  const third = () => { if (!chain) { count(); return } if (!a || c) return; setChecked(v => [...v, k]); if (k === 'base') T.check(id => id === 'base') }
  const answer = (v: 'yes' | 'no') => { setAns(v); if (v === 'no') T.check(id => id === 'ask') }
  const resetAll = () => { setK('base'); setLit(0); setCounting(false); setSel(null); setLook(false); setBusy(0); setMeasured([]); setAged([]); setChecked([]); setAns(''); T.reset() }
  const want = order.find(x => !aged.includes(x)) ?? null
  const { hint, next }: { hint: string; next: 'pick' | 'take' | 'calc' | 'third' | 'ask' | null } = (() => {
    if (counting) return { hint: '往左下的大步是 α，往右的小步是 β…', next: null }
    if (!chain) return { hint: '先看墙上的挂图：数一数几次 α 衰变、几次 β 衰变', next: 'third' }
    if (busy === 1) return { hint: '针尖挑起一粒锆石…', next: null }
    if (busy === 2) return { hint: '送进质谱仪，数铅和铀的原子…', next: null }
    if (a && k === 'base' && !c) return { hint: `${yi(age238(k))} 亿年。用铀-235 这只钟再算一次`, next: 'third' }
    if (ask) return ans === 'no' ? { hint: '可以换一处样品，用另一只钟核对。', next: null } : { hint: ans ? '再想想：锆石是在哪儿结晶的？' : '这层砂岩是 16.9 亿年前沉积的吗？', next: 'ask' }
    if (a && want) return { hint: `换成${UPB[want].long}`, next: 'pick' }
    if (!m) return { hint: `从${S.long}里挑一粒锆石，测比值`, next: 'take' }
    return { hint: `铅和铀的比是 ${S.r238.toPrecision(3)}：算出年龄`, next: 'calc' }
  })()
  useSpace(() => { if (next === 'take') take(); else if (next === 'calc') calc(); else if (next === 'third') third() }); useArrows(UK, k, pick)
  const wall = look && !busy, quiz = next === 'ask'
  const labels: Label[] = wall ? [] : [
    { id: 'mic', at: inRoom('l5', MIC[0] + 0.14, 1.0, MIC[2] + 0.2), ax: 0, className: 'scene-tag', style: { fontSize: 14 }, children: '双目显微镜' },
    { id: 'zir', at: inRoom('l5', LENS[0], LENS[1] - LR - 0.015, LENS[2]), ax: 0.5, className: 'scene-tag', style: { fontSize: 15, background: '#ffe9a8' }, children: k === 'sand' ? '砂岩里的锆石，棱角磨圆了' : `${S.long}里的锆石` },
    { id: 'src', at: inRoom('l5', MS[0] - 0.78, 1.73, MS[2]), ax: 0.5, className: 'scene-tag -translate-y-full', style: { fontSize: 14 }, children: '离子源' },
    { id: 'mag', at: inRoom('l5', MS[0] + 0.12, 1.05, MS[2] + 0.1), ax: 0.5, className: 'scene-tag', style: { fontSize: 14 }, children: '电磁铁' },
    { id: 'det', at: inRoom('l5', MS[0] + 0.5, 0.78, MS[2] + 0.2), ax: 0.5, className: 'scene-tag', style: { fontSize: 14 }, children: '探测器' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="测量和计算"
      stage={<Place spot={wall ? 'l5w' : 'l5'} labels={labels} bloom={0.25} light={{ key: 0.75, fill: 0.6, wash: 0.75 }}><InRoom room="l5"><Scene5 d={{ k, measured, aged, checked }} run={run} busy={busy === 1} beamOn={busy === 2} lit={lit} sel={sel} onSel={setSel} onPick={take} /></InRoom></Place>}
      lesson={<LessonBlock no="5" title="铀铅：管几十亿年" concept="岩浆一结晶，铀铅的钟归零" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>铀-238 经过一连串衰变，最后变成稳定的铅-206。质量数少了 238 − 206 = 32，每次 α 衰变少 4，所以是 {N.alpha} 次 α；电荷数应该减到 92 − 16 = 76，实际是 82，差的 6 由 {N.beta} 次 β 衰变补上。</p>
          <p className="mt-3">整条链的快慢由第一步决定，半衰期 {T_U238} 亿年。铀-235 变成铅-207，要 7 次 α、4 次 β，半衰期 {T_U235} 亿年。</p>
          <p className="mt-3">锆石在岩浆里结晶时收进铀，几乎不收铅。后来里面的铅都是铀变来的，所以 t = T × log₂(1 + 铅 ÷ 铀)。</p>
          <p className="mt-3 text-[13.5px] text-white/65">两只钟快慢不同，算出的年龄一样，才靠得住。峡谷和各处的比值是示意的。</p>
        </>} />}
      finale={T.finale && <Fin top="五处样品都测过了" big="铀铅的钟从锆石结晶的那一刻开始走" again="再看看样品" onAgain={() => T.setFinale(false)}>它正好量几亿到几十亿年的岩石。它量出的是晶体结晶的时间，不是晶体后来被埋进沉积岩的时间。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <Big sym={a ? 't = T × log₂(1 + 铅 ÷ 铀)' : '铅-206 ÷ 铀-238'} value={!m ? '—' : a ? yi(age238(k)) : S.r238.toPrecision(3)} unit={!m ? '' : a ? '亿年' : '原子数之比'} />
          <H>{S.long}</H>
          <div className="grid grid-cols-2 gap-2"><ParamTile symbol="铅-206 ÷ 铀-238" value={m ? S.r238.toPrecision(3) : '—'} unit={a ? `${yi(age238(k))} 亿年` : `半衰期 ${T_U238} 亿年`} /><ParamTile symbol="铅-207 ÷ 铀-235" value={c ? S.r235.toPrecision(3) : '—'} unit={c ? `${yi(age235(k))} 亿年` : `半衰期 ${T_U235} 亿年`} /></div>
          {aged.length > 0 && <><H>量出的年龄</H><div className="flex flex-col gap-1">{aged.map(x => <Line key={x} className="flex justify-between py-1!"><span>{UPB[x].long}</span><b className="text-[#7fe3d4]">{yi(age238(x))} 亿年</b></Line>)}</div></>}
          {ans === 'no' ? <Note>这粒锆石是在花岗岩里结晶的，后来花岗岩风化，它被水冲下来、磨圆、埋进砂里。16.9 亿年是花岗岩的年龄，砂岩只会比它年轻。</Note> : aged.length < 3 && <><H>钟从哪一刻开始走</H><div className="rounded-xl bg-white/8 px-2 py-2"><Zero ratio={a ? S.r238 : 0.3} /></div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'take'} pulse={next === 'take'} onClick={take} disabled={!!busy || counting || !chain || m}>挑一粒测</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={calc} disabled={!!busy || !m || a}>算出年龄</LabButton>
        <LabButton primary={next === 'third'} pulse={next === 'third'} onClick={third} disabled={!!busy || counting || (chain && (!a || c))}>{chain ? '另一只钟' : '数衰变次数'}</LabButton>
      </>}
      extras={<Control label={quiz ? '回答' : '样品'}><Ask on={next === 'pick' || quiz} any={quiz}><Segmented<string> label={quiz ? '回答' : '样品'} pulse={next === 'pick' || quiz} want={quiz ? 'no' : next === 'pick' ? want : null} value={quiz ? ans : k} disabled={!!busy || counting} onChange={v => (quiz ? answer(v as 'yes' | 'no') : pick(v as UKey))} options={quiz ? [{ value: 'yes', label: '是' }, { value: 'no', label: '不是' }] : UK.map(x => ({ value: x, label: UPB[x].name }))} /></Ask></Control>}
    />
  )
}
