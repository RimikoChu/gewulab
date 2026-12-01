// 第 1、2 课共用：测试轨道上小车的一次运动（轻推、拉、退回出发处），力的箭头和速度标签跟着小车走。
// 小车的位置由计算核心给的走法算出来（pullPath、pushPath），这里只负责每帧摆放。
import { useRef } from 'react'
import * as THREE from 'three'
import { Glove, Vec, gloveQuat, useRun, type VecHandle } from './gear'
import { COL, TRK, type V3 } from './layout'
import { gateTime, pullPath, pushPath, TRACK } from './physics'
import { CART, RAIL, TestTrack, placeCart, placeWire } from './track'
import { useSlide } from '@/lab-kit'

export type MoveSpec = { kind: 'push' } | { kind: 'pull'; a: number } | { kind: 'back'; from: number }
export type Move = { kind: 'idle'; id: 0 } | (MoveSpec & { id: number })
/** 退回出发处要多久（s） */
export const BACK_T = 1.6
/** 力的箭头：每 1 N 画多长（m） */
const KF = 0.011
const PUSH_Q = gloveQuat([1, -0.1, 0], [0, 1, 0.3])

/**
 * tilt：垫没垫高；F：卷线器的拉力（显示和箭头用）；load：车上的配重；move：这一次怎么动；
 * onGate：遮光条过光电门；onDone：这一次走完了；tag：小车上方标签的位置（每帧改写）；speed：把现在的速度交出去（每帧改写）
 */
export function TrackRig({ tilt, F, load, move, onGate, onDone, onClickGate, tag, speed, lit = false }: {
  tilt: boolean; F: number; lit?: boolean; load?: { big: number; small: number }; move: Move; onGate?: () => void; onDone?: () => void; onClickGate?: () => void; tag: V3; speed: { v: number; s: number }
}) {
  const shim = useSlide(tilt ? 1 : 0, 0.9)
  const cart = useRef<THREE.Group>(null), wire = useRef<THREE.Mesh>(null), hand = useRef<THREE.Group>(null), arrow = useRef<VecHandle>(null)
  const lastS = useRef(0)
  const gateAt = move.kind === 'pull' ? gateTime(move.a) : move.kind === 'push' ? TRACK.gate / 0.4 : Infinity
  const end = useRef(-1)
  useRun(move.id, t => {
    let s = lastS.current, v = 0, done = false
    if (move.kind === 'pull') { const p = pullPath(move.a, t); s = p.s; v = p.v; done = p.done }
    else if (move.kind === 'push') { const p = pushPath(t); s = p.s; v = p.v; done = p.done }
    else if (move.kind === 'back') { const k = Math.min(1, t / BACK_T), e = k * k * (3 - 2 * k); s = move.from * (1 - e); v = 0; done = k >= 1 }
    else { s = 0 }
    lastS.current = s; speed.v = v; speed.s = s
    if (cart.current) placeCart(cart.current, s)
    if (wire.current) placeWire(wire.current, s)
    // 力的箭头：拉的时候画在车头，沿钢丝绳指向卷线器
    const head = RAIL.s0 + s - 0.18 + CART.len / 2 + 0.05
    arrow.current?.set([head, RAIL.top + 0.08, 0], move.kind === 'pull' && !done ? [F * KF, 0, 0] : [0, 0, 0])
    // 手：轻推时从车尾推出去，然后收回
    if (hand.current) {
      hand.current.visible = move.kind === 'push' && t < 1.6
      const k = Math.min(1, t / 0.35), back = Math.max(0, t - 0.35) * 0.35
      hand.current.position.set(RAIL.s0 - 0.18 - CART.len / 2 - 0.03 + Math.min(s, 0.12 * k) - back, RAIL.top + 0.16, 0.0)
    }
    tag[0] = TRK.x0 + RAIL.s0 + s
    if (move.id !== 0 && done && end.current !== move.id) { end.current = move.id; onDone?.() }
  }, Number.isFinite(gateAt) ? [gateAt] : [], () => onGate?.())
  return <group position={[TRK.x0, 0, TRK.z]}>
    <TestTrack s={0} tilt={shim} shim={shim} force={move.kind === 'pull' ? String(F) : '0'} load={load} cartRef={cart} wireRef={wire} onGate={onClickGate} lit={lit}>
      <Vec ref={arrow} color={COL.F} thick={0.012} />
      <group ref={hand} visible={false}><group quaternion={PUSH_Q}><Glove pinch={0.1} arm={0.32} /></group></group>
    </TestTrack>
  </group>
}
