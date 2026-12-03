// 晴天的天空：头顶深蓝，往地平线渐渐变浅，几朵积云慢慢飘。是一个跟着镜头走的大球，永远在所有东西后面。
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

const FOG = new THREE.Color('#a8c8e8')
export function Sky() {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform float uT;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
float fb(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= 0.5; } return s; }
// 云的厚薄：先定哪里有一团，再让边缘鼓成一个个小团
float cl(vec2 p) { float m = fb(p * 0.8 + vec2(2.7, 8.3)); return smoothstep(0.55, 0.69, m + 0.4 * (fb(p * 2.4 + 5.0) - 0.5)); }
void main() {
  vec3 d = normalize(vD); float y = max(d.y, 0.0);
  vec3 col = mix(vec3(0.30, 0.58, 1.0), vec3(0.115, 0.335, 0.86), smoothstep(0.0, 0.36, pow(y, 0.8))); col = mix(vec3(0.40, 0.66, 1.0), col, smoothstep(0.0, 0.09, y));
  // 云按方位角和高度角来画，近地平线也是一朵朵的，底平顶鼓
  vec2 p = vec2(atan(d.x, -d.z) * 5.0 + uT * 0.0025, y * 15.0), L = vec2(0.14, 0.2);
  float c = cl(p), lit = clamp(0.72 + 0.9 * (c - cl(p + L)), 0.0, 1.0);
  vec3 w = mix(vec3(0.66, 0.76, 0.92), vec3(1.65, 1.6, 1.52), lit); col = mix(col, w, c * smoothstep(0.03, 0.12, d.y));
  gl_FragColor = vec4(col, 1.0);
}` }), [])
  useFrame(s => { ref.current!.position.copy(s.camera.position); mat.uniforms.uT.value = s.clock.elapsedTime; if (s.scene.fog) s.scene.fog.color.copy(FOG) })
  return <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}><sphereGeometry args={[500, 48, 32]} /></mesh>
}
