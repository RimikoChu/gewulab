// 三角函数 · 第 6 课 A、ω、φ 各管什么（y = A sin(ωx + φ) + b：振幅、周期、平移量 φ/ω、上下平移）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene6, { type Case, type Spot6 } from './scene6'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { cabinCurve, CURVES, firstPeak, HEIGHT19, num, period, piText, shift, wave, WHEELS, type CurveKey } from './physics'
import { Big, F } from './ui'

const TASKS: Task[] = [
  { id: 'base', text: '描出基准曲线：大轮、正常转速、1 号舱', note: 'y = 50 sin(πt/12)：6 分时到最高' },
  { id: 'small', text: '换小轮', note: 'A 从 50 变成 25，周期不变' },
  { id: 'fast', text: '转速加快一倍', note: 'ω 从 π/12 变成 π/6，周期从 24 分变成 12 分' },
  { id: 'c3', text: '换 3 号舱；再看“快一倍的 3 号舱”', note: '同样领先 30°，平移 2 分和 1 分：平移量是 φ/ω' },
  { id: 'c19', text: '换 19 号舱（上客的舱），再换成离地高度', note: 'h = 50 sin(πt/12 − π/2) + 60：4 分时离地 35 m' },
]
const KEYS = Object.keys(CURVES) as CurveKey[]
const SHORT: Record<CurveKey, string> = { base: '基准', small: '小轮', fast: '快一倍', c3: '3 号舱', fast3: '快一倍的 3 号舱', c19: '19 号舱' }
const SEG: Record<CurveKey, string> = { base: '基准', small: '小轮', fast: '快一倍', c3: '3 号', fast3: '快·3 号', c19: '19 号' }
const DUR = 12          // 描 24 分钟用 12 s

export default function Lesson6() {
  const [key, setKey] = useState<CurveKey>('base')
  const [custom, setCustom] = useState<number | null>(null)        // 点了轮上的某只舱
  const [traced, setTraced] = useState<CurveKey[]>([])
  const [cmp, setCmp] = useState<CurveKey[]>([])
  const tp = useMotion(0), lift = useMotion(0)
  const T = useTasks('gewu:trig:6', TASKS)
  const cur: Case = custom ? { ...cabinCurve(custom), wheel: 'big', cabin: custom, speed: 1 } : CURVES[key]
  const curKey = custom ? null : key
  const busy = tp.busy || lift.busy
  const isTraced = !!curKey && traced.includes(curKey) && tp.v >= 24 - 1e-6
  const isCmp = !!curKey && cmp.includes(curKey)

  const run = () => {
    if (busy) return
    lift.jump(0); tp.jump(0)
    tp.go(24, 24 / DUR, () => {
      if (!curKey) return
      const nt = traced.includes(curKey) ? traced : [...traced, curKey]; setTraced(nt)
      T.check(id => id === 'base' && curKey === 'base')
    })
  }
  const compare = () => {
    if (!isTraced || !curKey || curKey === 'base' || isCmp) return
    const nc = [...cmp, curKey]; setCmp(nc)
    T.check(id => (id === 'small' && nc.includes('small')) || (id === 'fast' && nc.includes('fast')) || (id === 'c3' && nc.includes('c3') && nc.includes('fast3')))
  }
  const toHeight = () => {
    if (busy || tp.v < 24 - 1e-6) return
    const up = lift.v < 30
    lift.go(up ? 60 : 0, 40, () => { if (up && curKey === 'c19') T.check(id => id === 'c19') })
  }
  const choose = (k: CurveKey) => { setKey(k); setCustom(null); tp.jump(traced.includes(k) ? 24 : 0); lift.jump(0) }
  const clickCabin = (n: number) => { if (busy) return; setCustom(n); lift.jump(0); tp.jump(0); tp.go(24, 24 / DUR) }
  const resetAll = () => { tp.jump(0); lift.jump(0); setKey('base'); setCustom(null); setTraced([]); setCmp([]); T.reset() }

  const task = T.current
  const wantKey: CurveKey = !task ? key : task.id === 'c3' ? (cmp.includes('c3') ? 'fast3' : 'c3') : task.id as CurveKey
  const WHAT: Partial<Record<CurveKey, string>> = { small: '曲线矮了一半，过零点的位置不变', fast: '24 分钟里走了两个周期', c3: '曲线整个往左挪了', fast3: '和同样快一倍的 1 号舱比，只往左挪了一点' }
  const { hint, next }: { hint: string; next: 'key' | 'run' | 'cmp' | 'h' | null } = (() => {
    if (!task) return { hint: 'A 管高低，ω 管快慢，φ 管先后，b 管整体上下。', next: null }
    if (tp.busy) return { hint: '轮子在转，屏上一分钟一分钟地描…', next: null }
    if (lift.busy) return { hint: '横轴从轴心落到地面，读数都加上 60 m…', next: null }
    if (key !== wantKey || custom) return { hint: `在“情形”里选“${SEG[wantKey]}”：${SHORT[wantKey]}`, next: 'key' }
    if (!isTraced) return { hint: wantKey === 'base' ? '按“开转”：描出基准曲线，大轮、正常转速、1 号舱' : wantKey === 'c19' ? '按“开转”：19 号舱是游客上舱的那一只，在最低点' : `按“开转”：描出“${SHORT[wantKey]}”的曲线`, next: 'run' }
    if (wantKey === 'c19') return { hint: '按“换成离地高度”：把轴心的高度 60 m 加上去', next: 'h' }
    if (!isCmp) return { hint: `按“和基准比”：${WHAT[wantKey]}`, next: 'cmp' }
    return { hint: '比好了', next: null }
  })()

  const formula = custom ? `y = 50 sin(πt/12${cur.phi ? (cur.phi > 0 ? ' + ' : ' − ') + piText(Math.abs(cur.phi)) : ''})` : lift.v > 59.9 && key === 'c19' ? HEIGHT19.formula : CURVES[key].formula + (lift.v > 59.9 ? ' + 60' : '')
  const spot: Spot6 = (isCmp || lift.v > 0.5) && !tp.busy ? 'screen6' : cur.wheel === 'small' ? 'row' : 'wheelScreen6'
  const now = wave(cur.A, cur.w, cur.phi, lift.v)(tp.v), s = shift(cur.w, cur.phi)
  return (
    <LabShell title="三角函数" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="记录屏"
      stage={<Scene6 cur={cur} curKey={curKey} tp={tp.v} baseDone={traced.includes('base')} cmp={isCmp} lift={lift.v} spot={spot} onCabin={clickCabin} />}
      lesson={<LessonBlock no="6" title="A、ω、φ 各管什么" concept="A 管高低，ω 管快慢，φ 管先后" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>座舱相对轴心的高度 <F>y = A sin(ωt + φ)</F>，离地高度再加上轴心高 <F>b</F>：</p>
          <ul className="mt-2 space-y-1">
            <li><F>A</F>（振幅）是半径：决定最大值和最小值，图象纵向伸缩。</li>
            <li><F>ω</F> 是转速（每分钟转过的弧度）：周期 <F>T = 2π / ω</F>，图象横向伸缩。</li>
            <li><F>φ</F>（初相）是座舱在 t = 0 时的位置角：图象相对 <F>y = A sin ωt</F> 向左平移 <F>φ / ω</F>（φ 为负时向右）。</li>
            <li><F>b</F> 让图象整体上下平移。</li>
          </ul>
          <p className="mt-2">同样领先 30°（φ = π/6），转得快一倍时，领先的时间就少一半：平移量是 φ/ω，不是 φ。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个参数都看过了</p>
          <p className="mt-1.5 text-[18px] leading-snug font-bold">A 决定曲线有多高，ω 决定多久重复一次（T = 2π/ω），φ 让曲线左右挪，挪的量是 φ/ω，b 让曲线整体上下挪。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="text-[12.5px] text-white/55">{custom ? `大轮 ${custom} 号舱` : SHORT[key]}</div><div className="mt-1 font-formula text-[19px] italic">{formula}</div></div>
          <Big cap={`t = ${num(tp.v, 1)} 分`} value={num(now, 2, false)} unit="m" color="#ffd36e" />
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="A" value={num(cur.A, 0)} unit={`m · ${WHEELS[cur.wheel].name}半径`} />
            <ParamTile symbol="ω" value={piText(cur.w)} unit="rad/分" />
            <ParamTile symbol="T = 2π/ω" value={num(period(cur.w), 2)} unit="分 · 周期" />
            <ParamTile symbol="φ" value={piText(cur.phi)} unit="初相" />
            <ParamTile symbol="φ/ω" value={s === 0 ? '0' : `${s > 0 ? '左' : '右'} ${num(Math.abs(s), 2)}`} unit="分 · 平移" />
            <ParamTile symbol="t 最高" value={num(firstPeak(cur), 2)} unit="分 · 第一次到最高点" />
          </div>
          <p className="mt-3 text-[13px] text-white/55">点别的座舱，看它的曲线往哪边挪。</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'run'} pulse={next === 'run'} onClick={run} disabled={busy}>开转</LabButton>
        <LabButton primary={next === 'cmp'} pulse={next === 'cmp'} onClick={compare} disabled={busy || !isTraced || key === 'base' || isCmp || !traced.includes('base')}>和基准比</LabButton>
        <LabButton primary={next === 'h'} pulse={next === 'h'} onClick={toHeight} disabled={busy || tp.v < 24 - 1e-6}>{lift.v > 30 ? '换回相对高度' : '换成离地高度'}</LabButton>
      </>}
      extras={
        <Control label="情形">
          <Segmented label="情形" pulse={next === 'key'} want={wantKey} value={custom ? ('' as CurveKey) : key} disabled={busy} onChange={v => choose(v as CurveKey)} options={KEYS.map(k => ({ value: k, label: SEG[k] }))} />
        </Control>
      }
    />
  )
}
