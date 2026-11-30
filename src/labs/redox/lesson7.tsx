// 氧化还原反应 · 第 7 课 配平：再生塔旁的立式控制柜。柜门上一块大屏，一步步用化合价升降法配平三个式子：
// 标变价 → 列升降 → 求最小公倍数 → 配变价物质 → 补其余；配完按“检查守恒”，柜门上原子、电荷、电子三盏灯逐个亮。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useState } from 'react'
import * as THREE from 'three'
import { Glass as Panel, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { canvas, drawEq, richCenter, richText, sansF, tex, FONT } from './mats'
import { seg, useRun } from './parts'
import { SKELETONS, SP, balance, fmtOx, type SpKey } from './physics'
import { CAB } from './plant'
import { Place } from './world'

const BAL = SKELETONS.map(s => balance(s.r))
const NO = ['一', '二', '三']
const STEPS = ['标变价', '列升降', '求相等', '配变价物质', '补其余']
const TASKS: Task[] = SKELETONS.map((s, i) => {
  const b = BAL[i], f = (k: SpKey) => SP[k].f
  const eq = `${b.result.left.map(([c, k]) => `${c > 1 ? c : ''}${f(k)}`).join(' + ')} = ${b.result.right.map(([c, k]) => `${c > 1 ? c : ''}${f(k)}`).join(' + ')}`
  return { id: `e${i}`, text: `配平式${NO[i]}：${s.r.left.map(([, k]) => f(k)).join(' + ')} → …`, note: i === 0 ? `${eq}；8 份硝酸里只有 2 份被还原` : eq }
})
/** 每一步定下了哪些系数（用来上色） */
function coefsAt(i: number, step: number): Partial<Record<SpKey, number>> | true {
  if (step >= 5) return true
  if (step === 4) return BAL[i].fixed
  return {}
}
const scrCache = new Map<string, THREE.CanvasTexture>()
/** 控制柜的屏：上面一行是第几步，中间是式子，下面是这一步写出来的东西 */
function screenTex(i: number, step: number, checked: number) {
  const key = `${i}${step}${checked}`, hit = scrCache.get(key); if (hit) return hit
  const W = 1600, H = 1032, { c, g } = canvas(W, H), b = BAL[i], sk = SKELETONS[i].r
  g.fillStyle = '#0c1820'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#f2f4f1'; g.fillRect(14, 14, W - 28, H - 28)
  g.fillStyle = '#2a6f9e'; g.fillRect(14, 14, W - 28, 78)
  g.fillStyle = '#fff'; g.font = sansF(40); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`配平 · 式${NO[i]}`, 44, 54)
  STEPS.forEach((s, j) => { const x = 560 + j * 200; g.fillStyle = j < step ? '#7fe3d4' : 'rgba(255,255,255,0.45)'; g.font = `${j < step ? 700 : 500} 30px ${FONT}`; g.textAlign = 'center'; g.fillText(`${j + 1} ${s}`, x, 54) })
  // 式子
  const r = step >= 5 ? b.result : sk, color: Partial<Record<SpKey, string>> = {}
  if (step === 4) for (const k of Object.keys(b.fixed) as SpKey[]) color[k] = '#c0392b'
  if (step === 5) for (const k of Object.keys(b.coef) as SpKey[]) if (!(k in b.fixed)) color[k] = '#2b62c8'
  const opt = { size: 88, marks: step >= 1 ? 'changed' as const : 'none' as const, coefs: coefsAt(i, step), coefColor: color, arrow: step < 5 }
  const lay = drawEq(g, r, 0, 0, opt, false), s = Math.min(1, (W - 120) / lay.width)
  g.save(); g.translate((W - lay.width * s) / 2, 330); g.scale(s, s); drawEq(g, r, 0, 0, opt); g.restore()
  // 下面几行
  const line = (t: string, y: number, col = '#22262b', size = 46) => { g.textBaseline = 'alphabetic'; richCenter(g, t, W / 2, y, size, (px: number) => `600 ${px}px ${FONT}`, col) }
  const up = b.up, dn = b.down
  if (step >= 2) {
    line(`${up.el}：${fmtOx(up.from)} → ${fmtOx(up.to)}，升 ${up.per}${step >= 3 ? `　× ${up.times} = ${up.per * up.times}` : ''}`, 520, '#c0392b')
    line(`${dn.el}：${fmtOx(dn.from)} → ${fmtOx(dn.to)}，降 ${dn.per}${step >= 3 ? `　× ${dn.times} = ${dn.per * dn.times}` : ''}`, 600, '#2b62c8')
  }
  if (step >= 3) line(`最小公倍数 ${b.lcm}：升高的总数 = 降低的总数 = ${b.lcm}`, 690, '#22262b', 40)
  if (step === 4) line(`定下：${(Object.entries(b.fixed) as [SpKey, number][]).map(([k, v]) => `${SP[k].f} ${v}`).join('，')}`, 790, '#c0392b', 40)
  if (step >= 5) line(`再用原子守恒${sk.left.concat(sk.right).some(([, k]) => SP[k].q) ? '和电荷守恒' : ''}补齐：${(Object.entries(b.coef) as [SpKey, number][]).filter(([k]) => !(k in b.fixed)).map(([k, v]) => `${SP[k].f} ${v}`).join('，')}`, 790, '#2b62c8', 40)
  if (checked > 0) {
    const items = [`原子守恒`, `电荷：左 ${fmtSigned(b.check.chargeL)}，右 ${fmtSigned(b.check.chargeR)}`, `电子：转移 ${b.e}e⁻`]
    items.forEach((t, j) => { if (j >= checked) return; const x = 300 + j * 500; g.fillStyle = '#2f8f6b'; g.beginPath(); g.arc(x - 150, 900, 22, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - 161, 900); g.lineTo(x - 152, 910); g.lineTo(x - 137, 890); g.stroke(); g.textBaseline = 'middle'; richText(g, t, x - 116, 902, 36, (px: number) => `600 ${px}px ${FONT}`, '#22262b') })
    if (i === 0 && checked >= 3) line('8 份 HNO₃ 里，2 份被还原成 NO，6 份成了 Cu(NO₃)₂', 980, '#5a5d62', 34)
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; scrCache.set(key, t)
  return t
}
const fmtSigned = (v: number) => v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0'
const HINT = [
  ['式一：标出变价元素的化合价', '式一：列出铜升几价、氮降几价', '式一：让升高的总数等于降低的总数', '式一：先配变价物质的系数', '式一：其余的用原子守恒补齐'],
  ['式二：标出变价元素的化合价', '式二：列出锰降几价、铁升几价', '式二：让升高的总数等于降低的总数', '式二：先配变价物质的系数', '式二：其余的用原子守恒和电荷守恒补齐'],
  ['式三：标出变价元素的化合价', '式三：列出氯降几价、铁升几价', '式三：让升高的总数等于降低的总数', '式三：先配变价物质的系数', '式三：其余的用原子守恒和电荷守恒补齐'],
]

export default function Lesson7() {
  const [eq, setEq] = useState(0)
  const [step, setStep] = useState(0)
  const [checkedOf, setCheckedOf] = useState<boolean[]>([false, false, false])
  const T = useTasks('gewu:redox:7', TASKS)
  const check = useRun(2.4, () => { const c = checkedOf.map((x, i) => i === eq ? true : x); setCheckedOf(c); T.check(id => c[+id.slice(1)]) })
  const resetAll = () => { check.snap(0); setEq(0); setStep(0); setCheckedOf([false, false, false]); T.reset() }
  const lit = checkedOf[eq] ? 3 : check.busy ? Math.floor(seg(check.t, 0.2, 2.2) * 3 + 0.01) : 0
  const b = BAL[eq]

  const task = T.current
  const { hint, next }: { hint: string; next: 'step' | 'check' | 'swap' | null } = !task ? { hint: '先让化合价升高的总数等于降低的总数，再用原子守恒和电荷守恒配其余的。', next: null }
    : check.busy ? { hint: '逐项检查：原子、电荷、电子…', next: null }
    : checkedOf[eq] ? { hint: `式${NO[eq]}配平了。换一个式子`, next: 'swap' }
    : step < 5 ? { hint: HINT[eq][step], next: 'step' }
    : { hint: `式${NO[eq]}：检查原子、电荷、电子三项守恒`, next: 'check' }

  const labels: Label[] = [
    { id: 'n1', at: [CAB.x, CAB.h + 0.4, CAB.z], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '再生塔控制柜' },
  ]
  return (
    <LabShell title="氧化还原反应" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="配平"
      stage={<Place at="l7" labels={labels} want={{ lamps: [lit > 0, lit > 1, lit > 2] }}>
        <mesh position={[CAB.x, CAB.screenY, CAB.z + CAB.d / 2 + 0.18]}><planeGeometry args={[CAB.sw, CAB.sh]} /><meshBasicMaterial map={screenTex(eq, step, lit)} toneMapped={false} /></mesh>
      </Place>}
      lesson={<LessonBlock no="7" title="配平" concept="升高的总数，等于降低的总数" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>化合价升降法：标出变价元素的化合价 → 列出升高和降低的数目 → 求最小公倍数，使升降总数相等 → 配变价物质的系数 → 用原子守恒（离子方程式还要电荷守恒）配其余的 → 检查。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li>式一：Cu 升 2，N 降 3，最小公倍数 6；8 份 HNO₃ 里 2 份被还原</li>
            <li>式二：Mn 降 5，Fe 升 1；电荷左 −1 + 10 + 8 = +17，右 +2 + 15 = +17</li>
            <li>式三：用氯酸钠代替氯气把亚铁离子变回铁离子，Cl 从 +5 降到 −1，降 6</li>
          </ul>
        </>} />}
      finale={T.finale && <div>
        <p className="text-[17px] leading-snug font-bold">先让化合价升高的总数等于降低的总数，再用原子守恒和电荷守恒配其余的</p>
        <p className="mt-1 text-[14px] leading-relaxed text-white/70">三个式子都过了三项检查：原子、电荷、电子都守恒。</p>
      </div>}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-[13px] text-white/60">式{NO[eq]} · {SKELETONS[eq].name}</div>
          <div className="mt-2 flex flex-col gap-1">
            {STEPS.map((s, j) => <div key={s} className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[14.5px] ${j < step ? 'bg-white/10' : j === step && !checkedOf[eq] ? 'bg-[#35c7b3]/20' : 'text-white/45'}`}><span className="w-4 tabular-nums">{j + 1}</span>{s}{j < step && <span className="ml-auto text-[#7fe3d4]">✓</span>}</div>)}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/8 py-2"><div className="text-[12.5px] text-white/55">升高</div><div className="text-[22px] font-bold tabular-nums text-[#ff8a7a]">{step >= 2 ? b.up.per : '—'}</div></div>
            <div className="rounded-xl bg-white/8 py-2"><div className="text-[12.5px] text-white/55">降低</div><div className="text-[22px] font-bold tabular-nums text-[#8fb4ff]">{step >= 2 ? b.down.per : '—'}</div></div>
            <div className="rounded-xl bg-white/8 py-2"><div className="text-[12.5px] text-white/55">最小公倍数</div><div className="text-[22px] font-bold tabular-nums">{step >= 3 ? b.lcm : '—'}</div></div>
          </div>
          <p className="mt-3 text-[14px] text-white/75">转移电子：{step >= 5 ? `${b.e}e⁻` : '—'}</p>
        </Panel>
      }
      actions={<>
        <LabButton primary={next === 'step'} pulse={next === 'step'} onClick={() => setStep(s => Math.min(5, s + 1))} disabled={check.busy || step >= 5}>下一步</LabButton>
        <LabButton primary={next === 'check'} pulse={next === 'check'} onClick={() => check.run()} disabled={check.busy || step < 5 || checkedOf[eq]}>检查守恒</LabButton>
        <LabButton primary={next === 'swap'} pulse={next === 'swap'} onClick={() => { const n = checkedOf.findIndex(x => !x); setEq(n < 0 ? (eq + 1) % 3 : n); setStep(0) }} disabled={check.busy || !checkedOf[eq] || checkedOf.every(Boolean)}>换一个式子</LabButton>
      </>}
      extras={null}
    />
  )
}
