// 原子核和核能 · 拓展课：三个小实验。离远一点（距离加倍，照射剩四分之一）、三道回路（水走到哪里为止）、烟雾报警器（烟进来，电流变小）。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { at, atP } from './layout'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DISTS, inverseSquare } from './physics'
import { HALL, LOOP_COLOR } from './plant'
import { useSetPlant } from './plantstate'
import { ALARM, SceneX1, SceneX3, XR } from './scenex'
import { Fin, H, Line, useSpace } from './ui'
import { VOICE } from './voice'
import { InRoom, Place } from './world'

type Sub = 'dist' | 'loop' | 'alarm'
const pct = (d: number) => String(+(100 * inverseSquare(d)).toFixed(2))
const LOOPS3 = ['one', 'two', 'sea'] as const, LN = { one: '一回路', two: '二回路', sea: '海水' }
const SUBS: Record<Sub, { name: string; title: string; steps: string[]; hints: string[]; end: string; say: string }> = {
  dist: { name: '离远一点', title: '距离加倍，照射只剩四分之一', steps: ['读 1 m 处', '移到 2 m 再读', '移到 4 m 再读'], hints: ['探测器离放射源 1 m：先读一次', '把探测器移到 2 m 处再读一次', '再远一倍，移到 4 m 处'], end: '三处都读过了：1 m、2 m、4 m。',
    say: '放射源向四面八方放出射线。离得越远，同样多的射线摊在越大的面积上：距离加倍，面积变成 4 倍，每一小块受到的照射就只剩四分之一。防护的一个简单办法就是离远一点。' },
  loop: { name: '三道回路', title: '三路水各走各的，隔着管壁传热', steps: ['给一回路染色', '给二回路染色', '给海水染色'], hints: ['先给流过反应堆的水染上颜色，看它走到哪里', '再给推动汽轮机的那一路染色', '最后给冷却用的海水染色'], end: '三路都染过色了：颜色没有混到一起。',
    say: '一回路的水流过反应堆，再流进蒸汽发生器的细管，把热量传给管外的水，然后由主泵送回反应堆。二回路的水变成蒸汽，推动汽轮机，在凝汽器里变回水。海水只流过凝汽器的管子，把余热带走。' },
  alarm: { name: '烟雾报警器', title: '烟进来，电流变小，报警器就响', steps: ['通电，读电流', '放进一缕烟'], hints: ['这是剖开的烟雾报警器：先看没有烟的时候', '放进一缕烟，看电离室里的电流怎么变'], end: '报警灯闪了：烟让电流变小了。',
    say: '这种报警器的电离室里有一小片放射源，它放出的射线使空气电离，空气就能导电，两块极板之间有微弱的电流。烟粒进来吸住离子，电流变小，报警器就响。' },
}
const ORDER: Sub[] = ['dist', 'loop', 'alarm']
const TASKS: Task[] = ORDER.map(k => ({ id: k, text: { dist: '离远一点：读 1 m、2 m、4 m 三处', loop: '三道回路：给三路水各染一种颜色', alarm: '烟雾报警器：没有烟、有烟各看一次' }[k], note: SUBS[k].title }))
const WAIT: Record<Sub, number> = { dist: 1900, loop: 3000, alarm: 2900 }

export default function LessonX() {
  const [sub, setSub] = useState<Sub>('dist'), [st, setSt] = useState<Record<Sub, number>>({ dist: 0, loop: 0, alarm: 0 }), [busy, setBusy] = useState(false), [k, setK] = useState(0)
  const T = useTasks('gewu:nuclear:x', TASKS), S = SUBS[sub], s = st[sub], full = s >= S.steps.length
  const go = () => { if (busy || full) return; setSt(o => ({ ...o, [sub]: o[sub] + 1 })); setK(0); setBusy(true) }
  useEffect(() => {
    if (!busy) return
    const t0 = performance.now(); let raf = 0, last = -1
    const f = (t: number) => { const u = Math.min(1, (t - t0) / WAIT[sub]), q = Math.round(u * 20) / 20; if (q !== last) { last = q; setK(q) } if (u < 1) raf = requestAnimationFrame(f); else { setBusy(false); T.check(id => id === sub && st[sub] >= SUBS[sub].steps.length) } }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [busy])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v: Sub) => { if (busy) return; setSub(v); if (st[v] >= SUBS[v].steps.length) setSt(o => ({ ...o, [v]: 0 })) }
  const resetAll = () => { setSub('dist'); setSt({ dist: 0, loop: 0, alarm: 0 }); setBusy(false); setK(0); T.reset() }
  useSpace(go)
  const fl = (i: number) => sub !== 'loop' ? 0 : s > i + 1 || (s === i + 1 && !busy) ? 1 : s === i + 1 ? k : 0
  useSetPlant({ flow: { one: fl(0), two: fl(1), sea: fl(2) } })
  const task = T.current, want = task?.id as Sub | undefined
  const { hint, next }: { hint: string; next: 'sub' | 'go' | null } = (() => {
    if (busy) return { hint: sub === 'dist' ? '探测器移动、读数…' : sub === 'loop' ? `${LN[LOOPS3[s - 1]]}的颜色在往前走…` : s === 1 ? '离子在两块极板之间移动…' : '烟粒飘进电离室…', next: null }
    if (!task) return { hint: '三个小实验都做完了，可以换一个再做。', next: null }
    if (want !== sub) return { hint: `换到“${SUBS[want!].name}”`, next: 'sub' }
    return { hint: S.hints[Math.min(s, S.hints.length - 1)], next: 'go' }
  })()
  const d = DISTS[Math.max(0, Math.min(2, s - 1))], readOn = (i: number) => s > i + 1 || (s === i + 1 && !busy)
  const on = sub === 'alarm' && s >= 1, smoky = sub === 'alarm' && s >= 2, alarm = smoky && !busy
  const labels: Label[] = sub === 'dist' ? [
    ...DISTS.map((v, i): Label => ({ id: `d${v}`, at: at('x1', XR.src + v, XR.y + 0.14 * v + 0.08, XR.z), ax: 0.5, className: `scene-tag -translate-y-full transition-opacity ${s === i + 1 ? 'key' : ''}`, style: { opacity: readOn(i) ? 1 : 0.0 }, children: <><small>{v} m 处</small>{pct(v)}</> })),
    { id: 's', at: at('x1', XR.src - 0.17, XR.y + 0.42, XR.z), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '放射源' }, { id: 'p', at: at('x1', XR.src + d, 0.5, XR.z + 0.25), ax: 0.5, name: true, className: 'scene-name', children: '探测器' },
  ] : sub === 'loop' ? [
    { id: 'a', at: atP(0, 24, 4), ax: 0.5, className: 'scene-name', children: '反应堆' }, { id: 'b', at: atP(10.6, 41, 2), ax: 0.5, className: 'scene-name', children: '蒸汽发生器' }, { id: 'c', at: atP(66, HALL.ax + 5.4, 4), ax: 0.5, className: 'scene-name', children: '汽轮机' }, { id: 'd', at: atP(67, 5, 5), ax: 0.5, className: 'scene-name', children: '凝汽器' }, { id: 'e', at: atP(106, 12, 8), ax: 0.5, className: 'scene-name', children: '取水口' },
    ...LOOPS3.map((l, i): Label => ({ id: l, at: ([atP(-4, 3, 12), atP(33, 37, 2), atP(92, -3, 18)])[i], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: fl(i) > 0 ? 1 : 0, background: LOOP_COLOR[l], color: '#10151a' }, children: LN[l] })),
  ] : [
    { id: 'i', at: at('l3', ALARM[0], ALARM[1] - 0.055, ALARM[2] + 0.03), ax: 0.5, className: `scene-tag transition-opacity ${alarm ? '' : 'key'}`, style: { opacity: on ? 1 : 0, ...(alarm ? { background: '#ff6b5a', color: '#2a0804' } : null) }, children: <><small style={alarm ? { color: '#5a1a12' } : undefined}>电流</small>{alarm ? '变小，报警' : '正常'}</> },
    { id: 'n1', at: at('l3', ALARM[0] + 0.004, ALARM[1] - 0.0155, ALARM[2] + 0.004), ax: -0.15, className: 'scene-name -translate-y-1/2', children: '放射源（一小片）' },
    { id: 'n2', at: at('l3', ALARM[0] - 0.026, ALARM[1] - 0.028, ALARM[2] + 0.01), ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '电离室' }, { id: 'n3', at: at('l3', ALARM[0] + 0.056, ALARM[1] - 0.034, ALARM[2] + 0.01), name: true, className: 'scene-name', children: '进烟的格栅' }, { id: 'n4', at: at('l3', ALARM[0] + 0.024, ALARM[1] - 0.012, ALARM[2] + 0.042), name: true, className: 'scene-name -translate-y-1/2', children: '指示灯' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={S.name}
      stage={<Place spot={sub === 'dist' ? 'x1' : sub === 'loop' ? 'x2' : 'x3'} labels={labels} bloom={sub === 'loop' ? 0.25 : 0.4} light={sub === 'alarm' ? { key: 0.5, fill: 0.5, tint: { at: at('l3', ALARM[0] - 0.14, ALARM[1] - 0.2, ALARM[2] + 0.2), color: '#fff3e2', power: 3.4, dist: 6 } } : sub === 'dist' ? { key: 1, fill: 0.95, wash: 1.1, rim: 1.3 } : undefined}>{sub === 'dist' ? <InRoom room="x1"><SceneX1 d={d} read={readOn(s - 1) && s > 0 ? pct(d) : '—'} shown={DISTS.filter((_, i) => readOn(i))} /></InRoom> : sub === 'alarm' ? <InRoom room="l3"><SceneX3 smoke={smoky} /></InRoom> : null}</Place>}
      lesson={<LessonBlock no="拓展" title="三个小实验" concept="课本之外，随堂检测不考" tasks={TASKS} done={T.done} current={task?.id} theory={<p>{S.say}</p>} />}
      finale={T.finale && <Fin top="三个小实验都做完了" big="核技术离我们不远，用的还是这几课的道理" again="再做一遍" onAgain={() => T.setFinale(false)}>离放射源的距离加倍，受到的照射只剩四分之一。压水堆的三路水各走各的，隔着管壁传热。烟雾报警器靠一小片放射源让空气导电，烟一进来电流就变小。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <p className="text-[12.5px] text-white/55">拓展 · {S.name}</p><p className="mt-1 text-[19px] leading-snug font-bold">{S.title}</p>
          {sub === 'dist' && <><H>相对读数（1 m 处记作 100）</H><div className="grid grid-cols-3 gap-2">{DISTS.map((v, i) => <ParamTile key={v} symbol={`${v} m`} value={readOn(i) ? pct(v) : '—'} unit={readOn(i) ? i ? `1/${v * v}` : '参考' : '没读'} />)}</div>{readOn(2) && <Line className="mt-2">100 ÷ 2² = <b>25</b>；100 ÷ 4² = <b>6.25</b></Line>}</>}
          {sub === 'loop' && <><H>颜色走到了哪里</H><div className="flex flex-col gap-1.5">{LOOPS3.map((l, i) => <div key={l} className="rounded-xl bg-white/8 px-3 py-2 text-[14px] leading-relaxed"><b style={{ color: LOOP_COLOR[l] }}>{LN[l]}</b><br /><span className={fl(i) >= 1 ? 'text-white' : 'text-white/40'}>{fl(i) >= 1 ? ['反应堆 → 蒸汽发生器 → 主泵 → 反应堆', '蒸汽发生器 → 汽轮机 → 凝汽器 → 蒸汽发生器', '海 → 凝汽器 → 海'][i] : '还没染色'}</span></div>)}</div></>}
          {sub === 'alarm' && <><H>电离室里的电流</H><div className="grid grid-cols-2 gap-2"><ParamTile symbol="没有烟" value={s > 1 || (s === 1 && !busy) ? '正常' : '—'} unit="离子在移动" /><ParamTile symbol="有烟" value={alarm ? '变小' : '—'} unit="烟粒吸住离子" /></div><p className="mt-3 text-[13px] text-white/60">红点是正离子，蓝点是带负电的粒子，大小和数量都是示意。</p></>}
          <p className="mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed text-white/85">{S.say}</p>
        </Glass>
      }
      actions={<><LabButton primary={next === 'go'} pulse={next === 'go'} onClick={go} disabled={busy || full}>{full ? '做完了' : S.steps[s]}</LabButton></>}
      extras={<Control label="小实验"><Segmented label="小实验" pulse={next === 'sub'} want={next === 'sub' ? want : null} value={sub} disabled={busy} onChange={pick} options={ORDER.map(v => ({ value: v, label: SUBS[v].name }))} /></Control>}
    />
  )
}
