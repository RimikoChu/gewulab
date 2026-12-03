// 天空：晴天是蓝天和几朵淡积云，第 1 课是雷雨前发暗的天。跟着镜头走，只有一个。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { OX, type Place } from './stage'

/** 每处天有多阴：0 晴，1 雷雨 */
const GLOOM: Partial<Record<Place, number>> = { soy: 1, rain: 0.5 }
const FOG = [new THREE.Color('#bcd8ee'), new THREE.Color('#8b9aa6')], FILL = [new THREE.Color('#cfe4ff'), new THREE.Color('#a9b9c8')]
const vert = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
const frag = `varying vec3 vD; uniform float uG; uniform float uT;
float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
float fb(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.0), e = pow(y, 0.55);
  vec3 sun = mix(vec3(0.44, 0.70, 0.98), vec3(0.05, 0.19, 0.60), smoothstep(0.0, 0.7, e));
  vec3 dark = mix(vec3(0.46, 0.52, 0.55), vec3(0.085, 0.115, 0.15), smoothstep(0.05, 0.8, e));
  vec2 q = d.xz / (y + 0.22) * 1.5 + vec2(uT * 0.004, 0.0);
  float c = fb(q + vec2(3.1, 0.4)), up = fb(q + vec2(3.1, 0.4) + vec2(0.05, 0.12));
  float m = smoothstep(0.50, 0.68, c) * smoothstep(0.0, 0.12, y), lit = clamp(0.72 + (c - up) * 3.2, 0.0, 1.0);
  sun = mix(sun, mix(vec3(0.62, 0.70, 0.80), vec3(1.0, 0.99, 0.96), lit), m * 0.88);
  dark *= 0.78 + 0.5 * fb(q * 0.9 + 7.0);
  gl_FragColor = vec4(mix(sun, dark, uG), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export function SkyDome({ at }: { at?: Place }) {
  const m = useRef<THREE.Mesh>(null), hemi = useRef<THREE.AmbientLight>(null), g = useRef(-1)
  const mat = useMemo(() => new THREE.ShaderMaterial({ uniforms: { uG: { value: 0 }, uT: { value: 0 } }, vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false, fog: false }), [])
  useFrame(({ camera, scene, clock }, dt) => {
    const want = (at && GLOOM[at]) ?? 0, near = at ? Math.abs(camera.position.x - OX[at]) < 460 : true
    g.current = g.current < 0 ? want : near ? THREE.MathUtils.damp(g.current, want, 5, Math.min(dt, 0.05)) : g.current
    m.current?.position.copy(camera.position); mat.uniforms.uG.value = g.current; mat.uniforms.uT.value = clock.elapsedTime
    const f = scene.fog as THREE.Fog | null; f?.color.copy(FOG[0]).lerp(FOG[1], g.current)
    if (hemi.current) { hemi.current.color.copy(FILL[0]).lerp(FILL[1], g.current); hemi.current.intensity = 0.5 - 0.28 * g.current }
  })
  return <><mesh ref={m} material={mat} renderOrder={1} frustumCulled={false}><sphereGeometry args={[760, 48, 32]} /></mesh><ambientLight ref={hemi} intensity={0.5} /></>
}
