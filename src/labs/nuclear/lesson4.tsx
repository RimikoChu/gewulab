// 原子核和核能 · 第 4 课 核反应方程：用 α 粒子轰击氮、铍、铝，最后用中子轰击铀-235；每次按质量数、电荷数守恒算出放出的是什么。
import { useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { EMITS, REACTIONS, answerOf, nameOf, sumOf, tryEmit, type EmitKey } from './physics'
import Scene4, { DRUM, FROM, STAGE_AT, emitAt, outAt, radiusOf, unit } from './scene4'
import { Arrow, Fin, H, N, Plus, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const shotName = (i: number) => REACTIONS[i].shot.a === 4 ? 'α 粒子' : '中子'
const TASKS: Task[] = REACTIONS.map((R, i) => ({ id: String(i), text: i === 3 ? '用中子打铀-235：放出几个中子' : `用 α 粒子打${nameOf(R.target)}：放出的是什么`, note: `${EMITS[answerOf(i)].name}。${R.fact}` }))

export default function Lesson4() {
  const [i, setI] = useState(0), [run, setRun] = useState(0), n = useRef(0), [busy, setBusy] = useState(false), [fired, setFired] = useState(false)
  const [pick, setPick] = useState<EmitKey | null>(null), [checked, setChecked] = useState<'ok' | 'bad' | null>(null)
  const T = useTasks('gewu:nuclear:4', TASKS)
  const R = REACTIONS[i], ans = answerOf(i), left = sumOf([R.target, R.shot]), right = sumOf(R.out)
  const fire = () => { if (busy || checked === 'ok') return; setBusy(true); setFired(false); setRun(++n.current) }
  const done = () => { setBusy(false); setFired(true) }
  const check = () => { if (!fired || !pick || checked === 'ok') return; const ok = tryEmit(i, pick).ok; setChecked(ok ? 'ok' : 'bad'); if (ok) T.check(id => id === String(i)) }
  const to = (k: number) => { setI(k); setRun(0); setBusy(false); setFired(false); setPick(null); setChecked(null) }
  const nextOne = () => to((i + 1) % REACTIONS.length)
  const resetAll = () => { to(0); T.reset() }
  const choose = (k: EmitKey) => { setPick(k); if (checked !== 'ok') setChecked(null) }
  const tgt = nameOf(R.target)
  const { hint, next }: { hint: string; next: 'fire' | 'pick' | 'check' | 'next' | null } = (() => {
    if (busy) return { hint: `${shotName(i)}打进${tgt}的核…`, next: null }
    if (checked === 'ok') return T.current ? { hint: `对了，是 ${EMITS[ans].name}。${R.fact}`, next: 'next' } : { hint: '四个反应都配平了。可以换靶再做一遍。', next: null }
    if (!fired) return { hint: i === 3 ? '最后一个靶是铀-235：发射一个中子打它' : `靶是${tgt}：发射一个 α 粒子打它`, next: 'fire' }
    if (checked === 'bad') return { hint: `两边不相等：质量数差 ${Math.abs(tryEmit(i, pick!).miss.a)}，电荷数差 ${Math.abs(tryEmit(i, pick!).miss.z)}，换一个`, next: 'pick' }
    if (!pick) return { hint: i === 3 ? '算一算右边还缺多少质量数：是几个中子' : `${tgt}变成了${nameOf(R.out[0])}：算一算，放出的粒子是什么`, next: 'pick' }
    return { hint: '按“核对”，看两边的质量数、电荷数是不是相等', next: 'check' }
  })()
  useSpace(() => { if (next === 'fire') fire(); else if (next === 'check') check(); else if (next === 'next') nextOne() })
  const [sx, sy, sz] = STAGE_AT, u = unit(i), em = emitAt(i)
  const labels: Label[] = [
    { id: 'tg', at: at('l4', sx, sy + radiusOf(R.target, u) + 0.05, sz), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: !busy && !fired ? 1 : 0 }, children: tgt },
    { id: 'sh', at: at('l4', sx + FROM[0], sy + radiusOf(R.shot, u) + 0.05, sz), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: !busy && !fired ? 1 : 0 }, children: shotName(i) },
    ...R.out.map((o, j): Label => { const p = outAt(i, j); return { id: `o${j}`, at: at('l4', sx + p[0], sy + p[1] + radiusOf(o, u) + 0.04, sz + p[2]), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: fired ? 1 : 0 }, children: nameOf(o) } }),
    { id: 'x', at: at('l4', sx + em[0], sy + em[1] + (R.out.length > 1 ? 0.3 : 0.18), sz + em[2]), ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: fired ? 1 : 0 }, children: checked === 'ok' ? EMITS[ans].name : '？' },
    { id: 'nd', at: at('l4', DRUM[0], DRUM[1] + 1.0, DRUM[2]), ax: 0.5, name: true, className: 'scene-name max-lg:hidden -translate-y-full', children: '中子源的屏蔽罐（剖开）' },
    { id: 'nc', at: at('l4', DRUM[0] + 0.08, DRUM[1] + 0.4, DRUM[2] + 0.1), name: true, className: 'scene-name max-lg:hidden -translate-y-1/2', children: '源芯' },
    { id: 'sk', at: at('l4', sx, 0.87, sz + 0.42), ax: 0.5, className: 'scene-name', children: '原子核放大了画（示意）' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="核反应"
      stage={<Place spot="l4" labels={labels} light={{ key: 1, fill: 0.95, wash: 1.1, rim: 1.3 }} bloom={0.35}><InRoom room="l4"><Scene4 b={{ i, fired, pick, checked }} run={run} onDone={done} /></InRoom></Place>}
      lesson={<LessonBlock no="4" title="核反应方程" concept="配平：两边质量数相等、电荷数相等" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>原子核在其他粒子的轰击下产生新原子核或者发生状态变化的过程，叫作<b className="text-white">核反应</b>。</p>
          <p className="mt-3">写核反应方程：左边是反应前的，右边是反应后的，中间用箭头，不用等号。</p>
          <p className="mt-3">检查两件事：两边的<b className="text-white">质量数之和相等</b>，<b className="text-white">电荷数之和相等</b>。缺哪个粒子，用这两条就能算出来。</p>
          <p className="mt-3 text-[13.5px] text-white/65">卢瑟福用 α 粒子轰击氮核发现了质子，查德威克研究 α 粒子轰击铍的反应发现了中子。校验仪表用的中子源，利用的就是 α 粒子打铍放出中子。</p>
        </>} />}
      finale={T.finale && <Fin top="四个反应都配平了" big="质量数守恒、电荷数守恒，缺什么都能算出来" again="再配一遍" onAgain={() => T.setFinale(false)}>α 粒子打氮核放出质子，打铍核放出中子。最后一个反应里，一个中子打裂铀核，又放出 3 个中子：第 6 课从这里接着讲。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">先算右边还缺多少</h2>
          <div className="mt-2 flex flex-wrap items-center justify-center rounded-xl bg-white/8 px-2 py-3 text-[21px]"><N n={R.target} /><Plus /><N n={R.shot} /><Arrow />{R.out.map((o, j) => <span key={j} className="flex items-center"><N n={o} /><Plus /></span>)}<b className="text-[#ffe9a8]">？</b></div>
          <table className="mt-3 w-full text-[14px] tabular-nums">
            <thead><tr className="text-[12px] text-white/50"><th className="py-1 text-left font-normal" /><th className="text-right font-normal">左边</th><th className="text-right font-normal">右边已有</th><th className="text-right font-normal">还缺</th></tr></thead>
            <tbody>{([['质量数', left.a, right.a], ['电荷数', left.z, right.z]] as const).map(([k, l, r]) => <tr key={k} className="border-t border-white/12"><td className="py-2 text-white/70">{k}</td><td className="text-right text-[16px]">{l}</td><td className="text-right text-[16px]">{r}</td><td className="text-right text-[18px] font-bold text-[#ffe9a8]">{fired ? l - r : '？'}</td></tr>)}</tbody>
          </table>
          <H>可以选的粒子</H>
          <div className="flex gap-2 text-[14px]"><span className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/8 py-2">质子<N n={{ z: 1, a: 1 }} className="text-[19px]" /></span><span className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/8 py-2">中子<N n={{ z: 0, a: 1 }} className="text-[19px]" /></span></div>
          {REACTIONS.some((_, k) => T.done[k]) && <><H>配平了的反应</H>
            <div className="flex flex-col gap-1.5">{REACTIONS.map((r, k) => T.done[k] && <div key={k} className="row-in flex items-center justify-center rounded-xl bg-white/8 px-1 py-1.5 text-[16px]"><N n={r.target} /><Plus /><N n={r.shot} /><Arrow />{r.out.map((o, j) => <span key={j} className="flex items-center"><N n={o} /><Plus /></span>)}<span className="flex items-center text-[#7fe3d4]">{EMITS[answerOf(k)].n > 1 && EMITS[answerOf(k)].n}<N n={EMITS[answerOf(k)].p} /></span></div>)}</div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'fire'} pulse={next === 'fire'} onClick={fire} disabled={busy || checked === 'ok'}>发射粒子</LabButton>
        <LabButton primary={next === 'check'} pulse={next === 'check'} onClick={check} disabled={!fired || !pick || checked === 'ok'}>核对</LabButton>
        <LabButton primary={next === 'next'} pulse={next === 'next'} onClick={nextOne} disabled={busy}>换下一个靶</LabButton>
      </>}
      extras={<Control label="放出的是"><Segmented label="放出的是" pulse={next === 'pick'} want={next === 'pick' ? ans : null} value={pick ?? ('' as EmitKey)} disabled={busy || !fired || checked === 'ok'} onChange={choose} options={(Object.keys(EMITS) as EmitKey[]).map(k => ({ value: k, label: EMITS[k].name }))} /></Control>}
    />
  )
}
