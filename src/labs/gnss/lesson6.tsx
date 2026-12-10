// 卫星定位 · 第 6 课 把坐标变成经纬度：在切开的地球上依次量出经度角、纬度角和离地心的距离；再到门外把手机往东、往北各挪 10 m，看经纬度各变多少。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene6, { type Spot6 } from './scene6'
import { useRun, ease } from './anim'
import { LESSONS, goLesson } from './lessons'
import { HOME, PHONE, R, arcLength, moved, toGeodetic, toSec } from './physics'
import { deg5, km } from './fmt'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'lon', text: '量经度角：atan2(y, x)', note: 'atan2(4386.6, −2139.5) = 116.00°，在 x 轴的东边，是东经' },
  { id: 'lat', text: '量纬度角：arcsin(z ÷ r)', note: 'arcsin(4095.2 ÷ 6371.05) = 40.00°，z 是正的，是北纬' },
  { id: 'h', text: '量高度：离地心的距离减去地球半径', note: '6371.05 − 6371 = 0.05 km，海拔 50 m' },
  { id: 'east', text: '把手机往东挪 10 m', note: '经度增加 0.42″（0.00012°）' },
  { id: 'north', text: '再往北挪 10 m，比一比为什么不一样', note: '纬度只增加 0.32″（0.00009°）：经度 1° 要乘上 cos φ，比纬度 1° 短' },
]
const G = toGeodetic(PHONE), A = arcLength(HOME.lat), A0 = arcLength(0)

export default function Lesson6() {
  const [step, setStep] = useState(0)
  const [east, setEast] = useState(false)
  const [north, setNorth] = useState(false)
  const walk = useRun()
  const T = useTasks('gewu:gnss:6', TASKS)
  const measure = () => { if (step >= 3) return; const k = step + 1; setStep(k); T.check(id => ['lon', 'lat', 'h'].indexOf(id) < k && ['lon', 'lat', 'h'].includes(id)) }
  const goEast = () => { if (walk.busy || step < 3 || east) return; setFree(null); setEast(true); walk.run(2.6) }
  const goNorth = () => { if (walk.busy || !east || north || !walk.done) return; setFree(null); setNorth(true); walk.run(2.6) }
  useEffect(() => { if (walk.done && east && !north) T.check(id => id === 'east'); if (walk.done && north) T.check(id => id === 'north') }, [walk.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setFree(null); setDragging(false); setStep(0); setEast(false); setNorth(false); walk.reset(); T.reset() }

  // 直接拖手机：在观测墩旁 10 m 见方的范围里拖，经纬度的读数跟着跳。拖到东边 10 m 算“往东挪”，再拖到北边 10 m 算“往北挪”
  const [free, setFree] = useState<[number, number] | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragTo = (de: number, dn: number) => { if (walk.busy || step < 3 || (north && walk.done && !free)) return; setFree([Math.min(10, Math.max(0, de)), Math.min(10, Math.max(0, dn))]) }
  const dragEnd = () => {
    setDragging(false)
    if (!free) return
    const [fe, fn] = free
    // 松手：到了 10 m 就算挪到位，和按钮一样记下来；没到就留在原处，可以接着拖
    const E = fe >= 9.5, N = fn >= 9.5
    if (E && N) { setEast(true); setNorth(true); walk.reset(1); T.check(id => id === 'east' || id === 'north'); setFree(null) }
    else if (E) { setEast(true); walk.reset(1); T.check(id => id === 'east'); setFree(fn < 0.5 ? null : [10, fn]) }
  }
  const k = walk.busy ? ease(walk.p) : 1
  const e = free ? free[0] : east ? (north ? 10 : 10 * k) : 0, n = free ? free[1] : north ? 10 * k : 0
  const pos = moved(e / 1000, n / 1000)
  const spot: Spot6 = step < 3 ? 'globe' : north && walk.done && !free ? 'top' : 'pier'
  const task = T.current
  const { hint, next }: { hint: string; next: 'm' | 'e' | 'n' | null } = (() => {
    if (!task) return { hint: '都做完了。纬度 1° 到处都约 111 km，经度 1° 要乘上 cos φ，到了两极缩成 0。', next: null }
    if (walk.busy) return { hint: '手机在挪…', next: null }
    if (dragging) return { hint: `往东 ${e.toFixed(1)} m，往北 ${n.toFixed(1)} m：看经度和纬度的末位哪个跳得快`, next: null }
    if (step === 0) return { hint: '量经度角：连线在赤道面上的投影和 x 轴的夹角', next: 'm' }
    if (step === 1) return { hint: '量纬度角：连线和赤道面的夹角', next: 'm' }
    if (step === 2) return { hint: '量高度：离地心的距离减去地球半径', next: 'm' }
    if (!east) return { hint: '到门外的观测墩旁：把手机往东挪 10 m', next: 'e' }
    return { hint: '再往北挪 10 m，看纬度变多少', next: 'n' }
  })()
  const dLon = pos.lon - HOME.lon, dLat = pos.lat - HOME.lat
  const screen = { title: '我的位置', rows: [
    { k: '经度', v: `东经 ${deg5(pos.lon)}°`, hi: east || e > 0 },
    { k: '纬度', v: `北纬 ${deg5(pos.lat)}°`, hi: north || n > 0 },
    { k: '海拔', v: `${(G.h * 1000).toFixed(0)} m` },
  ] }
  return (
    <LabShell narration={voiced(NARRATION['6'], VOICE)} title="卫星定位" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="量 · 挪（到了门外，手机可以直接拖）"
      stage={<Scene6 spot={spot} step={step} phone={[e, n]} screen={screen} rings={spot === 'top'} dragging={dragging} onDragStart={() => setDragging(true)} onDrag={dragTo} onDragEnd={dragEnd} readout={`东经 ${deg5(pos.lon)}°  北纬 ${deg5(pos.lat)}°`}
        txt={{ lon: G.lon.toFixed(2), lat: G.lat.toFixed(2), r: G.r.toFixed(2), h: (G.h * 1000).toFixed(0), eq: A0.lonDeg.toFixed(1), l40: A.lonDeg.toFixed(1) }} />}
      lesson={<LessonBlock no="6" title="把坐标变成经纬度" concept="两个角定方向，一个距离定高低" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>空间直角坐标和“两个角加一个距离”互相换算：</p>
          <p className="my-2 text-center font-formula text-[15px] italic">x = r cos φ cos λ，y = r cos φ sin λ，z = r sin φ</p>
          <p>反过来：经度 λ = atan2(y, x)，纬度 φ = arcsin(z ÷ r)，高度 = r − R。</p>
          <p className="mt-2">经度是过这一点的经线平面和本初子午线平面的夹角；纬度是这一点和地心的连线与赤道平面的夹角。</p>
          <p className="mt-2">纬线圈的半径是 R cos φ：纬度越高纬线圈越小，同样的经度差对应的东西距离越短。经纬度写到小数点后第 5 位，大约是 1 m。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这里把地球当作半径 6371 km 的球，海拔从球面算起。真实的大地坐标系用的是椭球。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">坐标变成了经纬度</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">经度和纬度是两个角，高度是到地心的距离减去地球半径</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">在北纬 40°，经度 1° 只有 {A.lonDeg.toFixed(0)} km，比赤道上的 {A0.lonDeg.toFixed(0)} km 短，所以同样挪 10 m，经度的读数变得更多。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">手机的经纬度</div>
            <div className="mt-1 text-[26px] leading-tight font-bold tabular-nums">{step >= 1 ? `东经 ${deg5(pos.lon)}°` : '东经 —'}</div>
            <div className="text-[26px] leading-tight font-bold tabular-nums">{step >= 2 ? `北纬 ${deg5(pos.lat)}°` : '北纬 —'}</div>
            <div className="mt-1 text-[15px] text-white/70">{step >= 3 ? `海拔 ${(G.h * 1000).toFixed(0)} m` : '海拔 —'}</div>
          </div>
          <h2 className="mt-5 text-[12.5px] text-white/55">解出的坐标（km）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(['x', 'y', 'z'] as const).map((s, i) => <ParamTile key={s} symbol={s} value={km(PHONE[i], 1)} unit="km" />)}
          </div>
          <p className="mt-2 text-[13px] text-white/55 tabular-nums">r = √(x² + y² + z²) = {km(G.r, 2)} km，地球半径 {km(R, 0)} km</p>
          <h2 className="mt-4 text-[12.5px] text-white/55">1° 和 1″ 有多长</h2>
          <table className="mt-1 w-full text-[13.5px] tabular-nums">
            <thead><tr className="text-left text-[12px] text-white/50"><th className="py-1 font-normal"></th><th className="font-normal">1°</th><th className="text-right font-normal">1″</th></tr></thead>
            <tbody>
              <tr className="border-t border-white/10"><td className="py-1.5 text-white/70">纬度（到处一样）</td><td>{A.latDeg.toFixed(1)} km</td><td className="text-right">{(A.latSec * 1000).toFixed(1)} m</td></tr>
              <tr className="border-t border-white/10"><td className="py-1.5 text-white/70">经度（北纬 40°）</td><td>{A.lonDeg.toFixed(1)} km</td><td className="text-right">{(A.lonSec * 1000).toFixed(1)} m</td></tr>
            </tbody>
          </table>
          {(east || e > 0 || n > 0) && <div className="hint-in mt-3 grid grid-cols-2 gap-2">
            <ParamTile symbol="Δλ" value={`+${toSec(dLon).toFixed(2)}″`} unit={`往东 ${e.toFixed(e % 1 ? 1 : 0)} m`} />
            <ParamTile symbol="Δφ" value={north || n > 0 ? `+${toSec(dLat).toFixed(2)}″` : '—'} unit={`往北 ${n.toFixed(n % 1 ? 1 : 0)} m`} />
          </div>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'm'} onClick={measure} disabled={step >= 3}>{['量经度', '量纬度', '量高度', '三个都量了'][step]}</LabButton>
        <LabButton pulse={next === 'e'} onClick={goEast} disabled={step < 3 || east || walk.busy}>往东挪 10 m</LabButton>
        <LabButton pulse={next === 'n'} onClick={goNorth} disabled={!east || north || walk.busy}>往北挪 10 m</LabButton>
      </>}
      extras={null}
    />
  )
}
