// 圆周运动 · 拓展课：两个小专题。圆锥摆（拉力和重力的合力提供向心力，转得越快摆线张得越开）、火车转弯（外轨垫高，按规定速度过弯两条轨都不受挤压）。
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Vec, useSim } from './fx'
import { CONE_GEO, ConeRig } from './gear'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CONE, CONE_SET, G, TRAIN, TRAIN_V, coneOmega, coneTension, deg, trainDesign, trainTilt, trainTurn, type ConeKey, type TrainKey } from './physics'
import { ease, useRun } from './run'
import { TrainCar } from './train'
import { Bars, Big, COL, Finale } from './views'
import { VOICE } from './voice'
import { P, Place } from './world'

type Sub = 'cone' | 'train'
const SUBS: Record<Sub, { name: string; title: string }> = {
  cone: { name: '圆锥摆', title: '转得越快，摆线张得越开' },
  train: { name: '火车转弯', title: '外轨垫高，支持力帮着提供向心力' },
}
const kN = (x: number) => (Math.abs(x) / 1000).toFixed(1)
const TV: Record<TrainKey, string> = { low: '15', design: trainDesign().toFixed(1), high: '30' }
const TASKS: Task[] = [
  { id: 'slow', text: `圆锥摆：让它以 ${coneOmega(CONE_SET.slow).toFixed(2)} rad/s 转`, note: `摆线张开 30°：拉力和重力的合力水平指向圆心，提供向心力` },
  { id: 'fast', text: `加快到 ${coneOmega(CONE_SET.fast).toFixed(2)} rad/s`, note: `张开到 60°，拉力从 ${coneTension(CONE_SET.slow).toFixed(2)} N 变成 ${coneTension(CONE_SET.fast).toFixed(2)} N` },
  { id: 'design', text: `火车：以 ${TV.design} m/s 过弯`, note: '重力和支持力的合力正好提供向心力，两条轨都不受轮缘挤压' },
  { id: 'high', text: '火车：以 30 m/s 过弯', note: `合力不够，约差 ${kN(trainTurn(30).gap)} kN：外轨挤压轮缘来补` },
  { id: 'low', text: '火车：以 15 m/s 过弯', note: `合力多了约 ${kN(trainTurn(15).gap)} kN：内轨挤压轮缘` },
]
const RUN = 3.2, FROM = -46, FS = 1 / 230000

export default function LessonX() {
  const [sub, setSub] = useState<Sub>('cone')
  const [ck, setCk] = useState<ConeKey | null>(null)
  const [tk, setTk] = useState<TrainKey | null>(null)
  const T = useTasks('gewu:circular:x', TASKS)
  // 圆锥摆：摆角慢慢张到位；转过的角度按这时的角速度累加
  const theta = useSlide(sub === 'cone' && ck ? CONE_SET[ck] : 0, 0.5)
  const sim = useSim(() => ({ a: 0, steady: 0 }), (s, dt) => { if (sub !== 'cone') return; if (theta > 0.01) s.a += coneOmega(theta) * dt; s.steady = ck && theta === CONE_SET[ck] ? s.steady + dt : 0 })
  const coneOk = sim.steady > 1.6
  useEffect(() => { if (coneOk && ck) T.check(id => id === ck) }, [coneOk])   // eslint-disable-line react-hooks/exhaustive-deps
  // 火车：从远处开到镜头前
  const run = useRun(RUN), spin = useMemo(() => ({ a: 0 }), [])
  useEffect(() => { if (run.done && tk) T.check(id => id === tk) }, [run.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (k: Sub) => { if (run.running) return; setSub(k); setCk(null); setTk(null); run.reset(); sim.steady = 0 }
  const resetAll = () => { setSub('cone'); setCk(null); setTk(null); run.reset(); sim.steady = 0; sim.a = 0; T.reset() }
  const act = (i: number) => { if (sub === 'cone') { if (i < 2) { setCk(i === 0 ? 'slow' : 'fast'); sim.steady = 0 } } else if (!run.running) { setTk((['low', 'design', 'high'] as const)[i]); setTimeout(run.start, 0) } }
  const task = T.current, want: Sub = !task || task.id === 'slow' || task.id === 'fast' ? 'cone' : 'train'
  const wi = !task ? -1 : sub === 'cone' ? (task.id === 'slow' ? 0 : 1) : ['low', 'design', 'high'].indexOf(task.id)
  const { hint, next }: { hint: string; next: 'sub' | number | null } = !task ? { hint: '两个专题都做完了。', next: null }
    : run.running ? { hint: '列车开进弯道…', next: null }
    : sub !== want ? { hint: `接着做：${SUBS[want].name}`, next: 'sub' }
    : sub === 'cone' ? (ck === task.id ? { hint: '小球越转越开，摆线扫出一个圆锥…', next: null } : { hint: task.id === 'slow' ? '按“慢转”' : '按“快转”', next: wi })
    : { hint: `按“${TV[task.id as TrainKey]} m/s”`, next: wi }

  // ---------- 圆锥摆 ----------
  const cone = () => {
    const [x, y, z] = P.cone, py = y + CONE_GEO.pivot, r = CONE.L * Math.sin(theta), by = py - CONE.L * Math.cos(theta)
    const labels: Label[] = [
      { id: 'th', at: [x + 0.03, py - 0.1, z], className: 'scene-tag key -translate-y-1/2', style: { opacity: theta > 0.05 ? 1 : 0 }, children: <><small>摆角 θ</small>{deg(theta).toFixed(0)}°</> },
      { id: 'r', at: [x, by - 0.03, z + r], ax: 0.5, className: 'scene-tag', style: { opacity: theta > 0.05 ? 1 : 0 }, children: <><small>圆的半径</small>{(r * 100).toFixed(0)} cm</> },
      { id: 'n1', at: [x - 0.33, y + 0.95, z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '铁架台' },
      { id: 'n2', at: [x + 0.04, py + 0.07, z], name: true, className: 'scene-name -translate-y-1/2', children: '小电机' },
    ]
    return <Place at="cone" cur={['cone']} labels={labels}><group position={P.cone}><ConeRig theta={theta} angle={sim.a} /></group></Place>
  }
  // ---------- 火车转弯 ----------
  const train = () => {
    const [x, , z] = P.train, tilt = trainTilt(), k = run.t === null ? 0 : ease(Math.min(1, run.t / RUN)), zz = z + FROM * (1 - k)
    spin.a = (zz - z) / 0.46
    const res = tk ? trainTurn(TRAIN_V[tk]) : null, shown = run.done && res !== null
    // 车头正面的受力：重力向下，支持力垂直轨面；弯道的圆心在西边（−x 一侧）
    const hub: [number, number, number] = [x, 2.6, z + 10.4], up: [number, number, number] = [-Math.sin(tilt), Math.cos(tilt), 0], W = TRAIN.m * G
    const railX = (s: number) => x + s * 0.77
    const labels: Label[] = [
      { id: 'res', at: [x + (res?.rail === 'inner' ? -1.2 : 1.2), 1.0, z + 10.4], ax: res?.rail === 'inner' ? 1 : 0, className: 'scene-tag key -translate-y-1/2 transition-opacity', style: { opacity: shown ? 1 : 0 }, children: res?.rail === 'none' ? <><small>两条轨</small>都不受侧向挤压</> : <><small>{res?.rail === 'outer' ? '外轨挤压轮缘' : '内轨挤压轮缘'}</small>约 {kN(res?.gap ?? 0)} kN</> },
      { id: 'n1', at: [x + 2.1, 0.75, z + 13], name: true, className: 'scene-name', children: '外轨（高 0.10 m）' },
      { id: 'n2', at: [x - 2.1, 0.5, z + 13], ax: 1, name: true, className: 'scene-name', children: '内轨 · 弯道圆心在这一侧' },
    ]
    return <Place at="train" cur={['train']} labels={labels}>
      <group position={[x, 0, 0]} rotation-z={tilt}><group position={[0, 0.71, zz]}><TrainCar spin={spin} /></group></group>
      {shown && <>
        <Vec from={hub} dir={[0, -1, 0]} len={W * FS} color={COL.g} thick={1.6} />
        <Vec from={hub} dir={up} len={W / Math.cos(tilt) * FS} color={COL.n} thick={1.6} />
        <Vec from={hub} dir={[-1, 0, 0]} len={Math.max(0.5, res!.give * FS * 5)} color={COL.net} thick={1.4} />
        {res!.rail !== 'none' && <Vec from={[railX(res!.rail === 'outer' ? 1 : -1) + (res!.rail === 'outer' ? 0.9 : -0.9), 0.82, z + 10.6]} dir={[res!.rail === 'outer' ? -1 : 1, 0, 0]} len={0.8} color={COL.f} thick={1.6} />}
      </>}
    </Place>
  }
  const res = tk ? trainTurn(TRAIN_V[tk]) : null, tShown = run.done && res !== null
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={SUBS[sub].name}
      stage={sub === 'cone' ? cone() : train()}
      lesson={<LessonBlock no="拓展" title={SUBS[sub].name} concept={SUBS[sub].title} tasks={TASKS} done={T.done} current={task?.id}
        theory={sub === 'cone' ? <>
          <p>细线一端固定，另一端拴着小球在水平面内做匀速圆周运动，线扫出一个圆锥面，叫圆锥摆。小球只受重力和线的拉力，它们的合力水平指向圆心：</p>
          <p className="mt-2 font-formula italic">mg tanθ = mω² (L sinθ)，ω² = g / (L cosθ)</p>
          <p className="mt-3 text-[13.5px] text-white/65">摆线长 {CONE.L} m，小球 {CONE.m} kg。式子里没有质量：换一只球，同样的角速度下摆角一样。</p>
        </> : <>
          <p>铁路弯道处外轨比内轨高，轨面向弯道内侧倾斜。列车受到的支持力和重力的合力指向圆心一侧，大小是 mg tanθ。按规定速度行驶时，这个合力正好等于需要的向心力，轮缘和钢轨之间没有侧向挤压：</p>
          <p className="mt-2 font-formula italic">v₀ = √(gr tanθ)</p>
          <p className="mt-3">速度比 v₀ 大，合力不够，外轨挤压外侧车轮的轮缘；比 v₀ 小，内轨挤压内侧车轮的轮缘。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这里轨距 {TRAIN.gauge} m，外轨高出 {TRAIN.h.toFixed(2)} m，弯道半径 {TRAIN.r} m，一节车厢 50 t；挤压力是按水平方向估算的。弯道很缓，画面里看着接近直线。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两个专题都做完了" title="圆锥摆、火车转弯、倾斜弯道：都是重力和另一个力的合力提供向心力" more={`圆锥摆 ω² = g / (L cosθ)；火车规定速度 v₀ = √(gr tanθ) = ${TV.design} m/s。`} onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          {sub === 'cone' ? <>
            <Big formula="摆角 θ" value={theta > 0.01 ? deg(theta).toFixed(0) : '—'} unit="°" />
            <div className="mt-5 grid grid-cols-2 gap-2">
              <ParamTile symbol="ω" value={theta > 0.01 ? coneOmega(theta).toFixed(2) : '—'} unit="rad/s · 角速度" />
              <ParamTile symbol="T" value={theta > 0.01 ? (2 * Math.PI / coneOmega(theta)).toFixed(2) : '—'} unit="s · 周期" />
              <ParamTile symbol="F" value={theta > 0.01 ? coneTension(theta).toFixed(2) : '—'} unit="N · 线的拉力" />
              <ParamTile symbol="mg" value={(CONE.m * G).toFixed(2)} unit="N · 重力" />
            </div>
          </> : <>
            <Big formula="规定速度 v₀ = √(gr tanθ)" value={TV.design} unit="m/s" />
            <div className="mt-4"><Bars unit="kN" max={60} items={[{ name: '需要的向心力 m v² / r', value: res ? res.need / 1000 : null, color: COL.f }, { name: '重力和支持力的合力 mg tanθ', value: trainTurn(15).give / 1000, color: COL.net }]} /></div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <ParamTile symbol="v" value={tk ? TV[tk] : '—'} unit="m/s" />
              <ParamTile symbol="θ" value={deg(trainTilt()).toFixed(1)} unit="° · 轨面倾角" />
            </div>
            {tShown && <p className="hint-in mt-3 rounded-xl bg-white/8 px-3 py-2.5 text-[13.5px] leading-relaxed text-white/85">{res!.rail === 'none' ? '两个数相等：轮缘不挤钢轨。' : res!.rail === 'outer' ? `还差约 ${kN(res!.gap)} kN，由外轨向内挤压轮缘补上。` : `多出约 ${kN(res!.gap)} kN，由内轨向外挤压轮缘抵掉。`}</p>}
          </>}
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 0} onClick={() => act(0)} disabled={run.running}>{sub === 'cone' ? '慢转' : '15 m/s'}</LabButton>
        <LabButton pulse={next === 1} onClick={() => act(1)} disabled={run.running}>{sub === 'cone' ? '快转' : `${TV.design} m/s`}</LabButton>
        {sub === 'train' && <LabButton pulse={next === 2} onClick={() => act(2)} disabled={run.running}>30 m/s</LabButton>}
      </>}
      extras={<Control label="专题"><Segmented label="专题" pulse={next === 'sub'} want={next === 'sub' ? want : null} value={sub} onChange={k => pick(k)} options={(Object.keys(SUBS) as Sub[]).map(k => ({ value: k, label: SUBS[k].name }))} /></Control>}
    />
  )
}
