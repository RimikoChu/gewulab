// 气体和热力学定律 · 拓展课：三个小实验，用一组分段选择切换。随堂检测不考。
// 提升袋：在 20 m 深充 10 L 气，让它往上浮，袋里的气越胀越大、浮力越来越大；换成边升边放气，浮力不变。
// 开瓶的汽水：在加压的舱里和常压下各开一瓶，比冒泡的多少；再把舱慢慢减压。
// 冷水机：热量不会自己从冷水跑到热的空气里，要压缩机做功去“搬”。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COL, SPOT, bagSpot } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { BAG, CHILL, bagVolume, chillerOut, depthPressure, liftBuoyancy } from './physics'
import { BAG_AT, CHILL_AT, Chiller, LiftBag, SODA_AT, SodaPair, bagY } from './stationx'
import { CH } from './station5'
import { Table, num, p5 } from './views'
import { VOICE } from './voice'
import { Place } from './world'

type Exp = 'bag' | 'soda' | 'chill'
const NAME: Record<Exp, string> = { bag: '提升袋', soda: '开瓶的汽水', chill: '冷水机' }
const TASKS: Task[] = [
  { id: 'bag', text: '提升袋：在 20 m 深充 10 L 气，让它上浮；再换成边升边放气', note: `直接上浮：10 → 15 → 30 L，浮力 100 → 150 → 300 N；边升边放气，浮力一直是 100 N` },
  { id: 'soda', text: '开瓶的汽水：在加压的舱里和常压下各开一瓶，再把舱慢慢减压', note: '压强越大，水里能溶的气越多；压强一降，气就冒出来' },
  { id: 'chill', text: '冷水机：先关着压缩机看，再开压缩机', note: `压缩机做功 ${CHILL.W} J，从冷水里搬走 ${CHILL.Qc} J，排到空气里 ${chillerOut()} J` },
]
const BAG_S = 7

export default function LessonX() {
  const [exp, setExp] = useState<Exp>('bag')
  const T = useTasks('gewu:gas:x', TASKS)
  // 提升袋
  const [bagMode, setBagMode] = useState<'free' | 'vent'>('free')
  const [bt, setBt] = useState(0)                 // 上浮的进度（0–1）
  const [rising, setRising] = useState(false)
  const [bagDone, setBagDone] = useState<('free' | 'vent')[]>([])
  const raf = useRef(0)
  useEffect(() => {
    if (!rising) return
    const t0 = performance.now()
    const f = (now: number) => { const x = Math.min(1, (now - t0) / (BAG_S * 1000)); setBt(x); if (x < 1) { raf.current = requestAnimationFrame(f); return } setRising(false); setBagDone(d => { const n = d.includes(bagMode) ? d : [...d, bagMode]; if (n.length === 2) T.check(id => id === 'bag'); return n }) }
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current)
  }, [rising])   // eslint-disable-line react-hooks/exhaustive-deps
  const h = BAG.h * (1 - bt), V = bagVolume(h, bagMode === 'vent'), F = liftBuoyancy(V)
  const rise = (m: 'free' | 'vent') => { if (rising) return; setBagMode(m); setBt(0); setRising(true) }
  // 汽水
  const [inOpen, setInOpen] = useState(false), [outOpen, setOutOpen] = useState(false), [decomp, setDecomp] = useState(0)
  const decomping = decomp > 0 && decomp < 1
  useEffect(() => {
    if (!decomping) return
    const t0 = performance.now(), d0 = decomp
    const f = (now: number) => { const x = Math.min(1, d0 + (now - t0) / 6000); setDecomp(x); if (x < 1) raf.current = requestAnimationFrame(f); else T.check(id => id === 'soda') }
    raf.current = requestAnimationFrame(f); return () => cancelAnimationFrame(raf.current)
  }, [decomping])   // eslint-disable-line react-hooks/exhaustive-deps
  const startDecomp = () => { if (!inOpen || decomp > 0) return; setDecomp(0.001) }
  // 冷水机
  const [chillOff, setChillOff] = useState(false), [chillOn, setChillOn] = useState(false)
  useEffect(() => { if (chillOn && chillOff) { const t = setTimeout(() => T.check(id => id === 'chill'), 2500); return () => clearTimeout(t) } }, [chillOn, chillOff])   // eslint-disable-line react-hooks/exhaustive-deps

  const resetAll = () => { cancelAnimationFrame(raf.current); setExp('bag'); setBagMode('free'); setBt(0); setRising(false); setBagDone([]); setInOpen(false); setOutOpen(false); setDecomp(0); setChillOff(false); setChillOn(false); T.reset() }
  const pick = (e: Exp) => { if (rising || decomping) return; setExp(e) }

  const task = T.current, want = task?.id as Exp | undefined
  const { hint, next }: { hint: string; next: string | null } = (() => {
    if (!task || !want) return { hint: '三个小实验都做完了。', next: null }
    if (exp !== want) return { hint: `把小实验换成“${NAME[want]}”`, next: 'exp' }
    if (exp === 'bag') {
      if (rising) return { hint: bagMode === 'vent' ? '提升袋在上浮，放气阀一直在放气…' : '提升袋在上浮，看袋子和浮力…', next: null }
      return !bagDone.includes('free') ? { hint: '按“直接上浮”：在 20 m 深充好 10 L 气，松开让它往上浮', next: 'free' } : { hint: '按“边升边放气”：再从 20 m 浮一次，一路打开放气阀', next: 'vent' }
    }
    if (exp === 'soda') {
      if (!inOpen) return { hint: '按“在加压舱里开瓶”：舱里是 2 个大气压', next: 'in' }
      if (!outOpen) return { hint: '按“在常压下开瓶”：舱外的桌上再开一瓶', next: 'out' }
      if (decomp === 0) return { hint: '按“慢慢减压”：把舱里的压强慢慢降回 1 个大气压', next: 'dec' }
      return { hint: '舱里的压强在下降，看舱里那瓶汽水…', next: null }
    }
    if (!chillOff) return { hint: '按“关着压缩机”：看冷水和屋里的空气', next: 'off' }
    if (!chillOn) return { hint: '按“开压缩机”：让压缩机做功，把冷水里的热搬出去', next: 'on' }
    return { hint: '压缩机在转：看三股能量的箭头…', next: null }
  })()

  const spot = exp === 'bag' ? bagSpot(h) : exp === 'soda' ? SPOT.xb : SPOT.xc
  const chamberP = 2 - decomp
  const labels: Label[] = exp === 'bag' ? [
    { id: 'F', at: [BAG_AT.x + 0.5, bagY(h) + 0.9, BAG_AT.z], ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>浮力</small>{num(F, 0)} N</> },
    { id: 'V', at: [BAG_AT.x - 0.4, bagY(h) + 0.3, BAG_AT.z + 0.3], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>袋里的气</small>{num(V, 0)} L</> },
    { id: 'h', at: [BAG_AT.x - 0.4, bagY(h) - 0.4, BAG_AT.z + 0.3], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>深度</small>{num(h, 0)} m</> },
  ] : exp === 'soda' ? [
    { id: 'pin', at: [SODA_AT.inX, SODA_AT.inY + 0.3, SODA_AT.inZ], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>舱里</small>{num(chamberP)} × 10⁵ Pa</> },
    { id: 'pout', at: [SODA_AT.outX, 1.05, SODA_AT.outZ], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>舱外</small>1.0 × 10⁵ Pa</> },
    { id: 'nC', at: [CH.x + CH.len / 2 - 0.2, CH.y + CH.r * 0.6, CH.z], ax: 1, name: true, className: 'scene-name', children: '减压舱（剖开）' },
  ] : [
    { id: 'Qc', at: [CHILL_AT.x - 0.6, 0.62, CHILL_AT.z + 0.3], ax: 1, className: 'scene-tag -translate-y-1/2 transition-opacity', style: { opacity: chillOn ? 1 : 0 }, children: <><small>从冷水里搬走</small>{CHILL.Qc} J</> },
    { id: 'W', at: [CHILL_AT.x + 0.05, 1.0, CHILL_AT.z + 0.1], ax: 0, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: chillOn ? 1 : 0 }, children: <><small>压缩机做功</small>{CHILL.W} J</> },
    { id: 'Qh', at: [CHILL_AT.x + 0.1, 0.4, CHILL_AT.z + 0.95], ax: 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: chillOn ? 1 : 0 }, children: <><small>排到空气里</small>{chillerOut()} J</> },
    { id: 'nT', at: [CHILL_AT.x - 1.0, 1.1, CHILL_AT.z + 0.05], ax: 0.5, name: true, className: 'scene-name', children: '冷水箱' },
    { id: 'nM', at: [CHILL_AT.x, 0.92, CHILL_AT.z - 0.1], ax: 0.5, name: true, className: 'scene-name', children: '冷水机' },
  ]
  const bagRows = (['free', 'vent'] as const).filter(m => bagDone.includes(m) || (rising && bagMode === m)).flatMap(m => [20, 10, 0].filter(d => bagDone.includes(m) || d >= h - 1e-6).map(d => [m === 'free' ? '直接上浮' : '边升边放气', d === 0 ? '水面' : `${d} m`, p5(depthPressure(d)), num(bagVolume(d, m === 'vent'), 0), num(liftBuoyancy(bagVolume(d, m === 'vent')), 0)]))
  return (
    <LabShell title="气体和热力学定律" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={NAME[exp]}
      stage={<Place spot={spot} cur={exp === 'bag' ? 'bag' : exp === 'chill' ? 'chill' : null} labels={labels}>
        {exp === 'bag' && <LiftBag h={h} V={V} vent={rising && bagMode === 'vent'} />}
        {exp === 'soda' && <SodaPair inOpen={inOpen} outOpen={outOpen} inFizz={inOpen ? 0.12 + 0.88 * decomp : 0} outFizz={outOpen ? 1 : 0} />}
        {exp === 'chill' && <Chiller on={chillOn} flow={chillOn} />}
      </Place>}
      lesson={<LessonBlock no="拓展" title="三个小实验" concept="同样的规律，在潜水基地里处处用得上" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">提升袋</b>：袋口朝下，袋里的气和井水连通，压强就是这个深度的水压。上浮时压强变小，气按玻意耳定律胀大，排开的水多了，浮力 F = ρgV 跟着变大，越升越快。要让浮力不变，就得边升边放气，让袋里的气体积不变。</p>
          <p className="mt-3"><b className="text-white">汽水</b>：在一定温度下，气体在水里能溶解的量随压强增大而增大。加压的舱里开瓶，瓶外压强大，冒泡少；舱压慢慢降下来，溶在里面的气就慢慢冒出来。</p>
          <p className="mt-3"><b className="text-white">冷水机</b>：热量能自发地从高温物体传到低温物体，不能自发地反过来。冷水机让压缩机做功，把热从冷水“搬”到热的空气里：排到空气里的热 = 从冷水里搬走的热 + 压缩机做的功。这里的 300 J、100 J 是设定的一组数。</p>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三个小实验都做完了</p>
        <p className="mt-1 text-[19px] leading-snug font-bold">气体的规律，在潜水基地里处处用得上</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">提升袋越升越胀、浮力越来越大，边升边放气才能让浮力不变；压强一降，溶在水里的气就冒出来；热量要从冷水搬到热空气里，得有压缩机做功。</p>
      </div>}
      panel={
        <Glass className="px-4 py-4">
          <p className="text-[12.5px] tracking-[0.12em] text-white/55">拓展 · {NAME[exp]}</p>
          {exp === 'bag' && <>
            <div className="mt-2 text-center"><div className="font-formula text-[18px] italic text-white/65">F = ρ g V</div>
              <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums" style={{ color: COL.V }}>{num(F, 0)}<span className="ml-1 text-[15px] font-medium text-white/55">N</span></div></div>
            {bagRows.length > 0 && <Table heads={['做法', '深度', 'p / 10⁵ Pa', 'V / L', 'F / N']} hi={4} rows={bagRows} />}
            <p className="mt-2 text-[12.5px] leading-relaxed text-white/55">g 取 10 m/s²，水的密度 1.0 × 10³ kg/m³；袋子和配重本身的体积不算。</p>
          </>}
          {exp === 'soda' && <div className="mt-2 text-[14px] leading-relaxed text-white/85">
            <p>舱里的压强：<b className="text-white tabular-nums">{num(chamberP)} × 10⁵ Pa</b></p>
            <p className="mt-2">{!inOpen && !outOpen ? '两瓶一样的汽水，一瓶放在加压的舱里，一瓶放在舱外。' : inOpen && !outOpen ? '舱里那瓶开了：只冒出稀稀拉拉几串小泡。' : decomp === 0 ? '舱外那瓶一开，气泡冒个不停：压强小，水里溶不下那么多气。' : decomp < 1 ? '舱压在降，舱里那瓶冒的泡越来越多。' : '舱压降回 1 个大气压，两瓶冒得一样多了。'}</p>
          </div>}
          {exp === 'chill' && <div className="mt-2">
            <p className="text-[14px] leading-relaxed text-white/85">{!chillOn ? '冷水比屋里的空气凉。关着压缩机，热量不会自己从冷水跑到热的空气里，冷水也不会更冷。' : '压缩机一开，从冷水里搬走的热，加上压缩机做的功，一起排到屋里的空气里。'}</p>
            {chillOn && <div className="row-in mt-3 grid grid-cols-3 gap-2 text-center text-[12px] text-white/55">
              <div><div className="text-[18px] font-semibold tabular-nums" style={{ color: COL.Qout }}>{CHILL.Qc}</div>搬走的热 / J</div>
              <div><div className="text-[18px] font-semibold tabular-nums" style={{ color: COL.W }}>{CHILL.W}</div>做的功 / J</div>
              <div><div className="text-[18px] font-semibold tabular-nums" style={{ color: COL.Qin }}>{chillerOut()}</div>排出的热 / J</div>
            </div>}
          </div>}
        </Glass>
      }
      actions={exp === 'bag' ? <>
        <LabButton primary pulse={next === 'free'} onClick={() => rise('free')} disabled={rising}>直接上浮</LabButton>
        <LabButton pulse={next === 'vent'} onClick={() => rise('vent')} disabled={rising}>边升边放气</LabButton>
      </> : exp === 'soda' ? <>
        <LabButton pulse={next === 'in'} onClick={() => setInOpen(true)} disabled={inOpen}>在加压舱里开瓶</LabButton>
        <LabButton pulse={next === 'out'} onClick={() => setOutOpen(true)} disabled={outOpen}>在常压下开瓶</LabButton>
        <LabButton pulse={next === 'dec'} onClick={startDecomp} disabled={!inOpen || decomp > 0}>慢慢减压</LabButton>
      </> : <>
        <LabButton pulse={next === 'off'} onClick={() => { setChillOn(false); setChillOff(true) }}>关着压缩机</LabButton>
        <LabButton primary pulse={next === 'on'} onClick={() => setChillOn(true)} disabled={chillOn}>开压缩机</LabButton>
      </>}
      extras={<Control label="小实验"><Segmented label="小实验" pulse={next === 'exp'} want={next === 'exp' ? want ?? null : null} value={exp} disabled={rising || decomping} onChange={pick} options={(['bag', 'soda', 'chill'] as Exp[]).map(k => ({ value: k, label: NAME[k] }))} /></Control>}
    />
  )
}
