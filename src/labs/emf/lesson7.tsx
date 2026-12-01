// 闭合电路 · 第 7 课 多用电表：直流电压 50 V 挡量电池组；欧姆 ×10 挡短接调零，量电阻 A（指针在正中）；不换挡量电阻 B，
// 指针几乎摆到头、刻度挤在一起读不准；换 ×1 挡重新调零再量 B。操作不对时提示为什么不行。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { BENCH, BZ, ST } from './layout'
import { LESSONS, goLesson } from './lessons'
import { MM } from './meter7'
import { NARRATION } from './narration'
import { MULT7, OHMMETER, PACK4, PARTS7, deflect7, dial7, fx, ohmScale, reading7, type Part7, type Range7 } from './physics'
import { P7, Rig7, type Lead7 } from './scene7'
import { VOICE } from './voice'
import { Place } from './world'

const RANGES: Record<Range7, string> = { v50: '直流电压 50 V', x10: '欧姆 ×10', x1: '欧姆 ×1' }
const NEXT_PART: Record<Part7, Part7> = { pack: 'A', A: 'B', B: 'pack' }
type Rec = 'pack-v50' | 'A-x10' | 'B-x10' | 'B-x1'
const fA = deflect7('x10', 'A'), fB10 = deflect7('x10', 'B'), fB1 = deflect7('x1', 'B')
const TASKS: Task[] = [
  { id: 'volt', text: '旋到直流电压 50 V 挡，红表笔接正极，量电池组的电压', note: `读中间那条均匀的刻度：${fx(PACK4.E, 1)} V` },
  { id: 'zero', text: '旋到欧姆 ×10 挡，两表笔短接，调零', note: '表笔短接时 Rx = 0，指针要正好指在右端的 0' },
  { id: 'A', text: '量电阻 A：指针指多少，乘上倍率是多少欧', note: `指针指 ${fx(dial7(fA))}，× 10 = ${PARTS7.A.R} Ω；偏转一半，正好在正中` },
  { id: 'B10', text: '不换挡量电阻 B：指针偏到哪里了，读得准吗', note: `偏转 ${fx(fB10 * 100)}%，指在 ${fx(dial7(fB10), 1)} 附近，刻度挤在一起读不准` },
  { id: 'B1', text: '换到 ×1 挡，重新调零，再量电阻 B', note: `指针回到正中，指 ${fx(dial7(fB1))}，× 1 = ${PARTS7.B.R} Ω` },
]

export default function Lesson7() {
  const [range, setRange] = useState<Range7>('v50')
  const [part, setPart] = useState<Part7>('pack')
  const [at, setAt] = useState<Lead7>('rest')
  const [zeroed, setZeroed] = useState<Record<'x1' | 'x10', boolean>>({ x1: false, x10: false })
  const [zk, setZk] = useState(0)
  const [busy, setBusy] = useState(false)
  const [rows, setRows] = useState<Rec[]>([])
  const [warn, setWarn] = useState<string | null>(null)
  const T = useTasks('gewu:emf:7', TASKS)
  useEffect(() => { if (!warn) return; const t = setTimeout(() => setWarn(null), 3400); return () => clearTimeout(t) }, [warn])
  const ohm = range !== 'v50'
  // 指针：表笔放着不动是 0；短接时没调零停在 0 的左边一点，调好了到满偏；量东西时按计算核心的偏转比例
  const frac = at === 'rest' ? 0 : at === 'short' ? (ohm ? (zeroed[range] ? 1 : 0.93) : 0) : deflect7(range, at)
  const pick = (r: Range7) => { if (busy) return; setRange(r); setAt('rest') }
  const zero = () => {
    if (busy || !ohm) return
    setBusy(true); setAt('short')
    setTimeout(() => { setZk(z => z + 1); setZeroed(s => ({ ...s, [range]: true })) }, 1300)
    setTimeout(() => { setAt('rest'); setBusy(false); T.check(id => id === 'zero' && range === 'x10') }, 2700)
  }
  const measure = () => {
    if (busy) return
    if (ohm && part === 'pack') { setWarn('量电阻要先和电源断开，这是电池组：换到电压挡'); return }
    if (ohm && !zeroed[range]) { setWarn('换了挡位，先把两支表笔短接调零'); return }
    if (!ohm && part !== 'pack') { setWarn('电压挡量不出电阻：换到欧姆挡'); return }
    setBusy(true); setAt(part)
    setTimeout(() => {
      const k = `${part}-${range}` as Rec, n = rows.includes(k) ? rows : [...rows, k]; setRows(n); setBusy(false)
      T.check(id => (id === 'volt' && n.includes('pack-v50')) || (id === 'A' && n.includes('A-x10')) || (id === 'B10' && n.includes('B-x10')) || (id === 'B1' && n.includes('B-x1')))
    }, 1800)
  }
  const swap = () => { if (busy) return; setPart(p => NEXT_PART[p]); setAt('rest') }
  const resetAll = () => { setRange('v50'); setPart('pack'); setAt('rest'); setZeroed({ x1: false, x10: false }); setZk(0); setBusy(false); setRows([]); setWarn(null); T.reset() }
  // 换了挡位，调零就作废
  useEffect(() => { setZeroed(s => ({ x1: range === 'x1' ? s.x1 : false, x10: range === 'x10' ? s.x10 : false })) }, [range])

  const task = T.current
  type Next = 'seg' | 'zero' | 'measure' | 'swap' | null
  const { hint, next, want }: { hint: string; next: Next; want?: Range7 } = (() => {
    if (warn) return { hint: warn, next: null }
    if (!task) return { hint: '欧姆表：电阻越大，指针偏得越少；指在正中附近读得最准。', next: null }
    if (busy) return { hint: at === 'short' ? '两支表笔碰在一起，转调零旋钮，让指针对准右端的 0…' : '表笔接上了，看指针…', next: null }
    const need = (r: Range7, p: Part7): { hint: string; next: Next; want?: Range7 } | null => {
      if (part !== p) return { hint: `换待测件：下一个是${PARTS7[p].name}`, next: 'swap' }
      if (range !== r) return { hint: r === 'v50' ? '把旋钮转到直流电压 50 V 挡' : `把旋钮转到欧姆 ${r === 'x10' ? '×10' : '×1'} 挡`, next: 'seg', want: r }
      return null
    }
    if (task.id === 'volt') return need('v50', 'pack') ?? { hint: '红表笔接正极、黑表笔接负极，量电池组', next: 'measure' }
    if (task.id === 'zero') return need('x10', 'A') ?? { hint: '量电阻之前先把两支表笔短接，欧姆调零', next: 'zero' }
    if (task.id === 'A') return need('x10', 'A') ?? { hint: '调好零了，量电阻 A', next: 'measure' }
    if (task.id === 'B10') return need('x10', 'B') ?? { hint: '不换挡，直接量电阻 B', next: 'measure' }
    const r = need('x1', 'B'); if (r) return r
    return zeroed.x1 ? { hint: '调好零了，再量电阻 B', next: 'measure' } : { hint: '换了倍率，要重新短接调零', next: 'zero' }
  })()

  const dial = ohm && at !== 'rest' && at !== 'short' && at !== 'pack' ? dial7(frac) : null
  const rd = reading7(range, frac)
  const X = ST.l7, Y = BENCH.top
  const labels: Label[] = [
    { id: 'r', at: [X + 0.1, Y + MM.h * 0.98, BZ - 0.05], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: (at === 'pack' && !ohm) || dial !== null ? 1 : 0 }, children: !ohm ? <><small>直流电压</small>{fx(rd.volts, 1)} V</> : dial !== null ? <><small>指针指 {fx(dial, dial < 5 ? 1 : 0)}，× {MULT7[range as 'x1' | 'x10']}</small>{fx(rd.ohms, 0)} Ω</> : '' },
    { id: 'n1', at: [X + P7.pack[0], Y + 0.17, BZ + P7.pack[2]], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: `新电池组 · 开路` },
    { id: 'n2', at: [X + P7.board[0], Y, BZ + P7.board[2] + 0.06], ax: 0.5, name: true, className: 'scene-name translate-y-1', children: '待测电阻 A、B' },
    { id: 'n3', at: [X - 0.1, Y + 0.02, BZ + 0.0], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '指针式多用电表' },
  ]
  const recRow = (k: Rec, name: string, v: string) => <tr className={rows.includes(k) ? 'text-white/85' : 'text-white/30'}><td className="py-0.5">{name}</td><td>{rows.includes(k) ? v : '—'}</td></tr>
  return (
    <LabShell title="闭合电路" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel={`待测件：${PARTS7[part].name}`}
      stage={<Place at="l7" labels={labels}><Rig7 range={range} frac={frac} zero={zk} at={at} /></Place>}
      lesson={<LessonBlock no="7" title="多用电表" concept="欧姆表：电阻越大，指针偏得越少" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>多用电表用一只表头，转动选择开关就能量电压、电流和电阻。红表笔插“+”孔，黑表笔插“COM”孔；量直流电压时红表笔接高电势一端。</p>
          <p className="mt-3">欧姆挡里串着一节电池（约 {fx(OHMMETER.cell, 1)} V）和调零电阻。两表笔短接时 Rx = 0，调节调零电阻使指针满偏；接上待测电阻后 I = E/(R内 + Rx)，Rx 越大电流越小，指针偏得越少。所以欧姆刻度右边是 0、左边是 ∞，而且不均匀。</p>
          <p className="mt-3">Rx = R内 时指针正好指正中，这个阻值叫中值电阻：×1 挡是 {OHMMETER.Rin.x1} Ω，×10 挡是 {OHMMETER.Rin.x10} Ω。偏转 75% 处标 {fx(ohmScale(0.75, OHMMETER.Rin.x1))}，50% 处标 {fx(ohmScale(0.5, OHMMETER.Rin.x1))}，25% 处标 {fx(ohmScale(0.25, OHMMETER.Rin.x1))}。指针偏转太大，说明电阻小，换小一档的倍率；每换一次倍率都要重新调零。量电阻要把它和电源断开。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">电压和两只电阻都量完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">量电阻先选倍率、短接调零，换了倍率要重新调零；指针指在正中附近读得最准</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">量电压选电压挡，红表笔接高电势一端。欧姆表里串着一节电池：待测电阻越大，电流越小，指针偏得越少，所以刻度右边是 0、左边是无穷大。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/55">{RANGES[range]} · {at === 'short' ? '表笔短接' : at === 'rest' ? '表笔没接' : `量${PARTS7[at].name}`}</div>
            <div className="mt-1 text-[40px] leading-none font-bold tracking-tight tabular-nums">{fx(frac * 100)}<span className="ml-1 text-[15px] font-medium text-white/55">% 满偏</span></div>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#ffd34d] transition-all duration-500" style={{ width: `${frac * 100}%` }} /></div>
          <div className="mt-1 flex justify-between text-[11.5px] text-white/45"><span>左端：∞</span><span>正中</span><span>右端：0 Ω</span></div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="E表内" value={fx(OHMMETER.cell, 1)} unit="V" />
            <ParamTile symbol="R内 ×1" value={String(OHMMETER.Rin.x1)} unit="Ω" />
            <ParamTile symbol="R内 ×10" value={String(OHMMETER.Rin.x10)} unit="Ω" />
          </div>
          <p className="mt-3 text-center font-formula text-[14.5px] text-white/80">I / Ig = R内 / (R内 + Rx)</p>
          <table className="mt-3 w-full text-left text-[13px] tabular-nums">
            <tbody>
              {recRow('pack-v50', '电池组 · 50 V 挡', `${fx(PACK4.E, 1)} V`)}
              {recRow('A-x10', '电阻 A · ×10', `${fx(dial7(fA))} × 10 = ${PARTS7.A.R} Ω`)}
              {recRow('B-x10', '电阻 B · ×10', `指在 ${fx(dial7(fB10), 1)}，读不准`)}
              {recRow('B-x1', '电阻 B · ×1', `${fx(dial7(fB1))} × 1 = ${PARTS7.B.R} Ω`)}
            </tbody>
          </table>
          <p className={cn('mt-3 text-[12.5px]', ohm && !zeroed[range] ? 'text-[#ffb4a8]' : 'text-white/55')}>{ohm ? (zeroed[range] ? '这一挡已经调过零' : '这一挡还没有调零') : '电压挡不用调零'}</p>
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'zero'} onClick={zero} disabled={busy || !ohm}>短接调零</LabButton>
        <LabButton primary pulse={next === 'measure'} onClick={measure} disabled={busy}>测量</LabButton>
        <LabButton pulse={next === 'swap'} onClick={swap} disabled={busy}>换待测件</LabButton>
      </>}
      extras={<Control label="挡位"><Segmented label="挡位" pulse={next === 'seg'} want={next === 'seg' ? want ?? null : null} value={range} onChange={k => pick(k as Range7)} disabled={busy} options={(Object.keys(RANGES) as Range7[]).map(k => ({ value: k, label: RANGES[k] }))} /></Control>}
    />
  )
}
