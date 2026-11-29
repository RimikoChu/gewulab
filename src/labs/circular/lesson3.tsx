// 圆周运动 · 第 3 课 探究向心力的大小：用向心力演示器做控制变量实验。换四种装法，摇手柄，读两边标尺露出的格数。
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { DEMO_GEO, ForceDemo, Glove } from './gear'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { DEMO, demoGrids, type DemoKey } from './physics'
import { ease, useRun } from './run'
import { Big, Finale, Records } from './views'
import { VOICE } from './voice'
import { P, Place } from './world'

const KEYS = Object.keys(DEMO) as DemoKey[]
const TASKS: Task[] = [
  { id: 'mass', text: '比质量：左钢球 2m，右铝球 m', note: '半径、角速度相同：质量 2 倍，向心力 2 倍' },
  { id: 'radius', text: '比半径：左边的钢球放到 2r 处', note: '质量、角速度相同：半径 2 倍，向心力 2 倍' },
  { id: 'omega2', text: '比角速度：皮带换到第二层，左边快一倍', note: '质量、半径相同：角速度 2 倍，向心力 4 倍' },
  { id: 'omega3', text: '皮带换到第三层，左边快到 3 倍', note: '角速度 3 倍，向心力 9 倍：和角速度的平方成正比' },
]
// 握手柄的手：把手沿 z 轴，小臂朝右下方伸出画面
const HAND = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.5, 0.866, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.866, -0.5, 0)))
const W0 = 4.2, RAMP = 1.2, HOLD = 40
const ratio = (k: DemoKey) => { const s = DEMO[k]; return { m: `${s.left.m === s.right.m ? '相同' : '2 : 1'}`, r: s.left.r === s.right.r ? '相同' : '2 : 1', w: s.left.w === 1 ? '相同' : `${s.left.w} : 1` } }

export default function Lesson3() {
  const [key, setKey] = useState<DemoKey>('mass')
  const [rows, setRows] = useState<DemoKey[]>([])
  const T = useTasks('gewu:circular:3', TASKS)
  const run = useRun(HOLD)
  useEffect(() => { run.reset() }, [key])   // eslint-disable-line react-hooks/exhaustive-deps
  const t = run.t ?? 0, k = ease(Math.min(1, t / RAMP)), g = demoGrids(key), s = DEMO[key]
  // 手柄带着右边转，左边按皮带的档位快 1、2、3 倍；转过的角度是角速度对时间的累加
  const aR = W0 * (t < RAMP ? RAMP * (Math.pow(t / RAMP, 3) - Math.pow(t / RAMP, 4) / 2) : RAMP / 2 + (t - RAMP)), measured = t >= RAMP + 1.2
  const dup = rows.includes(key)
  const record = () => { if (!measured || dup) return; const n = [...rows, key]; setRows(n); run.reset(); T.check(id => n.includes(id as DemoKey)) }
  const resetAll = () => { setKey('mass'); setRows([]); run.reset(); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'key' | 'crank' | 'rec' | null } = !task ? { hint: '向心力和质量、半径成正比，和角速度的平方成正比。', next: null }
    : key !== task.id || dup ? { hint: `把探究的量换成“${DEMO[task.id as DemoKey].name}”`, next: 'key' }
    : !run.running ? { hint: `比${s.name}：按“摇动手柄”`, next: 'crank' }
    : !measured ? { hint: '两边转起来了，看标尺露出几格…', next: null }
    : { hint: `比${s.name}：左 ${g.left} 格、右 ${g.right} 格。按“记录”`, next: 'rec' }
  const [dx, dy, dz] = P.demo, G0 = DEMO_GEO, show = run.t !== null
  const labels: Label[] = [
    { id: 'l', at: [dx - G0.dx - 0.02, dy + G0.top + 0.03, dz], ax: 1, className: 'scene-tag key -translate-y-full', style: { opacity: show ? 1 : 0 }, children: <><small>左边</small>{(g.left * k).toFixed(k < 1 ? 1 : 0)} 格</> },
    { id: 'r', at: [dx + G0.dx + 0.02, dy + G0.top + 0.03, dz], className: 'scene-tag -translate-y-full', style: { opacity: show ? 1 : 0 }, children: <><small>右边</small>{(g.right * k).toFixed(k < 1 ? 1 : 0)} 格</> },
    { id: 'n1', at: [dx - G0.dx - 0.1, dy + G0.armY + 0.03, dz], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '长槽' },
    { id: 'n2', at: [dx + G0.dx + 0.12, dy + G0.armY, dz], name: true, className: 'scene-name -translate-y-1/2', children: '短槽' },
    { id: 'n3', at: [dx, dy + 0.1, dz + 0.02], ax: 0.5, name: true, className: 'scene-name', children: '塔轮和皮带' },
    { id: 'n4', at: [dx + G0.dx + 0.03, dy + G0.top - 0.05, dz], name: true, className: 'scene-name -translate-y-1/2', children: '测力套筒和标尺' },
  ]
  const tier = key === 'omega2' ? 1 : key === 'omega3' ? 2 : 0, R = ratio(key)
  return (
    <LabShell title="圆周运动" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="向心力演示器"
      stage={<Place at="demo" cur={['demo']} labels={labels}>
        <group position={P.demo}><ForceDemo tier={tier} aL={0.5 + aR * s.left.w} aR={0.4 + aR} crank={aR * 1.5} gL={g.left * k} gR={g.right * k} leftFar={s.left.r === 2} rightSteel={s.right.m === 2} hand={<group quaternion={HAND}><Glove /></group>} /></group>
      </Place>}
      lesson={<LessonBlock no="3" title="探究向心力的大小" concept="向心力和 m、r 成正比，和 ω² 成正比" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>做匀速圆周运动的物体受到的合力指向圆心，这个合力叫<b className="text-white">向心力</b>。它是按效果命名的，可以由重力、弹力、摩擦力中的某一个或几个的合力提供。</p>
          <p className="mt-3">向心力演示器里，小球做圆周运动的向心力由挡板的弹力提供。小球反过来压挡板，通过杠杆把测力套筒压下去，标尺露出的格数和力成正比。每次只改一个量，另两个保持不变，这是控制变量法。</p>
          <p className="mt-3 font-formula italic">F = mω²r = m v² / r</p>
          <p className="mt-3 text-[13.5px] text-white/65">这台演示器配的钢球质量是铝球的 2 倍。每种装法都把右边的力记作 1 格，只比两边的比值。</p>
        </>} />}
      finale={T.finale && <Finale kicker="四组都记下了" title="F = mω²r：向心力和质量、半径成正比，和角速度的平方成正比" more="四组的格数之比依次是 2 : 1、2 : 1、4 : 1、9 : 1。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="左右标尺的格数之比" value={measured ? `${g.left} : ${g.right}` : '—'} unit="" />
          <h2 className="mt-5 text-[12.5px] text-white/55">这一次的装法（左 : 右）</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <ParamTile symbol="m" value={R.m} unit="质量" />
            <ParamTile symbol="r" value={R.r} unit="半径" />
            <ParamTile symbol="ω" value={R.w} unit="角速度" />
          </div>
          <Records title="记录" head={['只改', '左 : 右', '格数之比']} rows={rows.map(q => [DEMO[q].name.replace(/ \d 倍/, ''), q === 'mass' ? '2m : m' : q === 'radius' ? '2r : r' : `${DEMO[q].left.w}ω : ω`, `${demoGrids(q).left} : 1`])} />
        </Glass>
      }
      actions={<>
        <LabButton pulse={next === 'crank'} onClick={run.start} disabled={run.running}>摇动手柄</LabButton>
        <LabButton primary pulse={next === 'rec'} onClick={record} disabled={!measured || dup}>记录</LabButton>
      </>}
      extras={<Control label="探究什么"><Segmented label="探究什么" pulse={next === 'key'} want={next === 'key' ? task!.id as DemoKey : null} value={key} onChange={q => setKey(q)} options={KEYS.map(q => ({ value: q, label: DEMO[q].name }))} /></Control>}
    />
  )
}
