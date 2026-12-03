// 原子核和核能 · 第 1 课 三种射线：打开源盒，加磁场，看亮斑分成三处；再依次插纸、铝板、铅板，看各挡住了什么。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { at } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ALPHA_R, RAYS, passes, type RayKey, type ShieldKey } from './physics'
import Scene1, { D1, RAY_COLOR, onArc, rayDeg } from './scene1'
import { Fin, H, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

const TASKS: Task[] = [
  { id: 'open', text: '打开源盒：探测屏上有几处亮斑', note: '只有一处：三种射线混在一起' },
  { id: 'field', text: '加上磁场，把分开的几束记下来', note: 'α 偏向一边带正电，β 偏向另一边带负电，γ 不偏' },
  { id: 'paper', text: '插一张纸：哪一束被挡住了', note: 'α 被一张纸挡住' },
  { id: 'al', text: '换铝板：又挡住了什么', note: 'β 被几毫米厚的铝板挡住' },
  { id: 'pb', text: '换铅板：还剩什么', note: 'γ 减弱了很多，但还在' },
]
const SHIELDS: { value: ShieldKey; label: string }[] = [{ value: 'none', label: '不挡' }, { value: 'paper', label: '纸' }, { value: 'al', label: '铝板' }, { value: 'pb', label: '铅板' }]
const ORDER: RayKey[] = ['a', 'b', 'g']

export default function Lesson1() {
  const [open, setOpen] = useState(false), [field, setField] = useState(false), [shield, setShield] = useState<ShieldKey>('none')
  const [rec, setRec] = useState<string[]>([]), [sel, setSel] = useState<RayKey | null>(null)
  const T = useTasks('gewu:nuclear:1', TASKS)
  const key = !field ? null : shield === 'none' ? 'field' : shield
  const can = open && !!key && !rec.includes(key)
  const doOpen = () => { const o = !open; setOpen(o); if (o) T.check(id => id === 'open') }
  const record = () => { if (!can || !key) return; const n = [...rec, key]; setRec(n); T.check(id => id !== 'open' && n.includes(id)) }
  const resetAll = () => { setOpen(false); setField(false); setShield('none'); setRec([]); setSel(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'open' | 'field' | 'shield' | 'rec' | null } = (() => {
    if (!task) return { hint: '三种射线都认出来了。可以点画面里的径迹看它的资料。', next: null }
    if (!open) return { hint: '先打开源盒，放出一束射线', next: 'open' }
    if (!field) return { hint: '加上磁场，看这一束会不会分开', next: 'field' }
    if (task.id === 'field') return shield !== 'none' ? { hint: '先把挡板拿掉', next: 'shield' } : { hint: '分成了三束：按“记录”，记下它们往哪边偏', next: 'rec' }
    if (shield !== task.id) return { hint: task.id === 'paper' ? '在射线前面插一张纸' : task.id === 'al' ? '把纸换成铝板' : '把铝板换成铅板', next: 'shield' }
    return { hint: task.id === 'paper' ? '看探测屏：哪个亮斑没了？按“记录”' : task.id === 'al' ? '又少了一个亮斑，按“记录”' : '剩下的亮斑变暗了，按“记录”', next: 'rec' }
  })()
  const want: ShieldKey | null = !task ? null : task.id === 'field' || task.id === 'open' ? 'none' : task.id as ShieldKey
  useSpace(() => { if (next === 'open') doOpen(); else if (next === 'field') setField(true); else record() })
  const known = rec.includes('field')
  const tag = (k: RayKey): Label => { const p = onArc(rayDeg(k, field ? 1 : 0), D1.y + 0.2); return { id: k, at: at('l1', ...p), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: open && field && passes(k, shield) > 0 ? 1 : 0, color: '#10151a', background: RAY_COLOR[k] }, children: RAYS[k].name } }
  const labels: Label[] = [
    tag('a'), tag('b'), tag('g'),
    { id: 'one', at: at('l1', ...onArc(0, D1.y + 0.2)), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: open && !field ? 1 : 0 }, children: '一处亮斑' },
    { id: 'B', at: at('l1', D1.mag - 0.02, D1.y + 0.31, D1.z), ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: field ? 1 : 0 }, children: <><small>磁场</small>竖直向上</> },
    { id: 'way', at: at('l1', D1.shield + 0.3, D1.y + 0.06, D1.z), ax: 0.5, className: 'scene-name -translate-y-full transition-opacity', style: { opacity: open ? 0 : 1 }, children: '射线要走的路' },
    { id: 'nS', at: at('l1', D1.src, D1.y + 0.31, D1.z), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '源盒' },
    { id: 'nM', at: at('l1', D1.mag, D1.y - 0.3, D1.z + 0.16), ax: 0.5, name: true, className: 'scene-name', children: '电磁铁' },
    { id: 'nH', at: at('l1', D1.shield + 0.02, D1.y - 0.2, D1.z + 0.26), ax: 0.5, name: true, className: 'scene-name', children: '挡板架' },
    { id: 'nP', at: at('l1', ...onArc(20, D1.y - 0.2)), ax: 0.5, name: true, className: 'scene-name', children: '弧形探测屏' },
    { id: 'sk', at: at('l1', 0.34, D1.y - 0.17, D1.z + 0.5), ax: 0.5, className: 'scene-name transition-opacity', style: { opacity: field ? 1 : 0 }, children: '径迹是示意，α 的偏转画大了' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="检定导轨"
      stage={<Place spot="l1" labels={labels} light={{ key: 0.85, fill: 0.8, wash: 1.1, rim: 1.3 }} bloom={0.35}><InRoom room="l1"><Scene1 open={open} field={field} shield={shield} onRay={setSel} /></InRoom></Place>}
      lesson={<LessonBlock no="1" title="三种射线" concept="α 带正电，β 带负电，γ 不带电" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>有些元素不用加热、不用光照，自己就会放出射线，这叫<b className="text-white">天然放射现象</b>。射线来自原子核，说明原子核还有内部结构。</p>
          <p className="mt-3">带电粒子在磁场里受到洛伦兹力而偏转，正电和负电偏向相反的两边，不带电的不偏。</p>
          <p className="mt-3">偏多少看轨道半径 r = mv/(qB)。速度为光速十分之一的 α 粒子，在 1.0 T 的磁场里半径约 {ALPHA_R.toFixed(2)} m，偏得很少；电子的质量小得多，偏得多。画面里把 α 的偏转画大了。</p>
          <p className="mt-3 text-[13.5px] text-white/65">径迹的粗细表示沿途电离作用的强弱：α 最强，γ 最弱。电离越强，能量丢得越快，越容易被挡住。</p>
        </>} />}
      finale={T.finale && <Fin top="三束射线都认出来了" big="α 是氦核，β 是电子，γ 是电磁波" again="再看看径迹" onAgain={() => T.setFinale(false)}>α 带正电，一张纸就能挡住；β 带负电，要几毫米厚的铝板；γ 不带电，在磁场里不偏转，穿透能力最强，厚铅板也只能减弱它。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">射线记录表</h2>
          <table className="mt-2 w-full text-[14px]">
            <thead><tr className="text-[12px] text-white/50">{['射线', '是什么', '电荷数', '质量数'].map((h, i) => <th key={h} className={cn('py-1 font-normal', i < 2 ? 'text-left' : 'text-right')}>{h}</th>)}</tr></thead>
            <tbody>{ORDER.map(k => { const r = RAYS[k]; return <tr key={k} className="border-t border-white/12 align-top">
              <td className="py-2 text-[20px] leading-none font-bold" style={{ color: RAY_COLOR[k] }}>{r.name}</td>
              <td className="py-2">{known ? r.what : '？'}</td>
              <td className="py-2 text-right text-[16px] font-semibold tabular-nums">{known ? r.q > 0 ? `+${r.q}` : r.q < 0 ? `−${-r.q}` : '0' : '？'}</td>
              <td className="py-2 text-right text-[16px] font-semibold tabular-nums">{known ? r.a : '？'}</td>
            </tr> })}</tbody>
          </table>
          <H>被什么挡住</H>
          <div className="flex flex-col gap-1.5">{ORDER.map((k, i) => { const ok = rec.includes(['paper', 'al', 'pb'][i]); return <div key={k} className="flex items-center justify-between rounded-xl bg-white/8 px-3 py-2 text-[14.5px]"><b style={{ color: RAY_COLOR[k] }}>{RAYS[k].name}</b><span className={ok ? 'text-white' : 'text-white/40'}>{ok ? RAYS[k].stop : '还没试'}</span></div> })}</div>
          {sel && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed"><b style={{ color: RAY_COLOR[sel] }}>{RAYS[sel].name} 射线</b>：{RAYS[sel].what}，速度{RAYS[sel].speed}，电离作用{RAYS[sel].ion}。</div>}
          {!sel && open && <p className="mt-3 text-[13px] text-white/55">点画面里的任意一条径迹，看它的速度和电离作用。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'open'} pulse={next === 'open'} onClick={doOpen}>{open ? '关上源盒' : '打开源盒'}</LabButton>
        <LabButton primary={next === 'field'} pulse={next === 'field'} onClick={() => setField(f => !f)} disabled={!open}>{field ? '撤掉磁场' : '加磁场'}</LabButton>
        <LabButton primary={next === 'rec'} pulse={next === 'rec'} onClick={record} disabled={!can}>记录</LabButton>
      </>}
      extras={<Control label="挡板"><Segmented label="挡板" pulse={next === 'shield'} want={next === 'shield' ? want : null} value={shield} onChange={setShield} options={SHIELDS} /></Control>}
    />
  )
}
