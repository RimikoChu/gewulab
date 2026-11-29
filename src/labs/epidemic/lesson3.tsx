// 传染病和数学模型 · 第 3 课 三只水柜：疾控中心大厅里三只连通的玻璃水柜，水位就是易感、感染、康复三群人的人数。
// 一天一天推三步，对着算式板核对；快进到第 150 天；在曲线上移动竖线，读高峰和最后的累计。
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, axes, dash, legend, line, text, type Draw } from './board'
import { Hall, tankX } from './hall'
import { CDC, TANKS } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { B2, DAYS3, N, fmt, peak, r1, run, total } from './physics'
import { TANK } from './tanks'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const TABLE = run(B2, DAYS3), PK = peak(TABLE), END = TABLE[DAYS3]
const TASKS: Task[] = [
  { id: 'd1', text: '过一天：新感染 4 人、康复 2 人', note: '感染者从 10 变成 12' },
  { id: 'd3', text: '再过两天，对着算式板核对，记一次', note: '第 2 天 14.4 人，第 3 天 17.3 人；三个数加起来还是 10 万' },
  { id: 'end', text: '快进到疫情结束（第 150 天）', note: '中间那只水柜先涨后落' },
  { id: 'peak', text: '把竖线移到高峰，记一次', note: `第 ${PK.day} 天，现有感染 ${fmt(PK.I)} 人` },
  { id: 'fin', text: '把竖线移到第 150 天，记一次', note: `累计 ${fmt(total(TABLE))} 人感染过，还有 ${fmt(END.S)} 人没被感染` },
]
/** 某一天（可以带小数）的三个数：相邻两天之间按直线插 */
function at(d0: number) {
  const d = Number.isFinite(d0) ? Math.max(0, Math.min(DAYS3, d0)) : 0
  const a = TABLE[Math.floor(d)], b = TABLE[Math.min(DAYS3, Math.floor(d) + 1)], f = d - Math.floor(d)
  return { S: a.S + (b.S - a.S) * f, I: a.I + (b.I - a.I) * f, R: a.R + (b.R - a.R) * f }
}

export default function Lesson3() {
  const T = useTasks('gewu:epidemic:3', TASKS)
  const [rec, setRec] = useState<number[]>([])
  const D = useRun(), CUR = useRun()
  const ended = D.v >= DAYS3 - 1e-6, day = Math.floor(D.v + 1e-6)
  const view = ended ? CUR.v : D.v, vd = Math.round(view)
  const now = at(view), row = TABLE[Math.min(DAYS3, Math.max(1, vd))]
  useEffect(() => { if (day >= 1) T.check(id => id === 'd1') }, [day])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ended && !D.running) { T.check(id => id === 'end'); CUR.set(DAYS3) } }, [ended, D.running])   // eslint-disable-line react-hooks/exhaustive-deps
  const step = () => { if (D.running || day >= 3 || ended) return; D.go(day + 1, 1.2) }
  const fast = () => { if (D.running || ended || !T.done.d3) return; D.go(DAYS3, 24) }
  const move = (to: number) => { if (!ended || CUR.running) return; CUR.go(Math.max(0, Math.min(DAYS3, to)), 30) }
  const task = T.current
  const record = () => {
    if (D.running || CUR.running) return
    if (task?.id === 'd3' && day === 3) { setRec(r => [...r, 3]); T.check(id => id === 'd3') }
    else if (task?.id === 'peak' && vd === PK.day) { setRec(r => [...r, vd]); T.check(id => id === 'peak') }
    else if (task?.id === 'fin' && vd === DAYS3) { setRec(r => [...r, vd]); T.check(id => id === 'fin') }
  }
  const resetAll = () => { D.set(0); CUR.set(0); setRec([]); T.reset() }
  // 键盘 ← →：回看任意一天
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (!ended) return; if (e.key === 'ArrowLeft') { e.preventDefault(); CUR.set(Math.max(0, Math.round(CUR.v) - 1)) } if (e.key === 'ArrowRight') { e.preventDefault(); CUR.set(Math.min(DAYS3, Math.round(CUR.v) + 1)) } }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [ended, CUR])

  const { hint, nx }: { hint: string; nx: 'step' | 'fast' | 'rec' | 'cur' | null } = (() => {
    if (!task) return { hint: '感染者越多，易感者少得越快；易感者少了，新感染的又跟着少下去。', nx: null }
    if (D.running) return { hint: day < 3 ? '阀门开了一下…' : '快进中…', nx: null }
    if (CUR.running) return { hint: '竖线在移动…', nx: null }
    if (task.id === 'd1') return { hint: '城里有 10 位感染者，其余都是易感者。按“过一天”', nx: 'step' }
    if (task.id === 'd3') {
      if (day === 1) return { hint: '第 1 天：新感染 4 人，康复 2 人，感染者 12 人。再过一天', nx: 'step' }
      if (day === 2) return { hint: '第 2 天：感染者 14.4 人。再过一天', nx: 'step' }
      return { hint: '第 3 天：感染者 17.3 人，三个数加起来还是 10 万。按“记录”', nx: 'rec' }
    }
    if (task.id === 'end') return { hint: '一天一天推太慢了。按“快进到结束”，推到第 150 天', nx: 'fast' }
    if (task.id === 'peak') return vd === PK.day ? { hint: `第 ${PK.day} 天，现有感染 ${fmt(PK.I)} 人，是最多的一天。按“记录”`, nx: 'rec' } : { hint: '回看：按键盘 ← →（或拖右边屏上的竖线），把竖线移到感染者最多的那一天', nx: 'cur' }
    return vd === DAYS3 ? { hint: `第 150 天：累计 ${fmt(total(TABLE))} 人感染过，还有 ${fmt(END.S)} 人从头到尾没被感染。按“记录”`, nx: 'rec' } : { hint: '再把竖线移回第 150 天', nx: 'cur' }
  })()
  const autoStep = () => { if (nx !== 'cur') return false; move(task?.id === 'peak' ? PK.day : DAYS3); return true }

  // 左屏：算式板，写着这一天的两步递推
  const formula = useCallback<Draw>((g, W, Hh) => {
    const d = Math.max(1, Math.min(DAYS3, ended ? vd : Math.max(1, day))), p = TABLE[d - 1], c = TABLE[d], fs = 25
    text(g, `第 ${d - 1} 天 → 第 ${d} 天`, 24, 36, { fs: 28, weight: 700, color: C.guide })
    const one = d <= 3
    const f = (v: number) => (one ? r1(v).toFixed(1) : fmt(v))
    text(g, '新感染 = 0.4 × S × I ÷ N', 24, 92, { fs, color: C.I, weight: 700 })
    text(g, `= 0.4 × ${f(p.S)} × ${f(p.I)} ÷ 100000 = ${f(c.inf)}`, 24, 130, { fs })
    text(g, '康复 = 0.2 × I', 24, 182, { fs, color: C.R, weight: 700 })
    text(g, `= 0.2 × ${f(p.I)} = ${f(c.rec)}`, 24, 220, { fs })
    text(g, `S + I + R = ${fmt(c.S + c.I + c.R)}`, 24, 282, { fs: 27, weight: 700 })
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(16, 252, W - 32, 2)
    void Hh
  }, [day, vd, ended])
  // 右屏：三条曲线，逐天画出；快进结束后可以移动的竖线
  const curve = useCallback<Draw>((g, W, Hh) => {
    const M = axes(g, { x: 4, y: 18, w: W - 8, h: Hh - 22, xr: [0, DAYS3], yr: [0, 100000], xStep: 50, yStep: 50000, xName: '天', yName: '人数', fs: 20 })
    const upto = Math.floor(D.v)
    for (const [key, col] of [['S', C.S], ['I', C.I], ['R', C.R]] as const) line(g, M, TABLE.slice(0, upto + 1).map(r => [r.day, r[key]]), col, { width: 4 })
    if (ended) { dash(g, M, [vd, 0], [vd, 100000], C.guide, 3); text(g, `第 ${vd} 天`, Math.min(M.X(vd) + 8, W - 110), M.T + 8, { fs: 20, weight: 700, color: C.guide }) }
    legend(g, [[C.S, '易感'], [C.I, '感染'], [C.R, '康复']], W - 260, 18, 18)
  }, [D.v, ended, vd])

  const n = 3, base = TANK.base + 0.05
  const tag = (i: number) => [TANKS.x - tankX(i, n), CDC.y + 0.02, TANKS.z - TANK.d / 2 - 0.45] as [number, number, number]
  const labels: Label[] = [
    { id: 'S', at: tag(0), ax: 0.5, className: 'scene-tag translate-y-1', children: <><small>易感 S</small>{fmt(now.S)}</> },
    { id: 'I', at: tag(1), ax: 0.5, className: 'scene-tag key translate-y-1', children: <><small>感染 I</small>{view <= 3 ? r1(now.I).toFixed(1) : fmt(now.I)}</> },
    { id: 'R', at: tag(2), ax: 0.5, className: 'scene-tag translate-y-1', children: <><small>康复 R</small>{view <= 3 ? r1(now.R).toFixed(1) : fmt(now.R)}</> },
    nameTag('f1', [TANKS.x - (tankX(0, n) + tankX(1, n)) / 2, CDC.y + 1.05, TANKS.z - 0.6], '0.4 × S × I ÷ N'),
    nameTag('f2', [TANKS.x - (tankX(1, n) + tankX(2, n)) / 2, CDC.y + 1.05, TANKS.z - 0.6], '0.2 × I'),
    nameTag('nR', [TANKS.x - tankX(2, n), CDC.y + base + TANK.h * 0.75, TANKS.z - TANK.d / 2], '体内有了抗体和记忆细胞'),
  ]
  const flows = useMemo(() => [{ rate: row.inf, max: 4000 }, { rate: row.rec, max: 4000 }], [row])
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="推演" autoStep={autoStep}
      stage={<Place at="s3" labels={labels} pop={{ I: now.I, R: now.R, V: 0 }}>
        <Hall tanks={[{ name: '易感', color: '#2f7fe0', v: now.S }, { name: '感染', color: '#e8322a', v: now.I, glow: true }, { name: '康复', color: '#1fbf5c', v: now.R }]}
          flows={flows} spin={D.running} left={{ draw: formula, dep: formula }} right={{ draw: curve, dep: curve, onDrag: u => { if (ended && !CUR.running) CUR.set(Math.round(Math.max(0, Math.min(DAYS3, (u * 552 - 76) / (552 - 36 - 76) * DAYS3)))) } }} />
      </Place>}
      lesson={<LessonBlock no="3" title="三只水柜" concept="感染者越多，易感者少得越快" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>把全城的人分进三群：<b>易感者 S</b>（还没感染过）、<b>感染者 I</b>（正在感染、能传给别人）、<b>康复者 R</b>（已经不再传染、也不会再被感染的人）。</p>
          <p className="mt-2">每天新感染的人数和 S × I 成正比：新感染 = β × S × I ÷ N；每天康复的人数 = γ × I。于是 S 明天 = S − 新感染，I 明天 = I + 新感染 − 康复，R 明天 = R + 康复。三个数的和始终是 N。</p>
          <p className="mt-2">感染后，机体产生特异性免疫，体内有抗体和记忆细胞，短期内不再被同一种病原体感染，所以“康复”这一群只进不出。</p>
          <p className="mt-2 text-white/60">病原体是虚构的，β = 0.4、γ = 0.2 都是示意值；模型按天递推，不考虑出生、死亡和人口流动。</p>
        </>} />}
      finale={T.finale && <Finale kicker="从第 0 天推到了第 150 天" title="感染者先升后降，疫情结束时并不是人人都感染过" text={`感染者多了，每天新感染的人就多，易感者掉得就快；易感者少了，新感染的又跟着少下去。高峰在第 ${PK.day} 天（${fmt(PK.I)} 人），最后还有 ${fmt(END.S)} 人没被感染——不是易感的人用光了，而是少到每位感染者平均传不到一个人了。`} notes="真实的传染病里，免疫力可能随时间减弱，病原体也可能变异；“康复后不再被感染”是这个模型的假设。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="S + I + R = N" value={`第 ${ended ? vd : day} 天`} />
          <H>关键参数（示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="β" value="0.4" unit="每天的传染率" />
            <ParamTile symbol="γ" value="0.2" unit="每天的康复率" />
            <ParamTile symbol="N" value="10 万" unit="全城人数" />
          </div>
          <H>这一天</H>
          <div className="flex flex-col gap-1.5">
            <Row name="易感 S" color={C.S} value={view <= 3 ? r1(now.S).toFixed(1) : fmt(now.S)} />
            <Row name="感染 I" color={C.I} value={view <= 3 ? r1(now.I).toFixed(1) : fmt(now.I)} on />
            <Row name="康复 R" color={C.R} value={view <= 3 ? r1(now.R).toFixed(1) : fmt(now.R)} />
            <Row name="这一天新感染 / 康复" value={(ended ? vd : day) >= 1 ? `${view <= 3 ? r1(row.inf).toFixed(1) : fmt(row.inf)} / ${view <= 3 ? r1(row.rec).toFixed(1) : fmt(row.rec)}` : '—'} />
            <Row name="三者之和" value={fmt(now.S + now.I + now.R)} />
          </div>
          <H>记下的数</H>
          <div className="flex flex-col gap-1.5">
            <Row name="第 3 天的感染者" dim={!rec.includes(3)} value={rec.includes(3) ? '17.3 人' : '—'} />
            <Row name="高峰" dim={!rec.includes(PK.day)} value={rec.includes(PK.day) ? `第 ${PK.day} 天 · ${fmt(PK.I)} 人` : '—'} />
            <Row name="累计感染过 / 没被感染" dim={!rec.includes(DAYS3)} value={rec.includes(DAYS3) ? `${fmt(total(TABLE))} / ${fmt(END.S)}` : '—'} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'step'} onClick={step} disabled={D.running || day >= 3 || ended}>过一天</LabButton>
        <LabButton pulse={nx === 'fast'} onClick={fast} disabled={D.running || ended || !T.done.d3}>快进到结束</LabButton>
        <LabButton pulse={nx === 'rec'} onClick={record} disabled={D.running || CUR.running}>记录</LabButton>
      </>}
      extras={null}
    />
  )
}
