// 产业区位实验室的大场景：展览馆里的一张沿江区域沙盘。整个实验室只有这一个世界，换课时画布不重建，镜头飞过去。
// 各课的机位写在 SPOT 里；每一课自己摆上去的模型由这一课自己画。
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LabStage, type Label } from '@/lab-kit'
import { Terrain, type Land } from './terrain'
import { Hall } from './hall'
import { Woods } from './woods'
import { City, Plaza } from './city'
import { Roads, Sites } from './sites'
import { AIR, PLOT_AT, PARK, ground, siteX } from './layout'

/** 一个机位：看向哪里、要装进画面的宽和高、方位角和仰角、主灯照多大一圈 */
const spot = (x: number, y: number, z: number, w: number, h: number, view: [number, number], lit = Math.min(44, Math.max(w, h) * 1.25)) => ({ target: new THREE.Vector3(x, y, z), span: [w, h] as [number, number], view, lit })
const plot = (k: keyof typeof PLOT_AT, w: number, h: number, view: [number, number]) => spot(PLOT_AT[k].x, ground(PLOT_AT[k].x, PLOT_AT[k].z) + 0.4, PLOT_AT[k].z + 0.4, w, h, view)
export const SPOT = {
  // 第 1 课：从东南斜俯整张沙盘，南缘的剖面在前；选中一块地就飞近
  l1: spot(1.8, 0, 0.9, 10, 22.4, [0.84, 0.40]),
  plain: plot('plain', 8.2, 5.4, [0.35, 0.5]), terrace: plot('terrace', 8, 5.4, [0.3, 0.5]), hill: plot('hill', 8.4, 6, [0.35, 0.42]),
  steep: spot(PLOT_AT.steep.x + 0.3, 3.2, -2.6, 9.6, 8.6, [0.3, 0.34]),
  // 第 2 课：从南边斜俯城市和它西边的平原
  l2d: spot(13.4, 0.9, -1.8, 12, 7, [0.1, 0.48]),
  l2: spot(4.0, 0, 0.6, 32, 19, [0.34, 0.66]),
  f10: spot(13.4, 0.9, -2.0, 8.6, 5.6, [-0.62, 0.44]), f30: spot(1.4, 0.9, 4.6, 8.6, 5.6, [-0.62, 0.44]), f55: spot(-13.6, 1.1, 3.0, 8.6, 5.6, [-0.62, 0.46]),
  // 第 3 课：上游斜看一线；四处近景
  l3: spot(-5.4, 1.7, 1.0, 10.4, 6.6, [-1.2, 0.36]),
  l3w: spot(2.5, 0.3, 3.2, 33, 18, [-0.9, 0.5]),
  raw: spot(siteX(20) + 0.5, 1.0, 1.9, 9.2, 6, [-0.5, 0.6]), market: spot(siteX(80) + 0.3, 1.1, 4.4, 9.6, 6.6, [-0.3, 0.4]),
  power: spot(-26.9, 1.5, 1.9, 8.6, 6.6, [0.92, 0.32]), port3: spot(siteX(100) + 1.2, 0.6, 7.2, 10.6, 6.6, [-0.42, 0.42]),
  // 第 4 课：从河口上空往上游看；煤矿、铁矿、港口三处
  l4: spot(24.2, 0.6, 5.6, 10.6, 7.2, [0.95, 0.38]),
  l4w: spot(17.9, 0, 1.2, 10, 15.4, [1.24, 0.34]),
  coal: spot(siteX(20) - 0.9, 0.9, 0.9, 9.6, 8, [0.42, 0.46]), iron: spot(siteX(40) + 0.2, 0.8, -0.2, 11, 8.6, [-0.35, 0.48]), port4: spot(siteX(100) + 1.6, 0.4, 7.6, 11, 7.2, [0.86, 0.4]),
  // 第 5 课：工业园
  l5a: spot(PARK.x - 2.3, 0.6, PARK.z - 1.0, 6.2, 4.6, [-0.55, 0.5]),
  l5: spot(PARK.x - 0.5, 0.3, PARK.z + 0.1, 10.4, 7.4, [-0.6, 0.62]),
  // 第 6 课：沿海、内陆、两地同框
  coast: spot(siteX(95) - 0.4, 0.6, 5.6, 9.4, 6.2, [0.42, 0.5]), inland: spot(siteX(20) + 0.2, 1.0, 4.6, 9, 6.2, [-0.5, 0.66]), l6: spot(5.6, 0.3, 3.6, 30, 17, [-0.9, 0.5]),
  // 第 7 课：从郊区的高速口看市中心；三处近景
  l7: spot(13.6, 0.8, -1.9, 10.6, 6.2, [-0.9, 0.4]),
  core: spot(17.6, 0.6, -1.7, 4.4, 3.4, [-0.42, 0.62]), town: spot(14.2, 0.6, -1.9, 4.8, 3.6, [-0.5, 0.56]), edge: spot(9.2, 0.4, -1.4, 5.2, 3.6, [-0.5, 0.46]),
  // 拓展
  x1: spot(AIR.x - 0.6, 0.7, AIR.z + 2.0, 8.2, 5.2, [-0.4, 0.5]), x2: spot(-25.6, 1.4, 2.4, 9.6, 6.4, [0.7, 0.36]), x2c: spot(17.6, 0.6, -1.7, 4.8, 3.6, [-0.42, 0.62]), x3: spot(17.57, 0.4, -1.65, 3.2, 2.2, [-0.2, 0.56]),
  q: spot(22.4, 0.3, 1.8, 15.5, 10.5, [0.2, 0.56]),
}
export type SpotKey = keyof typeof SPOT

/** 每一课交给世界的要求 */
export interface Want extends Land {
  lit: number; at: THREE.Vector3; amb: number
  /** 沿江高速公路通了没有；县城长大了没有；港口有没有靠船；城里哪一块空地腾出来摆模型 */
  hw: boolean; grown: boolean; ship: boolean; plaza: string
}
const LAND: Land = { ring: 0, veg: 25, mud: 0, dirt: 0 }

/** 这一课的舞台：选一处机位 */
export function Place({ at, labels, children = null, amb = 1, hw = false, grown = false, ship = true, plaza = '', ...w }: { at: SpotKey; labels: Label[]; children?: ReactNode } & Partial<Omit<Want, 'lit' | 'at'>>) {
  const v = SPOT[at], L = { ...LAND, ...w }
  const want = useMemo<Want>(() => ({ ...L, lit: v.lit, at: v.target, amb, hw, grown, ship, plaza }), [L.ring, L.veg, L.mud, L.dirt, v, amb, hw, grown, ship, plaza])   // eslint-disable-line react-hooks/exhaustive-deps
  return <LabStage<Want> labels={labels} target={v.target} span={v.span} view={v.view} sun={0} env={0.42} studio sky={false} backdrop="#14171a" fog={[160, 420]} bloom={0.12} world={want}>{children}</LabStage>
}

/** 展厅的主灯：从左前上方照下来，影子的范围跟着这一课的画面走。舞台自带的太阳在室内用不上，关掉它的影子 */
function KeyLight({ at, lit }: { at: THREE.Vector3; lit: number }) {
  const ref = useRef<THREE.DirectionalLight>(null), aim = useMemo(() => new THREE.Object3D(), []), scene = useThree(s => s.scene)
  useEffect(() => { scene.traverse(o => { const l = o as THREE.DirectionalLight; if (l.isDirectionalLight && l !== ref.current) { l.castShadow = false; l.visible = false } }) }, [scene])
  useEffect(() => {
    const l = ref.current; if (!l) return
    aim.position.copy(at); aim.updateMatrixWorld(); l.position.copy(at).add(new THREE.Vector3(-34, 58, 30))
    const c = l.shadow.camera; c.left = c.bottom = -lit; c.right = c.top = lit; c.near = 5; c.far = 170; c.updateProjectionMatrix()
  }, [at, lit, aim])
  return <><primitive object={aim} /><directionalLight ref={ref} target={aim} castShadow intensity={3.1} color="#ffedd2" shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={4} /></>
}

export function World(p: Partial<Want>) {
  return (
    <group>
      <hemisphereLight args={['#dfe9f2', '#6f6250', 0.75 * (p.amb ?? 1)]} />
      <KeyLight at={p.at ?? SPOT.l1.target} lit={p.lit ?? 40} />
      <Hall />
      <Terrain ring={p.ring ?? 0} veg={p.veg ?? 25} mud={p.mud ?? 0} dirt={p.dirt ?? 0} />
      <Woods />
      <City grown={p.grown} />
      <Plaza hide={p.plaza} />
      <Roads hw={p.hw} />
      <Sites ship={p.ship} />
    </group>
  )
}
