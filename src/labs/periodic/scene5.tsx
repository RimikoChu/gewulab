// 元素周期律 · 第 5 课的器材：墙第 17 列前的通风橱。
// 橱里一只试管架，三支试管盛着无色的溴化钾、碘化钾溶液；左边两只棕色滴瓶：氯水（浅黄绿色）、溴水（橙黄色）；
// 右边一块黑色样品座上四只两头熔封的粗玻璃管：氯气、液溴（底下一汪深红棕色、上面红棕色蒸气）、碘片，氟只放一块图片牌。
// 戴手套的手拿胶头滴管，从滴瓶里吸液，挪到试管上方滴三滴。墙上第 17 列四格是氟、氯、溴、碘。
import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { ForceArrow, lathe, type Label } from '@/lab-kit'
import { DropBottle, Dropper, Glass, Glove, TestTube, TubeRack, TUBE, type Look } from './gear'
import { Drop } from './fx'
import { AtomMini } from './atom'
import { makeSign } from './mats'
import { HALOGENS, shells, type Halogen, type TubeKey } from './physics'
import { CellGlow, cellAt } from './wall'
import { M, Place, ST, TOP, type SpotKey, type V3 } from './world'
import { ease, lerp, mixHex, seg } from './parts'

const u = (v: number) => v * M
const X = u(ST.l5[0]), Z0 = u(ST.l5[1]), Y = u(TOP)
const RACK: V3 = [X - u(0.02), Y, Z0 + u(0.06)]
const GAP = 0.05
export const TUBE_AT: Record<TubeKey, V3> = { clbr: [RACK[0] - u(GAP), Y + u(0.014), RACK[2]], cli: [RACK[0], Y + u(0.014), RACK[2]], bri: [RACK[0] + u(GAP), Y + u(0.014), RACK[2]] }
const BOTTLE: Record<'Cl' | 'Br', V3> = { Cl: [X - u(0.3), Y, Z0 + u(0.02)], Br: [X - u(0.22), Y, Z0 - u(0.04)] }
export const LOOKS = {
  clw: { color: '#d8e48a', opacity: 0.45, vivid: false } as Look,   // 氯水：浅黄绿色
  brw: { color: '#e08a1e', opacity: 0.6, vivid: true } as Look,     // 溴水：橙黄色
  salt: { color: '#b4d0d9', opacity: 0.42, vivid: false } as Look,  // 溴化钾、碘化钾溶液：无色
  orange: '#d06a00', brown: '#8a5206',
}
/** 滴加的时间表（秒） */
export const DRIP = { up: 1.0, move: 2.2, drops: [2.6, 3.2, 3.8], mix: 5.2, back: 6.0 }

function Samples() {
  const g = useMemo(() => lathe([[0, 0], [u(0.007), u(0.002)], [u(0.011), u(0.012)], [u(0.011), u(0.11)], [u(0.007), u(0.12)], [u(0.002), u(0.128)], [0, u(0.13)]] as [number, number][], { segs: 28 }), [])
  const fluor = useMemo(() => makeSign(['F₂', '淡黄绿色气体'], '#f4f2ec', '#2a3a40', 256, 200), [])
  const at = (i: number): V3 => [X + u(0.28 + (i - 1.5) * 0.045), Y + u(0.025), Z0 - u(0.02)]
  const gas = (c: string, o: number) => <meshStandardMaterial color={c} transparent opacity={o} depthWrite={false} roughness={0.5} />
  return <>
    <RoundedBox args={[u(0.2), u(0.025), u(0.07)]} radius={u(0.006)} position={[X + u(0.28), Y + u(0.0125), Z0 - u(0.02)]} castShadow receiveShadow><meshPhysicalMaterial color="#1b1e21" roughness={0.4} clearcoat={0.5} /></RoundedBox>
    {/* 氟：图片牌 */}
    <group position={at(0)}><mesh position={[0, u(0.055), 0]} rotation-x={-0.1}><planeGeometry args={[u(0.04), u(0.1)]} /><meshStandardMaterial map={fluor} roughness={0.6} /></mesh></group>
    {/* 氯气：整管黄绿色 */}
    <group position={at(1)}><mesh geometry={g} renderOrder={7}><Glass opacity={0.25} /></mesh><mesh position-y={u(0.062)} renderOrder={5}><cylinderGeometry args={[u(0.0095), u(0.0095), u(0.1), 20]} />{gas('#c4d64a', 0.45)}</mesh></group>
    {/* 液溴：底下一汪深红棕色液体，上面红棕色蒸气 */}
    <group position={at(2)}><mesh geometry={g} renderOrder={7}><Glass opacity={0.25} /></mesh><mesh position-y={u(0.022)} renderOrder={5}><cylinderGeometry args={[u(0.0095), u(0.0085), u(0.03), 20]} /><meshStandardMaterial color="#5e140b" roughness={0.2} /></mesh><mesh position-y={u(0.075)} renderOrder={5}><cylinderGeometry args={[u(0.0095), u(0.0095), u(0.075), 20]} />{gas('#a8401f', 0.4)}</mesh></group>
    {/* 碘：紫黑色、带金属光泽的小片 */}
    <group position={at(3)}><mesh geometry={g} renderOrder={7}><Glass opacity={0.25} /></mesh>{[[0, 0.012, 0], [0.004, 0.018, 0.002], [-0.004, 0.016, -0.003], [0.001, 0.024, 0.003]].map(([x, y, z], i) => <mesh key={i} position={[u(x), u(y), u(z)]} rotation={[i, i * 2, 0.4]}><boxGeometry args={[u(0.008), u(0.002), u(0.006)]} /><meshStandardMaterial color="#2a1d33" metalness={0.7} roughness={0.25} /></mesh>)}</group>
  </>
}

export default function Scene5({ view, tube, t, done, lit, labels }: { view: SpotKey; tube: TubeKey; t: number | null; done: TubeKey[]; lit: number; labels: Label[] }) {
  return <Place at={view} labels={labels}><Gear tube={tube} t={t} done={done} /><Column lit={lit} /></Place>
}

/** 墙上第 17 列：氟、氯、溴、碘四格里的小原子模型（大小按电子层数），和从上往下的置换箭头 */
function Column({ lit }: { lit: number }) {
  const zs = [HALOGENS.F, HALOGENS.Cl, HALOGENS.Br, HALOGENS.I]
  return <>
    {zs.map((z, i) => { const s = shells(z); return <group key={z}><AtomMini at={cellAt(z, 0.1)} r={0.08 + 0.03 * s.length} shells={s} spin={0.3} />{lit > 0 && <CellGlow at={cellAt(z)} k={Math.min(1, lit * 4 - i)} color="#ffe9a8" fill={0} />}</group> })}
    {lit > 0.5 && ([[HALOGENS.Cl, HALOGENS.Br], [HALOGENS.Br, HALOGENS.I]] as [number, number][]).map(([a, b]) => { const p = cellAt(a, 0.12), q = cellAt(b, 0.12); return <ForceArrow key={a} tip={[p[0] - u(0.3), q[1] + u(0.05), p[2]]} dir={[0, -1, 0]} len={p[1] - q[1] - u(0.1)} color="#ffcf5c" thick={0.6} opacity={Math.min(1, (lit - 0.5) * 3)} /> })}
  </>
}

function Gear({ tube, t, done }: { tube: TubeKey; t: number | null; done: TubeKey[] }) {
  const x = t ?? 0, from: Halogen = tube === 'bri' ? 'Br' : 'Cl', bottle = BOTTLE[from as 'Cl' | 'Br']
  const look = from === 'Cl' ? LOOKS.clw : LOOKS.brw
  const target = TUBE_AT[tube], over: V3 = [target[0], target[1] + u(TUBE.h + 0.04), target[2]]
  const inBottle: V3 = [bottle[0], bottle[1] + u(0.03), bottle[2]]
  const k1 = ease(seg(x, 0, DRIP.up)), k2 = ease(seg(x, DRIP.up, DRIP.move)), k3 = ease(seg(x, DRIP.mix, DRIP.back))
  const lifted: V3 = [inBottle[0], inBottle[1] + u(0.12) * k1, inBottle[2]]
  const tip: V3 = t === null ? inBottle : x < DRIP.up ? lifted : x < DRIP.mix ? [lerp(lifted[0], over[0], k2), lerp(lifted[1], over[1], k2) + Math.sin(k2 * Math.PI) * u(0.05), lerp(lifted[2], over[2], k2)] : [lerp(over[0], inBottle[0], k3), lerp(over[1], inBottle[1] + u(0.12), k3) - (k3 > 0.95 ? (k3 - 0.95) * 20 * u(0.12) : 0), lerp(over[2], inBottle[2], k3)]
  const carry = t !== null && x < DRIP.back
  const surf = target[1] + u(TUBE.h * 0.62)
  const tubeLook = (k: TubeKey): Look => {
    const final = k === 'clbr' ? LOOKS.orange : LOOKS.brown
    const m = done.includes(k) ? 1 : k === tube && t !== null ? ease(seg(x, DRIP.drops[0] + 0.3, DRIP.mix)) : 0
    return m < 0.02 ? LOOKS.salt : { color: mixHex('#b4d0d9', final, m), opacity: m > 0.98 ? 1 : 0.45 + 0.5 * m, vivid: true }
  }
  return <>
    <group position={RACK}><TubeRack n={3} gap={GAP} pegs={0} /></group>
    {(Object.keys(TUBE_AT) as TubeKey[]).map(k => <group key={k} position={TUBE_AT[k]}><TestTube fill={0.62} look={tubeLook(k)} /></group>)}
    <group position={BOTTLE.Cl}><DropBottle label="氯水" look={LOOKS.clw} brown dropper={!(carry && from === 'Cl')} /></group>
    <group position={BOTTLE.Br}><DropBottle label="溴水" look={LOOKS.brw} brown dropper={!(carry && from === 'Br')} /></group>
    <Samples />
    {carry && <group position={tip}>
      <Dropper fill={x < DRIP.drops[2] ? 0.5 : 0.15} look={look} />
      <group position-y={u(0.105)}><Glove s={0.0055 * M} /></group>
    </group>}
    {t !== null && DRIP.drops.map((d0, i) => <Drop key={i} at={[over[0], over[1], over[2]]} drop={over[1] - surf} t={(x - d0) / 0.55} r={u(0.0028)} color={look.color} />)}
  </>
}
