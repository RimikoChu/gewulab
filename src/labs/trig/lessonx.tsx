// 三角函数 · 拓展课：大潮和小潮（两个周期相近的正弦相加）· 三个座舱（相隔 120° 的三只舱，平均高度等于轴心高）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { SceneTide, SceneTrio } from './scenex'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { beatDays, cabinAngle, degText, groundHeight, m2, meanHeight, MOON, NEAP_RANGE, NEAR_AMP, num, SPRING_RANGE, SUN_TIDE, toRad, TRIO, TRIO_STOPS } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'days', text: '大潮和小潮：记录 30 天的潮位', note: '水深一天涨落两次，涨落的幅度又慢慢变大变小' },
  { id: 'range', text: '量潮差最大和最小的两天', note: '大潮潮差 4.8 m，小潮 2.4 m' },
  { id: 'beat', text: '量两次大潮隔几天', note: '约 14.8 天，差不多半个月' },
  { id: 'apart', text: '三个座舱：1、9、17 号舱在三个位置各记一次平均高度', note: '三次都是 60.00 m：正好是轴心的高度' },
  { id: 'near', text: '换成相邻的 1、2、3 号舱，再记三次', note: '72.65、108.86、60.00 m：不再是常数' },
]
type Topic = 'tide' | 'trio'
const BEAT = beatDays(SUN_TIDE.T, MOON.T)

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('tide')
  const [range, setRange] = useState(false)
  const [beat, setBeat] = useState(false)
  const [set, setSet] = useState<'apart' | 'near'>('apart')
  const [stop, setStop] = useState(0)
  const [rows, setRows] = useState<{ set: 'apart' | 'near'; deg: number }[]>([])
  const dp = useMotion(0), ang = useMotion(0)
  const T = useTasks('gewu:trig:x', TASKS)
  const recorded = dp.v >= 30 - 1e-6
  const cabins = TRIO[set], here = !ang.busy && Math.abs(ang.v - TRIO_STOPS[stop]) < 1e-6
  const logged = rows.some(r => r.set === set && r.deg === TRIO_STOPS[stop])
  const count = (s: 'apart' | 'near') => rows.filter(r => r.set === s).length

  // 三个按钮按专题换内容
  const b1 = () => { if (topic === 'tide') { if (!dp.busy && !recorded) dp.go(30, 30 / 10, () => T.check(id => id === 'days')) } else if (!ang.busy && stop < 2 && logged) { setStop(stop + 1); ang.go(TRIO_STOPS[stop + 1], 30) } }
  const b2 = () => {
    if (topic === 'tide') { if (recorded && !range) { setRange(true); T.check(id => id === 'range') } return }
    if (!here || logged) return
    const n = [...rows, { set, deg: TRIO_STOPS[stop] }]; setRows(n)
    T.check(id => (id === 'apart' && n.filter(r => r.set === 'apart').length >= 3) || (id === 'near' && n.filter(r => r.set === 'near').length >= 3))
  }
  const b3 = () => {
    if (topic === 'tide') { if (range && !beat) { setBeat(true); T.check(id => id === 'beat') } return }
    if (ang.busy) return
    setSet(s => (s === 'apart' ? 'near' : 'apart')); setStop(0); ang.go(0, 60)
  }
  const resetAll = () => { dp.jump(0); ang.jump(0); setTopic('tide'); setRange(false); setBeat(false); setSet('apart'); setStop(0); setRows([]); T.reset() }

  const task = T.current
  const wantTopic: Topic = task && ['days', 'range', 'beat'].includes(task.id) ? 'tide' : 'trio'
  const { hint, next }: { hint: string; next: 1 | 2 | 3 | 'topic' | null } = (() => {
    if (!task) return { hint: '两个周期相近的正弦相加，振幅时大时小；相隔 120° 的三个正弦相加等于 0。', next: null }
    if (dp.busy) return { hint: '一天两次涨落，三十天的曲线排得密密的…', next: null }
    if (ang.busy) return { hint: '轮子在转…', next: null }
    if (topic !== wantTopic) return { hint: `在“专题”里选“${wantTopic === 'tide' ? '大潮和小潮' : '三个座舱'}”`, next: 'topic' }
    if (task.id === 'days') return { hint: '按“记录 30 天”：看一个月里潮水怎么涨落', next: 1 }
    if (task.id === 'range') return { hint: '按“量潮差”：一天里最高和最低水深的差', next: 2 }
    if (task.id === 'beat') return { hint: '按“量两次大潮的间隔”', next: 3 }
    const s: 'apart' | 'near' = task.id === 'near' ? 'near' : 'apart'
    if (set !== s) return { hint: '按“换成相邻的三只舱”：1、2、3 号舱挨在一起', next: 3 }
    if (!logged) return { hint: `轮子转过了 ${TRIO_STOPS[stop]}°：按“记录平均高度”`, next: 2 }
    return { hint: '按“转到下一个位置”：轮子再转一段', next: 1 }
  })()

  const trioRows = rows.filter(r => r.set === set)
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={topic === 'tide' ? '潮位记录屏' : '大摩天轮'}
      stage={topic === 'tide' ? <SceneTide dp={dp.v} range={range} beat={beat} /> : <SceneTrio cabins={cabins} angle={ang.v} />}
      lesson={<LessonBlock no="拓展" title="大潮小潮 · 三个座舱" concept="几个正弦加在一起，会怎样" tasks={TASKS} done={T.done} current={task?.id}
        theory={topic === 'tide' ? <>
          <p>月球引起的分潮周期约 12.42 h，太阳引起的分潮周期 12 h。这座港口设定两者的振幅是 1.8 m 和 0.6 m：</p>
          <p className="mt-2 text-center"><F>h = 1.8 sin(2πt/12.42) + 0.6 sin(2πt/12) + 4.0</F></p>
          <p className="mt-2">两个分潮步调一致时振幅相加，潮差 2 × (1.8 + 0.6) = 4.8 m，是大潮；步调相反时相减，潮差 2 × (1.8 − 0.6) = 2.4 m，是小潮。</p>
          <p className="mt-2">两个周期相差一点点，步调一致又一致，要隔 <F>T₁T₂ / |T₁ − T₂|</F> = 12 × 12.42 ÷ 0.42 ≈ 354.86 h ≈ 14.8 天，差不多是农历的半个月。</p>
        </> : <>
          <p>1、9、17 号舱相隔 120°。轮子转过 θ，三只舱离地高度的平均数是</p>
          <p className="mt-2 text-center"><F>60 + 50 · [sin θ + sin(θ + 120°) + sin(θ + 240°)] ÷ 3</F></p>
          <p className="mt-2">把后两项用两角和的正弦公式展开，cos 120° = cos 240° = −½，sin 120° = −sin 240°，三项加起来正好是 0。所以平均高度永远是 60 m。</p>
          <p className="mt-2">相邻的 1、2、3 号舱不对称，平均高度是 <F>60 + {num(NEAR_AMP, 2, false)} sin(θ + 15°)</F>，随 θ 变。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">两个专题都做完了</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">周期相近的两个正弦相加，振幅时大时小，约 14.8 天大潮一次；相隔 120° 的三只座舱，平均高度永远等于轴心高 60 m。</p>
        </Glass>
      )}
      panel={topic === 'tide' ? (
        <Glass className="px-4 py-4">
          <Big cap="记录到第几天" value={num(dp.v, 1, false)} unit="天" color="#ffd36e" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="T₁" value={num(MOON.T, 2)} unit="h · 月球分潮" />
            <ParamTile symbol="T₂" value={num(SUN_TIDE.T, 0)} unit="h · 太阳分潮" />
            <ParamTile symbol="大潮" value={range ? num(SPRING_RANGE, 1, false) : '—'} unit="m · 潮差 2 × (1.8 + 0.6)" />
            <ParamTile symbol="小潮" value={range ? num(NEAP_RANGE, 1, false) : '—'} unit="m · 潮差 2 × (1.8 − 0.6)" />
          </div>
          {beat && <p className="row-in mt-3 text-[14px] text-white/85">两次大潮相隔 <F>T₁T₂ / |T₁ − T₂|</F> ≈ 354.86 h ≈ <b>{BEAT.toFixed(1)} 天</b></p>}
        </Glass>
      ) : (
        <Glass className="px-4 py-4">
          <Big cap={`${cabins.join('、')} 号舱的平均高度`} value={m2(meanHeight(cabins, toRad(ang.v)))} unit="m" color="#9ff0b0" />
          <div className="mt-4 grid grid-cols-3 gap-2">
            {cabins.map(n => <ParamTile key={n} symbol={`${n} 号`} value={m2(groundHeight(toRad(ang.v + cabinAngle(n)), 'big'))} unit="m · 离地" />)}
          </div>
          <Table title="记录" head={['θ', ...cabins.map(n => `${n} 号`), '平均']} rows={trioRows.map(r => [degText(r.deg), ...cabins.map(n => m2(groundHeight(toRad(r.deg + cabinAngle(n)), 'big'))), m2(meanHeight(cabins, toRad(r.deg)))])} />
        </Glass>
      )}
      actions={<>
        <LabButton primary={next === 1} pulse={next === 1} onClick={b1} disabled={topic === 'tide' ? dp.busy || recorded : ang.busy || stop >= 2 || !logged}>{topic === 'tide' ? '记录 30 天' : '转到下一个位置'}</LabButton>
        <LabButton primary={next === 2} pulse={next === 2} onClick={b2} disabled={topic === 'tide' ? !recorded || range : !here || logged}>{topic === 'tide' ? '量潮差' : '记录平均高度'}</LabButton>
        <LabButton primary={next === 3} pulse={next === 3} onClick={b3} disabled={topic === 'tide' ? !range || beat : ang.busy || (set === 'apart' && count('apart') < 3)}>{topic === 'tide' ? '量两次大潮的间隔' : set === 'apart' ? '换成相邻的三只舱' : '换回相隔 120° 的'}</LabButton>
      </>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 'topic'} want={wantTopic} value={topic} disabled={dp.busy || ang.busy} onChange={v => setTopic(v as Topic)} options={[{ value: 'tide', label: '大潮和小潮' }, { value: 'trio', label: '三个座舱' }]} />
        </Control>
      }
    />
  )
}
