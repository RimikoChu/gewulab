// 医学影像 · 拓展：钡餐、一对反向的光子、磁共振。三个专题共用一页，随堂检测不考。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Z_BA, Z_CA, electronMeV } from './physics'
import { Barium, Mri, Pet } from './scenex'
import { Big, Finale, H, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'ba', text: '钡餐：拍两张片子，再看钡盐遇稀盐酸', note: '钡挡 X 射线强；硫酸钡不溶，所以能喝' },
  { id: 'pet', text: '一对光子：湮灭一次，再攒 200 次', note: '连线交得最密的地方，就是示踪剂聚集的地方' },
  { id: 'mr', text: '磁共振：加磁场，发无线电波，拿近铁钥匙', note: '不用电离辐射；磁场约是地磁场的三万倍' },
]
type Topic = 'ba' | 'pet' | 'mr'
const NAME: Record<Topic, string> = { ba: '钡餐', pet: '一对光子', mr: '磁共振' }
interface Btn { label: string; on: boolean; hot: boolean; go: () => void }

export default function LessonX() {
  const T = useTasks('gewu:imaging:x', TASKS), [tp, setTp] = useState<Topic>('ba')
  const [drunk, setDrunk] = useState(false), [fire, setFire] = useState(false), [film, setFilm] = useState<'plain' | 'ba' | null>(null), [wait, setWait] = useState(false), acid = useStory()
  const one = useStory(), many = useStory(), [field, setField] = useState(false), rf = useStory(), key1 = useStory()
  const ts = useRef<number[]>([]), later = (ms: number, f: () => void) => ts.current.push(window.setTimeout(f, ms))
  useEffect(() => () => ts.current.forEach(clearTimeout), [])
  const n = many.now > 0 ? Math.max(1, Math.round(many.now)) : one.now > 3.2 ? 1 : 0, busy = wait || fire || acid.busy || one.busy || many.busy || rf.busy || key1.busy
  const hold = (ms: number, f: () => void = () => undefined) => { setWait(true); later(ms, () => { setWait(false); f() }) }
  const drink = () => { if (busy || drunk) return; setDrunk(true); hold(2400) }
  const shoot = () => { if (busy) return; setFire(true); setFilm(null); later(900, () => { setFire(false); setFilm(drunk ? 'ba' : 'plain'); hold(900) }) }
  const pour = () => { if (busy) return; acid.reset(); setTimeout(() => acid.play(5.3), 30) }
  const ann = () => { if (busy) return; many.reset(); one.reset(); setTimeout(() => one.play(3.8), 30) }
  const pile = () => { if (busy) return; many.jump(1); setTimeout(() => many.play(200, 42), 30) }
  const mag = () => { if (busy) return; setField(f => !f); key1.reset(); rf.reset(); hold(1900) }
  const wave = () => { if (busy || !field) return; rf.reset(); setTimeout(() => rf.play(3.9), 30) }
  const iron = () => { if (busy || !field) return; key1.reset(); setTimeout(() => key1.play(2.2), 30) }
  const sA = acid.now > 5.2, sM = many.now >= 199.9, sR = rf.now > 3.8, sK = key1.now > 2.1
  useEffect(() => { if (busy) return; T.check(i => i === 'ba' ? sA && film === 'ba' : i === 'pet' ? sM : i === 'mr' && sK && sR) }, [busy, sA, sM, sR, sK, film])   // eslint-disable-line react-hooks/exhaustive-deps
  const clear = () => { ts.current.forEach(clearTimeout); ts.current = []; setWait(false); setDrunk(false); setFire(false); setFilm(null); setField(false); acid.reset(); one.reset(); many.reset(); rf.reset(); key1.reset() }
  const reset = () => { clear(); setTp('ba'); T.reset() }
  const pick = (t: Topic) => { if (busy || t === tp) return; setTp(t); hold(1700) }
  const want = (T.current?.id ?? 'ba') as Topic, live = !busy && !!T.current && tp === want
  const step = tp === 'ba' ? (!drunk ? (film ? 1 : 0) : film !== 'ba' ? 2 : 3) : tp === 'pet' ? (one.now < 3.7 ? 0 : 1) : !field ? 0 : !sR ? 1 : 2
  const btns: Btn[] = tp === 'ba' ? [{ label: '曝光', on: true, hot: step === 0 || step === 2, go: shoot }, { label: '喝下钡餐', on: !drunk, hot: step === 1, go: drink }, { label: '加稀盐酸', on: true, hot: step === 3, go: pour }]
    : tp === 'pet' ? [{ label: '湮灭一次', on: true, hot: step === 0, go: ann }, { label: '攒 200 次', on: one.now > 3.7, hot: step === 1, go: pile }]
    : [{ label: field ? '撤掉磁场' : '加上磁场', on: true, hot: step === 0, go: mag }, { label: '发无线电波', on: field, hot: step === 1, go: wave }, { label: '拿近铁钥匙', on: field, hot: step === 2, go: iron }]
  const hint = T.finale || !T.current ? '三个小专题都看过了。' : busy ? (tp === 'ba' ? (acid.busy ? '看两只烧杯里的白色粉末…' : fire ? '曝光…' : '看画面…') : tp === 'pet' ? (one.busy ? '正电子遇到电子…' : many.busy ? '一条条连线叠起来…' : '看画面…') : '看画面…')
    : tp !== want ? `换到“${NAME[want]}”` : tp === 'ba' ? ['先什么都不喝，拍一张', '胃和周围一样灰，看不出来。喝下钡餐', '钡餐装满了胃。再拍一张', '为什么用硫酸钡？两只烧杯都加稀盐酸'][step]
    : tp === 'pet' ? ['氟-18 放出一个正电子。看它湮灭一次', '一条连线还定不下位置。攒 200 次'][step] : ['氢核朝哪边的都有。加上磁场', '排齐了。用无线电波拨一下', '磁场这么强，把一把铁钥匙拿近看看'][step]
  useEffect(() => { const f = (e: KeyboardEvent) => { if (/^[1-3]$/.test(e.key)) { const b = btns[+e.key - 1]; if (b && b.on) b.go(); e.preventDefault() } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) })
  return <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel={NAME[tp]}
    stage={tp === 'ba' ? <Barium drunk={drunk} fire={fire} film={film} acid={acid} /> : tp === 'pet' ? <Pet one={one} n={n} /> : <Mri field={field} rf={rf} key1={key1} />}
    lesson={<LessonBlock no="拓展" title="三个小专题" concept="拓展内容，随堂检测不考" tasks={TASKS} done={T.done} current={T.current?.id}
      theory={<>
        <p><b>钡餐</b>　硫酸钡不溶于水，也不溶于胃里的盐酸，不会被吸收。碳酸钡会溶：</p>
        <p className="mt-1 text-center text-[13.5px]">BaCO₃ + 2HCl = BaCl₂ + H₂O + CO₂↑</p>
        <p className="mt-1">放出的钡离子有毒，所以不能用碳酸钡。</p>
        <p className="mt-2"><b>一对光子</b>　正电子和电子一起消失，质量按 E = mc² 变成两个光子的能量，方向相反。</p>
        <p className="mt-2"><b>磁共振</b>　身体里水多，水分子里有氢原子核。在强磁场里用无线电波去拨它们，再接收发回来的信号成像。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三个小专题都看过了" title="看不清，就想办法让它显出来" text="加一种挡射线的东西，数一对同时到的光子，或者换成磁场和无线电波，都是为了把要看的和周围分开。" notes="氢核的大小和排列是示意，真实的要乱得多。" />}
    panel={<Glass className="px-4 py-4">
      {tp === 'ba' && <><Big label="钡的原子序数" value={Z_BA} /><H>为什么显得出来</H><div className="flex flex-col gap-1"><Row name="软组织" text="主要是碳、氢、氧，原子序数小，挡得少" wide /><Row name="骨里的钙" text={`原子序数 ${Z_CA}，挡得多`} wide /><Row name="钡" text={`原子序数 ${Z_BA}，挡得更多`} on={drunk} wide /></div><H>为什么是硫酸钡</H><div className="flex flex-col gap-1"><Row name="硫酸钡" text={sA ? '加稀盐酸不溶，不会被吸收' : '加稀盐酸看看'} seen={sA} wide /><Row name="碳酸钡" text={sA ? '溶了，放出有毒的钡离子，不能用' : '加稀盐酸看看'} seen={sA} wide /></div></>}
      {tp === 'pet' && <><Big label="连线" value={n} unit="条" /><H>能量从哪里来</H><div className="flex flex-col gap-1"><Row name="电子质量" text="9.11 × 10⁻³¹ kg" wide /><Row name="E = mc²" text={`${electronMeV().toFixed(3)} MeV`} on={n > 0} wide /><Row name="两个光子" text="方向相反，每个 0.511 MeV" seen={n > 0} wide /></div><H>怎么定位置</H><p className="text-[13.5px] leading-relaxed text-white/80">相对的两处同时响一次，湮灭就发生在它们的连线上。连线多了，交得最密的地方最亮。</p></>}
      {tp === 'mr' && <><Big label="磁场" value={field ? '约 1.5' : '0'} unit="T" /><H>比一比</H><div className="flex flex-col gap-1"><Row name="地磁场" text="约 5 × 10⁻⁵ T" /><Row name="磁共振" text="约 1.5 T，是地磁场的三万倍左右" on={field} /></div><H>用的是什么</H><p className="text-[13.5px] leading-relaxed text-white/80">磁场和无线电波，不用电离辐射。磁场一直很强，铁质的东西会被猛地吸过去，不能带进去。</p></>}
    </Glass>}
    actions={<>{btns.map(b => <LabButton key={b.label} primary={live && b.hot} pulse={live && b.hot} disabled={busy || !b.on} onClick={b.go}>{b.label}</LabButton>)}</>}
    extras={<Control label="专题"><Segmented label="专题" pulse={!busy && !!T.current && tp !== want} want={want} disabled={busy} value={tp} onChange={t => pick(t as Topic)} options={(['ba', 'pet', 'mr'] as Topic[]).map(t => ({ value: t, label: NAME[t] }))} /></Control>}
  />
}
