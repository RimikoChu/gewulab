// 传染病和数学模型 · 第 4 课 高峰在哪一天：疾控中心楼顶平台上的一块横幅大屏，同时画易感、感染、康复三条曲线，平台外是河对岸的全城。
// 易感者的曲线上一条水平虚线 N ÷ R₀；把竖线移到高峰和它前后一天，读 S 和 Rₜ，看接下来一天是涨还是落。
import { useCallback, useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, Screen, axes, dash, legend, line, note, text, type Draw } from './board'
import { CDC, ROOF_Y } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { B2, B4, DAYS3, N, fmt, peak, rt, run } from './physics'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place, SPOT } from './world'

type RK = '2' | '4'
const TAB = { '2': run(B2, DAYS3), '4': run(B4, DAYS3) }, PK = { '2': peak(TAB['2']), '4': peak(TAB['4']) }
const TASKS: Task[] = [
  { id: 'peak', text: '走到现有感染最多的一天，记一次', note: `第 ${PK['2'].day} 天，${fmt(PK['2'].I)} 人` },
  { id: 'd48', text: '读前一天：S 比 5 万多，Rₜ 比 1 大', note: '第 48 天 S = 51132，Rₜ = 1.02：接下来一天新感染 3278、康复 3206，还在涨' },
  { id: 'd49', text: '读高峰这一天：S 比 5 万少，Rₜ 比 1 小', note: '第 49 天 S = 47854，Rₜ = 0.96：接下来一天新感染 3082、康复 3220，开始降' },
  { id: 'new', text: '显示每日新增，找出它最多的一天', note: `第 ${PK['2'].newDay} 天，${fmt(PK['2'].newMax)} 人，比现有感染的高峰早 3 天。每日新增开始下降时，现有感染还在涨` },
  { id: 'r4', text: '换成 R₀ = 4，再走到高峰', note: `界限变成 2.5 万：高峰提前到第 ${PK['4'].day} 天，${fmt(PK['4'].I)} 人` },
]
const SW = 8.4, SH = 3.9, PPM = 140, CW = SW * PPM
/** 屏上坐标系的左右边（像素），和 draw 里的一致：拖竖线时换算天数用 */
const PL = 10 + 24 * 3.6, PR = CW - 10 - 24 * 1.6

export default function Lesson4() {
  const [k, setK] = useState<RK>('2'), [daily, setDaily] = useState(false), [rec, setRec] = useState<string[]>([])
  const T = useTasks('gewu:epidemic:4', TASKS)
  const CUR = useRun()
  const t = TAB[k], R0 = Number(k), d = Math.round(CUR.v), row = t[d], next = t[Math.min(DAYS3, d + 1)], R_t = rt(R0, row.S)
  const moveTo = (x: number) => { if (CUR.running) return; CUR.go(Math.max(0, Math.min(DAYS3, x)), Math.max(12, Math.abs(x - CUR.v) * 0.9)) }
  const choose = (x: RK) => { if (CUR.running) return; setK(x); CUR.set(0) }
  const task = T.current
  const record = () => {
    if (CUR.running) return
    const ok = (task?.id === 'peak' && k === '2' && d === 49) || (task?.id === 'd48' && k === '2' && d === 48) || (task?.id === 'd49' && k === '2' && d === 49) || (task?.id === 'new' && daily && d === PK['2'].newDay) || (task?.id === 'r4' && k === '4' && d === PK['4'].day)
    if (!ok) return
    setRec(r => [...r, task!.id]); T.check(id => id === task!.id)
  }
  const resetAll = () => { setK('2'); setDaily(false); setRec([]); CUR.set(0); T.reset() }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') { e.preventDefault(); CUR.set(Math.max(0, Math.round(CUR.v) - 1)) } if (e.key === 'ArrowRight') { e.preventDefault(); CUR.set(Math.min(DAYS3, Math.round(CUR.v) + 1)) } }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [CUR])

  const { hint, nx }: { hint: string; nx: 'peak' | 'rec' | 'daily' | 'k' | 'cur' | null } = (() => {
    if (!task) return { hint: '感染人数涨还是落，看 Rₜ = R₀ × S ÷ N 比 1 大还是小。', nx: null }
    if (CUR.running) return { hint: '竖线在移动…', nx: null }
    if (task.id === 'peak') return d === 49 ? { hint: '第 49 天，现有感染 16101 人，最多。易感者的曲线正好在这里穿过 5 万那条虚线。按“记录”', nx: 'rec' } : { hint: '大屏上是 R₀ = 2 那一场的三条曲线。按“走到高峰”', nx: 'peak' }
    if (task.id === 'd48') return d === 48 ? { hint: '第 48 天：S = 51132，比 5 万多，Rₜ = 1.02。按“记录”', nx: 'rec' } : { hint: '按键盘 ←（或拖大屏上的竖线），把竖线左移一天，看第 48 天', nx: 'cur' }
    if (task.id === 'd49') return d === 49 ? { hint: '第 49 天：S = 47854，比 5 万少，Rₜ = 0.96。按“记录”', nx: 'rec' } : { hint: '按键盘 → 把竖线右移一天，回到第 49 天', nx: 'cur' }
    if (task.id === 'new') {
      if (!daily) return { hint: '“每日新增”是这一天新感染的人数，和“现有感染”不是一回事。按“显示每日新增”', nx: 'daily' }
      return d === PK['2'].newDay ? { hint: '第 46 天，每日新增 3595 人，是最多的一天。按“记录”', nx: 'rec' } : { hint: '细线是每日新增。把竖线移到它最高的那一天', nx: 'cur' }
    }
    if (k !== '4') return { hint: '换一种更容易传的病原体：选“R₀ = 4”', nx: 'k' }
    return d === PK['4'].day ? { hint: '第 21 天，44745 人。界限降到 2.5 万，高峰来得更早、更高。按“记录”', nx: 'rec' } : { hint: 'R₀ = 4：界限是 10 万 ÷ 4 = 2.5 万。按“走到高峰”', nx: 'peak' }
  })()
  const autoStep = () => { if (nx !== 'cur') return false; moveTo(task?.id === 'd48' ? 48 : task?.id === 'd49' ? 49 : PK['2'].newDay); return true }

  const draw = useCallback<Draw>((g, W, H) => {
    const M = axes(g, { x: 10, y: 50, w: W - 20, h: H - 60, xr: [0, DAYS3], yr: [0, N], xStep: 10, yStep: 25000, xName: '天', yName: '人数', fs: 24 })
    const pts = (key: 'S' | 'I' | 'R' | 'inf') => t.map(r => [r.day, r[key]] as [number, number])
    line(g, M, pts('S'), C.S, { width: 5 }); line(g, M, pts('R'), C.R, { width: 5 }); line(g, M, pts('I'), C.I, { width: 7 })
    if (daily) line(g, M, pts('inf').slice(1), C.guide, { width: 3.5 })
    const lim = N / R0
    dash(g, M, [0, lim], [DAYS3, lim], C.cap, 3); note(g, M, [DAYS3 - 2, lim], `N ÷ R₀ = ${fmt(lim)}`, { color: C.cap, align: 'right', dy: -6, fs: 24 })
    // 竖线和这一天的箭头：接下来一天是涨还是落
    dash(g, M, [d, 0], [d, N], '#ffffff', 2.5)
    const up = next.inf > next.rec, x = M.X(d), y = M.Y(row.I)
    g.save(); g.fillStyle = up ? '#46d987' : '#ff5a4a'; g.beginPath()
    if (up) { g.moveTo(x + 22, y - 44); g.lineTo(x + 8, y - 20); g.lineTo(x + 36, y - 20) } else { g.moveTo(x + 22, y + 44); g.lineTo(x + 8, y + 20); g.lineTo(x + 36, y + 20) }
    g.fill(); g.restore()
    note(g, M, [d, row.I], `第 ${d} 天　接下来一天：新感染 ${fmt(next.inf)} − 康复 ${fmt(next.rec)}`, { align: d > 90 ? 'right' : 'left', dy: up ? -50 : -14, fs: 24, color: '#ffffff' })
    legend(g, [[C.S, '易感 S'], [C.I, '感染 I'], [C.R, '康复 R'], ...(daily ? [[C.guide, '每日新增']] as [string, string][] : [])], M.L + 20, 30, 24)
    text(g, `R₀ = ${R0}`, W - 30, 30, { fs: 30, weight: 700, align: 'right', color: C.guide })
  }, [t, daily, d, R0, row, next])

  const labels: Label[] = [
    nameTag('nCity', [CDC.x, ROOF_Y + 1.2, CDC.z + CDC.d / 2 - 0.8], '楼顶平台 · 河对岸是小城'),
  ]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="大屏" autoStep={autoStep}
      stage={<Place at="s4" labels={labels} pop={{ I: row.I, R: row.R, V: 0 }}>
        <group position={[CDC.x - 7.5, ROOF_Y, CDC.z + CDC.d / 2 - 1.2]} rotation-y={SPOT.s4.view[0]}>
          <Screen w={SW} h={SH} lift={1.3} draw={draw} dep={draw} ppm={PPM} onDrag={u => { if (!CUR.running) CUR.set(Math.round(Math.max(0, Math.min(DAYS3, (u * CW - PL) / (PR - PL) * DAYS3)))) }} />
        </group>
      </Place>}
      lesson={<LessonBlock no="4" title="高峰在哪一天" concept="易感者降到 N/R₀，感染人数见顶" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>感染者每天的变化量 = 新感染 − 康复 = γ × I × (R₀ × S ÷ N − 1)。它是正是负，只看 S 是不是比 N ÷ R₀ 大。变化量由正变负的那一天，感染人数最多——和“导数由正变负处取极大值”是同一件事。</p>
          <p className="mt-2"><b>有效传染数</b> Rₜ = R₀ × S ÷ N：现在这一刻，一位感染者平均还能传给几个人。易感者越来越少，是因为越来越多的人有了免疫。</p>
          <p className="mt-2">“每日新增”是这一天新感染的人数，“现有感染”是此刻正在感染的人数。只要当天新感染的比康复的多，现有感染就还在涨，所以每日新增的高峰更早。</p>
          <p className="mt-2 text-white/60">模型按天递推，高峰落在 S 第一次低于界限的那一天，这一天的 S 不会正好等于 N ÷ R₀。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两场流行的高峰都找到了" title="Rₜ = R₀ × S ÷ N 比 1 大就涨，比 1 小就落" text="也就是看易感者是不是还多于 N ÷ R₀。R₀ 越大，这条界限越低，高峰来得越早、越高：R₀ = 2 时第 49 天 16101 人，R₀ = 4 时第 21 天 44745 人。" notes="R₀ = 4 时每天的传染率 0.8 偏大，按天递推比较粗，只用来比较早晚和高低。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="Rₜ = R₀ × S ÷ N" value={R_t.toFixed(2)} unit={`第 ${d} 天`} />
          <H>关键参数（示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="R₀" value={String(R0)} unit="基本传染数" />
            <ParamTile symbol="N ÷ R₀" value={fmt(N / R0)} unit="人 · 界限" />
            <ParamTile symbol="Rₜ" value={R_t.toFixed(2)} unit={R_t > 1 ? '大于 1 · 涨' : '小于 1 · 落'} />
          </div>
          <H>第 {d} 天</H>
          <div className="flex flex-col gap-1.5">
            <Row name="易感 S" color={C.S} value={fmt(row.S)} />
            <Row name="现有感染 I" color={C.I} value={fmt(row.I)} on />
            <Row name="这一天新感染" color={C.guide} value={d > 0 ? fmt(row.inf) : '—'} />
            <Row name="接下来一天：新感染 − 康复" value={`${fmt(next.inf)} − ${fmt(next.rec)}`} />
          </div>
          <H>记下的数</H>
          <div className="flex flex-col gap-1.5">
            <Row name="高峰（R₀ = 2）" dim={!rec.includes('peak')} value={rec.includes('peak') ? '第 49 天 · 16101 人' : '—'} />
            <Row name="第 48 天 Rₜ" dim={!rec.includes('d48')} value={rec.includes('d48') ? '1.02' : '—'} />
            <Row name="第 49 天 Rₜ" dim={!rec.includes('d49')} value={rec.includes('d49') ? '0.96' : '—'} />
            <Row name="每日新增最多" dim={!rec.includes('new')} value={rec.includes('new') ? `第 46 天 · ${fmt(PK['2'].newMax)} 人` : '—'} />
            <Row name="高峰（R₀ = 4）" dim={!rec.includes('r4')} value={rec.includes('r4') ? `第 21 天 · ${fmt(PK['4'].I)} 人` : '—'} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'peak'} onClick={() => moveTo(PK[k].day)} disabled={CUR.running}>走到高峰</LabButton>
        <LabButton pulse={nx === 'daily'} onClick={() => setDaily(v => !v)}>{daily ? '隐藏每日新增' : '显示每日新增'}</LabButton>
        <LabButton pulse={nx === 'rec'} onClick={record} disabled={CUR.running}>记录</LabButton>
      </>}
      extras={<Control label="病原体"><Segmented label="病原体" pulse={nx === 'k'} want={nx === 'k' ? '4' : null} value={k} disabled={CUR.running} onChange={choose} options={[{ value: '2' as RK, label: 'R₀ = 2' }, { value: '4' as RK, label: 'R₀ = 4' }]} /></Control>}
    />
  )
}
