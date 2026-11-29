// 传染病和数学模型 · 第 5 课 疫苗和群体免疫：城东小广场上的社区接种点（蓝棚子、折叠桌、疫苗冷藏箱、利器盒、排队的人）。
// 选接种率，接种并快进：接种过的人头顶变蓝，全城相应比例的窗变蓝；再放进 10 位感染者推到疫情结束，读高峰和累计。
import { useCallback, useMemo, useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { Led, Metal, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { C, Screen, axes, bar, dash, line, note, text, type Draw } from './board'
import { VACC } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { EFFICACY, N, coverageNeeded, finalSize, fmt, hitUnvaccinated, pct, peak, run, threshold, vacParams } from './physics'
import { Crowd, type Who } from './people'
import { Big, Finale, H, Row, nameTag, useRun } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

type Cov = '0' | '30' | '50' | '75'
const COV: Cov[] = ['0', '30', '50', '75'], frac = (c: Cov) => Number(c) / 100
const DAYS = 240, VAC = 40   // 先用 40 个“刻度”演接种，再推 240 天
const KEY = (r: 2 | 4, c: Cov) => `${r}-${c}`
const TASKS: Task[] = [
  { id: '2-0', text: '不接种，接种并快进：看对照', note: '累计 80847 人，没接种的人里 81% 被感染' },
  { id: '2-30', text: '接种 30%，再快进一次', note: '高峰 3257 人，累计 36123 人：感染的人少了一半还多' },
  { id: '2-50', text: '接种 50%（正好是阈值）', note: '没有高峰：前后一共只有约 1000 人感染' },
  { id: '4-50', text: '换成 R₀ = 4 的病原体，接种 50%', note: '又流行了：高峰 8055 人，累计 40425 人' },
  { id: '4-75', text: 'R₀ = 4，接种 75%', note: '没有高峰：R₀ = 4 的阈值是 75%' },
]
/** 五种情况的结果，进页面时算一次 */
const RES: Record<string, { curve: [number, number][]; pk: ReturnType<typeof peak>; fin: number; hit: number }> = Object.fromEntries(TASKS.map(t => {
  const [a, b] = t.id.split('-'), P = vacParams(Number(b) / 100, Number(a) as 2 | 4), tb = run(P, DAYS)
  return [t.id, { curve: tb.map(r => [r.day, r.I] as [number, number]), pk: peak(tb), fin: finalSize(P), hit: hitUnvaccinated(Number(b) / 100, Number(a) as 2 | 4) }]
}))
const QUEUE = 12
/** 排队的人：从棚子前往西南排成一列 */
const QPOS = Array.from({ length: QUEUE }, (_, i) => [VACC.x + 1.6 - i * 0.95, 0.12, VACC.z + 1.2 + i * 0.32] as [number, number, number])

export default function Lesson5() {
  const [c, setC] = useState<Cov>('0'), [r0, setR0] = useState<2 | 4>(2), [rec, setRec] = useState<string[]>([])
  const T = useTasks('gewu:epidemic:5', TASKS)
  const RUN = useRun()
  const P = vacParams(frac(c), r0), table = useMemo(() => run(P, DAYS), [c, r0])   // eslint-disable-line react-hooks/exhaustive-deps
  const pk = useMemo(() => peak(table), [table]), fin = useMemo(() => finalSize(P), [c, r0])   // eslint-disable-line react-hooks/exhaustive-deps
  const v = RUN.v, vk = Math.max(0, Math.min(1, v / VAC)), day = Math.max(0, Math.floor(v - VAC)), ran = v >= VAC + DAYS - 1e-6
  const row = table[day], V = frac(c) * N * vk
  const choose = (x: Cov) => { if (RUN.running) return; setC(x); RUN.set(0) }
  const go = () => { if (RUN.running || ran) return; RUN.go(VAC + DAYS, 42) }
  const swap = () => { if (RUN.running) return; setR0(r => (r === 2 ? 4 : 2)); RUN.set(0) }
  const task = T.current, k = KEY(r0, c)
  const record = () => { if (!ran || rec.includes(k)) return; const n = [...rec, k]; setRec(n); T.check(id => n.includes(id)) }
  const resetAll = () => { setC('0'); setR0(2); setRec([]); RUN.set(0); T.reset() }

  const { hint, nx }: { hint: string; nx: 'go' | 'rec' | 'r0' | 'c' | null } = (() => {
    if (!task) return { hint: '有免疫的人超过 1 − 1/R₀，病原体就传不开。', nx: null }
    if (RUN.running) return { hint: v < VAC ? '接种中…' : '放进 10 位感染者，往下推…', nx: null }
    const [tr, tc] = task.id.split('-') as ['2' | '4', Cov]
    if (Number(tr) !== r0) return { hint: tr === '4' ? '换一种更容易传的病原体：按“换成 R₀ = 4 的病原体”' : '按“换回 R₀ = 2 的病原体”', nx: 'r0' }
    if (tc !== c) return { hint: `把接种率换成 ${tc}%`, nx: 'c' }
    if (!ran) return { hint: c === '0' ? '先看不接种的对照：按“接种并快进”' : `R₀ = ${r0}，接种 ${c}%：按“接种并快进”`, nx: 'go' }
    return { hint: pk.has ? `高峰第 ${pk.day} 天 ${fmt(pk.I)} 人，累计 ${fmt(fin)} 人。按“记录”` : `没有高峰：一共只有约 ${fmt(Math.round(fin / 100) * 100)} 人感染。按“记录”`, nx: 'rec' }
  })()

  // 大屏：上面一根横条表示全城，蓝色是有免疫的人，竖线是阈值；下面是现有感染的曲线
  const draw = useCallback<Draw>((g, W, H) => {
    const th = threshold(r0), x0 = 40, x1 = W - 40, bw = x1 - x0
    text(g, `全城 10 万人　有免疫 ${pct(frac(c) * vk)}`, x0, 34, { fs: 26, weight: 700 })
    bar(g, x0, 56, bw, 34, 'rgba(216,222,228,0.35)'); bar(g, x0, 56, bw * frac(c) * vk, 34, C.V)
    g.save(); g.strokeStyle = C.cap; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + bw * th, 46); g.lineTo(x0 + bw * th, 100); g.stroke(); g.restore()
    text(g, `1 − 1/R₀ = ${pct(th)}`, x0 + bw * th + 10, 116, { fs: 24, weight: 700, color: C.cap })
    const M = axes(g, { x: 10, y: 120, w: W - 20, h: H - 128, xr: [0, DAYS], yr: [0, 20000], xStep: 40, yStep: 5000, xName: '天', yName: '现有感染/人', fs: 22 })
    for (const kk of rec) { if (kk !== k) line(g, M, RES[kk].curve, C.idle, { width: 3, alpha: 0.5 }) }
    if (v >= VAC) line(g, M, table.slice(0, day + 1).map(r => [r.day, r.I]), C.I, { width: 6 })
    if (ran && pk.has) { dash(g, M, [pk.day, 0], [pk.day, pk.I], C.guide, 2); note(g, M, [pk.day, pk.I], `高峰 ${fmt(pk.I)}`, { fs: 22 }) }
    text(g, `R₀ = ${r0}`, W - 30, 34, { fs: 26, weight: 700, align: 'right', color: C.guide })
  }, [r0, c, vk, v, day, ran, pk, table, rec, k])
  // 小屏：两次接种后的抗体浓度（示意，没有刻度）
  const anti = useCallback<Draw>((g, W, H) => {
    const L = 50, B = H - 40, R = W - 20, T = 50
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(L, T); g.lineTo(L, B); g.lineTo(R, B); g.stroke()
    text(g, '抗体浓度（示意）', L + 8, T - 18, { fs: 22, weight: 700 }); text(g, '时间', R, B + 22, { fs: 20, align: 'right' })
    const f = (x: number) => { const a = Math.max(0, x - 0.08), b = Math.max(0, x - 0.55); return 0.32 * (a * 9) ** 2 * Math.exp(-a * 9 * 1.4) * 2.3 + 0.95 * (b * 16) ** 2 * Math.exp(-b * 16 * 0.9) * 0.6 }
    g.strokeStyle = C.V; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 200; i++) { const x = i / 200, y = Math.min(1, f(x)); const px = L + x * (R - L), py = B - y * (B - T - 10); if (i) g.lineTo(px, py); else g.moveTo(px, py) } g.stroke()
    for (const [x, s] of [[0.08, '第一次接种'], [0.55, '第二次接种']] as [number, string][]) { const px = L + x * (R - L); g.fillStyle = C.guide; g.beginPath(); g.moveTo(px, B); g.lineTo(px - 8, B + 14); g.lineTo(px + 8, B + 14); g.fill(); text(g, s, px + 6, B - 22, { fs: 18, color: C.guide }) }
  }, [])

  const people = useMemo<Who[]>(() => QPOS.map((p, i) => ({ p, ry: 1.2, k: (i * 3) % 8, s: 0.95 + (i % 3) * 0.03 })), [])
  const blue = Math.round(QUEUE * frac(c) * vk)
  const labels: Label[] = [
    nameTag('nTent', [VACC.x + 4, 3.6, VACC.z - 3], '社区接种点'),
    nameTag('nBox', [VACC.x + 6.3, 1.2, VACC.z - 4.6], '疫苗冷藏箱'),
    nameTag('nAb', [VACC.x + 7.6, 2.5, VACC.z - 0.6], '两次接种后的抗体（示意）'),
    { id: 'win', at: [VACC.x - 40, 24, VACC.z - 50], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>城里的窗</small>蓝 {Math.round(V / 100)} · 红 {Math.round(row.I / 100)}</> },
  ]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="接种点"
      stage={<Place at="s5" labels={labels} pop={{ I: v >= VAC ? row.I : 0, R: v >= VAC ? row.R - frac(c) * N : 0, V }}>
        <Crowd people={people} />
        {QPOS.map((p, i) => i < QUEUE && <mesh key={i} position={[p[0], 2.1, p[2]]}><sphereGeometry args={[0.13, 16, 12]} /><meshBasicMaterial color={i < blue ? '#4c9bff' : '#d9e2e8'} toneMapped={false} /></mesh>)}
        {/* 折叠桌、两把椅子、冷藏箱、利器盒 */}
        <group position={[VACC.x + 4, 0.12, VACC.z - 3.2]}>
          <mesh position={[0, 0.74, 0]} castShadow receiveShadow><boxGeometry args={[1.8, 0.04, 0.75]} /><meshStandardMaterial color="#f1f1ee" roughness={0.6} /></mesh>
          {[[-0.82, -0.3], [0.82, -0.3], [-0.82, 0.3], [0.82, 0.3]].map(([x, z], i) => <mesh key={i} position={[x, 0.37, z]}><cylinderGeometry args={[0.018, 0.018, 0.74, 8]} /><Metal kind="aluminum" /></mesh>)}
          {[-0.5, 0.5].map(x => <group key={x} position={[x, 0, -0.75]}><mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.44, 0.04, 0.42]} /><meshStandardMaterial color="#2f62b5" roughness={0.6} /></mesh><mesh position={[0, 0.72, -0.2]}><boxGeometry args={[0.44, 0.5, 0.03]} /><meshStandardMaterial color="#2f62b5" roughness={0.6} /></mesh>{[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([a, b], i) => <mesh key={i} position={[a, 0.22, b]}><cylinderGeometry args={[0.012, 0.012, 0.45, 6]} /><Metal kind="steel" /></mesh>)}</group>)}
          <mesh position={[0.55, 0.82, 0.05]} castShadow><boxGeometry args={[0.2, 0.16, 0.14]} /><meshStandardMaterial color="#f2c230" roughness={0.5} /></mesh>
          {[-0.3, -0.15, 0].map(x => <mesh key={x} position={[x, 0.79, 0.1]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.12, 8]} /><meshStandardMaterial color="#e8f4ff" transparent opacity={0.8} /></mesh>)}
        </group>
        <group position={[VACC.x + 6.3, 0.12, VACC.z - 4.6]} rotation-y={-0.4}>
          <RoundedBox args={[0.7, 0.9, 0.55]} radius={0.04} position={[0, 0.45, 0]} castShadow><meshStandardMaterial color="#f4f4f1" roughness={0.35} /></RoundedBox>
          <mesh position={[0, 0.91, 0]}><boxGeometry args={[0.72, 0.04, 0.57]} /><meshStandardMaterial color="#9aa3a8" roughness={0.4} /></mesh>
          <Led text="4.0℃" w={0.26} h={0.1} position={[0, 0.72, 0.28]} />
          <mesh position={[-0.2, 0.55, 0.28]}><boxGeometry args={[0.04, 0.24, 0.03]} /><Metal kind="chrome" /></mesh>
        </group>
        <group position={[VACC.x + 7.6, 0.12, VACC.z - 0.6]} rotation-y={0.95}><Screen w={2.2} h={1.35} lift={0.85} mount="stand" draw={anti} dep={anti} ppm={120} /></group>
        <group position={[VACC.x - 2.6, 0.12, VACC.z - 5.6]} rotation-y={0.95}><Screen w={4.8} h={2.8} lift={1.6} draw={draw} dep={draw} ppm={96} /></group>
      </Place>}
      lesson={<LessonBlock no="5" title="疫苗和群体免疫" concept="有免疫的人超过 1 − 1/R₀，就传不开" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>疫苗通常是灭活或减毒的病原体或其成分，作为抗原引起特异性免疫，体内产生抗体和记忆细胞。再次遇到同一种抗原时，记忆细胞迅速增殖分化，二次免疫比初次更快、更强，所以有的疫苗要接种不止一次。</p>
          <p className="mt-2">接种的比例是 x 时，一位感染者周围只有 1 − x 的人是易感者，平均只能传给 R₀(1 − x) 个人。令它小于 1，得 <b>x &gt; 1 − 1/R₀</b>。</p>
          <p className="mt-2">这一课把接种的人都算作完全有免疫。如果疫苗的保护效力是 e，要接种 (1 − 1/R₀) ÷ e：比如 R₀ = 4、效力 {pct(EFFICACY)} 时，要接种约 {pct(coverageNeeded(4, EFFICACY))}。</p>
          <p className="mt-2 text-white/60">病原体是虚构的，数都是示意值；小屏上的抗体曲线只是示意，没有刻度。</p>
        </>} />}
      finale={T.finale && <Finale kicker="五种情况都看过了" title="有免疫的人超过 1 − 1/R₀，疫情起不来" text="每位感染者平均传不到一个人。R₀ 越大，要接种的人越多：R₀ = 2 要 50%，R₀ = 4 要 75%。接种保护的不只是接种的人：没法接种的人周围都是有免疫的人，也不容易被传上。" notes="接种 30% 没到阈值，疫情还是来了，但没接种的人里被感染的比例从 81% 降到了 52%。正好等于阈值时，开头的 10 位感染者还会传出一小串，所以累计不是 0。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="阈值 = 1 − 1/R₀" value={pct(threshold(r0))} />
          <H>关键参数（示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="R₀" value={String(r0)} unit="基本传染数" />
            <ParamTile symbol="接种率" value={`${c}%`} unit="第 0 天" />
            <ParamTile symbol="Rₜ" value={(r0 * (1 - frac(c))).toFixed(1)} unit="一开始" />
          </div>
          <H>记下的数（高峰 · 累计 · 没接种的人里被感染）</H>
          <div className="flex flex-col gap-1.5">
            {TASKS.map(t => { const [a, b] = t.id.split('-'), { pk: p, fin: f, hit } = RES[t.id], done = rec.includes(t.id)
              return <Row key={t.id} name={`R₀ = ${a} · ${b}%`} on={t.id === k} dim={!done} value={done ? `${p.has ? fmt(p.I) : '无高峰'} · ${p.has ? fmt(f) : `约 ${fmt(Math.round(f / 100) * 100)}`} · ${pct(hit)}` : '—'} /> })}
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'go'} onClick={go} disabled={RUN.running || ran}>接种并快进</LabButton>
        <LabButton pulse={nx === 'r0'} onClick={swap} disabled={RUN.running}>{r0 === 2 ? '换成 R₀ = 4 的病原体' : '换回 R₀ = 2 的病原体'}</LabButton>
        <LabButton pulse={nx === 'rec'} onClick={record} disabled={!ran || rec.includes(k)}>记录</LabButton>
      </>}
      extras={<Control label="接种率"><Segmented label="接种率" pulse={nx === 'c'} want={nx === 'c' ? (task?.id.split('-')[1] as Cov) : null} value={c} disabled={RUN.running} onChange={choose} options={COV.map(x => ({ value: x, label: `${x}%` }))} /></Control>}
    />
  )
}
