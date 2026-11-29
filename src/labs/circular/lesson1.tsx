// 圆周运动 · 第 1 课 圆周运动的快慢：平衡机上的车轮（同一个轮上角速度相等，线速度和半径成正比）、卡丁车后桥的链传动（链条连着的两只轮线速度相等）。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { follow, useSim } from './fx'
import { AXLE_Y, BAL, Balancer, KartAxle } from './gear'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { KART, WHEEL, chain, omegaOf, periodOf, rimSpeed, sig3 } from './physics'
import { Big, Finale, Records } from './views'
import { VOICE } from './voice'
import { P, Place } from './world'

type Sub = 'wheel' | 'kart'
const SUBS: Record<Sub, string> = { wheel: '车轮', kart: '卡丁车后桥' }
const C = chain()
const TASKS: Task[] = [
  { id: 'n2', text: '让车轮以 2 r/s 转，比 A、B 两点', note: `A、B 角速度相同；A 离轴远一倍，线速度 ${sig3(rimSpeed(2, WHEEL.rA))} m/s，是 B 的 2 倍` },
  { id: 'n4', text: '把转速加到 4 r/s', note: '转速加倍：周期减半，角速度、线速度都加倍' },
  { id: 'kart', text: '换到卡丁车后桥，开动电机', note: `链条上各处一样快（${sig3(C.v)} m/s）：小链轮半径是大链轮的 1/3，角速度是它的 3 倍` },
]

export default function Lesson1() {
  const [sub, setSub] = useState<Sub>('wheel')
  const [n, setN] = useState(0)                       // 设定的转速（r/s）；后桥：0 停、1 开
  const [rows, setRows] = useState<number[]>([])
  const T = useTasks('gewu:circular:1', TASKS)
  // 车轮和链条：转速慢慢升到设定值；steady 是转稳以后过了多久
  const sim = useSim(() => ({ w: 0, a: 0, travel: 0, steady: 0 }), (s, dt) => {
    const to = sub === 'wheel' ? omegaOf(n) : n ? C.w1 : 0
    s.w = follow(s.w, to, dt, 0.5); if (Math.abs(s.w - to) < 0.02 * Math.max(1, to)) s.w = to
    s.steady = to > 0 && s.w === to ? s.steady + dt : 0
    if (sub === 'wheel') s.a += s.w * dt; else s.travel += s.w * KART.r1 * dt * 0.35      // 链条放慢到约三分之一，看得清
  })
  const ok = sim.steady > 1.4
  useEffect(() => { if (!ok) return; if (sub === 'wheel') { setRows(r => r.includes(n) ? r : [...r, n]); T.check(id => id === `n${n}`) } else T.check(id => id === 'kart') }, [ok])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: Sub) => { setSub(k); setN(0); sim.w = 0; sim.steady = 0 }
  const resetAll = () => { pick('wheel'); setRows([]); sim.a = 0; sim.travel = 0; T.reset() }
  const task = T.current, wantSub: Sub = task?.id === 'kart' ? 'kart' : 'wheel', wantN = task?.id === 'n4' ? 4 : task?.id === 'n2' ? 2 : 1
  const { hint, next }: { hint: string; next: 'sub' | 'a' | 'b' | null } = !task ? { hint: '同一个轮上角速度相等；链条连着的两只轮，边缘的线速度相等。', next: null }
    : sub !== wantSub ? { hint: `把器材换成“${SUBS[wantSub]}”`, next: 'sub' }
    : n !== wantN ? { hint: sub === 'kart' ? '按“开动电机”' : `按“${wantN} r/s”`, next: sub === 'wheel' && wantN === 4 ? 'b' : 'a' }
    : { hint: sub === 'kart' ? '链条带着大链轮转起来了，看两只链轮上的红点…' : '车轮转起来了，看 A、B 两个标记…', next: null }

  const [wx, , wz] = P.wheel, [kx, ky, kz] = P.kart, on = n > 0
  const labels: Label[] = sub === 'wheel' ? [
    { id: 'a', at: [wx + 0.37, BAL.axle + 0.2, wz + 0.2], className: 'scene-tag key -translate-y-1/2', style: { opacity: on ? 1 : 0 }, children: <><small>A · 离轴 0.30 m</small>{sig3(rimSpeed(n, WHEEL.rA))} m/s</> },
    { id: 'b', at: [wx + 0.37, BAL.axle - 0.12, wz + 0.2], className: 'scene-tag -translate-y-1/2', style: { opacity: on ? 1 : 0 }, children: <><small>B · 离轴 0.15 m</small>{sig3(rimSpeed(n, WHEEL.rB))} m/s</> },
    { id: 'n1', at: [wx - 0.1, 1.8, wz - 0.7], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '轮胎平衡机' },
    { id: 'n2', at: [wx - 0.34, BAL.axle + 0.3, wz + 0.2], ax: 1, name: true, className: 'scene-name', children: '黄点 A、红点 B' },
  ] : [
    { id: 'c1', at: [kx + 0.2 - 0.42, ky + AXLE_Y + 0.1, kz + 0.5], ax: 1, className: 'scene-tag -translate-y-full', style: { opacity: on ? 1 : 0 }, children: <><small>小链轮 r = 0.04 m</small>{sig3(C.w1)} rad/s</> },
    { id: 'c2', at: [kx + 0.2 + 0.1, ky + AXLE_Y + 0.17, kz + 0.5], className: 'scene-tag key -translate-y-full', style: { opacity: on ? 1 : 0 }, children: <><small>大链轮 r = 0.12 m</small>{sig3(C.w2)} rad/s</> },
    { id: 'c3', at: [kx + 0.2 - 0.2, ky + AXLE_Y - 0.14, kz + 0.5], ax: 0.5, className: 'scene-tag', style: { opacity: on ? 1 : 0 }, children: <><small>链条</small>{sig3(C.v)} m/s</> },
    { id: 'n1', at: [kx + 0.2, ky + AXLE_Y + 0.2, kz - 0.5], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '后轴和后轮' },
    { id: 'n2', at: [kx + 0.2 - 0.42, ky + 0.2, kz + 0.42], ax: 1, name: true, className: 'scene-name', children: '电机' },
  ]
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={sub === 'wheel' ? '平衡机的转速' : '电机'}
      stage={<Place at={sub} cur={[sub]} labels={labels}>
        {sub === 'wheel' ? <group position={P.wheel}><Balancer angle={sim.a} spinning={sim.w > 2} arc={Math.min(1.5, sim.w * 0.05)} screen={(sim.w / (2 * Math.PI)).toFixed(1)} /></group>
          : <group position={[kx + 0.2, ky, kz + 0.3]}><KartAxle travel={sim.travel} /></group>}
      </Place>}
      lesson={<LessonBlock no="1" title="圆周运动的快慢" concept="同一个轮上，离轴越远跑得越快" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>描述圆周运动的快慢有四个量。<b className="text-white">线速度</b> v：通过的弧长和所用时间之比，方向沿切线。<b className="text-white">角速度</b> ω：半径转过的角度和所用时间之比，单位 rad/s。<b className="text-white">周期</b> T：转一圈的时间。<b className="text-white">转速</b> n：单位时间转的圈数。</p>
          <p className="mt-3 font-formula italic">ω = 2πn = 2π / T，v = ωr</p>
          <p className="mt-3 text-[13.5px] text-white/65">同一个轮上的各点一起转，角速度相等；用链条、皮带连着的两只轮，只要不打滑，边缘的线速度相等。画面里链条的运动放慢了，读数没有放慢。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三项都做完了" title="同轴的点角速度相等，v = ωr；链条连着的轮线速度相等，ω 和 r 成反比" more={`车轮 2 r/s 时 ω = ${sig3(omegaOf(2))} rad/s，A、B 的线速度是 ${sig3(rimSpeed(2, WHEEL.rA))} 和 ${sig3(rimSpeed(2, WHEEL.rB))} m/s。后桥上链速 ${sig3(C.v)} m/s，两只链轮是 ${sig3(C.w1)} 和 ${sig3(C.w2)} rad/s。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          {sub === 'wheel' ? <>
            <Big formula="ω = 2πn" value={on ? sig3(omegaOf(n)) : '—'} unit="rad/s" />
            <div className="mt-5 grid grid-cols-2 gap-2">
              <ParamTile symbol="n" value={on ? String(n) : '—'} unit="r/s · 转速" />
              <ParamTile symbol="T" value={on ? periodOf(n).toFixed(2) : '—'} unit="s · 周期" />
              <ParamTile symbol={<>v<sub>A</sub></>} value={on ? sig3(rimSpeed(n, WHEEL.rA)) : '—'} unit="m/s · r = 0.30 m" />
              <ParamTile symbol={<>v<sub>B</sub></>} value={on ? sig3(rimSpeed(n, WHEEL.rB)) : '—'} unit="m/s · r = 0.15 m" />
            </div>
            <Records title="记录" head={['n (r/s)', 'ω (rad/s)', 'A (m/s)', 'B (m/s)']} rows={rows.map(k => [String(k), sig3(omegaOf(k)), sig3(rimSpeed(k, WHEEL.rA)), sig3(rimSpeed(k, WHEEL.rB))])} />
          </> : <>
            <Big formula="链条的速度 v = ω₁r₁ = ω₂r₂" value={on ? sig3(C.v) : '—'} unit="m/s" />
            <div className="mt-5 grid grid-cols-2 gap-2">
              <ParamTile symbol={<>ω<sub>1</sub></>} value={on ? sig3(C.w1) : '—'} unit="rad/s · 小链轮" />
              <ParamTile symbol={<>ω<sub>2</sub></>} value={on ? sig3(C.w2) : '—'} unit="rad/s · 大链轮" />
              <ParamTile symbol={<>n<sub>1</sub></>} value={String(KART.n1)} unit="r/s · 电机" />
              <ParamTile symbol={<>v<sub>轮</sub></>} value={on ? sig3(C.vWheel) : '—'} unit="m/s · 后轮边缘" />
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-white/55">后轮和大链轮装在同一根轴上，角速度相同；后轮半径 0.14 m，边缘比链条快。</p>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={sub === 'kart'} pulse={next === 'a'} onClick={() => setN(sub === 'kart' ? (n ? 0 : 1) : 2)}>{sub === 'kart' ? (n ? '停下电机' : '开动电机') : '2 r/s'}</LabButton>
        {sub === 'wheel' && <LabButton pulse={next === 'b'} onClick={() => setN(4)}>4 r/s</LabButton>}
      </>}
      extras={<Control label="器材"><Segmented label="器材" pulse={next === 'sub'} want={next === 'sub' ? wantSub : null} value={sub} onChange={k => pick(k)} options={(Object.keys(SUBS) as Sub[]).map(k => ({ value: k, label: SUBS[k] }))} /></Control>}
    />
  )
}
