// 卫星定位 · 第 7 课 为什么有时不准：在广场、窄街、深谷各定位 50 次，比较散开的范围；打开电离层延迟；看被楼反射的信号。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene7 from './scene7'
import { useRun } from './anim'
import { LESSONS, goLesson } from './lessons'
import { BAND, ION_SHIFT, PLACES, errorDiamond, type PlaceKey } from './physics'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'plaza', text: '广场：定位 50 次，记下散开多大', note: '约 14 m × 14 m：满天都是卫星，两条定位线垂直相交' },
  { id: 'street', text: '窄街：定位 50 次，记下来', note: '约 39 m × 10 m，长的方向横在街上。每条带子还是 10 m 宽，只是交得太斜' },
  { id: 'canyon', text: '深谷：定位 50 次，记下来', note: '约 115 m × 10 m：卫星挤在头顶一条缝里' },
  { id: 'ion', text: '回到广场，打开电离层延迟再定位', note: '每个距离都偏长几米，整团点一起偏开' },
  { id: 'reflect', text: '在窄街里看被楼反射的那条信号', note: '它先打到玻璃幕墙再折到手机，比直接来的多走了路' },
]
const KEYS = Object.keys(PLACES) as PlaceKey[]

export default function Lesson7() {
  const [place, setPlace] = useState<PlaceKey>('plaza')
  const [ion, setIon] = useState(false)
  const [reflect, setReflect] = useState(false)
  const [shot, setShot] = useState<{ place: PlaceKey; ion: boolean } | null>(null)
  const [rows, setRows] = useState<PlaceKey[]>([])
  const fire = useRun()
  const T = useTasks('gewu:gnss:7', TASKS)
  // 直接拖一条定位线：交角跟着变，菱形和 50 个点跟着拉长或收拢。只是试一试，不计入记录；换地点或重新定位就回到这个地点本来的交角
  const [free, setFree] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const fixed = !!shot && shot.place === place && shot.ion === ion && fire.done
  const n = shot && shot.place === place && shot.ion === ion ? Math.round(fire.p * 50) : 0
  const locate = () => { if (fire.busy) return; setFree(null); setShot({ place, ion }); fire.run(2.6) }
  useEffect(() => { if (fire.done && shot?.ion && shot.place === 'plaza') T.check(id => id === 'ion') }, [fire.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const record = () => { if (!fixed || free !== null || ion || rows.includes(place)) return; const r = [...rows, place]; setRows(r); T.check(id => r.includes(id as PlaceKey)) }
  const pick = (k: PlaceKey) => { setFree(null); setPlace(k); setReflect(false); fire.reset() }
  const second = () => { if (place === 'street') { setReflect(true); T.check(id => id === 'reflect') } else { setIon(v => !v); fire.reset() } }
  const resetAll = () => { setFree(null); setDragging(false); setPlace('plaza'); setIon(false); setReflect(false); setShot(null); setRows([]); fire.reset(); T.reset() }

  const task = T.current
  const want: PlaceKey | null = !task ? null : task.id === 'ion' ? 'plaza' : task.id === 'reflect' ? 'street' : task.id as PlaceKey
  const { hint, next }: { hint: string; next: 'place' | 'fire' | 'second' | 'record' | null } = (() => {
    if (dragging) return { hint: `交角 ${Math.round(free ?? 0)}°：交得越斜，菱形拉得越长`, next: null }
    if (!task) return { hint: '都做完了。拖一拖地上的定位线，看交角怎样把误差放大。', next: null }
    if (fire.busy) return { hint: '正在定位…', next: null }
    if (want && place !== want) return { hint: `到${PLACES[want].name}去`, next: 'place' }
    if (task.id === 'reflect') return { hint: '看反射的信号：东边那颗卫星被楼挡住了', next: 'second' }
    if (task.id === 'ion' && !ion) return { hint: '打开电离层延迟', next: 'second' }
    if (!fixed) return { hint: task.id === 'ion' ? '打开了电离层延迟，再定位 50 次' : '定位 50 次，看点散开多大', next: 'fire' }
    return { hint: '读出散开的范围，记下来', next: 'record' }
  })()

  const ang = free ?? PLACES[place].angle, d = errorDiamond(BAND, ang)
  const screen = { title: '定位', big: fixed ? `±${(d.long / 2).toFixed(0)} m` : '…', bigNote: '位置周围那个浅色圆圈的大小', rows: [{ k: '看得见的卫星', v: `${PLACES[place].sats} 颗` }] }
  return (
    <LabShell narration={voiced(NARRATION['7'], VOICE)} title="卫星定位" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="定位（地上的定位线可以拖）"
      stage={<Scene7 place={place} n={free !== null ? 50 : n} ion={ion} reflect={reflect} screen={screen} angle={ang} canDrag={!fire.busy} dragging={dragging} onDragStart={() => setDragging(true)} onAngle={setFree} onDragEnd={() => setDragging(false)} />}
      lesson={<LessonBlock no="7" title="为什么有时不准" concept="卫星散得开才准，挤在一起就差得远" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>每个距离都有一点误差，定位线就成了一条有宽度的带子。两条带子相交，重叠的地方是一个菱形：交角 θ 时，长对角线 w ÷ sin(θ/2)，短对角线 w ÷ cos(θ/2)。垂直相交时最小，交得越斜拉得越长。</p>
          <p className="mt-2">高楼和山谷遮住了低处的卫星，剩下的都挤在头顶一小片天上，定位线交得很斜。</p>
          <p className="mt-2">信号要穿过高层大气里的电离层，在那里传播得比真空中慢一点，量出的距离偏长。导航用的微波能穿过电离层，只是被稍稍延迟；这和电离层反射短波不是一回事。被楼反射后才到手机的信号多走了路。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这里把定位简化成地面上两条定位线相交，是示意；10 m 的带宽、楼高、街宽、卫星数都是示意值。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三处都比过了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">每个距离量得一样准，定位线交得越斜，位置的误差被放得越大</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">卫星在天上散得越开，定位越准；所以能同时用几个系统的卫星、看见的卫星越多越好。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{free !== null ? `交角 ${Math.round(ang)}° 时散开的范围` : `${PLACES[place].name}：50 个点散开的范围`}</div>
            <div className="mt-1 text-[38px] leading-none font-bold tracking-tight tabular-nums">{fixed || free !== null ? `${d.long.toFixed(1)} × ${d.short.toFixed(1)}` : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m</span></div>
            {fixed && ion && <p className="mt-1.5 text-[13.5px] text-[#c9b6ff]">整团点偏开约 {ION_SHIFT} m（示意）</p>}
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">关键参数</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="w" value={String(BAND)} unit="m · 每条带宽" />
            <ParamTile symbol="θ" value={`${Math.round(ang)}°`} unit="定位线交角" />
            <ParamTile symbol="n" value={String(PLACES[place].sats)} unit="看得见的卫星" />
          </div>
          <p className="mt-2 font-formula text-[14px] italic text-white/70">长 = w ÷ sin(θ/2)，短 = w ÷ cos(θ/2)</p>
          <div className="mt-4 flex items-baseline justify-between"><h2 className="text-[12.5px] text-white/55">数据表</h2></div>
          {rows.length === 0
            ? <p className="mt-2 rounded-xl bg-white/6 px-3 py-3 text-[13.5px] text-white/55">定位 50 次，按“记录”。</p>
            : <table className="mt-1 w-full text-[13.5px] tabular-nums">
                <thead><tr className="text-left text-[12px] text-white/50"><th className="py-1 font-normal">地点</th><th className="font-normal">卫星</th><th className="font-normal">交角</th><th className="text-right font-normal">散开 / m</th></tr></thead>
                <tbody>{rows.map(k => { const x = errorDiamond(BAND, PLACES[k].angle); return <tr key={k} className="row-in border-t border-white/12"><td className="py-1.5 text-white/80">{PLACES[k].name}</td><td>{PLACES[k].sats}</td><td>{PLACES[k].angle}°</td><td className="text-right font-semibold text-[#7fe3d4]">{x.long.toFixed(1)} × {x.short.toFixed(1)}</td></tr> })}</tbody>
              </table>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'fire'} onClick={locate} disabled={fire.busy}>定位 50 次</LabButton>
        <LabButton pulse={next === 'second'} onClick={second} disabled={fire.busy || (place === 'street' && reflect)}>{place === 'street' ? '看反射的信号' : ion ? '关上电离层延迟' : '打开电离层延迟'}</LabButton>
        <LabButton pulse={next === 'record'} onClick={record} disabled={!fixed || free !== null || ion || rows.includes(place)}>记录</LabButton>
      </>}
      extras={
        <Control label="地点">
          <Segmented label="地点" pulse={next === 'place'} want={want} value={place} onChange={k => pick(k as PlaceKey)} disabled={fire.busy} options={KEYS.map(k => ({ value: k, label: PLACES[k].name }))} />
        </Control>
      }
    />
  )
}
