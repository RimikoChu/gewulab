// 酶和细胞呼吸 · 第 7 课 没有氧气的时候：把发酵罐的通气阀依次调到充分通气、密封、少量通气，各读一次氧气吸收量和二氧化碳释放量，
// 算两种呼吸各消耗了多少葡萄糖、产了多少酒精；最后换成乳酸菌密封一次。气体的量是相对值。
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { AIR_NAME, ENERGY, MODE_NAME, atpRank, energyShare, gas, mode, split, type Air, type Microbe } from './physics'
import { SCREEN, TANK } from './plant'
import { Tank7 } from './scene7'
import { Bar, Finale, H } from './ui'
import { VOICE } from './voice'
import { M, Place, ST, TANKS } from './world'

const TASKS: Task[] = [
  { id: 'full', text: '充分通气：读两种气体的量，判断呼吸方式，算消耗的葡萄糖', note: '氧气 12、二氧化碳 12：只有有氧呼吸，消耗葡萄糖 2' },
  { id: 'seal', text: '密封：再读一次，算消耗的葡萄糖和产生的酒精', note: '氧气 0、二氧化碳 6：只有无氧呼吸，消耗葡萄糖 3，产酒精 6' },
  { id: 'low', text: '少量通气：算出有氧、无氧各消耗多少葡萄糖', note: '氧气 6、二氧化碳 8：有氧、无氧各消耗葡萄糖 1' },
  { id: 'cmp', text: '比一比三种情况生成的 ATP，说出酿酒为什么先通气后密封', note: '通气时 ATP 多，酵母菌大量繁殖；密封后才产酒精' },
  { id: 'lacto', text: '换成乳酸菌试一次密封', note: '没有气体放出：乳酸菌的无氧呼吸只产生乳酸' },
]
const OPEN: Record<Air, number> = { full: 1, low: 0.45, seal: 0 }
const f = (x: number) => Number.isInteger(x) ? String(x) : x.toFixed(1)

/** 罐旁悬着的酵母细胞小图：只有细胞质基质亮着（无氧），或者线粒体也亮着（有氧） */
function MiniCell({ m }: { m: ReturnType<typeof mode> | null }) {
  const cyto = m !== null && m !== 'none', mito = m === 'aer' || m === 'both'
  return <svg viewBox="0 0 120 70" className="h-[70px] w-[120px] flex-none">
    <ellipse cx="60" cy="35" rx="56" ry="31" fill="#c7a56c" opacity="0.5" />
    <ellipse cx="60" cy="35" rx="51" ry="27" fill={cyto ? '#ffe3a0' : '#5a5446'} opacity={cyto ? 0.9 : 0.6} />
    <ellipse cx="72" cy="38" rx="20" ry="9" fill={mito ? '#f2a764' : '#4a3f36'} stroke={mito ? '#ffcf8a' : '#3a332c'} strokeWidth="2" />
    <circle cx="36" cy="30" r="9" fill="#8e74bd" opacity="0.8" />
  </svg>
}

export default function Lesson7() {
  const [mic, setMic] = useState<Microbe>('yeast'), [air, setAir] = useState<Air | null>(null)
  const [rows, setRows] = useState<Partial<Record<Air, true>>>({}), [lactoDone, setLactoDone] = useState(false)
  const T = useTasks('gewu:respire:7', TASKS)
  const read = useRun(4200, () => {
    if (!air) return
    if (mic === 'lacto') { setLactoDone(true); T.check(id => id === 'lacto'); return }
    const n = { ...rows, [air]: true as const }; setRows(n)
    T.check(id => (id === air) || (id === 'cmp' && !!n.full && !!n.low && !!n.seal))
  })
  useTick(read.busy, 100)
  const go = (a: Air) => { if (read.busy) return; setAir(a); read.start() }
  const resetAll = () => { read.stop(); setMic('yeast'); setAir(null); setRows({}); setLactoDone(false); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: Air | 'mic' | null; want?: Microbe } = (() => {
    if (!task) return { hint: '无氧呼吸只在第一阶段生成少量 ATP。', next: null }
    if (read.busy) return { hint: `${AIR_NAME[air!]}，等读数稳定…`, next: null }
    if (!rows.full) return { hint: '先把通气阀开到最大，读两种气体的量', next: 'full' }
    if (!rows.seal) return { hint: '两个数一样大，说明只有有氧呼吸。现在把罐子封上', next: 'seal' }
    if (!rows.low) return { hint: '不吸氧气了，二氧化碳还在放。再试试少量通气', next: 'low' }
    if (mic !== 'lacto') return { hint: '这一次二氧化碳比氧气多出 2，多出来的来自无氧呼吸。换成乳酸菌', next: 'mic', want: 'lacto' }
    return { hint: '乳酸菌也封上罐子，看一看', next: 'seal' }
  })()

  const show = air && (read.busy ? read.p.current : 1), k = show ? Math.min(1, (show as number) / 0.7) : 0
  const g = air ? gas(air, mic) : { o2: 0, co2: 0 }, o2 = Math.round(g.o2 * k), co2 = Math.round(g.co2 * k)
  const sp = split(g.o2, g.co2), md = air ? mode(g.o2, g.co2) : null, settled = !!air && !read.busy
  const labels: Label[] = [
    { id: 'v', at: [ST.tank, (TANK.top + TANK.dome) * M + 3.0, TANKS.z - 0.35 * M], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>通气阀</small>{air ? AIR_NAME[air] : '—'}</> },
    { id: 'm', at: [ST.tank - 2.2, 4.2, TANKS.z + 0.2], ax: 0.5, className: 'scene-tag', children: <><small>{mic === 'yeast' ? '酵母菌' : '乳酸菌'}</small>{settled ? (mic === 'lacto' ? '没有气泡' : co2 > 0 ? '冒气泡' : '—') : '…'}</> },
    { id: 's', at: [SCREEN.x, SCREEN.y + SCREEN.h / 2 + 0.3, SCREEN.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '仪表屏（相对值）' },
  ]
  const rank = (a: Air) => atpRank(a)
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="通气阀"
      stage={<Place at="tank" labels={labels}>
        <Tank7 air={air ? OPEN[air] : 0.0} gas={mic === 'lacto' ? 0 : air ? g.co2 / 12 : 0.3} o2={settled ? g.o2 : o2} co2={settled ? g.co2 : co2} lacto={mic === 'lacto'} onValve={() => go(air === 'full' ? 'low' : air === 'low' ? 'seal' : 'full')} />
      </Place>}
      lesson={<LessonBlock no="7" title="没有氧气的时候" concept="无氧呼吸只在第一阶段生成少量 ATP" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>无氧呼吸的全过程都在细胞质基质中进行。第一阶段和有氧呼吸的第一阶段完全相同；第二阶段，丙酮酸在不同酶的催化作用下，分解成酒精和二氧化碳，或者转化成乳酸。无氧呼吸只在第一阶段释放少量能量，生成少量 ATP，葡萄糖分子中的大部分能量存留在酒精或乳酸中。</p>
          <p className="mt-2 font-formula text-white">有氧：C₆H₁₂O₆ ~ 6O₂ ~ 6CO₂<br />无氧：C₆H₁₂O₆ ~ 2C₂H₅OH ~ 2CO₂</p>
          <p className="mt-2">酵母菌的氧气吸收量就是有氧呼吸放出的二氧化碳；二氧化碳释放量减去氧气吸收量，就是无氧呼吸放出的二氧化碳。</p>
          <p className="mt-2">若每份有氧呼吸的葡萄糖按 32 份 ATP、每份无氧呼吸的按 2 份计（{ENERGY.aer.atp} ÷ 30.54 ≈ {Math.round(energyShare('aer').molATP)}；{ENERGY.lac.atp} ÷ 30.54 ≈ {Math.round(energyShare('lac').molATP)}），三种情况大约是 64、34、6。乳酸发酵 1 mol 葡萄糖释放 {ENERGY.lac.total} kJ，其中 {ENERGY.lac.atp} kJ 储存在 ATP 中，约 {Math.round(energyShare('lac').share * 100)}%。</p>
          <p className="mt-2">酿酒工艺：前期通气，酵母菌有氧呼吸、大量繁殖；后期密封，酵母菌无氧呼吸产生酒精。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种通气、两种菌都试过了" title="二氧化碳释放量等于氧气吸收量，只有有氧呼吸" text="多出来的二氧化碳来自无氧呼吸：每多 2 份，就有 1 份葡萄糖变成了 2 份酒精。" notes="气体的量是相对值，为了好算取的，不是真实发酵罐的数据。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center gap-3"><MiniCell m={settled ? md : null} /><div className="text-[13px] leading-snug text-white/75">{settled ? (mic === 'lacto' ? '乳酸菌：只在细胞质基质里进行无氧呼吸' : MODE_NAME[md!]) : '酵母细胞里哪里在工作'}</div></div>
          <H>气体的量（相对值）</H>
          <div className="flex flex-col gap-2">
            <Bar label="氧气吸收" max={14} parts={[{ v: settled ? g.o2 : o2, color: '#5aa9e6' }]} />
            <Bar label="二氧化碳释放" max={14} parts={[{ v: Math.min(settled ? g.co2 : co2, settled ? g.o2 : o2), color: '#7fe3d4' }, { v: Math.max(0, (settled ? g.co2 : co2) - (settled ? g.o2 : o2)), color: '#ffb347' }]} />
          </div>
          {settled && sp.anaCO2 > 0 && <p className="mt-1 text-[12.5px] text-[#ffb347]">橙色那一截：来自无氧呼吸（{f(sp.anaCO2)}）</p>}
          <H>算一算</H>
          <div className="rounded-xl bg-white/6 px-3 py-2 text-[13.5px] leading-relaxed tabular-nums">
            {settled && mic === 'yeast' ? <>
              <div>有氧消耗葡萄糖：{g.o2} ÷ 6 = {f(sp.aerGlu)}</div>
              <div>无氧消耗葡萄糖：（{g.co2} − {g.o2}）÷ 2 = {f(sp.anaGlu)}</div>
              <div>产生酒精：{g.co2} − {g.o2} = {f(sp.etoh)}</div>
            </> : settled ? <div>没有气体进出，不能由气体的量算出消耗的葡萄糖</div> : <div className="text-white/45">读数稳定后在这里算</div>}
          </div>
          <H>三次读数</H>
          <div className="overflow-hidden rounded-xl text-[12.5px]">
            <div className="grid grid-cols-[4.6em_1fr_1fr_1fr_3em] bg-white/10 px-2 py-1.5 text-white/60"><span></span><span>有氧葡萄糖</span><span>无氧葡萄糖</span><span>酒精</span><span>ATP</span></div>
            {(['full', 'low', 'seal'] as Air[]).map(a => { const q = gas(a), s = split(q.o2, q.co2), on = !!rows[a]
              return <div key={a} className={`grid grid-cols-[4.6em_1fr_1fr_1fr_3em] px-2 py-1.5 tabular-nums ${on ? 'bg-white/6' : 'bg-white/3 text-white/35'}`}><span className="font-semibold">{AIR_NAME[a]}</span><span>{on ? f(s.aerGlu) : '—'}</span><span>{on ? f(s.anaGlu) : '—'}</span><span>{on ? f(s.etoh) : '—'}</span><span>{on ? rank(a) : '—'}</span></div> })}
          </div>
          <p className="mt-2 text-[12.5px] text-white/50">点罐顶的通气阀，也能在三档之间换。</p>
        </Glass>
      }
      actions={<>
        {(['full', 'low', 'seal'] as Air[]).map(a => <LabButton key={a} primary={next === a} pulse={next === a} disabled={read.busy || (mic === 'lacto' && a !== 'seal') || (mic === 'lacto' && lactoDone)} onClick={() => go(a)}>{AIR_NAME[a]}</LabButton>)}
      </>}
      extras={
        <Control label="菌种">
          <Segmented label="菌种" pulse={next === 'mic'} want={want ?? null} value={mic} disabled={read.busy} onChange={v => { setMic(v as Microbe); setAir(null) }} options={[{ value: 'yeast', label: '酵母菌' }, { value: 'lacto', label: '乳酸菌' }]} />
        </Control>
      }
    />
  )
}
