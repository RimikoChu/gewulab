// 碳循环和碳中和 · 第 7 课 把账做平。调度中心楼前的碳账本大屏，身后是整座园区：换风光电的比例、装不装碳捕集、算不算森林，
// 各记一笔。大屏上左边两根橙色柱是排放，右边两根青色柱是吸收，最右一根白色柱是净排放；身后的园区跟着变。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { CCS, CTRL, FOREST, KILN, PLANT } from './layout'
import { FONT, screenCanvas } from './mats'
import { EXTRA_PER_T, LIMESTONE_T, PARK_HA, f, kilnCO2, ledger, type Share } from './physics'
import { Place } from './world'

const L0 = ledger(0, false, false), LF = ledger(0, false, true), L9 = ledger(0.9, false, false), LC = ledger(0.9, true, false), LA = ledger(0.9, true, true)
const TASKS: Task[] = [
  { id: 'now', text: '记下现在的账', note: `电力 ${f(L0.power, 2)} + 石灰窑 ${f(L0.kiln, 2)} = ${f(L0.net, 2)} 万吨` },
  { id: 'wood', text: '什么都不改，只算上 200 公顷林', note: `${f(LF.net, 2)} 万吨，只少了 ${f((L0.net - LF.net) / L0.net * 100, 1)}%` },
  { id: 'wind', text: '风光电换到 90%，再记一笔', note: `电力降到 ${f(L9.power, 2)}，合计 ${f(L9.net, 2)} 万吨：剩下的大头是石灰窑` },
  { id: 'ccs', text: '再装上碳捕集（捕九成）', note: `捕到 ${f(LC.got, 2)}，自己多排 ${f(LC.extra, 2)}，净排放 ${f(LC.net, 2)} 万吨` },
  { id: 'all', text: '再算上森林', note: `${f(LA.net, 2)} 万吨。要做平，还得再有约 ${f(LA.needHa, -1)} 公顷林，或者别的办法` },
]
const GOAL: Record<string, { s: Share; c: boolean; w: boolean }> = { now: { s: '0', c: false, w: false }, wood: { s: '0', c: false, w: true }, wind: { s: '90', c: false, w: false }, ccs: { s: '90', c: true, w: false }, all: { s: '90', c: true, w: true } }
const keyOf = (s: Share, c: boolean, w: boolean) => `${s}${c ? 'c' : ''}${w ? 'w' : ''}`
const BARS = [
  { id: 'power', name: '电力排放', color: '#ff8a3d', how: '园区电厂烧天然气：没换成风电光伏的那部分电的排放（第 2 课：每度电 0.3235 kg）' },
  { id: 'kiln', name: '石灰窑', color: '#e0703a', how: `分解石灰石的“过程排放”：${LIMESTONE_T / 1e4} 万吨 CaCO₃ × 44/100，和用什么能源无关` },
  { id: 'got', name: '碳捕集', color: '#3fd8d0', how: `捕集率 90%；再生热烧天然气供，每捕 1 吨多排 ${f(EXTRA_PER_T(), 3)} 吨（叠在柱顶的橙色）` },
  { id: 'woods', name: '森林吸收', color: '#7fd36a', how: `${PARK_HA} 公顷中龄林，每公顷一年 11.0 t（第 4 课）` },
  { id: 'net', name: '净排放', color: '#f4f4ef', how: '排放 − 捕到的 + 捕集多排的 − 森林吸收' },
] as const
type BarId = typeof BARS[number]['id']
const SHORT: Record<BarId, string> = { power: '电力', kiln: '石灰窑', got: '捕集', woods: '森林', net: '净排放' }

/** 把账画到大屏上：左边五根柱，右边是记录栏 */
function drawScreen(g: CanvasRenderingContext2D, W: number, H: number, cur: ReturnType<typeof ledger>, rows: { k: string; net: number; label: string }[], sel: BarId | null) {
  g.fillStyle = '#0b1116'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#ffffff'; g.font = `700 70px ${FONT}`; g.textBaseline = 'alphabetic'; g.fillText('园区碳账本 · 万吨 CO₂ / 年', 60, 100)
  const x0 = 80, bw = 170, gap = 70, base = H - 160, top = 260, max = 20, sc = (v: number) => v / max * (base - top)
  const vals: Record<BarId, number> = { power: cur.power, kiln: cur.kiln, got: cur.got, woods: cur.woods, net: cur.net }
  BARS.forEach((b, i) => {
    const x = x0 + i * (bw + gap), v = vals[b.id], h = sc(v)
    if (sel === b.id) { g.fillStyle = 'rgba(53,199,179,0.18)'; g.fillRect(x - 24, top - 30, bw + 48, base - top + 130) }
    g.fillStyle = b.color; g.fillRect(x, base - h, bw, h)
    if (b.id === 'got' && cur.extra > 0) { g.fillStyle = '#ff8a3d'; g.fillRect(x, base - h - sc(cur.extra), bw, sc(cur.extra)) }
    g.fillStyle = '#ffffff'; g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.fillText(v ? v.toFixed(2) : '0', x + bw / 2, base - h - (b.id === 'got' && cur.extra ? sc(cur.extra) : 0) - 18)
    g.font = `600 52px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(SHORT[b.id], x + bw / 2, base + 70); g.textAlign = 'left'
  })
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(60, base, 5 * (bw + gap), 4)
  // 记录栏
  const rx = W - 520
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(rx, 150, 470, H - 220)
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = `600 46px ${FONT}`; g.fillText('记录 · 净排放', rx + 30, 215)
  rows.forEach((r, i) => { g.fillStyle = '#ffffff'; g.font = `500 38px ${FONT}`; g.fillText(r.label.replace('风光电 ', '').replace(' · ', '·'), rx + 30, 290 + i * 110); g.font = `800 60px ${FONT}`; g.textAlign = 'right'; g.fillText(r.net.toFixed(2), rx + 440, 290 + i * 110); g.textAlign = 'left' })
}

export default function Lesson7() {
  const T = useTasks('gewu:carbonzero:7', TASKS)
  const [share, setShare] = useState<Share>('0')
  const [cap, setCap] = useState(false)
  const [wood, setWood] = useState(false)
  const [rows, setRows] = useState<string[]>([])
  const [sel, setSel] = useState<BarId | null>(null)
  const [tip, setTip] = useState(true)
  const cur = ledger(+share / 100, cap, wood), k = keyOf(share, cap, wood)
  const resetAll = () => { setShare('0'); setCap(false); setWood(false); setRows([]); setSel(null); setTip(true); T.reset() }
  const record = () => { if (rows.includes(k)) return; const n = [...rows, k]; setRows(n); T.check(id => n.includes(keyOf(GOAL[id].s, GOAL[id].c, GOAL[id].w))) }
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; setTip(false); const ids = BARS.map(b => b.id); setSel(s => ids[(ids.indexOf(s ?? 'net') + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]) }; window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on) }, [])

  const task = T.current?.id, goal = task ? GOAL[task] : null
  const next: 'seg' | 'cap' | 'wood' | 'rec' | null = !goal ? null : share !== goal.s ? 'seg' : cap !== goal.c ? 'cap' : wood !== goal.w ? 'wood' : !rows.includes(k) ? 'rec' : null
  const HINT: Record<string, Partial<Record<'seg' | 'cap' | 'wood' | 'rec', string>>> = {
    now: { rec: '先记下现在的账' },
    wood: { wood: '只算上森林试试', rec: '记一笔：只算上森林' },
    wind: { wood: '先不算森林', seg: '把风光电换成 90%', rec: '记一笔：九成的电换成风光电' },
    ccs: { cap: '装上碳捕集', rec: '记一笔：装上碳捕集' },
    all: { wood: '最后算上森林', rec: '记一笔：算上森林' },
  }
  const hint = !task ? '先少排，再捕集，剩下的才去抵。' : (next && HINT[task][next]) ?? (next === 'seg' ? `把风光电换成 ${goal!.s}%` : next === 'cap' ? (goal!.c ? '装上碳捕集' : '拆掉碳捕集') : next === 'wood' ? (goal!.w ? '算上森林' : '先不算森林') : '记一笔')

  const S = CTRL.screen
  const scr = useMemo(() => screenCanvas(1600, 900), [])
  const rowList = rows.map(r => { const s = r.match(/^\d+/)![0], c = r.includes('c'), w = r.includes('w'); return { k: r, net: ledger(+s / 100, c, w).net, label: `风光电 ${s}%${c ? ' · 捕集' : ''}${w ? ' · 森林' : ''}` } })
  useEffect(() => { drawScreen(scr.g, 1600, 900, cur, rowList, sel); scr.t.needsUpdate = true }, [cur.net, cur.power, cur.got, cur.woods, rows.length, sel])   // eslint-disable-line react-hooks/exhaustive-deps
  // 点大屏上的柱：按点到的横坐标找是哪一根
  const onScreen = (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); const u = e.uv?.x ?? 0, px = u * 1600, i = Math.floor((px - 56) / 240); if (i >= 0 && i < 5) { setSel(BARS[i].id); setTip(false) } }
  const s = +share / 100
  const hot: Record<BarId, [number, number, number]> = { power: [PLANT.stack.x, PLANT.stack.h + 4, PLANT.stack.z], kiln: [KILN.x, KILN.h + 3, KILN.z], got: [CCS.abs.x, CCS.abs.y1 + 6, CCS.abs.z], woods: [(FOREST.mid.x0 + FOREST.mid.x1) / 2, 20, 0], net: [S.x, S.y0 + S.h + 1, S.z] }
  const labels: Label[] = [
    ...(sel && sel !== 'net' ? [{ id: 'hot', at: hot[sel], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>{BARS.find(b => b.id === sel)!.name}</small>在这里</> }] : []),
    { id: 'kl', at: [KILN.x, KILN.h + 2, KILN.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '石灰窑' },
    { id: 'pl', at: [PLANT.stack.x, PLANT.stack.h + 2, PLANT.stack.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '电厂烟囱' },
    { id: 'cc', at: [CCS.abs.x, CCS.abs.y1 + 4, CCS.abs.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '碳捕集装置' },
    ...(tip ? [{ id: 'tip', at: [S.x - S.w / 2 - 0.5, S.y0 + 1.2, S.z] as [number, number, number], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>提示</small>点一根柱，看它是哪儿来的</> }] : []),
  ]
  const smoke = (1 - s) * 0.9 * (cap ? 0.12 : 1)
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="碳账本"
      stage={<Place at="l7" labels={labels} share={s} capture={cap} glow={wood ? 1 : 0} smoke={smoke} kiln={cap ? 0.12 : 0.9} reboil={cap ? 0.6 : 0} rich={cap ? 0.8 : 0.2} screen={scr.t}>
        <mesh position={[S.x + Math.sin(S.yaw) * 0.05, S.y0 + S.h / 2, S.z + Math.cos(S.yaw) * 0.05]} rotation-y={S.yaw} onClick={onScreen}><planeGeometry args={[S.w, S.h]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} /></mesh>
      </Place>}
      lesson={<LessonBlock no="7" title="把账做平" concept="先少排，再捕集，剩下的才去抵" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>地理：碳中和是指一定时间内排放的二氧化碳和吸收、移除的相抵。调整能源结构（多用风电、光伏）是减排的主要途径。</p>
          <p className="mt-3">化学：石灰石分解 CaCO₃ 高温 CaO + CO₂ 是“过程排放”，原料本身放出二氧化碳，和用什么能源无关；电换成绿电也减不掉它。物理：风电、光伏发电不烧燃料；碳捕集的再生要耗能，这里按烧天然气供热算，用余热或绿电供热时多排的会更少。</p>
          <p className="mt-3">账本上每一项按两位小数记，净排放是记下来的各项相加。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">先少排，再捕集，剩下的才去抵</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">园区一年排 {f(L0.net, 2)} 万吨。只靠 {PARK_HA} 公顷林，少 1%；九成的电换成风电光伏，降到 {f(L9.net, 2)} 万吨，剩下的主要是石灰石分解放出的；再装碳捕集，降到 {f(LC.net, 2)} 万吨；算上森林还剩 {f(LA.net, 2)} 万吨。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        <div className="text-[13px] text-white/60">净排放 · 风光电 {share}%{cap ? ' · 装了碳捕集' : ''}{wood ? ' · 算上森林' : ''}</div>
        <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{f(cur.net, 2)}<span className="ml-1 text-[15px] font-medium text-white/55">万吨/年</span></div>
        <div className="mt-3 flex flex-col gap-1">
          {BARS.map(b => { const v = b.id === 'net' ? cur.net : cur[b.id]; return <button key={b.id} onClick={() => { setSel(b.id); setTip(false) }} className={cn('flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13.5px]', sel === b.id ? 'bg-[#35c7b3]/25' : 'bg-white/[0.04] hover:bg-white/10')}><span><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: b.color }} />{b.name}</span><span className="tabular-nums">{b.id === 'got' || b.id === 'woods' ? (v ? `−${f(v, 2)}` : '0') : f(v, 2)}{b.id === 'got' && cur.extra ? `（+${f(cur.extra, 2)}）` : ''}</span></button> })}
        </div>
        {sel && <p className="hint-in mt-2 text-[13px] leading-relaxed text-white/75">{BARS.find(b => b.id === sel)!.how}。</p>}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <ParamTile symbol="k" value={`${share}%`} unit="风光电" />
          <ParamTile symbol="窑" value={f(kilnCO2(LIMESTONE_T) / 1e4, 2)} unit="万吨 过程排放" />
          <ParamTile symbol="A" value={cur.net > 0 ? f(cur.needHa, -1) : '0'} unit="公顷 还要的林" />
        </div>
      </Panel>}
      actions={<>
        <LabButton pulse={next === 'cap'} onClick={() => setCap(c => !c)}>{cap ? '拆掉碳捕集' : '装上碳捕集'}</LabButton>
        <LabButton pulse={next === 'wood'} onClick={() => setWood(w => !w)}>{wood ? '不算森林' : '算上森林'}</LabButton>
        <LabButton primary pulse={next === 'rec'} disabled={rows.includes(k)} onClick={record}>记一笔</LabButton>
      </>}
      extras={
        <Control label="风光电占多少">
          <Segmented label="风光电占多少" pulse={next === 'seg'} want={next === 'seg' ? goal!.s : null} value={share} onChange={v => setShare(v as Share)} options={[{ value: '0', label: '0' }, { value: '50', label: '50%' }, { value: '90', label: '90%' }]} />
        </Control>
      }
    />
  )
}
