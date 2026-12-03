// 给地球测年龄 · 拓展课：三个小专题。一年一圈（数年轮、和古木对上）、数原子（不等它衰变）、月亮上的年轻岩石。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { gy } from './gallery'
import { YARD, inRoom, onRim } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { MEASURED, MOON, NARROW, RINGS, atomsC14, clockOfDay, yi } from './physics'
import { OnRim } from './rim'
import { Counting, MoonCase, Rings, STRIP } from './scenex'
import { Ask, Fin, H, Line, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

type Sub = 'ring' | 'atom' | 'moon'
const SUBS: Record<Sub, { name: string; title: string; steps: string[]; hints: string[]; end: string; say: string; sec: number[] }> = {
  ring: { name: '一年一圈', title: '树每长一年，多一圈年轮', steps: ['往里数年轮', '和古木对上'], hints: ['从树皮往里数，找一圈特别窄的年轮', '把古木的年轮条滑过来，找同样的花纹'], sec: [4200, 2000], end: '两截木头接上了：古木伸向更早的年代。',
    say: '春夏长得快，颜色浅；秋天长得慢，颜色深，一浅一深是一年。旱年的一圈特别窄。把活树、老房子的木料、埋在地下的古木按宽窄的花纹一段段接起来，就能往回数很多年，还能用来校准碳十四的结果。' },
  atom: { name: '数原子', title: '不等它衰变，直接数原子', steps: ['等一小时', '直接数原子'], hints: ['1 mg 现代的碳：先等一小时，看衰变几个', '换个办法：把里面的碳-14 原子一个个数出来'], sec: [3600, 3400], end: '同一份样品：等一小时不到 1 个，数原子有约 6000 万个。',
    say: '1 mg 现代的碳里约有 6000 万个碳-14 原子，可是它们衰变得很慢，一小时还不到 1 个。加速器质谱仪不等衰变，直接数原子，所以芝麻大的样品就够了。' },
  moon: { name: '月球岩石', title: '月球上约 20 亿年前还有岩浆', steps: ['放上月岩的牌子', '和基底比一比'], hints: ['展柜里是月球的玄武岩（模型）：把它的年龄放上长廊', '再放上峡谷基底的牌子，比一比谁老'], sec: [1300, 1300], end: '月岩在 20 m 处，比峡谷的基底还早约 3 亿年。',
    say: '嫦娥五号从月球带回玄武岩，用铅的同位素测出约 20 亿年。玄武岩是岩浆凝成的，所以那时候月球上还有火山活动。' },
}
const ORDER: Sub[] = ['ring', 'atom', 'moon']
const TASKS: Task[] = ORDER.map(k => ({ id: k, text: { ring: '一年一圈：数年轮，和古木对上', atom: '数原子：等一小时，再直接数', moon: '月球岩石：放上长廊，和基底比' }[k], note: SUBS[k].title }))

export default function LessonX() {
  const [sub, setSub] = useState<Sub>('ring'), [st, setSt] = useState<Record<Sub, number>>({ ring: 0, atom: 0, moon: 0 }), [busy, setBusy] = useState(false), [u, setU] = useState(0)
  const T = useTasks('gewu:dating:x', TASKS), S = SUBS[sub], s = st[sub], full = s >= S.steps.length
  const go = () => { if (busy || full) return; setSt(o => ({ ...o, [sub]: o[sub] + 1 })); setU(0); setBusy(true) }
  useEffect(() => {
    if (!busy) return
    const t0 = performance.now(), len = SUBS[sub].sec[st[sub] - 1]; let raf = 0, last = -1
    const f = (t: number) => { const v = Math.min(1, (t - t0) / len), q = Math.round(v * 60); if (q !== last) { last = q; setU(v) } if (v < 1) raf = requestAnimationFrame(f); else { setBusy(false); T.check(id => id === sub && st[sub] >= SUBS[sub].steps.length) } }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [busy])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v: Sub) => { if (busy) return; setSub(v); if (st[v] >= SUBS[v].steps.length) setSt(o => ({ ...o, [v]: 0 })) }
  const resetAll = () => { setSub('ring'); setSt({ ring: 0, atom: 0, moon: 0 }); setBusy(false); setU(0); T.reset() }
  useSpace(go)
  const task = T.current, want = task?.id as Sub | undefined, prog = (i: number) => (s > i ? (s === i + 1 && busy ? u : 1) : 0)
  const { hint, next }: { hint: string; next: 'sub' | 'go' | null } = (() => {
    if (busy) return { hint: sub === 'ring' ? (s === 1 ? '一圈一圈往里数…' : '把两条年轮对齐…') : sub === 'atom' ? (s === 1 ? '一小时过得很快…' : '原子一个个飞过…') : '牌子立起来了…', next: null }
    if (!task) return { hint: '三个小专题都做完了，可以换一个再做。', next: null }
    if (want !== sub) return { hint: `换到“${SUBS[want!].name}”`, next: 'sub' }
    return { hint: S.hints[Math.min(s, S.hints.length - 1)], next: 'go' }
  })()
  const count = sub === 'ring' && s ? Math.max(1, Math.round(prog(0) * NARROW)) : 0, y0 = gy(YARD.yard[0], YARD.yard[2]), y = (x: number, yy: number, z: number) => onRim('yard', x, yy + y0, z)
  const tag = (id: string, at: [number, number, number], children: React.ReactNode, ax = 0.5, key = false): Label => ({ id, at, ax, className: `scene-tag -translate-y-1/2${key ? ' key' : ''}`, style: { fontSize: 14 }, children })
  const labels: Label[] = sub === 'ring' ? [
    tag('tree', y(-0.56, 0.08, 0.34), <>树桩<small className="ml-1.5 mr-0!">{RINGS} 圈</small></>), tag('old', y(0.92, 0.08, 0.44), '埋在地下的古木'), tag('out', y(STRIP.x, STRIP.y + 0.21, STRIP.z), '树皮这边：最近', 0), tag('in', y(1.1, STRIP.y + 0.21, STRIP.z), '往里：更早', 1),
    ...(count ? [tag('n', y(STRIP.mark * prog(0) + STRIP.x * (1 - prog(0)), s > 1 ? STRIP.y2 - 0.21 : STRIP.y - 0.21, STRIP.z), <>第 {count} 圈{prog(0) === 1 && <small className="ml-1.5 mr-0!">特别窄</small>}</>, 0.5, true)] : []),
  ] : sub === 'atom' ? [tag('src', inRoom('l5', -0.2, 1.74, 0.75), '离子源'), tag('mag', inRoom('l5', 0.7, 1.05, 0.85), '电磁铁'), tag('det', inRoom('l5', 1.1, 0.78, 0.95), '探测器')]
    : [tag('rock', onRim('gallery', -1.95, 1.58, -MOON), '月球的玄武岩（模型）'), ...(s ? [tag('m', onRim('gallery', 0, 0.2, -MOON), `${MOON} 亿年前`, 0.5, true)] : []), ...(s > 1 ? [tag('b', onRim('gallery', 0, 0.2, -MEASURED.base), `${yi(MEASURED.base)} 亿年前`, 0.5, true)] : [])]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={S.name}
      stage={sub === 'atom' ? <Place spot="x2" labels={labels} bloom={0.25} light={{ key: 0.75, fill: 0.6, wash: 0.75 }}><InRoom room="l5"><Counting d={{ waited: prog(0), counted: prog(1), on: busy && s === 2 }} /></InRoom></Place>
        : sub === 'ring' ? <Place spot="x1" labels={labels} sun={3} env={0.75}><OnRim place="yard"><Rings count={count} match={s > 1} showOld={prog(0) === 1} /></OnRim></Place>
          : <Place spot="x3" labels={labels} sun={3} env={0.75}><OnRim place="gallery"><MoonCase put={s > 0} cmp={s > 1} /></OnRim></Place>}
      lesson={<LessonBlock no="拓展" title="三个小专题" concept="还有哪些办法给东西定年龄" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>年轮能精确到年，可是只能用在温带的树木上。</p>
          <p className="mt-3">1 mg 碳里的原子数是 10⁻³ ÷ 12 × 6.02×10²³ ≈ 5×10¹⁹ 个，其中碳-14 约占一万亿分之一，大约 {Math.round(atomsC14(1) / 1e7) * 1000} 万个。</p>
          <p className="mt-3">地球和月球的岩石都能用铀和铅的同位素定年，办法是一样的。</p>
          <p className="mt-3 text-[13.5px] text-white/65">树桩的圈数和花纹是示意的。这一页是拓展，随堂检测不考。</p>
        </>} />}
      finale={T.finale && <Fin top="三个小专题都做完了" big="年轮、原子、岩石，都能告诉我们过了多久" again="再做一遍" onAgain={() => T.setFinale(false)}>办法不同，道理相通：找到一样按时间变化的东西，再数清楚它变了多少。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <p className="text-[18px] leading-snug font-bold">{S.title}</p>
          <div className="mt-3"><Line>{S.say}</Line></div>
          <H>读数</H>
          {sub === 'ring' ? <div className="grid grid-cols-2 gap-2"><ParamTile symbol="从外往里" value={count ? String(count) : '—'} unit="圈" /><ParamTile symbol="过了" value={count ? String(count) : '—'} unit="年" /></div>
            : sub === 'atom' ? <div className="grid grid-cols-2 gap-2"><ParamTile symbol="等一小时" value={prog(0) === 1 ? '< 1' : '—'} unit="个衰变" /><ParamTile symbol="数原子" value={prog(1) === 1 ? '6000 万' : '—'} unit="个碳-14（约）" /></div>
              : <div className="grid grid-cols-2 gap-2"><ParamTile symbol="月岩" value={s ? String(MOON) : '—'} unit={`亿年（约）${s ? ` · 一天里的 ${clockOfDay(MOON)}` : ''}`} /><ParamTile symbol="峡谷的基底" value={s > 1 ? yi(MEASURED.base) : '—'} unit={`亿年${s > 1 ? ` · 一天里的 ${clockOfDay(MEASURED.base)}` : ''}`} /></div>}
          {full && !busy && <div className="mt-3"><Line className="text-[#7fe3d4]!">{S.end}</Line></div>}
        </Glass>
      }
      actions={<LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={busy || full}>{S.steps[Math.min(s, S.steps.length - 1)]}</LabButton>}
      extras={<Control label="专题"><Ask on={next === 'sub'}><Segmented label="专题" pulse={next === 'sub'} want={next === 'sub' ? want : null} value={sub} disabled={busy} onChange={pick} options={ORDER.map(k => ({ value: k, label: SUBS[k].name }))} /></Ask></Control>}
    />
  )
}
