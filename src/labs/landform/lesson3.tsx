// 地表形态的塑造 · 第 3 课 褶皱：把平铺的五层岩层挤弯，剥平以后沿线打五口钻，从岩层的新老认出背斜和向斜。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { ForceArrow, useSlide, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FOLD_A, FOLD_L, HOLES, LAYER, PLANE, foldType, layerAt, shorten } from './physics'
import { At, LAYER_COL, Rig, Truck, groundY } from './props'
import Spot from './stage'
import { foldX, foldY } from './stations'
import { useStation } from './world'
import { VOICE } from './voice'
import * as THREE from 'three'

const pct = Math.round(shorten(FOLD_A, FOLD_L) * 100), FOUND = HOLES.map(k => layerAt(k * 1000, PLANE))
/** 开头岩层已经微微弯了：拱起这个比例；坑底的高度（隧道口开在坑底） */
const B0 = 0.25, PIT = -11
const type = foldType([-1, -0.5, 0, 0.5, 1].map(d => layerAt(d * 1000, PLANE)))
const TASKS: Task[] = [
  { id: 'bend', text: '挤压岩层，看它被挤短了多少', note: `弯成一拱一凹，挤短约 ${pct}%` },
  { id: 'plane', text: `让外力把地面剥平到 ${PLANE} m`, note: '山不见了，地面上露出一条条色带' },
  { id: 'drill', text: '从 0 到 2 km 打五口钻，读出露的是第几层', note: `依次是第 ${FOUND.join('、')} 层` },
  { id: 'type', text: '判断 0 km 处是背斜还是向斜', note: '中间老、两边新：背斜' },
  { id: 'tunnel', text: '继续侵蚀，再选一处打隧道', note: '选背斜：岩层拱起，水往两边渗走' },
]

export default function Lesson3() {
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0)          // 0 平铺 1 弯曲 2 剥平 3 地形倒置
  const [holes, setHoles] = useState(0)
  const [site, setSite] = useState<'anti' | 'syn' | null>(null)
  const [say, setSay] = useState<string | null>(null)
  const b1 = useSlide(stage >= 1 ? 1 : 0, 0.42), b = B0 + (1 - B0) * b1, p = useSlide(stage >= 2 ? 1 : 0, 0.42), i = useSlide(stage >= 3 ? 1 : 0, 0.36), dep = useSlide(holes, 0.62)
  const moving = (stage >= 1 && b < 1) || (stage >= 2 && p < 1) || (stage >= 3 && i < 1), drilling = Math.abs(dep - holes) > 1e-3
  const T = useTasks('gewu:landform:3', TASKS)
  useEffect(() => { T.check(id => (id === 'bend' && b === 1) || (id === 'plane' && p === 1) || (id === 'drill' && holes === 5 && dep === 5)) }, [b === 1, p === 1, dep === 5])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!say) return; const t = setTimeout(() => setSay(null), 4200); return () => clearTimeout(t) }, [say])
  const erodeIt = () => { setSay(null); setStage(s => s === 1 ? 2 : 3) }
  const answer = (k: 'anticline' | 'syncline') => { if (k === type) { setSay(null); T.check(id => id === 'type') } else setSay('看岩层的新老：中间是第 1 层，往两边越来越新') }
  const dig = (k: 'anti' | 'syn') => { if (i < 1 || !T.done.type) return; setSite(k); if (k === 'anti') { setSay(null); T.check(id => id === 'tunnel') } else setSay('向斜像一只碗，地下水往槽里汇集，隧道容易渗水。换背斜试试') }
  const resetAll = () => { setStage(0); setHoles(0); setSite(null); setSay(null); T.reset() }
  const task = T.current
  const { hint, next }: { hint: string; next: 'bend' | 'erode' | 'drill' | 'type' | 'tunnel' | null } = (() => {
    if (!task) return { hint: '都做完了。看岩层的新老：中间老是背斜，中间新是向斜。', next: null }
    if (stage === 1 && b < 1) return { hint: '岩层正在被两边挤弯…', next: null }
    if (stage === 2 && p < 1) return { hint: '流水和风把高处一点点剥平…', next: null }
    if (stage === 3 && i < 1) return { hint: '背斜的顶裂开了，先被冲成沟，再冲成谷…', next: null }
    if (drilling) return { hint: '正在往下钻…', next: null }
    if (say) return { hint: say, next: task.id === 'type' ? 'type' : task.id === 'tunnel' ? 'tunnel' : null }
    if (task.id === 'bend') return { hint: '岩层刚刚有一点弯。继续从两边挤压它', next: 'bend' }
    if (task.id === 'plane') return { hint: `挤短了约 ${pct}%。再让外力把地面剥平`, next: 'erode' }
    if (task.id === 'drill') return { hint: holes === 0 ? '地面平了，山看不见了。在 0 km 处打第一口钻' : holes === 4 ? '最后一口，在 2 km 处' : '往右半千米，再打一口钻', next: 'drill' }
    if (task.id === 'type') return { hint: '五口钻读到第 1、2、3、4、5 层。0 km 处是哪一种褶皱？', next: 'type' }
    return stage < 3 ? { hint: '继续侵蚀，看地形会变成什么样', next: 'erode' } : { hint: '要打一条隧道：选背斜还是向斜？', next: 'tunnel' }
  })()

  const w: [number, number, number, number] = [1 - b, b * (1 - p), p * (1 - i), i]
  const data = useStation('fold'), gy = (x: number, z: number) => data ? groundY(data, x, z, w) : 0, drill = () => { if (stage === 2 && p === 1 && !drilling) { setSay(null); setHoles(h => Math.min(5, h + 1)) } }
  const flatView = (stage === 2 && p > 0.35) || (stage === 3 && i < 0.25)
  const labels: Label[] = [
    ...LAYER_COL.map((_, k): Label => ({ id: `l${k}`, at: [foldX(1), foldY((k + 0.5) * LAYER), 0.3], ax: 0.5, className: `scene-tag -translate-y-1/2 transition-opacity ${k > 0 && k < 4 ? 'max-lg:!hidden' : ''}`, style: { opacity: stage === 0 ? 1 : 0 }, children: `第 ${k + 1} 层${k === 0 ? '（最老）' : k === 4 ? '（最新）' : ''}` })),
    { id: 'anti', at: [foldX(0), stage >= 2 ? -4 : foldY(1400) + 2.4, 0.4], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: (stage === 1 && b === 1) || T.done.type ? 1 : 0 }, children: <>背斜<small className="ml-1.5">向上拱</small></> },
    { id: 'syn', at: [foldX(2), stage >= 2 ? -4 : foldY(600) + 2.6, 0.4], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: (stage === 1 && b === 1) || T.done.type ? 1 : 0 }, children: <>向斜<small className="ml-1.5">向下弯</small></> },
    ...HOLES.map((km, k): Label => ({ id: `h${k}`, at: [foldX(km) + 0.9, k % 2 ? 7.7 : 5.9, -2.2], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: holes > k && stage === 2 ? 1 : 0 }, children: dep >= k + 1 ? `第 ${FOUND[k]} 层` : <small>{km} km</small> })),
    { id: 'inv1', at: [foldX(0), 0.4, -4], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: stage === 3 && i === 1 ? 1 : 0 }, children: '背斜成谷' },
    { id: 'inv2', at: [foldX(2), 2.2, -4], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: stage === 3 && i === 1 ? 1 : 0 }, children: '向斜成山' },
  ]
  return (
    <LabShell title="地表形态的塑造" lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="内力、外力和钻机"
      stage={<Spot at={flatView ? 'foldTop' : 'fold'} labels={labels} look={{ fold: { w, p: [b, 0, 0, 0], bare: p * (1 - i * 0.55) } }}>
        <At kind="fold">
          {stage <= 1 && b < 1 && <><ForceArrow tip={[-17 + b * 2, foldY(400), 1.2]} dir={[1, 0, 0]} len={6.5} thick={8} color="#ffe14a" opacity={stage === 1 ? 1 : 0.45} /><ForceArrow tip={[18 - b * 2, foldY(400), 1.2]} dir={[-1, 0, 0]} len={6.5} thick={8} color="#ffe14a" opacity={stage === 1 ? 1 : 0.45} /></>}
          {data && holes === 0 && stage < 3 && <group onClick={e => { e.stopPropagation(); drill() }}><Rig at={[foldX(0), gy(foldX(0), -2.2) - 0.1, -2.2]} depth={0} core={null} /></group>}
          {stage === 2 && p === 1 && HOLES.map((km, k) => k >= Math.max(1, holes) && <Stake key={km} at={[foldX(km), gy(foldX(km), -2.2), -2.2]} on={k === holes && !drilling} onClick={drill} />)}
          <group position={[4, PIT, 6.6]} rotation-y={-Math.PI / 2 + 0.06}><Truck s={2.6} /></group>
          {stage === 2 && HOLES.slice(0, holes).map((km, k) => { const d = Math.min(1, Math.max(0, dep - k)); return <group key={km}><Rig at={[foldX(km), 0.05, -2.2]} depth={d} core={d >= 1 ? FOUND[k] : null} /><mesh position={[foldX(km), -1.5 * d, 0.05]}><planeGeometry args={[0.22, 3 * d + 0.001]} /><meshBasicMaterial color="#16120f" /></mesh></group> })}
          <Portal at={[foldX(0), PIT, 0.02]} on={site === 'anti'} ready={stage === 3 && i === 1} onClick={() => dig('anti')} /><Portal at={[foldX(2), PIT, 0.02]} on={site === 'syn'} ready={stage === 3 && i === 1} wet onClick={() => dig('syn')} />
        </At>
      </Spot>}
      lesson={<LessonBlock no="3" title="把岩层挤弯" concept="看岩层的新老：中间老是背斜，中间新是向斜" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>岩层在挤压下弯曲叫<b className="text-white">褶皱</b>。向上拱起的是背斜，向下弯曲的是向斜。</p>
          <p className="mt-2">原来的岩层下面老、上面新。剥平以后，<b className="text-white">背斜中间老、两翼新；向斜中间新、两翼老</b>。</p>
          <p className="mt-2">一般背斜成山、向斜成谷。但背斜顶部受拉，岩石破碎，容易被侵蚀成谷；向斜槽部受挤压，岩石坚实，反而成山。</p>
          <p className="mt-2">背斜常储存石油、天然气，向斜利于储存地下水，隧道宜选在背斜。</p>
        </>} />}
      finale={T.finale && <><p className="text-[17px] leading-snug font-bold">背斜中间的岩层老、两翼新，向斜中间新、两翼老</p><p className="mt-1 text-[14px] text-white/70">背斜顶部容易被侵蚀成谷，向斜槽部反而成山，所以判断背斜、向斜要看岩层，不能只看地形。</p></>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="text-[13px] text-white/60">岩层被挤短（示意）</div><div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{shorten(FOLD_A * b, FOLD_L) < 0.01 ? '不到 1' : `约 ${Math.round(shorten(FOLD_A * b, FOLD_L) * 100)}`}<span className="ml-1 text-[15px] font-medium text-white/55">%</span></div></div>
          <div className="mt-4 grid grid-cols-2 gap-2"><ParamTile symbol="A" value={String(Math.round(FOLD_A * b / 10) * 10)} unit="m · 拱起的高度" /><ParamTile symbol="λ" value={String(FOLD_L / 1000)} unit="km · 一拱一凹的长度" /></div>
          <h2 className="mt-4 text-[12.5px] text-white/55">岩芯：地面出露的是第几层</h2>
          <div className="mt-2 grid grid-cols-5 gap-1.5 text-center">
            {HOLES.map((km, k) => { const on = dep >= k + 1; return <div key={km} className="rounded-lg bg-white/8 pb-1.5"><div className="h-14 rounded-t-lg transition-colors" style={{ background: on ? LAYER_COL[FOUND[k] - 1] : 'rgb(255 255 255 / 0.05)' }}><span className="grid h-full place-items-center text-[22px] font-bold [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{on ? FOUND[k] : ''}</span></div><div className="mt-1 text-[12px] text-white/60">{km} km</div></div> })}
          </div>
          <p className="mt-1.5 text-[12.5px] text-white/50">1 最老，5 最新</p>
          {task?.id === 'type' && <Ask q="0 km 处是什么？" a="背斜" b="向斜" good="a" pulse={next === 'type'} onA={() => answer('anticline')} onB={() => answer('syncline')} />}
          {task?.id === 'tunnel' && stage === 3 && i === 1 && <Ask q="隧道打在哪里？" a="背斜" b="向斜" good="a" pulse={next === 'tunnel'} onA={() => dig('anti')} onB={() => dig('syn')} />}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'bend'} pulse={next === 'bend'} onClick={() => setStage(1)} disabled={stage > 0}>挤压</LabButton>
        <LabButton primary={next === 'erode'} pulse={next === 'erode'} onClick={erodeIt} disabled={moving || drilling || stage === 0 || stage === 3 || (stage === 2 && !T.done.type)}>侵蚀</LabButton>
        <LabButton primary={next === 'drill'} pulse={next === 'drill'} onClick={drill} disabled={stage !== 2 || p < 1 || drilling || holes >= 5}>打一口钻</LabButton>
      </>}
      extras={null}
    />
  )
}
/** 面板里的二选一 */
export function Ask({ q, a, b, pulse, good, onA, onB }: { q: string; a: string; b: string; good: 'a' | 'b'; pulse: boolean; onA: () => void; onB: () => void }) {
  return <div className="hint-in mt-3 rounded-xl bg-white/8 px-3 py-3"><p className="text-[14.5px] leading-snug font-medium">{q}</p><div className={cn('mt-2.5 grid grid-cols-2 gap-2')}><LabButton pulse={pulse && good === 'a'} onClick={onA} className="px-2">{a}</LabButton><LabButton pulse={pulse && good === 'b'} onClick={onB} className="px-2">{b}</LabButton></div></div>
}
const ARCH = (() => { const s = new THREE.Shape(); s.moveTo(-1.5, 0); s.lineTo(1.5, 0); s.lineTo(1.5, 1.3); s.absarc(0, 1.3, 1.5, 0, Math.PI, false); s.lineTo(-1.5, 0); return s })()
const RING = (() => { const s = new THREE.Shape(); s.moveTo(-1.95, -0.2); s.lineTo(1.95, -0.2); s.lineTo(1.95, 1.3); s.absarc(0, 1.3, 1.95, 0, Math.PI, false); s.lineTo(-1.95, -0.2); s.holes.push(new THREE.Path(ARCH.getPoints(24))); return s })()
/** 隧道口：两处都只砌好了洞门，里面还没挖；轮到选的时候亮起来，选中了就挖通 */
function Portal({ at, on, ready, wet = false, onClick }: { at: [number, number, number]; on: boolean; ready: boolean; wet?: boolean; onClick: () => void }) {
  return (
    <group position={at} scale={1.25} onClick={e => { e.stopPropagation(); onClick() }}>
      <mesh><shapeGeometry args={[ARCH, 24]} /><meshBasicMaterial color={on ? '#0c0d0e' : ready ? '#ffe9a8' : '#3a322c'} transparent opacity={on ? 1 : ready ? 0.45 : 0.85} /></mesh>
      <mesh position={[0, 0, 0.02]} castShadow><extrudeGeometry args={[RING, { depth: 0.35, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, curveSegments: 24 }]} /><meshStandardMaterial color={on || !ready ? '#cfccc2' : '#ffe9a8'} roughness={0.8} /></mesh>
      {on && <mesh position={[0, 0.06, 0.1]} rotation-x={-0.02}><boxGeometry args={[2.8, 0.1, 0.4]} /><meshStandardMaterial color={wet ? '#3f87a8' : '#55585b'} roughness={wet ? 0.15 : 0.8} /></mesh>}
      {on && !wet && [0.6, 1.5, 2.2].map((y, k) => <mesh key={k} position={[k === 1 ? 1.2 : k === 2 ? 0.6 : -1.2, y, 0.06]}><circleGeometry args={[0.08, 12]} /><meshBasicMaterial color="#ffe6b0" toneMapped={false} /></mesh>)}
      {on && wet && <Drips />}
    </group>
  )
}
/** 下一口钻要打在哪里：一根红白木桩，可以点 */
function Stake({ at, on, onClick }: { at: [number, number, number]; on: boolean; onClick: () => void }) {
  return <group position={at} onClick={e => { e.stopPropagation(); if (on) onClick() }}>{[0, 1, 2, 3].map(k => <mesh key={k} position={[0, 0.25 + k * 0.5, 0]} castShadow><cylinderGeometry args={[0.11, 0.11, 0.5, 12]} /><meshStandardMaterial color={k % 2 ? '#f2efe6' : '#c8372d'} roughness={0.6} /></mesh>)}<mesh position={[0, 0.06, 0]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.75, 0.95, 36]} /><meshBasicMaterial color={on ? '#ffe14a' : '#f2efe6'} transparent opacity={on ? 1 : 0.5} /></mesh><mesh position={[0, 1.4, 0]}><sphereGeometry args={[1.7, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
}
/** 向斜里的隧道：水从顶上往下滴 */
function Drips() {
  return <>{Array.from({ length: 9 }, (_, k) => <mesh key={k} position={[-1.2 + k * 0.3, 0.4 + (k * 37 % 10) * 0.2, 0.12]}><capsuleGeometry args={[0.035, 0.34, 4, 8]} /><meshStandardMaterial color="#9fdcf2" roughness={0.1} emissive="#4aa5c4" emissiveIntensity={0.5} /></mesh>)}</>
}
