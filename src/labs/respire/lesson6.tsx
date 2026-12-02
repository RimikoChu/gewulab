// 酶和细胞呼吸 · 第 6 课 一个葡萄糖的三个阶段：钻进放大的酵母细胞，按三次“进行下一阶段”，每一阶段数清进去什么、出来什么、在哪里；
// 再给氧气里的氧原子做上标记重走一遍，看标记到了哪种产物里；最后读总账。
import { useEffect, useMemo, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import type { CellState } from './cell'
import { useRun, useTick } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { ENERGY, STAGES, aerobicTotals, energyShare } from './physics'
import { Flow, MITO_PARTS, SPOTS6 } from './scene6'
import { Finale, H } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 's1', text: '第一阶段：在细胞质基质里把葡萄糖分解成 2 个丙酮酸，数 [H]', note: '1 个葡萄糖 → 2 个丙酮酸 + 4 个 [H]，释放少量能量' },
  { id: 's2', text: '第二阶段：让丙酮酸进线粒体基质，数用掉的水和放出的二氧化碳', note: '2 个丙酮酸 + 6 个水 → 6 个二氧化碳 + 20 个 [H]，释放少量能量' },
  { id: 's3', text: '第三阶段：让 24 个 [H] 在内膜上和 6 个氧分子结合，数生成的水', note: '24 个 [H] + 6 个氧分子 → 12 个水，释放大量能量' },
  { id: 'mark', text: '给氧气里的氧原子做上标记，重走一遍，看标记出现在哪种产物里', note: '标记出现在水里：氧气在第三阶段和 [H] 结合生成水' },
  { id: 'ledger', text: '读总账：1 mol 葡萄糖放出的 2870 kJ 里，有多少储存在 ATP 中', note: '977.28 kJ，约 34%；其余以热能散失' },
]
const NAME: Record<string, string> = { '葡萄糖': '葡萄糖', '丙酮酸': '丙酮酸', '[H]': '[H]', 'H₂O': '水', 'CO₂': '二氧化碳', 'O₂': '氧气' }
const list = (xs: [string, number][]) => xs.map(([m, n]) => `${n} 个${NAME[m]}`).join(' + ')

export default function Lesson6() {
  const [done, setDone] = useState(0), [marked, setMarked] = useState(false), [ledger, setLedger] = useState(false)
  const T = useTasks('gewu:respire:6', TASKS)
  const s = useRef({ current: 0 }).current
  const step = useRun(5200, () => { const n = done + 1; setDone(n); step.stop(0); T.check(id => id === `s${n}`) })
  const replay = useRun(9000, () => { setMarked(true); T.check(id => id === 'mark') })
  const busy = step.busy || replay.busy
  useTick(busy, 100)
  // 分子走到哪：平时是“做完了几个阶段 + 当前这一段的进度”；重走一遍时从 0 快放到 3
  useEffect(() => { let raf = 0; const f = () => { s.current = replay.busy ? replay.p.current * 3 : done + (step.busy ? step.p.current : 0); raf = requestAnimationFrame(f) }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf) }, [done, step.busy, replay.busy, step.p, replay.p, s])
  const [part, setPart] = useState<number | null>(null)
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; const d = e.key === 'ArrowRight' ? 1 : -1; setPart(p => p === null ? 0 : (p + d + 4) % 4) }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [])
  const resetAll = () => { setPart(null); step.stop(); replay.stop(); setDone(0); setMarked(false); setLedger(false); s.current = 0; T.reset() }
  const doLedger = () => { setLedger(true); T.check(id => id === 'ledger') }

  const task = T.current
  const cur = replay.busy ? Math.min(3, Math.floor(replay.p.current * 3) + 1) : step.busy ? done + 1 : done
  const { hint, next }: { hint: string; next: 'step' | 'mark' | 'ledger' | null } = (() => {
    if (!task) return { hint: '氧气在第三阶段和 [H] 结合生成水。', next: null }
    if (step.busy) return { hint: ['葡萄糖在细胞质基质里被拆开…', '丙酮酸进了线粒体基质…', '[H] 来到线粒体内膜上…'][done], next: null }
    if (replay.busy) return { hint: '带标记的氧原子跟着走…', next: null }
    if (done === 0) return { hint: '一个葡萄糖分子从细胞外进来了。进行第一阶段', next: 'step' }
    if (done === 1) return { hint: '数一数：2 个丙酮酸、4 个 [H]。进行第二阶段', next: 'step' }
    if (done === 2) return { hint: '二氧化碳在这一阶段放出来了。进行第三阶段', next: 'step' }
    if (!marked) return { hint: '氧气里的氧原子最后到了哪里？给它做上标记，重走一遍', next: 'mark' }
    return { hint: '能量去哪了？看总账', next: 'ledger' }
  })()

  const lit: CellState['lit'] = cur === 1 ? 'cyto' : cur === 2 ? 'matrix' : cur === 3 ? 'inner' : null
  const heat = (cur === 3 && (step.busy ? step.p.current > 0.7 : true)) || ledger ? 1 : 0
  const cell = useMemo(() => ({ lit, heat }), [lit, heat])
  const share = energyShare('aer'), tot = aerobicTotals()
  const spot = cur <= 1 && !replay.busy ? 'cell' : cur === 2 && !replay.busy ? 'mito' : replay.busy ? 'cell' : 'crista'
  const labels: Label[] = [
    ...(lit ? [{ id: 'lit', at: lit === 'cyto' ? SPOTS6.cyto : lit === 'matrix' ? SPOTS6.matrix : SPOTS6.inner, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>第{'一二三'[cur - 1]}阶段</small>{STAGES[cur - 1].place}</> }] : []),
    ...(done >= 2 && !replay.busy ? [{ id: 'co2', at: SPOTS6.out, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>放出</small>6 个二氧化碳</> }] : []),
    ...(part !== null ? [{ id: 'part', at: MITO_PARTS[part].at, ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>线粒体</small>{MITO_PARTS[part].name}</> }] : []),
    ...(marked && !replay.busy ? [{ id: 'mk', at: SPOTS6.inner, ax: 0.5, className: 'scene-tag translate-y-14', children: <><small>标记的氧</small>在水里</> }] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="跟着葡萄糖走"
      stage={<Place at={spot} labels={labels} cell={cell}><Flow s={s} mark={marked || replay.busy} /></Place>}
      lesson={<LessonBlock no="6" title="一个葡萄糖的三个阶段" concept="氧气在第三阶段和 [H] 结合生成水" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>有氧呼吸是指细胞在氧的参与下，通过多种酶的催化作用，把葡萄糖等有机物彻底氧化分解，产生二氧化碳和水，释放能量，生成大量 ATP 的过程。线粒体是有氧呼吸的主要场所。</p>
          <p className="mt-2">第一阶段在细胞质基质；第二阶段在线粒体基质，丙酮酸和水彻底分解成二氧化碳和 [H]；第三阶段在线粒体内膜，前两个阶段产生的 [H] 和氧结合生成水，释放大量能量。[H] 指的是还原型辅酶Ⅰ（NADH）。</p>
          <p className="mt-2 font-formula text-white">C₆H₁₂O₆ + 6H₂O + 6O₂ → 6CO₂ + 12H₂O + 能量（酶）</p>
          <p className="mt-2">1 mol 葡萄糖彻底氧化分解释放 {ENERGY.aer.total} kJ，其中 {ENERGY.aer.atp} kJ 储存在 ATP 中，相当于 {ENERGY.aer.atp} ÷ 30.54 ≈ {Math.round(share.molATP)} mol ATP；其余以热能散失。发酵罐会自己发热，要通冷却水。</p>
        </>} />}
      finale={T.finale && <Finale kicker="一个葡萄糖走完了三个阶段" title="有氧呼吸分三个阶段：细胞质基质、线粒体基质、线粒体内膜" text="二氧化碳在第二阶段产生，氧气在第三阶段用掉，大量能量在第三阶段释放。" notes="细胞、线粒体和分子都放大了很多倍，大小不按比例；ATP 的亮点只表示多少，不是个数。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>三个阶段（按 1 个葡萄糖）</H>
          <div className="flex flex-col gap-1.5">
            {STAGES.map(x => { const seen = done >= x.n || (replay.busy && cur >= x.n), on = cur === x.n
              return <div key={x.n} className={`rounded-xl px-3 py-2 text-[13px] leading-snug ${on ? 'bg-[#35c7b3]/20' : 'bg-white/6'} ${seen ? '' : 'text-white/40'}`}>
                <div className="flex justify-between font-semibold"><span className={on ? 'text-[#7fe3d4]' : ''}>第{'一二三'[x.n - 1]}阶段 · {x.place}</span><span className={x.energy === '大量' && seen ? 'text-[#ffd24a]' : 'text-white/70'}>{seen ? `${x.energy}能量` : ''}</span></div>
                <div className="mt-0.5 text-white/80">{seen ? <>进去 {list(x.take)}<br />出来 {list(x.give)}</> : '—'}</div>
              </div> })}
          </div>
          <p className="mt-2 text-[12.5px] text-white/50">按键盘 ← →，依次认一认线粒体的外膜、内膜、嵴、基质。</p>
          {done >= 3 && <>
            <H>总账</H>
            <p className="font-formula text-[14px] leading-relaxed text-white">C₆H₁₂O₆ + {tot.h2oIn}H₂O + {tot.o2}O₂ → {tot.co2}CO₂ + {tot.h2oOut}H₂O + 能量</p>
            <p className="mt-1 text-[12.5px] text-white/55">[H] 共 {tot.h} 个（即 NADH）</p>
          </>}
          {ledger && <>
            <H>1 mol 葡萄糖释放 {ENERGY.aer.total} kJ</H>
            <div className="flex h-6 overflow-hidden rounded-lg text-[12px] font-semibold">
              <div className="grid place-items-center bg-[#ffd24a] text-[#3a2a00]" style={{ width: `${share.share * 100}%` }}>ATP 约 {Math.round(share.share * 100)}%</div>
              <div className="grid flex-1 place-items-center bg-[#ff8a3c]/70">热能 约 {Math.round(share.heat * 100)}%</div>
            </div>
            <p className="mt-1.5 text-[13px] text-white/75">{ENERGY.aer.atp} kJ 储存在 ATP 中，其余以热能散失。</p>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'step'} pulse={next === 'step'} disabled={busy || done >= 3} onClick={() => step.start()}>进行下一阶段</LabButton>
        <LabButton primary={next === 'mark'} pulse={next === 'mark'} disabled={busy || done < 3 || marked} onClick={() => replay.start()}>标记氧气重走一遍</LabButton>
        <LabButton primary={next === 'ledger'} pulse={next === 'ledger'} disabled={busy || !marked || ledger} onClick={doLedger}>看总账</LabButton>
      </>}
      extras={null}
    />
  )
}
