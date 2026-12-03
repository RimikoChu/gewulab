// 地表形态的塑造 · 第 6 课 冲积平原：沿河在五处取沉积物，看流速和粗细；让三角洲长 100 年；上游修水库再过 100 年。
import { useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { LOAD, LOAD_DAM, SAMPLES, WAVE, deltaBuild, deltaGrow, deltaRate, fmtGrain, grain, type Site6 } from './physics'
import { At, GravityDam, Pin, Tray, groundY, type V3 } from './props'
import Spot, { type ViewKey } from './stage'
import { DELTA, GORGE, deltaR } from './stations'
import { VOICE } from './voice'
import { useStation } from './world'

const R1 = deltaRate(LOAD, WAVE), R2 = deltaRate(LOAD_DAM, WAVE), YEARS = 100, A1 = deltaGrow(LOAD, YEARS), A2 = deltaGrow(LOAD_DAM, YEARS)
const g = (id: Site6) => grain(SAMPLES.find(s => s.id === id)!.v)
const TASKS: Task[] = [
  { id: 'fan', text: '在扇顶、扇中、扇缘各取一次样', note: `粒径 ${(['top', 'mid', 'edge'] as Site6[]).map(k => fmtGrain(g(k).d)).join('、')} mm：越往外越细` },
  { id: 'down', text: '在平原和河口各取一次样', note: `${fmtGrain(g('plain').d)}、${fmtGrain(g('mouth').d)} mm：流速越小，颗粒越细` },
  { id: 'grow', text: `让三角洲长 ${YEARS} 年`, note: `每年净增 ${R1} km²，一共长了 ${A1} km²` },
  { id: 'dam', text: `上游修水库，再过 ${YEARS} 年`, note: `每年净减 ${-R2} km²，退了 ${-A2} km²` },
]
/** 取样的地方：扇子上三处，平原和河口两处在三角洲那一段 */
const FAN_AT: [number, number][] = [[-8.5, -32], [-3, -24.5], [3, -16.8]], DEL_AT: [number, number][] = [[-15, -23], [8, -22]]

/** 原来的海岸线：一圈虚线 */
function OldCoast({ k }: { k: 0 | 1 }) {
  const m = useMemo(() => {
    const p: THREE.Matrix4[] = [], o = new THREE.Object3D(), n = 46
    for (let i = 0; i < n; i++) { const a = -1.5 + 3 * i / (n - 1), r = deltaR(a, k), b = a + 0.01, r2 = deltaR(b, k), x = DELTA.x + r * Math.cos(a), z = DELTA.z + r * Math.sin(a); o.position.set(x, 0.75, z); o.rotation.set(0, -Math.atan2(DELTA.z + r2 * Math.sin(b) - z, DELTA.x + r2 * Math.cos(b) - x), 0); o.updateMatrix(); p.push(o.matrix.clone()) }
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.12, 0.24), new THREE.MeshBasicMaterial({ color: k ? '#ffffff' : '#ff5a3c', toneMapped: false }), n); p.forEach((q, i) => im.setMatrixAt(i, q)); im.frustumCulled = false; return im
  }, [k])
  return <primitive object={m} />
}

export default function Lesson6() {
  const [n, setN] = useState(0)                                // 取了几次样
  const [first, setFirst] = useState(false)                    // 过了第一个 100 年
  const [dam, setDam] = useState(false)
  const [peek, setPeek] = useState(false)                      // 镜头在水库那里
  const [second, setSecond] = useState(false)
  const [big, setBig] = useState<number | null>(null)
  const y1 = useSlide(first ? YEARS : 0, 22), y2 = useSlide(second ? YEARS : 0, 22), built = useSlide(dam ? 1 : 0, 0.4)
  const [arrive, setArrive] = useState(true)
  const T = useTasks('gewu:landform:6', TASKS)
  useEffect(() => { if (!n) return; setArrive(false); const t = setTimeout(() => { setArrive(true); T.check(id => (id === 'fan' && n >= 3) || (id === 'down' && n >= 5)) }, n === 4 ? 3600 : 1300); return () => clearTimeout(t) }, [n])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (y1 === YEARS) T.check(id => id === 'grow'); if (y2 === YEARS) T.check(id => id === 'dam') }, [y1, y2])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dam) return; setPeek(true); const t = setTimeout(() => setPeek(false), 8500); return () => clearTimeout(t) }, [dam])
  const running = (first && y1 < YEARS) || (second && y2 < YEARS)
  const pass = () => { if (!dam) setFirst(true); else setSecond(true) }
  const resetAll = () => { setN(0); setFirst(false); setDam(false); setPeek(false); setSecond(false); setBig(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'take' | 'pass' | 'dam' | null } = (() => {
    if (!task) return { hint: '都做完了。流速减小，泥沙堆积，先粗后细。', next: null }
    if (!arrive) return { hint: '正在取样…', next: null }
    if (running) return { hint: dam ? '海浪一年年把三角洲的边缘啃回去…' : '三角洲一年年往海里长…', next: null }
    if (peek) return { hint: '大坝拦住了河，泥沙沉在水库里…', next: null }
    if (n < 5) return { hint: ['河流出了山口，水一下子慢下来。先在扇顶取一次样', '扇顶全是拳头大的砾石。往外走，在扇中取样', '砾石变小了。再到扇缘取样', '扇缘已经是沙。顺河往下，到平原上取样', '平原上是细沙。最后到河口取样'][n], next: 'take' }
    if (!first) return { hint: `每年有 ${LOAD} 亿吨泥沙到河口。过 ${YEARS} 年，看三角洲长多少`, next: 'pass' }
    if (!dam) return { hint: '三角洲长出去了一圈。现在到上游修一座水库', next: 'dam' }
    return { hint: `到河口的泥沙只剩 ${LOAD_DAM} 亿吨。再过 ${YEARS} 年`, next: 'pass' }
  })()

  const fan = useStation('fan'), del = useStation('delta'), gor = useStation('v1')
  const view: ViewKey = peek ? 'dam' : n >= 4 ? 'delta' : 'fan', a = y1 / YEARS, b = y2 / YEARS, w: [number, number, number, number] = [1 - a, a * (1 - b), a * b, 0]
  const taken = n - (arrive ? 0 : 1), area = Math.round(A1 * a + A2 * b), load = dam ? LOAD_DAM : LOAD, net = deltaRate(load, WAVE)
  const tag = (i: number, at: V3): Label => ({ id: `s${i}`, at, ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: taken > i && !peek && (i < 3 ? n < 4 : !first) ? 1 : 0 }, children: <><small>{SAMPLES[i].name}</small>{fmtGrain(grain(SAMPLES[i].v).d)} mm</> })
  const labels: Label[] = [
    ...(view === 'fan' && fan ? [...FAN_AT.map(([x, z], i) => tag(i, [x, groundY(fan, x, z) + 2.3, z])),
      { id: 'n1', at: [-13, 9.4, -38], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '山口' }, { id: 'n2', at: [-22, 3.8, -24], ax: 0.5, name: true, className: 'scene-name', children: '冲积扇' }] as Label[] : []),
    ...(view === 'delta' && del ? [...DEL_AT.map(([x, z], i) => tag(i + 3, [x, groundY(del, x, z) + 2.3, z])),
      { id: 'old', at: [DELTA.x + deltaR(0.9, 0) * Math.cos(0.9), 0.9, DELTA.z + deltaR(0.9, 0) * Math.sin(0.9)], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: y1 > 20 ? 1 : 0 }, children: <small className="mr-0!">原来的海岸</small> },
      { id: 'ar', at: [DELTA.x + 30, 1.5, DELTA.z - 4], ax: 0.5, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: first ? 1 : 0 }, children: <><small>和原来比</small>{area >= 0 ? '+' : ''}{area} km²</> }] as Label[] : []),
    ...(view === 'dam' ? [{ id: 'lk', at: [0, GORGE.pool + 1, -26], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: built > 0.9 ? 1 : 0 }, children: '水库：泥沙沉在这里' }] as Label[] : []),
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="取样和时间"
      stage={<Spot at={view} labels={labels} look={{ delta: { w }, v1: { pool: built > 0.02 ? [-20 + (GORGE.pool + 20) * Math.min(1, built * 1.15), GORGE.dam] : undefined } }}>
        {fan && <At kind="fan">{FAN_AT.map(([x, z], i) => { const y = groundY(fan, x, z); return <group key={i}>{taken > i ? <Tray at={[x, y + 0.1, z]} d={grain(SAMPLES[i].v).d} s={1.25} /> : <Pin at={[x, y, z]} h={2.4} pulse={n === i} />}</group> })}</At>}
        {del && <At kind="delta">{DEL_AT.map(([x, z], i) => { const y = groundY(del, x, z); return <group key={i}>{!first && (taken > i + 3 ? <Tray at={[x, y + 0.1, z]} d={grain(SAMPLES[i + 3].v).d} s={1.4} /> : <Pin at={[x, y, z]} h={2.8} pulse={n === i + 3} />)}</group> })}{first && <OldCoast k={0} />}{second && <OldCoast k={1} />}</At>}
        {gor && <At kind="v1"><GravityDam data={gor} grow={Math.min(1, built * 1.6)} /></At>}
      </Spot>}
      lesson={<LessonBlock no="6" title="冲积平原的形成" concept="流速减小，泥沙堆积，先粗后细" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>河流流出山口，地势变缓、河道变宽，流速减小，泥沙堆成<b className="text-white">冲积扇</b>，扇顶粗、扇缘细。</p>
          <p className="mt-2">中下游凸岸堆积成滩，洪水期被淹、枯水期露出，成为<b className="text-white">河漫滩</b>，连成河漫滩平原。</p>
          <p className="mt-2">河流入海处流速减慢，加上海水顶托，泥沙堆成<b className="text-white">三角洲</b>，如黄河三角洲。尼罗河修了阿斯旺大坝以后，三角洲海岸后退。</p>
          <p className="mt-2 text-[13px] text-white/60">粒径按 d = 4v² 算，三角洲按七成泥沙堆在河口、平均堆厚 10 m 算，都是示意模型。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">河流在出山口、中下游、入海口流速减小，分别堆出冲积扇、河漫滩平原和三角洲</p><p className="mt-1 text-[14px] text-white/70">流速越小，堆下来的颗粒越细。来沙少了，三角洲会后退。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <h2 className="text-[12.5px] text-white/55">沿河取的样（示意）· 点一行看颗粒</h2>
          <div className="mt-2 flex flex-col gap-1">
            {SAMPLES.map((s, i) => { const q = grain(s.v), on = taken > i; return (
              <button key={s.id} disabled={!on} onClick={() => setBig(big === i ? null : i)} className={cn('grid h-11 grid-cols-[44px_52px_1fr_auto] items-center gap-2 rounded-xl px-3 text-left text-[14px]', big === i || (taken === i + 1 && n < 6 && !first) ? 'bg-white/16' : 'bg-white/8', !on && 'opacity-45')}>
                <b>{s.name}</b><span className="tabular-nums text-white/70">{on ? `${s.v}` : '—'}<small className="ml-0.5 text-white/45">m/s</small></span>
                <span className="flex h-6 items-center gap-0.5 overflow-hidden">{on && Array.from({ length: q.d > 10 ? 3 : q.d > 3 ? 6 : q.d > 0.9 ? 12 : 20 }, (_, k) => <i key={k} className="flex-none rounded-full" style={{ width: Math.max(1.5, q.d * 1.15), height: Math.max(1.5, q.d * 1.05), background: ['#b9b1a2', '#8d8a84', '#c9a972'][k % 3] }} />)}</span>
                <span className="text-right leading-tight tabular-nums">{on ? <>{fmtGrain(q.d)} <small className="text-white/50">mm</small></> : '—'}</span>
              </button>) })}
          </div>
          {big !== null && <p className="hint-in mt-2 rounded-xl bg-white/8 px-3 py-2 text-[13.5px] text-white/80">{SAMPLES[big].name}：{grain(SAMPLES[big].v).kind}，粒径 {fmtGrain(grain(SAMPLES[big].v).d)} mm</p>}
          {n >= 5 && arrive && <>
            <h2 className="mt-4 text-[12.5px] text-white/55">三角洲每年的账（示意）</h2>
            <div className="mt-2 rounded-xl bg-white/8 px-3 py-2.5 text-[14px] leading-7 tabular-nums">
              <div className="flex justify-between"><span className="text-white/65">到河口的泥沙</span><b>{load} 亿 t</b></div>
              <div className="flex justify-between"><span className="text-white/65">堆出</span><b className="text-[#ffcf8a]">+{deltaBuild(load)} km²</b></div>
              <div className="flex justify-between"><span className="text-white/65">海浪侵蚀</span><b className="text-[#8fd0ff]">−{WAVE} km²</b></div>
              <div className="flex justify-between border-t border-white/12"><span className="text-white/65">每年净变化</span><b className="text-[17px]">{net > 0 ? '+' : '−'}{Math.abs(net)} km²</b></div>
            </div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'take'} pulse={next === 'take'} onClick={() => setN(k => Math.min(5, k + 1))} disabled={!arrive || n >= 5}>取一次样</LabButton>
        <LabButton primary={next === 'pass'} pulse={next === 'pass'} onClick={pass} disabled={n < 5 || !arrive || running || peek || (dam ? second : first)}>过 {YEARS} 年</LabButton>
        <LabButton primary={next === 'dam'} pulse={next === 'dam'} onClick={() => setDam(true)} disabled={y1 < YEARS || dam}>上游修水库</LabButton>
      </>}
      extras={null}
    />
  )
}
