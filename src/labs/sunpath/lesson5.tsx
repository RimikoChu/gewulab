// 昼夜长短和正午太阳高度 · 第 5 课 两栋楼离多远：前楼 18 层、高 54 m，后楼要离它多远，一楼冬天中午才晒得到太阳？
// 走到冬至正午，看前楼的影子爬上后楼几层；把后楼挪到刚好不被挡的位置；换城市再算；最后看一眼夏至正午。影子是这一课的太阳真算出来的。
import { useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useDays, useKeys, useTween, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { SunLight } from './light'
import { Line } from './marks'
import { NARRATION } from './narration'
import { Big, Fin, H2, textTag, valTag } from './parts'
import { CITY, FLOOR, FRONT_H, TERM, TILT, declination, dms, floorsShaded, noonAltitude, noonVector, shaded, shadow, spacing } from './physics'
import { BLD } from './town'
import { VOICE } from './voice'
import { FAR, FRONT, FRONT_N, rearAt, type Want } from './world'

type C = 'guangzhou' | 'shanghai' | 'beijing' | 'harbin'
const CITIES: C[] = ['guangzhou', 'shanghai', 'beijing', 'harbin']
const TASKS: Task[] = [
  { id: 'block', text: '上海，后楼放在 50 m 处，走到冬至正午：读后楼被挡住多高', note: '被挡住 18.2 m，相当于一到六层' },
  { id: 'fit', text: '把后楼挪到刚好不被挡的位置', note: `间距 ${spacing(FRONT_H, 31).toFixed(1)} m，是楼高的 ${(spacing(FRONT_H, 31) / FRONT_H).toFixed(2)} 倍` },
  { id: 'cities', text: '换成北京、哈尔滨、广州，各挪一次', note: `北京 ${spacing(FRONT_H, 40).toFixed(1)} m（楼高的 2 倍），哈尔滨 ${spacing(FRONT_H, 46).toFixed(1)} m，广州 ${spacing(FRONT_H, 23).toFixed(1)} m` },
  { id: 'summer', text: '回到上海，换成夏至正午，看前楼的影子', note: `夏至正午影长只有 ${shadow(FRONT_H, noonAltitude(31, TILT)).toFixed(1)} m：按夏至定间距，冬天一楼就晒不到了` },
]
const GAP0 = 50

export default function Lesson5() {
  const D = useDays(TERM.spring, 80)
  const [city, setCity] = useState<C>('guangzhou')
  const [fit, setFit] = useState<C[]>([])                 // 挪到刚好过的城市
  const [day, setDay] = useState<'spring' | 'winter' | 'summer'>('spring')
  const G = useTween(GAP0, 24)
  const T = useTasks('gewu:sunpath:5', TASKS)
  const N = wrapN(D.N), dec = declination(N), lat = CITY[city].lat
  const H = noonAltitude(lat, dec), gap = G.v, cover = shaded(FRONT_H, gap, H)
  const busy = D.moving || G.moving
  const need = spacing(FRONT_H, lat)
  const goWinter = () => { if (busy || day === 'winter') return; setDay('winter'); D.goTo(D.N + ((((TERM.winter - D.N) % 365) + 365) % 365), () => { if (city === 'shanghai' && Math.abs(G.v - GAP0) < 0.01) T.check(id => id === 'block') }) }
  const goSummer = () => { if (busy || day !== 'winter' || !T.done.cities) return; setDay('summer'); D.goTo(D.N + ((((TERM.summer - D.N) % 365) + 365) % 365), () => { if (city === 'shanghai') T.check(id => id === 'summer') }) }
  const moveFit = () => {
    if (busy || day !== 'winter') return
    G.to(Math.round(need * 10) / 10, () => { const f = fit.includes(city) ? fit : [...fit, city]; setFit(f); T.check(id => (id === 'fit' && f.includes('shanghai')) || (id === 'cities' && ['beijing', 'harbin', 'guangzhou'].every(c => f.includes(c as C)))) })
  }
  useKeys(k => { if (busy || (k !== 'up' && k !== 'down')) return; G.set(Math.min(160, Math.max(30, Math.round((G.v + (k === 'up' ? 5 : -5)) / 5) * 5))) })
  const resetAll = () => { D.set(TERM.spring); setCity('guangzhou'); setFit([]); setDay('spring'); G.set(GAP0); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'city' | 'winter' | 'fit' | 'summer' | null; want?: C } = (() => {
    if (!task) return { hint: '都做完了。按 ↑↓ 键挪后楼，看影子在墙上爬高爬低。', next: null }
    if (G.moving) return { hint: '后楼沿着标线挪过去…', next: null }
    if (D.moving) return { hint: '日期走到那一天的正午，太阳慢慢变低（或变高）…', next: null }
    if (task.id === 'block') return city !== 'shanghai' ? { hint: '先选上海', next: 'city', want: 'shanghai' } : { hint: '后楼离前楼 50 m。走到冬至正午，看前楼的影子落在哪', next: 'winter' }
    if (task.id === 'fit') return { hint: '一楼晒不到太阳。把后楼往北挪，挪到刚好不被挡的位置', next: 'fit' }
    if (task.id === 'cities') {
      const c = (['beijing', 'harbin', 'guangzhou'] as C[]).find(x => !fit.includes(x))!
      if (city !== c) return { hint: `同样的楼搬到${CITY[c].name}（取 ${CITY[c].lat}°N）`, next: 'city', want: c }
      return { hint: cover > 0.05 ? `${CITY[c].name}冬至正午太阳${lat > 31 ? '更低' : '更高'}。把后楼挪到刚好不被挡的位置` : `${CITY[c].name}的太阳更高，后楼可以往南挪。挪到刚好的位置`, next: 'fit' }
    }
    if (city !== 'shanghai') return { hint: '回到上海', next: 'city', want: 'shanghai' }
    return { hint: '为什么不按夏至来定间距？换成夏至正午看一看', next: 'summer' }
  })()

  // 场景：一条擦过前楼楼顶北沿的光线，落在后楼南墙上或地上
  const sv = noonVector(lat, dec), x0 = FRONT[0] + BLD.len / 2 + 0.6
  const top: [number, number, number] = [x0, FRONT_H, FRONT_N]
  const sh = shadow(FRONT_H, H)
  const hitWall = cover > 0
  const hit: [number, number, number] = hitWall ? [x0, cover, FRONT_N - gap] : [x0, 0.05, FRONT_N - sh]
  const rear = rearAt(gap)
  const rearS = FRONT_N - gap
  const camW = Math.max(gap, 60) + 2 * BLD.dep + 46
  const camZ = (FRONT_N + BLD.dep + rearS - BLD.dep) / 2
  const cam = { target: new THREE.Vector3(FRONT[0] + 10, 24, camZ), span: [camW * 0.92, 66] as [number, number], view: [Math.PI / 2 - 0.62, 0.1] as [number, number] }
  const shown = day !== 'spring'
  const labels: Label[] = [
    valTag('cover', [x0 + 1, Math.max(cover, 3) + 2, rearS + 1], '后楼被挡住', cover > 0.05 ? `${cover.toFixed(1)} m · 一到${'一二三四五六七八九十'[Math.min(9, floorsShaded(cover) - 1)]}层` : '没有被挡', true, shown && !D.moving && day === 'winter' && floorsShaded(cover) >= 1, 0.5),
    valTag('clear', [x0 + 1, 6, rearS + 1], '后楼', '一楼晒得到太阳', true, shown && !D.moving && day === 'winter' && cover <= 0.05, 0.5),
    valTag('gap', [x0 + 2, 9, (FRONT_N + rearS) / 2], '楼间距', `${gap.toFixed(1)} m`, false, true, 0.5),
    valTag('H', [x0 + 1, FRONT_H + 6, FRONT_N - 4], '正午太阳高度', dms(H), false, shown && !D.moving, 0.5),
    valTag('sh', [x0 + 2, 3, FRONT_N - sh / 2], '前楼的影长', `${sh.toFixed(1)} m`, false, day === 'summer' && !D.moving, 0.5),
    textTag('front', [FRONT[0] + BLD.len / 2, FRONT_H + 3, FRONT[2]], '前楼 · 18 层 54 m'),
    textTag('rear', [rear[0] + BLD.len / 2, FRONT_H + 3, rear[2]], '后楼'),
    ...[25, 50, 75, 100, 125, 150].map(d => textTag(`m${d}`, [FRONT[0] + BLD.len / 2 + 3, 0.2, FRONT_N - d], `${d} m`, Math.abs(d - gap) > 8)),
  ]
  return (
    <LabShell narration={voiced(NARRATION['5'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="5" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="正午的太阳和后楼（键盘 ↑↓ 挪后楼，每次 5 m）"
      stage={<LabStage<Want> labels={labels} target={cam.target} span={cam.span} view={cam.view} sun={0} env={0.3} {...FAR} world={{ gap }}>
        <SunLight dir={sv} at={[FRONT[0], 0, FRONT_N - 70]} size={110} far={500} />
        {shown && !D.moving && <>
          <Line from={top} to={hit} color="#ffd24a" r={0.22} />
          {hitWall && <Line from={[rear[0] - BLD.len / 2, cover, rearS + 0.35]} to={[rear[0] + BLD.len / 2, cover, rearS + 0.35]} color="#ff5a3c" r={0.22} />}
        </>}
      </LabStage>}
      lesson={<LessonBlock no="5" title="两栋楼离多远" concept="楼间距要按冬至正午的影子来定" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>北半球各地，冬至日正午太阳高度最小，楼的影子最长。要让后楼底层全年正午都有阳光，楼间距 L 至少是前楼高 h ÷ tan H，H 取冬至日的正午太阳高度。</p>
          <p className="mt-2">纬度越高，冬至正午太阳高度越小，需要的楼间距越大。所以同样的户型，北方小区的楼间距普遍比南方大。</p>
          <p className="mt-2 text-[13.5px] text-white/65">这里算的是“冬至正午底层刚好有阳光”的几何下限。各地规划对日照另有规定，按的是一天里有几小时日照，数值和这里不同。</p>
        </>} />}
      finale={T.finale && <Fin kicker="四座城市都算过了" big="楼间距至少是前楼高 ÷ tan（冬至日正午太阳高度）" small="纬度越高，冬至正午太阳越低，楼间距要越大。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label={`${CITY[city].name}（取 ${lat}°N）· 楼间距`} value={gap.toFixed(1)} unit="m" sub={`刚好不挡：54 ÷ tan ${dms(noonAltitude(lat, -TILT))} = ${need.toFixed(1)} m`} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="H" value={shown ? dms(H) : '—'} unit={day === 'summer' ? '夏至正午' : day === 'winter' ? '冬至正午' : '还没到冬至'} />
            <ParamTile symbol="被挡" value={day === 'winter' && !D.moving ? `${cover.toFixed(1)} m` : '—'} unit={day === 'winter' && !D.moving ? `${floorsShaded(cover)} 层整层` : '后楼南墙'} />
            <ParamTile symbol="L ÷ h" value={(gap / FRONT_H).toFixed(2)} unit="间距 ÷ 楼高" />
          </div>
          <p className="mt-3 font-formula text-[14.5px] text-white/70">被挡高度 = 54 − {gap.toFixed(1)} × tan H；每层 {FLOOR} m</p>
          <H2>冬至正午刚好不挡的楼间距</H2>
          <div className="mt-2 flex flex-col gap-1.5">
            {CITIES.map(c => { const v = spacing(FRONT_H, CITY[c].lat), on = fit.includes(c); return <div key={c} className="flex items-center gap-2 text-[13px] tabular-nums">
              <span className="w-12 flex-none text-white/70">{CITY[c].name}</span>
              <div className="h-3 flex-1 rounded bg-white/8"><div className="h-3 rounded transition-all duration-700" style={{ width: on ? `${v / 150 * 100}%` : '0%', background: c === city ? '#ffd24a' : '#7fe3d4' }} /></div>
              <span className="w-16 flex-none text-right">{on ? `${v.toFixed(1)} m` : '—'}</span>
            </div> })}
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'winter'} onClick={goWinter} disabled={busy || day === 'winter'}>走到冬至正午</LabButton>
        <LabButton pulse={next === 'fit'} onClick={moveFit} disabled={busy || day !== 'winter'}>把后楼挪到刚好</LabButton>
        <LabButton pulse={next === 'summer'} onClick={goSummer} disabled={busy || day !== 'winter' || !T.done.cities}>换成夏至正午</LabButton>
      </>}
      extras={
        <Control label="城市">
          <Segmented label="城市" pulse={next === 'city'} want={want ?? null} value={city} disabled={busy} onChange={v => setCity(v as C)} options={CITIES.map(c => ({ value: c, label: CITY[c].name }))} />
        </Control>
      }
    />
  )
}
