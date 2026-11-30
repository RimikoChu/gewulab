// 化学反应与热能 · 第 3 课 热化学方程式：测控间。控制台前立着一块大屏，屏上是 H₂(g) + ½O₂(g) = H₂O(l) ΔH = −285.8 kJ/mol；
// 屏后的观察窗外，试车台上的发动机正在喷出白色的水蒸气。三个开关：系数加倍、水改成气态、反过来写，可以叠加。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Glass as Panel, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { H2_BURN_L, VAPOR, h2PerGram, signed, thermoEq, type EqState } from './physics'
import { SCREEN3, STAND } from './layout'
import { resetLive } from './live'
import { FONT, canvas } from './mats'
import { Place } from './world'

const TASKS: Task[] = [
  { id: 'read', text: '读出屏上的方程式：1 mol 氢气完全燃烧生成液态水，放热 285.8 kJ', note: 'ΔH = −285.8 kJ/mol：负号表示放热' },
  { id: 'double', text: '系数加倍，读 ΔH（−571.6 kJ/mol）', note: '系数加倍，ΔH 也加倍：−571.6 kJ/mol' },
  { id: 'gas', text: '把水改成气态，读 ΔH（每摩尔氢气 −241.8 kJ/mol），说出少掉的 44.0 kJ 去了哪', note: '生成水蒸气少放 44.0 kJ：液态水变成水蒸气还要吸收 44.0 kJ' },
  { id: 'reverse', text: '反过来写：水分解成氢气和氧气，ΔH 是正的', note: '反应反过来，ΔH 数值不变、符号相反：+285.8 kJ/mol' },
  { id: 'gram', text: '算出 1 g 氢气完全燃烧生成液态水放热 142.9 kJ', note: '1 g 氢气是 0.5 mol：285.8 × 0.5 = 142.9 kJ' },
]
type Sw = keyof EqState

/** 屏面：深色底，中间一行大字的方程式，下面 ΔH；水改成气态时右下角画一小段能量台阶。changed 里的部分刚变过，用黄色 */
function useScreen(s: EqState, changed: Sw | null) {
  const { c, g, t } = useMemo(() => { const { c, g } = canvas(1536, 680); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { c, g, t } }, [])
  useEffect(() => {
    const W = c.width, H = c.height, e = thermoEq(s), hi = '#ffd75e', fg = '#eef4f6'
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0f2230'); bg.addColorStop(1, '#091520'); g.fillStyle = bg; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(120,170,200,0.08)'; g.lineWidth = 2; for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke() } for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke() }
    g.fillStyle = 'rgba(238,244,246,0.6)'; g.font = `600 34px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('热化学方程式', 56, 60)
    g.fillStyle = 'rgba(238,244,246,0.4)'; g.font = `500 28px ${FONT}`; g.textAlign = 'right'; g.fillText('25 ℃，101 kPa', W - 56, 60)
    // 方程式：分几段画，变过的那一段用黄色
    const parts: [string, boolean][] = [[e.lhs, changed === 'double' || changed === 'reverse'], [' = ', false], [e.rhs, changed === 'double' || changed === 'reverse' || changed === 'gas']]
    const big = '600 88px "STIX Two Text", "Times New Roman", serif'
    g.font = big; g.textAlign = 'left'
    const total = parts.reduce((w, [x]) => w + g.measureText(x).width, 0)
    let x = (W - total) / 2
    for (const [str, h] of parts) { g.fillStyle = h ? hi : fg; g.fillText(str, x, 250); x += g.measureText(str).width }
    g.font = `700 96px "STIX Two Text", "Times New Roman", serif`; g.textAlign = 'center'; g.fillStyle = changed ? hi : '#7fe3d4'
    g.fillText(`ΔH = ${signed(e.dh, 1)} kJ/mol`, W / 2, 420)
    g.font = `500 34px ${FONT}`; g.fillStyle = 'rgba(238,244,246,0.65)'
    g.fillText(e.dh < 0 ? '放热' : '吸热', W / 2, 500)
    if (s.gas) {
      // 右下角：液态水在下、水蒸气在上，差 44.0
      const x0 = W - 420, y0 = H - 40
      g.strokeStyle = 'rgba(238,244,246,0.5)'; g.lineWidth = 3
      g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x0 - 20, y0 - 170, 400, 180)
      g.strokeStyle = '#8fd0ff'; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0 - 110); g.lineTo(x0 + 150, y0 - 110); g.stroke()
      g.strokeStyle = '#7fe3d4'; g.beginPath(); g.moveTo(x0, y0 - 30); g.lineTo(x0 + 150, y0 - 30); g.stroke()
      g.fillStyle = fg; g.font = `600 30px "STIX Two Text", serif`; g.textAlign = 'left'
      g.fillText('H₂O(g)', x0 + 170, y0 - 110); g.fillText('H₂O(l)', x0 + 170, y0 - 30)
      g.strokeStyle = hi; g.lineWidth = 4; g.beginPath(); g.moveTo(x0 + 75, y0 - 36); g.lineTo(x0 + 75, y0 - 100); g.stroke()
      g.fillStyle = hi; g.beginPath(); g.moveTo(x0 + 63, y0 - 96); g.lineTo(x0 + 75, y0 - 112); g.lineTo(x0 + 87, y0 - 96); g.fill()
      g.font = `700 30px ${FONT}`; g.fillText(`吸收 ${VAPOR.toFixed(1)} kJ`, x0 + 170, y0 - 70)
    }
    t.needsUpdate = true
  }, [s.double, s.gas, s.reverse, changed, c, g, t])   // eslint-disable-line react-hooks/exhaustive-deps
  return t
}

export default function Lesson3() {
  const [s, setS] = useState<EqState>({ double: false, gas: false, reverse: false })
  const [changed, setChanged] = useState<Sw | null>(null)
  const [used, setUsed] = useState<Record<Sw, number>>({ double: 0, gas: 0, reverse: 0 })
  const T = useTasks('gewu:enthalpy:3', TASKS)
  const timer = useRef(0)
  useEffect(() => { resetLive({ fire: 0.8, steam: 0.55, idle: 1 }); return () => resetLive() }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const tex = useScreen(s, changed)
  const toggle = (k: Sw) => {
    const n = { ...s, [k]: !s[k] }; setS(n); setChanged(k)
    clearTimeout(timer.current); timer.current = window.setTimeout(() => setChanged(null), 1600)
    setUsed(u => ({ ...u, [k]: u[k] + 1 }))
    if (k === 'double' && n.double) { T.check(id => id === 'read' || id === 'gram'); T.check(id => id === 'double') }
    if (k === 'gas' && n.gas) T.check(id => id === 'gas')
    if (k === 'reverse' && n.reverse) T.check(id => id === 'reverse')
  }
  const resetAll = () => { setS({ double: false, gas: false, reverse: false }); setChanged(null); setUsed({ double: 0, gas: 0, reverse: 0 }); T.reset() }
  const e = thermoEq(s)
  const order: Sw[] = ['double', 'gas', 'reverse']
  // 下一步：按顺序每个开关先打开、再关上
  const nextSw = order.find(k => used[k] < 2) ?? null
  const task = T.current
  const name: Record<Sw, string> = { double: '系数加倍', gas: '水改成气态', reverse: '反过来写' }
  const hint = !task ? '热化学方程式要标明每种物质的状态；系数加倍，焓变加倍；反应反过来，焓变变号。'
    : !nextSw ? '热化学方程式要标明每种物质的状态；系数加倍，焓变加倍；反应反过来，焓变变号。'
    : s[nextSw] ? `再按一次“${name[nextSw]}”，恢复原样`
    : nextSw === 'double' ? '屏上是氢气燃烧生成液态水的热化学方程式。把系数加倍'
    : nextSw === 'gas' ? '把生成的水改成气态'
    : '把方程式反过来写'
  const labels: Label[] = [
    { id: 'win', at: [SCREEN3.x + SCREEN3.w / 2 - 1, SCREEN3.y + SCREEN3.h / 2 + 1.4, SCREEN3.z - 4], ax: 1, name: true, className: 'scene-name -translate-y-1/2', children: '观察窗外：试车台上的发动机喷出水蒸气' },
  ]
  const S3 = SCREEN3
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="3" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['3'], VOICE)} actionsLabel="开关（再按一次恢复）"
      stage={<Place at="l3" labels={labels}>
        {/* 大屏：一块薄薄的显示器，深色边框，立在两根立柱上 */}
        <group position={[S3.x, S3.y, S3.z]}>
          <mesh><boxGeometry args={[S3.w + 0.6, S3.h + 0.6, 0.5]} /><meshPhysicalMaterial color="#15181b" roughness={0.35} clearcoat={0.6} /></mesh>
          <mesh position-z={0.26}><planeGeometry args={[S3.w, S3.h]} /><meshBasicMaterial map={tex} toneMapped={false} /></mesh>
          {[-1, 1].map(k => <mesh key={k} position={[k * S3.w * 0.3, -S3.h / 2 - S3.y / 2 + 0.3, -0.4]}><boxGeometry args={[0.6, S3.y - S3.h / 2 + 0.6, 0.6]} /><meshStandardMaterial color="#2a2f34" roughness={0.5} metalness={0.4} /></mesh>)}
        </group>
      </Place>}
      lesson={<LessonBlock no="3" title="热化学方程式" concept="状态要标清，热量跟着系数走" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>在等压条件下进行的化学反应，其反应热等于反应的焓变，用 ΔH 表示，单位 kJ/mol。放热反应 ΔH 为负，吸热反应 ΔH 为正。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>表明反应所释放或吸收的热量的化学方程式，叫做热化学方程式</li>
            <li>要注明各物质的聚集状态：g 气态、l 液态、s 固态</li>
            <li>化学计量数表示物质的量，可以是分数；计量数加倍，ΔH 加倍</li>
            <li>反应逆向进行，ΔH 数值不变，符号相反</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">发动机喷出来的是水蒸气，所以算发动机放的热，用生成水蒸气的 −241.8 kJ/mol（每摩尔氢气）。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三个开关都试过了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">热化学方程式要标明每种物质的状态；系数加倍，焓变加倍；反应反过来，焓变变号</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">三个都打开：2H₂O(g) = 2H₂(g) + O₂(g) ΔH = +483.6 kJ/mol</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="font-formula text-[18px] text-white/85">{e.lhs} = {e.rhs}</div>
            <div className="mt-2 text-[38px] leading-none font-bold tracking-tight tabular-nums">{signed(e.dh, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">kJ/mol</span></div>
            <div className="mt-1 text-[13px] text-white/60">ΔH · {e.dh < 0 ? '放热' : '吸热'}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <ParamTile symbol="系数" value={s.double ? '× 2' : '× 1'} unit="加倍" />
            <ParamTile symbol="水" value={s.gas ? '(g)' : '(l)'} unit={s.gas ? '气态' : '液态'} />
            <ParamTile symbol="方向" value={s.reverse ? '逆' : '正'} unit={s.reverse ? '反过来写' : '燃烧'} />
          </div>
          {T.done.gram && <div className="hint-in mt-3 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed">
            <div className="text-[12.5px] text-white/55">1 g 氢气完全燃烧，生成液态水</div>
            <div className="tabular-nums">n = 1 g ÷ 2 g/mol = 0.5 mol</div>
            <div className="tabular-nums">Q = {(-H2_BURN_L).toFixed(1)} × 0.5 = <b className="text-[17px]">{h2PerGram()} kJ</b></div>
          </div>}
        </Panel>
      }
      actions={<>
        {order.map(k => <LabButton key={k} primary={s[k]} pulse={nextSw === k} onClick={() => toggle(k)} aria-pressed={s[k]}>{name[k]}</LabButton>)}
      </>}
      extras={null}
    />
  )
}
