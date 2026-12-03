// 给地球测年龄 · 第 2 课 化石排出顺序：在南岸三处露头各敲开一块岩石，认出化石，连到北岸含同样化石的那一层；再比高度、看自下而上的顺序。
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { Lens, Sample, type Plate } from './fossils'
import { S, onWall, type V3 } from './geo'
import { LESSONS, TITLE, goLesson } from './lessons'
import { PickWall } from './marks'
import { NARRATION } from './narration'
import { FOSSILS, LAYERS, LKEYS, OUTCROPS, layerAt, matchLayer, type LayerKey, type OutKey } from './physics'
import { OUT, SOUTH_LOW, Spur, onSpur } from './spur'
import { Ask, Fin, Fossil, H, Line, Note, useArrows, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const KEYS: OutKey[] = ['a', 'b', 'c'], XN = -1690
const TASKS: Task[] = [
  ...KEYS.map(k => ({ id: k, text: `敲开${OUTCROPS[k].name}，连到北岸同化石的那一层`, note: `${FOSSILS[OUTCROPS[k].fossil]}，对北岸${LAYERS[matchLayer(k)].name}` })),
  { id: 'cmp', text: '比一比露头丙和北岸的高度', note: `和${LAYERS[layerAt(OUTCROPS.c.y)!].name}一样高，可它是${LAYERS[matchLayer('c')].name}` },
  { id: 'seq', text: '看北岸自下而上的化石顺序', note: '简单到复杂，水生到陆生' },
]
const ROCK_ID: Record<LayerKey, number> = { l1: 1, l2: 2, l3: 3, l4: 4, l5: 5 }
const north = (k: LayerKey, out = 0.4): V3 => onWall(XN + LKEYS.indexOf(k) * 4, (LAYERS[k].y0 + LAYERS[k].y1) / 2, out)

/** 跨河的连线：从露头画到北岸 */
function Link({ from, to, color, flat = false }: { from: V3; to: V3; color: string; flat?: boolean }) {
  const geo = useMemo(() => { const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), m = a.clone().lerp(b, 0.5); if (!flat) m.y += 0.9; return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 80, 0.06, 8) }, [from, to, flat]), n = geo.index!.count, t = useRef(0)
  useFrame((_, dt) => { t.current = Math.min(1, t.current + dt / 1.1); geo.setDrawRange(0, Math.floor(n / 6 * t.current) * 6) })
  return <mesh geometry={geo} renderOrder={6}><meshBasicMaterial color={color} toneMapped={false} depthTest={false} transparent /></mesh>
}
/** 水平的虚线：同一高度 */
function Level({ from, to }: { from: V3; to: V3 }) {
  const n = 26, ref = useRef<THREE.InstancedMesh>(null), dir = useMemo(() => new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]), [from, to])
  useEffect(() => { const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.clone().normalize()), l = dir.length() / n * 0.6; for (let i = 0; i < n; i++) ref.current!.setMatrixAt(i, m.compose(new THREE.Vector3(...from).addScaledVector(dir, (i + 0.5) / n), q, new THREE.Vector3(l, 1, 1))); ref.current!.instanceMatrix.needsUpdate = true }, [dir, from])
  return <instancedMesh ref={ref} args={[undefined, undefined, n]} renderOrder={6} frustumCulled={false}><boxGeometry args={[1, 0.08, 0.08]} /><meshBasicMaterial color="#ffffff" toneMapped={false} depthTest={false} transparent /></instancedMesh>
}
const LINK_COLOR: Record<OutKey, string> = { a: '#ffd45c', b: '#8ff0a0', c: '#ff9a6a' }

export default function Lesson2() {
  const [k, setK] = useState<OutKey>('a'), [opened, setOpened] = useState<OutKey[]>([]), [hit, setHit] = useState(false), [linked, setLinked] = useState<OutKey[]>([]), [rows, setRows] = useState<OutKey[]>([]), [cmp, setCmp] = useState(false), [seq, setSeq] = useState(false), [miss, setMiss] = useState('')
  const T = useTasks('gewu:dating:2', TASKS), isOpen = opened.includes(k), isLinked = linked.includes(k), isRow = rows.includes(k), all = rows.length === 3
  useEffect(() => { if (!hit) return; const t = setTimeout(() => { setHit(false); setOpened(o => [...o, k]) }, 1500); return () => clearTimeout(t) }, [hit, k])
  useEffect(() => { if (!miss) return; const t = setTimeout(() => setMiss(''), 2800); return () => clearTimeout(t) }, [miss])
  const pick = (v: OutKey) => { if (hit) return; setK(v); setMiss('') }
  const strike = () => { if (!hit && !isOpen) setHit(true) }
  const link = () => { if (isOpen && !isLinked) { setLinked(l => [...l, k]); setMiss('') } }
  const wall = (_: number, y: number) => { const l = layerAt(y); if (!isOpen || isLinked || !l) return; if (l === matchLayer(k)) link(); else setMiss(`${LAYERS[l].name}里是${FOSSILS[LAYERS[l].fossil]}，再找找`) }
  const third = () => {
    if (!all) { if (!isLinked || isRow) return; const n = [...rows, k]; setRows(n); T.check(id => n.includes(id as OutKey)); return }
    if (!cmp) { setK('c'); setCmp(true); T.check(id => id === 'cmp'); return }
    setSeq(true); T.check(id => id === 'seq')
  }
  const resetAll = () => { setK('a'); setOpened([]); setHit(false); setLinked([]); setRows([]); setCmp(false); setSeq(false); setMiss(''); T.reset() }
  const want = KEYS.find(x => !rows.includes(x)) ?? null, O = OUTCROPS[k], F = FOSSILS[O.fossil], L = matchLayer(k)
  const { hint, next }: { hint: string; next: 'pick' | 'hit' | 'link' | 'third' | null } = (() => {
    if (miss) return { hint: miss, next: null }
    if (hit) return { hint: '敲开中…', next: null }
    if (all) return !cmp ? { hint: '三处都对上了。再比一比它们的高度', next: 'third' } : !seq ? { hint: '高度靠不住，化石靠得住。看北岸自下而上的顺序', next: 'third' } : { hint: '都做完了。', next: null }
    if (want && k !== want && isRow) return { hint: `换到${OUTCROPS[want].name}`, next: 'pick' }
    if (!isOpen) return { hint: `${O.name}高 ${O.y} m：敲开一块，看里面有什么`, next: 'hit' }
    if (!isLinked) return { hint: `是${F}。连到北岸含同样化石的那一层`, next: 'link' }
    return { hint: `对上了北岸的${LAYERS[L].name}，记录下来`, next: 'third' }
  })()
  useSpace(() => { if (next === 'hit') strike(); else if (next === 'link') link(); else if (next === 'third') third() }); useArrows(KEYS, k, pick)

  const cEnd = useMemo<V3>(() => onWall(-1640, OUTCROPS.c.y, 0.3), []), ends = useMemo(() => Object.fromEntries(KEYS.map(x => [x, { from: onSpur(x), to: north(matchLayer(x)) }])) as Record<OutKey, { from: V3; to: V3 }>, [])
  const cStart = useMemo<V3>(() => [OUT.c.x + 1.6, OUTCROPS.c.y * S, onSpur('c')[2]], [])
  const labels: Label[] = [
    ...KEYS.map((x): Label => ({ id: x, at: [OUT[x].x - 0.2, OUT[x].y1 * S + 0.25, onSpur(x)[2]], ax: 0.5, className: 'scene-tag -translate-y-full transition-opacity', style: { opacity: seq ? 0 : 1, ...(x === k ? { background: '#ffe9a8' } : null), fontSize: 15 }, children: <span className="flex items-center gap-1">{opened.includes(x) && <Fossil k={OUTCROPS[x].fossil} size={26} />}{OUTCROPS[x].name}<small className="ml-1 mr-0!">{OUTCROPS[x].y} m</small></span> })),
    ...LKEYS.map((x): Label => { const on = seq || linked.some(o => matchLayer(o) === x), p = onWall(XN + 30, (LAYERS[x].y0 + LAYERS[x].y1) / 2, 0.5); return { id: 'n' + x, at: p, className: 'scene-tag -translate-y-1/2', style: { fontSize: 15 }, children: <span className="flex items-center gap-1">{on && <Fossil k={LAYERS[x].fossil} size={26} />}{LAYERS[x].name}{seq && <small className="ml-1 mr-0!">{FOSSILS[LAYERS[x].fossil]}</small>}</span> } }),
    { id: 'x', at: [cEnd[0] - 1.2, cEnd[1], cEnd[2]], ax: 1, className: 'scene-tag transition-opacity -translate-y-full', style: { opacity: cmp && !seq ? 1 : 0, background: '#ff6b6b', color: '#fff' }, children: '一样高，却不是同一层' },
    { id: 'up', at: [-41.5, 11.5, 1], ax: 1, className: 'scene-tag key transition-opacity', style: { opacity: seq ? 1 : 0 }, children: '越往上：越复杂、越多陆生' },
    { id: 'dn', at: [-41.5, 3.2, 1], ax: 1, className: 'scene-tag key transition-opacity', style: { opacity: seq ? 1 : 0 }, children: '越往下：越简单、越多水生' },
    { id: 'lens', at: [-45.9, 2.2, 18.4], ax: 0.5, className: 'scene-tag transition-opacity', style: { opacity: seq ? 0 : 1 }, children: isOpen ? `${O.name}：${F}${O.fossil === 'track' ? '（印在岩石上）' : '化石'}` : `${O.name}的一块岩石` },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="地质锤"
      stage={<Place spot={seq ? 'l2n' : 'l2'} west labels={labels} canyon={{ mark: isLinked && !all ? [ROCK_ID[L], 0] : cmp && !seq ? [3, 4] : [0, 0] }}>
        <Spur /><PickWall x0={-1900} x1={-1200} onPick={wall} />
        {KEYS.map(x => <mesh key={x} position={onSpur(x)} onClick={e => { e.stopPropagation(); pick(x) }}><planeGeometry args={[OUT[x].w * 2, (OUT[x].y1 - OUT[x].y0) * S]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>)}
        {!seq && <Lens at={[-45.9, 3.75, 18]} r={2.5} from={onSpur(k)}><group key={k} scale={1.08} position={[-0.12, -0.05, 0]}><Sample k={O.fossil as Plate} open={isOpen} hit={hit} /></group></Lens>}
        {!seq && linked.map(x => <Link key={x} from={ends[x].from} to={ends[x].to} color={LINK_COLOR[x]} />)}
        {cmp && !seq && <Level from={cStart} to={cEnd} />}
      </Place>}
      lesson={<LessonBlock no="2" title="化石排出顺序" concept="化石相同，地层同龄" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>化石是研究生物进化最直接、最重要的证据。生物一代代变化，灭绝了的不会再出现，所以每一段时间有每一段时间的生物。</p>
          <p className="mt-3">越古老的地层里，形成化石的生物越简单、水里的越多；越晚近的地层里，生物越复杂、陆地上的越多。</p>
          <p className="mt-3">两处岩层含有<b className="text-white">相同的化石</b>，年代就大致相同，相隔再远也能对上。高度、颜色、厚度都不能说明年代。</p>
        </>} />}
      finale={T.finale && <Fin top="三处露头都对上了" big="化石相同，地层的年代就大致相同" again="再看看两岸" onAgain={() => T.setFinale(false)}>越往上、越晚近的地层，里面的生物越复杂，陆地上的越多。高度一样不说明什么。可是化石也只给出先后，说不出多少年。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center"><div className="text-[14px] text-white/60">{O.name}，高 {O.y} m</div>
            <div className="mt-2 flex items-center justify-center gap-3"><span className="grid size-16 place-items-center rounded-2xl bg-[#efe6d2]">{isOpen ? <Fossil k={O.fossil} size={50} /> : <span className="text-[28px] text-[#3b3026]/40">？</span>}</span><span className="text-[28px] font-bold">{isOpen ? F : '还没敲开'}</span></div></div>
          <H>记录</H>
          <table className="w-full text-[14px] tabular-nums"><thead><tr className="text-[11.5px] text-white/50"><th className="py-1 text-left font-normal">南岸</th><th className="text-left font-normal">高度</th><th className="text-left font-normal">化石</th><th className="text-right font-normal">对北岸</th></tr></thead>
            <tbody>{KEYS.map(x => <tr key={x} className={`border-t border-white/12 ${rows.includes(x) ? 'row-in' : 'text-white/35'}`}><td className="py-2">{OUTCROPS[x].name}</td><td>{OUTCROPS[x].y} m</td><td>{rows.includes(x) ? FOSSILS[OUTCROPS[x].fossil] : '—'}</td><td className="text-right font-semibold text-[#7fe3d4]">{rows.includes(x) ? LAYERS[matchLayer(x)].name : '—'}</td></tr>)}</tbody></table>
          {cmp && <Note>露头丙高 {OUTCROPS.c.y} m，和北岸的{LAYERS[layerAt(OUTCROPS.c.y)!].name}一样高，化石却和{LAYERS[matchLayer('c')].name}一样。南岸的岩层整体比北岸低了约 {SOUTH_LOW} m：同一高度不是同一年代。</Note>}
          {seq && <><H>北岸，从上到下</H><div className="flex flex-col gap-1">{[...LKEYS].reverse().map(x => <Line key={x} className="flex items-center justify-between py-1!"><span>{LAYERS[x].name}</span><span className="text-[#7fe3d4]">{FOSSILS[LAYERS[x].fossil]}</span></Line>)}</div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'hit'} pulse={next === 'hit'} onClick={strike} disabled={hit || isOpen}>敲开这一处</LabButton>
        <LabButton primary={next === 'link'} pulse={next === 'link'} onClick={link} disabled={!isOpen || isLinked}>连到北岸</LabButton>
        <LabButton primary={next === 'third'} pulse={next === 'third'} onClick={third} disabled={all ? seq : !isLinked || isRow}>{!all ? '记录' : !cmp ? '比一比高度' : '看化石顺序'}</LabButton>
      </>}
      extras={<Control label="南岸的露头"><Ask on={next === 'pick'}><Segmented label="露头" pulse={next === 'pick'} want={next === 'pick' ? want : null} value={k} disabled={hit} onChange={pick} options={KEYS.map(x => ({ value: x, label: OUTCROPS[x].name }))} /></Ask></Control>}
    />
  )
}
