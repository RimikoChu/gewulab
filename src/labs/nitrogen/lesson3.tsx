// 氮的旅程 · 第 3 课 一袋化肥里有多少氮：四种氮肥各称出 150 千克氮的量；碳酸氢铵晒太阳、掺草木灰；看一株缺氮的小麦。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { usePlay } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BAG, DOSE, FERT, SAMPLE, decompose, fertNeeded, nPercent, type FertKey } from './physics'
import Scene3, { FK } from './scene3'
import { Eq, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'weigh', text: '四种化肥各称出含 150 千克氮的量', note: '尿素 321 kg，碳酸氢铵要 846 kg' },
  { id: 'sun', text: '把 7.9 g 碳酸氢铵放到太阳下', note: '质量减到 0，试纸变蓝，氮变成氨气跑了' },
  { id: 'ash', text: '往碳酸氢铵里掺草木灰', note: '试纸变蓝。铵态氮肥不能和碱性的东西混用' },
  { id: 'sick', text: '看一株缺氮的小麦', note: '老叶发黄，因为叶绿素和蛋白质里都要氮' },
]
const G = decompose(SAMPLE), COL: Record<FertKey, string> = { urea: '#4fae7a', an: '#e07a5c', as: '#6a9fe0', abc: '#d8b04a' }

export default function Lesson3() {
  const [f, setF] = useState<FertKey>('urea')
  const [at, setAt] = useState<'store' | 'sun' | 'sick'>('store')
  const [done, setDone] = useState<FertKey[]>([])
  const [look, setLook] = useState(0)
  const [say, setSay] = useState<string | null>(null)
  const T = useTasks('gewu:nitrogen:3', TASKS)
  const W = usePlay(3.6, () => { const n = done.includes(f) ? done : [...done, f]; setDone(n); if (n.length === 4) T.check(id => id === 'weigh') })
  const S = usePlay(8, () => T.check(id => id === 'sun')), A = usePlay(7, () => T.check(id => id === 'ash')), busy = W.busy || S.busy || A.busy
  const timer = useRef(0), tell = (s: string) => { setSay(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => setSay(null), 4200) }
  useEffect(() => () => clearTimeout(timer.current), [])
  // 前三项做完，镜头转到田边
  useEffect(() => { if (T.current?.id !== 'sick' || busy) return; const t = setTimeout(() => setAt('sick'), 3200); return () => clearTimeout(t) }, [T.current?.id, busy])
  const weigh = () => { if (busy) return; setAt('store'); W.go() }
  const pick = (k: FertKey) => { if (busy) return; setAt('store'); setF(k); W.set(done.includes(k) ? 1 : 0) }
  const only = () => { if (f === 'abc') return true; tell('这两个实验用碳酸氢铵做，它最容易分解'); return false }
  const sunIt = () => { if (busy || !only()) return; const far = at !== 'sun'; setAt('sun'); S.set(0); setTimeout(() => S.go(), far ? 1500 : 0) }
  const ashIt = () => { if (busy || !only()) return; const far = at !== 'sun'; setAt('sun'); A.set(0); setTimeout(() => A.go(), far ? 1500 : 0) }
  const zoom = () => { if (at !== 'sick') return; setLook(1); setTimeout(() => T.check(id => id === 'sick'), 1800) }
  const resetAll = () => { setF('urea'); setAt('store'); setDone([]); setLook(0); setSay(null); W.set(0); S.set(0); A.set(0); T.reset() }
  const task = T.current, left = FK.find(k => !done.includes(k))
  const { hint, next }: { hint: string; next: 'f' | 'weigh' | 'sun' | 'ash' | 'zoom' | null } = (() => {
    if (!task) return { hint: '都做完了。铵态氮肥要深施盖土，别和草木灰混着用。', next: null }
    if (W.busy) return { hint: '袋子正一袋袋码上地磅…', next: null }
    if (S.busy) return { hint: '看电子秤的读数和试纸…', next: null }
    if (A.busy) return { hint: '草木灰拌进去了，看试纸…', next: null }
    if (task.id === 'weigh') return f !== left ? { hint: `换成${FERT[left!].name}，再称一次`, next: 'f' } : { hint: `按“称出 150 千克氮”，看${FERT[f].name}要几袋`, next: 'weigh' }
    if (task.id === 'sun') return f !== 'abc' ? { hint: '换成碳酸氢铵，它最容易分解', next: 'f' } : { hint: '按“晒一晒”，把一小盘碳酸氢铵放到太阳下', next: 'sun' }
    if (task.id === 'ash') return { hint: '换一盘新的，按“掺草木灰”', next: 'ash' }
    return at !== 'sick' ? { hint: '再去田边，看看缺了氮的小麦…', next: null } : look ? { hint: '比一比两片叶子里的叶绿体…', next: null } : { hint: '点这株发黄的小麦，看看叶子里少了什么', next: 'zoom' }
  })()
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={say ?? hint} actionsLabel="实验" autoStep={() => { if (next !== 'zoom') return false; zoom(); return true }}
      stage={<Scene3 at={at} f={f} k={W.k} sun={S.k} ash={A.k} look={look} onPick={zoom} />}
      lesson={<LessonBlock no="3" title="化肥里有多少氮" concept="铵盐怕热又怕碱，氮会变成氨跑掉" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>含氮量等于化学式里氮的总质量除以相对分子质量。尿素 28 ÷ 60，约 <b className="text-white">46.7%</b>；碳酸氢铵 14 ÷ 79，约 <b className="text-white">17.7%</b>。</p>
          <p className="mt-2">铵盐受热容易分解，遇到碱会放出<b className="text-white">氨气</b>。氨气能让湿润的红色石蕊试纸变蓝，这是检验铵根的办法。</p>
          <p className="mt-2">草木灰的主要成分是碳酸钾，水溶液显碱性，所以不能和铵态氮肥混着用。</p>
          <p className="mt-2">氮是蛋白质、核酸、叶绿素的组成元素。氮不够时，植物先把老叶里的氮调给新叶，所以<b className="text-white">老叶先黄</b>。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">同样施 150 千克氮，尿素只要 321 千克，碳酸氢铵要 846 千克</p><p className="mt-1 text-[14px] text-white/70">铵盐受热会分解，遇到碱会放出氨气，氮就跑了。氮是蛋白质、核酸和叶绿素里少不了的元素。</p></>}
      panel={
        <Glass className="px-4 py-4">
          {at === 'store' ? <>
            <div className="flex items-baseline justify-between"><h2 className="text-[13px] text-white/60">施 {DOSE} kg 氮要多少肥</h2><span className="text-[12.5px] text-white/55">每袋 {BAG} kg</span></div>
            <div className="mt-2 flex flex-col gap-2">{FK.map(k => { const on = done.includes(k), n = fertNeeded(k, DOSE); return <div key={k} className={`rounded-xl px-3 py-2 ${k === f ? 'bg-[#35c7b3]/20' : 'bg-white/7'}`}>
              <div className="flex items-baseline justify-between"><span className="text-[14.5px] font-semibold">{FERT[k].name}</span><span className="font-formula text-[15px] text-white/80">{FERT[k].formula}</span></div>
              <div className="mt-1 flex items-center gap-2 text-[13px]"><span className="text-white/60">含氮 {nPercent(k).toFixed(1)}%</span><span className="h-2 flex-1 overflow-hidden rounded bg-white/10"><span className="block h-full rounded" style={{ width: `${nPercent(k) * 2}%`, background: COL[k] }} /></span></div>
              <div className="mt-1 flex justify-between text-[13.5px] tabular-nums"><span>{on ? `${Math.round(n)} kg` : '— kg'}</span><span>{on ? `${(n / BAG).toFixed(1)} 袋` : '— 袋'}</span></div>
            </div> })}</div>
          </> : at === 'sun' ? <>
            <div className="flex h-[54px] items-center justify-center rounded-xl bg-white/8">{A.k > 0 ? <Eq l="NH₄⁺ + OH⁻" r="NH₃↑ + H₂O" /> : <Eq l="NH₄HCO₃" r="NH₃↑ + H₂O + CO₂↑" over="△" />}</div>
            <h2 className="mt-3 mb-1.5 text-[12.5px] text-white/55">{SAMPLE} g 碳酸氢铵晒没了，变成</h2>
            <div className="flex flex-col gap-1"><Row name="氨气" hot>{S.k >= 1 ? `${G.nh3.toFixed(1)} g` : '—'}</Row><Row name="水">{S.k >= 1 ? `${G.h2o.toFixed(1)} g` : '—'}</Row><Row name="二氧化碳">{S.k >= 1 ? `${G.co2.toFixed(1)} g` : '—'}</Row></div>
            <h2 className="mt-3 mb-1.5 text-[12.5px] text-white/55">湿润的红色石蕊试纸</h2>
            <div className="flex flex-col gap-1"><Row name="晒太阳">{S.k >= 0.7 ? '变蓝，有氨气' : '红色'}</Row><Row name="掺草木灰">{A.k >= 0.85 ? '变蓝，有氨气' : '红色'}</Row></div>
          </> : <>
            <h2 className="text-[13px] text-white/60">植物体里哪些东西含氮</h2>
            <div className="mt-2 flex flex-col gap-1"><Row name="蛋白质">酶、细胞的结构</Row><Row name="核酸">遗传信息</Row><Row name="叶绿素">吸收光能</Row></div>
            <h2 className="mt-3.5 mb-1.5 text-[13px] text-white/60">两株小麦比一比</h2>
            <div className="flex flex-col gap-1"><Row name="株高">缺氮的矮</Row><Row name="下面的老叶">缺氮的发黄</Row><Row name="叶绿体" hot={look > 0}>{look ? '缺氮的少而淡' : '—'}</Row></div>
            {!look && <button type="button" onClick={zoom} className="mt-3 w-full rounded-xl bg-white/12 py-2 text-[14px] font-medium hover:bg-white/20">放大看叶子</button>}
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'weigh'} pulse={next === 'weigh'} onClick={weigh} disabled={busy}>称出 150 千克氮</LabButton>
        <LabButton primary={next === 'sun'} pulse={next === 'sun'} onClick={sunIt} disabled={busy}>晒一晒</LabButton>
        <LabButton primary={next === 'ash'} pulse={next === 'ash'} onClick={ashIt} disabled={busy}>掺草木灰</LabButton>
      </>}
      extras={<Control label="化肥"><Segmented label="化肥" pulse={next === 'f'} want={task?.id === 'weigh' ? left : 'abc'} disabled={busy} value={f} onChange={k => pick(k as FertKey)} options={FK.map(k => ({ value: k, label: FERT[k].name }))} /></Control>}
    />
  )
}
