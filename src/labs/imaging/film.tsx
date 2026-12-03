// 拍片子：用显卡把体模里每一样东西沿射线方向的厚度加起来，再按半值层换成透过率、换成灰度。
// 厚度的算法：每个闭合的模型，射线从背面穿出时加上“到焦点的距离”，从正面穿入时减去，加起来就是在它里面走了多远。
// 所以片子是真的投影：体模转过去、小球挪了位置、胃里有没有钡，片子都跟着变。
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { GEN } from './anat'
import { useJob } from './job'
import type { V3 } from './kit'
import { MU } from './physics'

const WIN: [number, number] = [-Math.log2(0.002), -Math.log2(0.2)]
const VS = 'varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vP = mv.xyz; gl_Position = projectionMatrix * mv; }'
const FS = 'uniform float uW; varying vec3 vP; void main(){ float d = length(vP) * 10.0 * uW; gl_FragColor = vec4(gl_FrontFacing ? -d : d, 0.0, 0.0, 1.0); }'
const thick = (w: number) => new THREE.ShaderMaterial({ uniforms: { uW: { value: w } }, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })

/** scout：只画体模的外轮廓（曝光以前的定位像）。win：从全白到全黑对应的半值层数（侧位片身体更厚，机器自动把亮度调开）。focus：焦点；plate：探测器中心（在焦点的 +x 方向）；size：探测器边长；at、yaw：体模放在哪、转了多少 */
export interface Shot { focus: V3; plateX: number; size: number; at: V3; yaw: number; ball?: V3 | null; barium?: boolean; scout?: boolean; win?: [number, number] }
/** 片子的显示材质：黑是透过得多，白是挡得多。flip：左右翻过来（正位片按惯例像面对着它看） */
export function useFilm() {
  const { gl } = useThree()
  const torso = useJob('torso', GEN.torso), bones = useJob('bones', GEN.bones), ribs = useJob('ribs', GEN.ribs), lungs = useJob('lungs', GEN.lungs), stomach = useJob('stomach', GEN.stomach)
  const ready = !!(torso && bones && ribs && lungs && stomach)
  const want = useRef<{ shot: Shot; flip: boolean } | null>(null), drawn = useRef('')
  const k = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(896, 896, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
    const mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: rt.texture }, uOn: { value: 0 }, uFlip: { value: 0 }, uScout: { value: 0 }, uLo: { value: -WIN[0] }, uHi: { value: -WIN[1] } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D t; uniform float uScout; float ins(vec2 p){ return smoothstep(0.02, 0.1, texture2D(t, p).r); } uniform float uOn, uFlip, uLo, uHi; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } void main(){ vec2 u = vec2(mix(vUv.x, 1.0 - vUv.x, uFlip), vUv.y); float e = 1.0/896.0; float n = (texture2D(t,u).r*2.0 + texture2D(t,u+vec2(e,0.)).r + texture2D(t,u-vec2(e,0.)).r + texture2D(t,u+vec2(0.,e)).r + texture2D(t,u-vec2(0.,e)).r)/6.0; float g = clamp((-n - uLo)/(uHi - uLo), 0.0, 1.0); float w = 1.0 - g; w = w * 0.93 + 0.02 + (h(floor(u*448.0)) - 0.5) * 0.035 * (0.3 + w); vec3 c = mix(vec3(0.015,0.03,0.045), vec3(0.83,0.93,0.97), pow(clamp(w,0.0,1.0), 1.55)); if (uScout > 0.5) { float q = 3.2/896.0, a = ins(u), m = 0.0; for (int i = 0; i < 8; i++) { float r = float(i) * 0.7854; m = max(m, abs(ins(u + q * vec2(cos(r), sin(r))) - a)); } c = mix(vec3(0.03,0.1,0.13), vec3(0.08,0.3,0.36), a) ; c = mix(c, vec3(0.55,0.98,1.0), m); } gl_FragColor = vec4(mix(vec3(0.012,0.03,0.04), c, uOn), 1.0); }',
    })
    mat.toneMapped = false
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), g = new THREE.Group(); scene.add(g)
    const s = MU('soft'), M = { torso: thick(s), bone: thick(MU('bone') - s), lung: thick(MU('lung') - s), ball: thick(MU('bone') - MU('lung')), ba: thick(1.1) }
    return { rt, mat, scene, cam, g, M, ball: new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), M.ball), ba: null as THREE.Mesh | null }
  }, [])
  useEffect(() => () => { k.rt.dispose() }, [k])
  useMemo(() => {
    if (!ready) return
    k.g.clear(); k.g.add(new THREE.Mesh(torso!, k.M.torso), new THREE.Mesh(bones!, k.M.bone), new THREE.Mesh(ribs!, k.M.bone), new THREE.Mesh(lungs!, k.M.lung), k.ball)
    k.ba = new THREE.Mesh(stomach!, k.M.ba); k.g.add(k.ba); k.g.children.forEach(c => { c.frustumCulled = false }); drawn.current = ''
  }, [ready, torso, bones, ribs, lungs, stomach, k])
  useFrame(() => {
    const w = want.current; k.mat.uniforms.uOn.value += ((w && ready ? 1 : 0) - k.mat.uniforms.uOn.value) * 0.12
    if (!w || !ready) return
    const key = JSON.stringify(w); if (key === drawn.current) return
    drawn.current = key; k.mat.uniforms.uFlip.value = w.flip ? 1 : 0; k.mat.uniforms.uScout.value = w.shot.scout ? 1 : 0; k.mat.uniforms.uLo.value = -(w.shot.win?.[0] ?? WIN[0]); k.mat.uniforms.uHi.value = -(w.shot.win?.[1] ?? WIN[1])
    const s = w.shot, D = s.plateX - s.focus[0]
    k.g.position.set(...s.at); k.g.rotation.y = s.yaw; k.g.children.forEach((c, i) => { c.visible = i === 0 || !s.scout }); k.ball.visible = !!s.ball; if (s.ball) k.ball.position.set(...s.ball); if (k.ba) k.ba.visible = !!s.barium
    k.cam.fov = 2 * Math.atan(s.size / 2 / D) * 180 / Math.PI; k.cam.aspect = 1; k.cam.near = 0.1; k.cam.far = 100; k.cam.position.set(...s.focus); k.cam.up.set(0, 1, 0); k.cam.lookAt(s.focus[0] + 1, s.focus[1], s.focus[2]); k.cam.updateProjectionMatrix(); k.cam.updateMatrixWorld()
    const old = gl.getRenderTarget(), cc = gl.getClearColor(new THREE.Color()).clone(), ca = gl.getClearAlpha(), sh = gl.shadowMap.enabled, tm = gl.toneMapping
    gl.shadowMap.enabled = false; gl.toneMapping = THREE.NoToneMapping
    gl.setRenderTarget(k.rt); gl.setClearColor(0x000000, 0); gl.clear(true, false, false); gl.render(k.scene, k.cam); gl.setRenderTarget(old); gl.setClearColor(cc, ca)
    gl.shadowMap.enabled = sh; gl.toneMapping = tm
  })
  return { mat: k.mat, ready, shoot: (shot: Shot | null, flip: boolean) => { want.current = shot ? { shot, flip } : null } }
}
/** 体模里一点转到场景里 */
export const place = (p: V3, at: V3, yaw: number): V3 => [at[0] + p[0] * Math.cos(yaw) + p[2] * Math.sin(yaw), at[1] + p[1], at[2] - p[0] * Math.sin(yaw) + p[2] * Math.cos(yaw)]
/** 场景里一点投到片子上：−0.5 到 0.5（flip 以后的） */
export function onFilm(w: V3, s: Shot, flip: boolean): [number, number] { const k = (s.plateX - s.focus[0]) / (w[0] - s.focus[0]) / s.size, x = (w[2] - s.focus[2]) * k; return [flip ? -x : x, (w[1] - s.focus[1]) * k] }
/** 焦点过这一点打到探测器上的落点 */
export const onPlate = (w: V3, s: Shot): V3 => { const k = (s.plateX - s.focus[0]) / (w[0] - s.focus[0]); return [s.plateX, s.focus[1] + (w[1] - s.focus[1]) * k, s.focus[2] + (w[2] - s.focus[2]) * k] }
