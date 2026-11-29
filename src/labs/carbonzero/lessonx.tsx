// 碳循环和碳中和 · 拓展课 两件事：开一公里车（园区门口的充电站：汽油车和电动车各开 100 km，称一称排了多少二氧化碳，
// 电动车再换三种电）；塔上的锯齿（碳监测塔下的显示屏：放五年的监测记录，量一年里的高低差和年年升高多少）。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { useRun, type V3 } from './kit'
import { LESSONS, goLesson } from './lessons'
import { CHARGE, MON } from './layout'
import { FONT, screenCanvas } from './mats'
import { CAR, GRID_NAME, carPerKm, f, gridKg, keeling, petrolCO2perKg, seasonal, swing, type Grid } from './physics'
import { Place } from './world'

type Topic = 'car' | 'saw'
const SW = swing()
const TASKS: Task[] = [
  { id: 'pet', text: '开一公里车：汽油车开 100 km，称二氧化碳', note: `百公里 ${CAR.litre100} L 汽油（${f(CAR.litre100 * CAR.density, 2)} kg）排 ${f(carPerKm('petrol') / 10, 1)} kg：每公里 ${f(carPerKm('petrol'))} g` },
  { id: 'ev', text: '电动车开 100 km，给它换三种电各称一次', note: `每公里：燃煤的电 ${f(carPerKm('ev', 'coal'))} g，燃气的电 ${f(carPerKm('ev', 'gas'))} g，风电光伏的电 0` },
  { id: 'play', text: '塔上的锯齿：放五年的监测记录', note: '曲线一年一个起伏，整体一年比一年高' },
  { id: 'range', text: '量一年里的高低差', note: `${SW.hiMonth} 月前后最高，${SW.loMonth}、${SW.loMonth + 1} 月之间最低，相差约 ${f(SW.range)} ppm` },
  { id: 'rise', text: '量年年升高多少', note: '同一个月份比，每年升高约 2.4 ppm' },
]
const GRIDS: Grid[] = ['coal', 'gas', 'green']
const YEARS = 5

/** 把五年的曲线画到监测塔下的显示屏上 */
function drawCurve(g: CanvasRenderingContext2D, W: number, H: number, p: number, range: boolean, rise: boolean) {
  g.fillStyle = '#0b1116'; g.fillRect(0, 0, W, H)
  const x0 = 120, x1 = W - 50, y0 = H - 90, y1 = 110, lo = 415, hi = 436
  const X = (t: number) => x0 + t / YEARS * (x1 - x0), Y = (v: number) => y0 - (v - lo) / (hi - lo) * (y0 - y1)
  g.fillStyle = '#ffffff'; g.font = `700 46px ${FONT}`; g.fillText('大气二氧化碳浓度（ppm，示意）· 北半球一座观测站', 40, 70)
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.font = `500 30px ${FONT}`; g.fillStyle = 'rgba(255,255,255,0.7)'
  for (let v = 416; v <= 436; v += 4) { g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke(); g.fillText(String(v), 30, Y(v) + 10) }
  for (let y = 0; y <= YEARS; y++) { g.beginPath(); g.moveTo(X(y), y1); g.lineTo(X(y), y0); g.stroke(); if (y < YEARS) g.fillText(`第 ${y + 1} 年`, X(y + 0.35), y0 + 50) }
  g.strokeStyle = '#ffb06a'; g.lineWidth = 6; g.beginPath()
  for (let i = 0; i <= 600 * p; i++) { const t = i / 600 * YEARS; if (i === 0) g.moveTo(X(t), Y(keeling(t))); else g.lineTo(X(t), Y(keeling(t))) }
  g.stroke()
  if (range) { const a = SW.hiT, b = SW.loT; g.strokeStyle = '#7fe3d4'; g.lineWidth = 4; g.setLineDash([12, 10]); for (const t of [a, b]) { g.beginPath(); g.moveTo(X(t) - 40, Y(keeling(t))); g.lineTo(X(b) + 120, Y(keeling(t))); g.stroke() } g.setLineDash([]); g.fillStyle = '#7fe3d4'; g.font = `700 36px ${FONT}`; g.fillText(`约 ${f(SW.range)} ppm`, X(b) + 130, (Y(keeling(a)) + Y(keeling(b))) / 2 + 12) }
  if (rise) { g.strokeStyle = '#ffd24a'; g.lineWidth = 4; for (let y = 0; y < YEARS - 1; y++) { const t = SW.hiT + y; g.beginPath(); g.moveTo(X(t), Y(keeling(t))); g.lineTo(X(t + 1), Y(keeling(t + 1))); g.stroke() } g.fillStyle = '#ffd24a'; g.font = `700 36px ${FONT}`; g.fillText('每年 +2.4 ppm', X(2.2), Y(keeling(SW.hiT + 3)) - 30) }
}

export default function LessonX() {
  const T = useTasks('gewu:carbonzero:x', TASKS)
  const [topic, setTopic] = useState<Topic>('car')
  const [drove, setDrove] = useState<('petrol' | 'ev')[]>([])
  const [grid, setGrid] = useState<Grid>('coal')
  const [wd, setWd] = useState<string[]>([])
  const [played, setPlayed] = useState(false)
  const [range, setRange] = useState(false)
  const [rise, setRise] = useState(false)
  const car: 'petrol' | 'ev' = wd.includes('petrol') ? 'ev' : 'petrol'
  const drive = useRun(4, () => setDrove(d => [...d, car]))
  const play = useRun(6, () => { setPlayed(true); T.check(id => id === 'play') })
  const resetAll = () => { setTopic('car'); setDrove([]); setGrid('coal'); setWd([]); setPlayed(false); setRange(false); setRise(false); drive.snap(0); play.snap(0); T.reset() }
  const busy = drive.busy || play.busy
  const wkey = car === 'petrol' ? 'petrol' : `ev-${grid}`
  const weigh = () => { const n = [...wd, wkey]; setWd(n); T.check(id => (id === 'pet' ? n.includes('petrol') : id === 'ev' ? GRIDS.every(g => n.includes(`ev-${g}`)) : false)) }

  const task = T.current?.id
  const wantTopic: Topic = task === 'pet' || task === 'ev' ? 'car' : 'saw'
  const carNext: 'drive' | 'weigh' | 'grid' | null = !drove.includes(car) ? 'drive' : !wd.includes(wkey) ? 'weigh' : car === 'ev' ? 'grid' : null
  const sawNext: 'play' | 'range' | 'rise' | null = !played ? 'play' : !range ? 'range' : !rise ? 'rise' : null
  const next = !task || busy ? null : topic !== wantTopic ? 'seg' : topic === 'car' ? carNext : sawNext
  const hint = !task ? '电动车自己不排，排多少看电从哪来；大气里的二氧化碳一年先降后升。'
    : drive.busy ? '车在跑，里程表一格格往上走…'
    : play.busy ? '一年一年地放监测记录…'
    : next === 'seg' ? `换到“${wantTopic === 'car' ? '开一公里车' : '塔上的锯齿'}”`
    : next === 'drive' ? (car === 'petrol' ? '让汽油车开 100 公里' : '让电动车开 100 公里')
    : next === 'weigh' ? (car === 'petrol' ? '称一称汽油车排的二氧化碳' : `电动车用${GRID_NAME[grid]}：称一称`)
    : next === 'grid' ? '给电动车换一种电'
    : next === 'play' ? '放五年的监测记录'
    : next === 'range' ? '量一年里的高低差'
    : '量年年升高多少'

  // 一次称的数：汽油车按汽油的燃烧计量，电动车按电从哪来
  const per100 = (k: 'petrol' | 'ev', g: Grid) => carPerKm(k, g) / 10
  const scr = useMemo(() => screenCanvas(1600, 900), [])
  const pk = played ? 1 : play.busy ? play.k : 0
  useEffect(() => { drawCurve(scr.g, 1600, 900, pk, range, rise); scr.t.needsUpdate = true }, [pk, range, rise, scr])
  const km = drove.includes(car) ? 100 : drive.busy ? 100 * drive.k : 0
  const cPet: V3 = [CHARGE.x + 3.0, 0.18, CHARGE.z + 1.6], cEv: V3 = [CHARGE.x - 2.2, 0.18, CHARGE.z + 1.6]
  const bag = wd.includes('petrol') ? 1 : car === 'petrol' && drive.busy ? drive.k : drove.includes('petrol') ? 1 : 0
  const labels: Label[] = topic === 'car' ? [
    { id: 'p', at: [cPet[0], 1.85, cPet[2]], ax: 0.5, className: `scene-tag ${car === 'petrol' ? 'key' : ''} -translate-y-full`, children: <><small>汽油车 · 百公里 {CAR.litre100} L</small>{car === 'petrol' ? `${f(km)} km` : '100 km'}{wd.includes('petrol') ? ` · ${f(per100('petrol', 'coal'), 1)} kg CO₂` : ''}</> },
    { id: 'e', at: [cEv[0], 1.85, cEv[2]], ax: 0.5, className: `scene-tag ${car === 'ev' ? 'key' : ''} -translate-y-full`, children: <><small>电动车 · 百公里 {CAR.kWh100} 度 · {GRID_NAME[grid]}</small>{car === 'ev' ? `${f(km)} km` : '0 km'}{wd.includes(wkey) && car === 'ev' ? ` · ${f(per100('ev', grid), 1)} kg CO₂` : ''}</> },
    { id: 'bag', at: [cPet[0] - 2.8, 0.95, cPet[2] - 0.45], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '收集尾气的袋子（示意）' },
  ] : [
    { id: 'tw', at: [MON.x, 22, MON.z], ax: 0.5, name: true, className: 'scene-name', children: '碳监测塔' },
  ]
  return (
    <LabShell title="碳循环和碳中和" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={topic === 'car' ? '开一公里车' : '塔上的锯齿'}
      stage={<Place at={topic === 'car' ? 'x1' : 'x2'} labels={labels} mon={scr.t}>
        {topic === 'car' && <mesh position={[cPet[0] - 2.4 - 0.25 * (0.4 + bag), 0.44, cPet[2] - 0.45]} scale={[0.15 + 0.35 * bag, 0.12 + 0.25 * bag, 0.15 + 0.25 * bag]}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial color="#d8dde0" roughness={0.4} transparent opacity={0.75} /></mesh>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="开一公里车 · 塔上的锯齿" concept="电动车排多少看电从哪来" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>开一公里车：汽油按辛烷算，2C₈H₁₈ + 25O₂ → 16CO₂ + 18H₂O，228 g 汽油生成 704 g 二氧化碳，每千克汽油约 {f(petrolCO2perKg(), 2)} kg；汽油密度取 {CAR.density} kg/L。电动车自己不排，它用的电在电厂发出来的时候排：燃煤的电每度约 {f(gridKg('coal'), 2)} kg，燃气的电约 {f(gridKg('gas'), 2)} kg（第 2 课）。油耗、电耗是设定的典型值。</p>
          <p className="mt-3">塔上的锯齿：北半球陆地多、植物多。春夏植物生长旺盛，光合作用固定的碳多于呼吸和分解放出的，大气里的二氧化碳下降；秋冬相反。曲线是示意。</p>
        </>} />}
      finale={T.finale && <>
        <p className="text-[18px] leading-snug font-bold">电动车排多少看电从哪来；大气二氧化碳一年先降后升</p>
        <p className="mt-1.5 text-[14px] leading-relaxed text-white/70">汽油车每公里约 {f(carPerKm('petrol'))} g；电动车用燃煤的电约 {f(carPerKm('ev', 'coal'))} g，燃气的电约 {f(carPerKm('ev', 'gas'))} g，风电光伏的电不排。监测塔上的曲线一年相差约 {f(SW.range)} ppm，是北半球的植物在“呼吸”；每年整体升高约 2.4 ppm。</p>
      </>}
      panel={<Panel className="px-4 py-4">
        {topic === 'car' ? <>
          <div className="text-[13px] text-white/60">{car === 'petrol' ? '汽油车' : `电动车 · ${GRID_NAME[grid]}`} · 每公里排的二氧化碳</div>
          <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{wd.includes(wkey) ? f(carPerKm(car, grid)) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">g/km</span></div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <ParamTile symbol="L" value={String(CAR.litre100)} unit="L/百公里 汽油" />
            <ParamTile symbol="E" value={String(CAR.kWh100)} unit="度/百公里 电" />
            <ParamTile symbol="ρ" value={String(CAR.density)} unit="kg/L 汽油" />
          </div>
          <table className="mt-3 w-full border-separate border-spacing-y-1 text-[13px]">
            <tbody>{[['petrol', '汽油车'], ...GRIDS.map(g => [`ev-${g}`, `电动车 · ${GRID_NAME[g]}`])].map(([k, n]) => { const v = k === 'petrol' ? carPerKm('petrol') : carPerKm('ev', k.slice(3) as Grid); return <tr key={k} className={k === wkey ? 'bg-[#35c7b3]/20' : 'bg-white/[0.04]'}><td className="rounded-l-lg px-2.5 py-1.5">{n}</td><td className="rounded-r-lg pr-2 text-right tabular-nums">{wd.includes(k) ? `${f(v)} g/km` : '—'}</td></tr> })}</tbody>
          </table>
        </> : <>
          <div className="text-[13px] text-white/60">北半球一座观测站 · 五年的记录（示意）</div>
          <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{pk ? f(keeling(pk * YEARS), 1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">ppm</span></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="Δ年内" value={range ? `约 ${f(SW.range)}` : '—'} unit={`ppm · ${SW.hiMonth} 月高、${SW.loMonth}–${SW.loMonth + 1} 月低`} />
            <ParamTile symbol="Δ每年" value={rise ? f(keeling(SW.hiT + 1) - keeling(SW.hiT), 1) : '—'} unit="ppm/年" />
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-white/70">一年里：{f(seasonal(SW.hiT), 1)} 到 {f(seasonal(SW.loT), 1)} ppm 的起伏叠在每年升高的趋势上。</p>
        </>}
      </Panel>}
      actions={<>
        <LabButton primary={next === 'drive' || next === 'play'} pulse={next === 'drive' || next === 'play'} disabled={busy || (topic === 'car' ? drove.includes(car) : played)} onClick={() => (topic === 'car' ? drive.run() : play.run())}>{topic === 'car' ? '开 100 公里' : '放五年的记录'}</LabButton>
        <LabButton pulse={next === 'weigh' || next === 'range'} disabled={busy || (topic === 'car' ? !drove.includes(car) || wd.includes(wkey) : !played || range)} onClick={() => (topic === 'car' ? weigh() : (setRange(true), T.check(id => id === 'range')))}>{topic === 'car' ? '称二氧化碳' : '量一年的高低差'}</LabButton>
        <LabButton pulse={next === 'grid' || next === 'rise'} disabled={busy || (topic === 'car' ? car !== 'ev' || !drove.includes('ev') : !range || rise)} onClick={() => (topic === 'car' ? setGrid(g => GRIDS[(GRIDS.indexOf(g) + 1) % 3]) : (setRise(true), T.check(id => id === 'rise')))}>{topic === 'car' ? '换一种电' : '量年年升高多少'}</LabButton>
      </>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 'seg'} want={next === 'seg' ? wantTopic : null} disabled={busy} value={topic} onChange={v => setTopic(v as Topic)} options={[{ value: 'car', label: '开一公里车' }, { value: 'saw', label: '塔上的锯齿' }]} />
        </Control>
      }
    />
  )
}
