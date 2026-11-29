// 传染病和数学模型 · 拓展课：两个小专题。
// 多一只水柜：在疾控中心大厅的“易感”和“感染”之间升起一只“潜伏”水柜，快进到结束，和三只水柜时的曲线叠在一起比。
// 平均都是 2：城南长途车站，一辆大巴带来 1 位感染者；两种传法各“来 20 辆大巴”，数有几辆车带来的传播链自己断了。
import { useCallback, useMemo, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Metal, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, Screen, axes, bar, legend, line, note, text, type Draw } from './board'
import { Hall, tankX } from './hall'
import { CDC, STATION, TANKS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { Crowd, type Who } from './people'
import { B2, BUSES, SIGMA, SPREAD, extinction, finalSize, fmt, peak, run } from './physics'
import { TANK } from './tanks'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

type Topic = 'latent' | 'bus'
const DAYS = 200
const SIR = run(B2, DAYS), SEIR = run({ ...B2, sigma: SIGMA }, DAYS), PK3 = peak(SIR), PK4 = peak(SEIR)
const TOT3 = finalSize(B2), TOT4 = finalSize({ ...B2, sigma: SIGMA })
const TASKS: Task[] = [
  { id: 'add', text: '多一只水柜：按“加上潜伏期”', note: '被感染以后平均要过 3 天（示意）才能传给别人' },
  { id: 'run', text: '快进到结束，和三只水柜时比一比', note: `高峰从第 ${PK3.day} 天推到第 ${PK4.day} 天，从 ${fmt(PK3.I)} 人降到 ${fmt(PK4.I)} 人；累计几乎不变（约 8.0 万）` },
  { id: 'even', text: '车站：人人都正好传 2 个，来 20 辆大巴', note: '20 条传播链一条也没断' },
  { id: 'burst', text: '十个人里八个不传、两个各传 10 个，来 20 辆', note: '平均还是 2，这一次 17 辆车带来的链自己断了' },
]
const BW = 7, BH = 3.7

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('latent'), [added, setAdded] = useState(false), [kind, setKind] = useState<'even' | 'burst' | null>(null)
  const T = useTasks('gewu:epidemic:x', TASKS)
  const RISE = useRun(), D = useRun(() => T.check(id => id === 'run')), BUS = useRun(() => T.check(id => id === kind))
  const day = Math.floor(D.v + 1e-6), ended = D.v >= DAYS - 1e-6, row = added ? SEIR[day] : SIR[day], shown = Math.ceil(BUS.v - 1e-6)
  const add = () => { if (added || RISE.running) return; setAdded(true); RISE.set(0); RISE.go(1, 0.7); D.set(0); T.check(id => id === 'add') }
  const fast = () => { if (D.running || !added || RISE.running) return; D.set(0); D.go(DAYS, 34) }
  const buses = (k: 'even' | 'burst') => { if (BUS.running) return; setKind(k); BUS.set(0); BUS.go(20, 7) }
  const choose = (t: Topic) => { if (D.running || BUS.running) return; setTopic(t) }
  const resetAll = () => { setTopic('latent'); setAdded(false); setKind(null); RISE.set(0); D.set(0); BUS.set(0); T.reset() }
  const task = T.current

  const { hint, nx }: { hint: string; nx: 'add' | 'fast' | 'even' | 'burst' | 'topic' | null } = (() => {
    if (!task) return { hint: '模型可以再加一只水柜；平均数一样，结果也可能很不一样。', nx: null }
    if (D.running) return { hint: '快进中…', nx: null }
    if (BUS.running) return { hint: '大巴一辆一辆到站…', nx: null }
    if (task.id === 'add' || task.id === 'run') {
      if (topic !== 'latent') return { hint: '回到“多一只水柜”', nx: 'topic' }
      return task.id === 'add' ? { hint: '被感染以后，要过几天才能传给别人。按“加上潜伏期”', nx: 'add' } : { hint: '四只水柜：易感 → 潜伏 → 感染 → 康复。按“快进到结束”', nx: 'fast' }
    }
    if (topic !== 'bus') return { hint: '换到城南的长途车站：选“平均都是 2”', nx: 'topic' }
    return task.id === 'even' ? { hint: '每辆大巴带来 1 位感染者。先看人人都正好传 2 个：按“人人传 2 个”', nx: 'even' } : { hint: '再换一种传法：十个人里八个谁也没传，两个各传 10 个。按“两人传 10 个”', nx: 'burst' }
  })()

  // 左屏：四只水柜的递推；右屏：两条感染曲线
  const formula = useCallback<Draw>(g => {
    text(g, '多了一只“潜伏”水柜', 24, 36, { fs: 28, weight: 700, color: C.guide })
    text(g, '新感染的人先进“潜伏”', 24, 96, { fs: 25, color: C.E, weight: 700 })
    text(g, '潜伏者每天有 1/3 变成感染者', 24, 140, { fs: 25 })
    text(g, '感染者每天有 0.2 康复', 24, 196, { fs: 25, color: C.R, weight: 700 })
    text(g, '潜伏期平均 3 天（示意）', 24, 260, { fs: 25, color: '#b8c4cc' })
  }, [])
  const curve = useCallback<Draw>((g, W, Hh) => {
    const M = axes(g, { x: 4, y: 18, w: W - 8, h: Hh - 22, xr: [0, DAYS], yr: [0, 20000], xStep: 50, yStep: 10000, xName: '天', yName: '现有感染', fs: 20 })
    line(g, M, SIR.map(r => [r.day, r.I]), C.idle, { width: 3, alpha: 0.7 })
    if (added) line(g, M, SEIR.slice(0, day + 1).map(r => [r.day, r.I]), C.I, { width: 5 })
    if (ended) note(g, M, [PK4.day, PK4.I], `第 ${PK4.day} 天`, { fs: 18 })
    legend(g, [[C.idle, '三只'], [C.I, '四只']], W - 200, 18, 18)
  }, [added, day, ended])
  // 车站的发车牌：20 辆大巴，每辆一格
  const boardDraw = useCallback<Draw>((g, W) => {
    text(g, kind === 'burst' ? '十人里两人各传 10 个：20 辆大巴' : kind === 'even' ? '人人都正好传 2 个：20 辆大巴' : '20 辆大巴，每辆带来 1 位感染者', 30, 40, { fs: 30, weight: 700, color: C.guide })
    const list = kind ? BUSES[kind] : []
    for (let i = 0; i < 20; i++) {
      const cx = 30 + (i % 10) * ((W - 60) / 10), cy = 90 + Math.floor(i / 10) * 110, w = (W - 60) / 10 - 12
      const on = i < shown, broke = list[i]
      bar(g, cx, cy, w, 92, !on ? 'rgba(255,255,255,0.08)' : broke ? '#6b7680' : C.I)
      text(g, String(i + 1), cx + w / 2, cy + 26, { fs: 24, align: 'center', weight: 700 })
      if (on) text(g, broke ? '断了' : '传开', cx + w / 2, cy + 64, { fs: 26, align: 'center', weight: 700 })
    }
    if (kind && shown >= 20) text(g, `这一次：${list.filter(Boolean).length} 辆断了，${list.filter(x => !x).length} 辆传开`, 30, 330, { fs: 30, weight: 700 })
  }, [kind, shown])

  const rise = added ? RISE.v : 0
  const tanks = added
    ? [{ name: '易感', color: '#2f7fe0', v: row.S }, { name: '潜伏', color: '#f29a1c', v: row.E * rise, glow: true }, { name: '感染', color: '#e8322a', v: row.I, glow: true }, { name: '康复', color: '#1fbf5c', v: row.R }]
    : [{ name: '易感', color: '#2f7fe0', v: row.S }, { name: '感染', color: '#e8322a', v: row.I, glow: true }, { name: '康复', color: '#1fbf5c', v: row.R }]
  const flows = added ? [{ rate: row.inf, max: 4000 }, { rate: SIGMA * row.E, max: 4000 }, { rate: row.rec, max: 4000 }] : [{ rate: 0, max: 4000 }, { rate: 0, max: 4000 }]
  const people = useMemo<Who[]>(() => Array.from({ length: 7 }, (_, i) => ({ p: [STATION.x - 1.5 + i * 0.85, 0.3, STATION.z - 3.2 + (i % 2) * 0.6] as [number, number, number], ry: Math.PI - 0.3 + (i % 3) * 0.4, k: (i * 3 + 1) % 8 })), [])
  const labels: Label[] = topic === 'latent'
    ? (added ? [nameTag('nE', [TANKS.x - tankX(1, 4), CDC.y + 0.18, TANKS.z - TANK.d / 2 - 0.3], '潜伏：被感染了，还不能传给别人')] : [])
    : [nameTag('nBus', [STATION.x - 6, 3.6, STATION.z - 6], '刚到站的长途大巴'), nameTag('nSt', [STATION.x + 8, 6.4, STATION.z + 7], '长途车站')]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={topic === 'latent' ? '大厅' : '车站'}
      stage={topic === 'latent'
        ? <Place at="xHall" labels={labels} pop={{ I: row.I, R: row.R, V: 0 }}>
            <Hall tanks={tanks} flows={flows} spin={D.running} left={{ draw: formula, dep: formula }} right={{ draw: curve, dep: curve }} />
          </Place>
        : <Place at="xBus" labels={labels}>
            <Bus at={[STATION.x - 6, 0.3, STATION.z - 6]} />
            <Crowd people={people} />
            <group position={[STATION.x + 7.5, 0.3, STATION.z - 5]} rotation-y={Math.PI - 0.42}><Screen w={BW} h={BH} lift={1.4} draw={boardDraw} dep={boardDraw} ppm={110} /></group>
          </Place>}
      lesson={<LessonBlock no="拓展" title="两个小专题" concept="多一个仓，平均相同而分布不同" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b>潜伏期</b>：被感染以后要过一段时间才能传给别人。在“易感”和“感染”之间加一只“潜伏”水柜：新感染的人先进潜伏，每天有 1/3 的潜伏者变成感染者（平均 3 天，示意）。传得慢了，高峰推迟、变矮，可是最后累计感染的人几乎不变。</p>
          <p className="mt-2"><b>平均数相同，分布不同</b>：“十个人里八个谁也没传、两个各传 10 个”，平均也是 2。可是第一位感染者有八成的可能一个也没传上，这条链就断了；一旦传开，就来得很猛。算下来，一条链自己断掉的可能约是 {Math.round(extinction(SPREAD.burst) * 100)}%。</p>
          <p className="mt-2 text-white/60">潜伏期 3 天、两种传法和“20 辆里断了 17 辆”都是示意的设定；这一页是拓展，随堂检测不考。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两个小专题都做完了" title="模型可以再细一点，平均数也不是全部" text={`加上潜伏期，高峰从第 ${PK3.day} 天推到第 ${PK4.day} 天，矮了四成，累计几乎不变（${fmt(TOT3)} 和 ${fmt(TOT4)}）。平均都传 2 个人：人人都传 2 个，链不会断；少数人传很多、多数人不传，多数链自己就断了，可一旦没断就来得很猛。`} notes="20 辆大巴的结果是一组固定的示意结果，和约 83% 的断链可能相符。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          {topic === 'latent' ? <>
            <Big formula="高峰（现有感染）" value={added && ended ? fmt(PK4.I) : fmt(PK3.I)} unit={added && ended ? `第 ${PK4.day} 天` : `第 ${PK3.day} 天`} />
            <H>关键参数（示意）</H>
            <div className="grid grid-cols-3 gap-2">
              <ParamTile symbol="β" value="0.4" unit="每天的传染率" />
              <ParamTile symbol="σ" value={added ? '1/3' : '—'} unit="潜伏→感染" />
              <ParamTile symbol="γ" value="0.2" unit="每天的康复率" />
            </div>
            <H>三只和四只</H>
            <div className="flex flex-col gap-1.5">
              <Row name="三只：高峰" value={`第 ${PK3.day} 天 · ${fmt(PK3.I)}`} />
              <Row name="四只：高峰" dim={!ended} value={ended ? `第 ${PK4.day} 天 · ${fmt(PK4.I)}` : '—'} on={ended} />
              <Row name="累计感染：三只 / 四只" dim={!ended} value={ended ? `${fmt(TOT3)} / ${fmt(TOT4)}` : '—'} />
            </div>
          </> : <>
            <Big formula="平均每人传几个" value="2" unit="两种传法一样" />
            <H>两种传法</H>
            <div className="flex flex-col gap-1.5">
              <Row name="人人都正好传 2 个" value={T.done.even ? '20 辆里断了 0 辆' : '—'} dim={!T.done.even} on={kind === 'even'} />
              <Row name="八个不传、两个传 10 个" value={T.done.burst ? '20 辆里断了 17 辆' : '—'} dim={!T.done.burst} on={kind === 'burst'} />
            </div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'add' || nx === 'even'} onClick={() => (topic === 'latent' ? add() : buses('even'))} disabled={topic === 'latent' ? added : BUS.running}>{topic === 'latent' ? '加上潜伏期' : '人人传 2 个'}</LabButton>
        <LabButton pulse={nx === 'fast' || nx === 'burst'} onClick={() => (topic === 'latent' ? fast() : buses('burst'))} disabled={topic === 'latent' ? !added || D.running || RISE.running : BUS.running}>{topic === 'latent' ? '快进到结束' : '两人传 10 个'}</LabButton>
      </>}
      extras={<Control label="小专题"><Segmented label="小专题" pulse={nx === 'topic'} want={nx === 'topic' ? (task?.id === 'add' || task?.id === 'run' ? 'latent' : 'bus') : null} value={topic} disabled={D.running || BUS.running} onChange={choose} options={[{ value: 'latent' as Topic, label: '多一只水柜' }, { value: 'bus' as Topic, label: '平均都是 2' }]} /></Control>}
    />
  )
}

/** 长途大巴：车身、深色车窗带、蓝色腰线、车门、六个车轮、后视镜 */
function Bus({ at }: { at: [number, number, number] }) {
  const L = 12, W = 2.5, Hb = 3.3
  return (
    <group position={at} rotation-y={0.08}>
      <RoundedBox args={[L, Hb - 0.5, W]} radius={0.22} position={[0, 0.5 + (Hb - 0.5) / 2, 0]} castShadow receiveShadow><meshStandardMaterial color="#f2f3f1" roughness={0.3} metalness={0.2} /></RoundedBox>
      <mesh position={[0, 2.35, 0]}><boxGeometry args={[L - 0.6, 0.95, W + 0.02]} /><meshStandardMaterial color="#1b2733" roughness={0.08} metalness={0.5} /></mesh>
      <mesh position={[0, 1.55, 0]}><boxGeometry args={[L + 0.01, 0.22, W + 0.02]} /><meshStandardMaterial color="#1f6aa5" roughness={0.4} /></mesh>
      <mesh position={[L / 2 + 0.005, 2.15, 0]}><boxGeometry args={[0.02, 1.3, W - 0.3]} /><meshStandardMaterial color="#1b2733" roughness={0.05} metalness={0.5} /></mesh>
      <mesh position={[L / 2 - 1.2, 1.4, W / 2 + 0.006]}><planeGeometry args={[0.95, 2.1]} /><meshStandardMaterial color="#2c3a44" roughness={0.2} /></mesh>
      {[-L / 2 + 2, -L / 2 + 3.3, L / 2 - 2.4].map(x => [-1, 1].map(s => <mesh key={`${x}${s}`} position={[x, 0.52, s * (W / 2 - 0.12)]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.52, 0.52, 0.32, 24]} /><meshStandardMaterial color="#171717" roughness={0.85} /></mesh>))}
      {[-1, 1].map(s => <mesh key={s} position={[L / 2 + 0.25, 2.6, s * (W / 2 + 0.15)]}><boxGeometry args={[0.08, 0.35, 0.16]} /><Metal kind="chrome" /></mesh>)}
      {[-1, 1].map(s => <mesh key={s} position={[L / 2 + 0.01, 0.95, s * 0.85]}><boxGeometry args={[0.03, 0.2, 0.42]} /><meshBasicMaterial color="#fff6d8" toneMapped={false} /></mesh>)}
    </group>
  )
}
