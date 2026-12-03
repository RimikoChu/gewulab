// 医学影像 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是读片室，屏上放着前几课的图。题目里的数从计算核心取。
import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X as Cross } from 'lucide-react'
import { RoundedBox } from '@react-three/drei'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { Metal, lathe, type RY } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { useFilm } from './film'
import { Monitor, txt, useScreen } from './gear'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { activity, echoDepth, half, pct } from './physics'
import { shotOf } from './scene2'
import { drawCT } from './scene3'
import { drawB } from './scene4'
import { VOICE } from './voice'
import { Room, Table, X } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const D4 = (echoDepth(77.9e-6) * 100).toFixed(1)
const QS: Q[] = [
  { lesson: '1', q: '某种 X 射线在软组织里的半值层是 3.5 cm。穿过 10.5 cm 软组织后，剩下原来的多少？', options: ['1/3', '1/6', '1/8', '1/9'], answer: 2, why: `10.5 ÷ 3.5 = 3 个半值层。每过一个，在剩下的里面再少一半：(1/2)³ = 1/8，是 ${pct(half(3))}%。` },
  { lesson: '2', q: '胸片上肺是黑的，脊柱是白的。下面的解释哪个对？', options: ['肺吸收 X 射线多，所以黑', '肺几乎不挡 X 射线，透过来的多，探测器受照多，显示成黑', '肺离探测器远', '骨头自己会发光'], answer: 1, why: '片子越黑，表示这条线上透过来的射线越多。肺里大多是空气，挡得少；骨挡得多，所以白。' },
  { lesson: '3', q: '一块 2×2 的测试块，只知道两个行和、两个列和，能不能唯一确定四格？', options: ['能，四个方程四个未知数', '不能，这四个方程只有三个是独立的，还要再照一个方向', '不能，至少要照一百个方向', '能，只要行和不相等'], answer: 1, why: '两个行和加起来，一定等于两个列和加起来，所以四个方程里有一个是多余的。加照一条斜线，就能解出来。' },
  { lesson: '4', q: '超声在软组织里的速度取 1540 m/s。探头发出脉冲后 77.9 μs 收到一个回声，这个界面大约有多深？', options: ['3.0 cm', '6.0 cm', '12.0 cm', '24.0 cm'], answer: 1, why: `声音来回走了两趟，要除以 2：1540 × 77.9×10⁻⁶ ÷ 2 = 0.060 m，是 ${D4} cm。` },
  { lesson: '5', q: '做多普勒测量时，把探头摆成和血管垂直，测得的频移几乎是 0。这说明：', options: ['血不流了', '血流方向和声束垂直，沿声束方向没有速度的一份', '探头坏了', '血流太快，超出了量程'], answer: 1, why: '频移只和沿声束方向的那一份速度有关。垂直时 cosθ = 0，流得再快也测不出。' },
  { lesson: '6', q: '锝-99m 的半衰期是 6 小时。400 MBq 的锝-99m 放 18 小时后，活度是多少？（不考虑排出）', options: ['0', '约 133 MBq', '100 MBq', '50 MBq'], answer: 3, why: `18 小时是 3 个半衰期，剩 1/8：400 ÷ 8 = ${Math.round(activity('tc', 18))} MBq。` },
  { lesson: '7', q: '下面哪一种检查不用电离辐射？', options: ['胸片', 'CT', 'B 超', '用锝-99m 的骨显像'], answer: 2, why: 'B 超用的是超声，是机械波。胸片和 CT 用 X 射线，锝-99m 放出 γ 射线，都是电离辐射。' },
  { lesson: '6', q: 'X 射线穿过 4 个半值层的厚度，和一种示踪剂过了 4 个半衰期，剩下的比例：', options: ['都是 1/4', '都是 1/8', '都是 1/16', '前者 1/16，后者 0'], answer: 2, why: '一个按厚度减半，一个按时间减半，是同一个规律：(1/2)⁴ = 1/16。第 1 课和第 6 课算的是同一种账。' },
  { lesson: '2', q: '四种成像各靠什么？下面哪一组配对全对？', options: ['X 光—反射；B 超—透过；CT—透过后计算；核医学—示踪剂发出射线', 'X 光—透过；B 超—反射；CT—许多方向的透过再计算；核医学—示踪剂发出射线', 'X 光—透过；B 超—反射；CT—反射后计算；核医学—体外的射线穿过身体', '四种都靠透镜成像'], answer: 1, why: 'X 光和 CT 看穿过去的，B 超看反射回来的，核医学看身体里的示踪剂自己发出来的。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:imaging:q'

/** 读片室：一排竖屏，上面是前几课拍的片子和图；桌上键盘、台灯、一本夹子 */
function Reading() {
  const a = useFilm(); a.shoot(shotOf('pa', 8), false)
  const ct = useScreen(640, 640, (g, w) => { drawCT(g, 64, 0, 0, w); txt(g, 'CT · 胸部一层', 24, 34, 30, '#9fd4d2') }, []), us = useScreen(640, 640, (g, w) => { drawB(g, 'convex', 10, 20, w - 20); txt(g, 'B 超 · 腹部', 24, 34, 30, '#9fd4d2') }, [])
  const m = useMemo(() => ({ lamp: lathe([[0, 0], [0.9, 0], [0.95, 0.08], [0.3, 0.25], [0.1, 0.5], [0.1, 3.0], [0, 3.0]] as RY[]), shade: lathe([[0.45, 0.9], [1.25, 0], [1.32, 0], [0.5, 0.96]] as RY[]), mouse: lathe([[0, 0], [0.34, 0], [0.4, 0.12], [0.3, 0.26], [0, 0.32]] as RY[]), seat: lathe([[0, 0], [1.7, 0], [1.9, 0.15], [1.85, 0.5], [0, 0.66]] as RY[]) }), [])
  return <group position={[X.quiz, 0, 0]}>
    <Table x={0} w={23} d={6} z={-6} top={7.6} color="#8a6a4c" />
    {/* 左边一块大屏，右边两块上下叠着，都挂在桌后的支架上 */}
    {([[-3.25, 13.75, 6.6, 0.06], [3.05, 15.85, 4.75, -0.06], [3.05, 10.75, 4.75, -0.06]] as number[][]).map(([x, y, w, r], i) => <Monitor key={i} w={w} h={w} mat={i === 0 ? a.mat : undefined} map={i === 1 ? ct : i === 2 ? us : undefined} position={[x, y, -6.6]} rotation={r} />)}
    {[-3.25, 3.05].map(x => <group key={x}><mesh position={[x, 12.5, -7.6]} castShadow><boxGeometry args={[0.7, 10, 0.4]} /><Metal kind="aluminum" rough={0.5} env={0.7} /></mesh><RoundedBox args={[2.8, 0.14, 1.8]} radius={0.06} position={[x, 7.7, -7.2]} castShadow><meshStandardMaterial color="#39434a" roughness={0.4} metalness={0.5} /></RoundedBox></group>)}
    <RoundedBox args={[4.6, 0.18, 1.5]} radius={0.07} position={[-3.2, 7.72, -3.9]} castShadow><meshStandardMaterial color="#1d2428" roughness={0.5} /></RoundedBox>{Array.from({ length: 48 }, (_, i) => <mesh key={i} position={[-5.25 + (i % 12) * 0.373, 7.84, -4.4 + Math.floor(i / 12) * 0.33]}><boxGeometry args={[0.31, 0.06, 0.27]} /><meshStandardMaterial color="#59666d" roughness={0.6} /></mesh>)}
    <mesh geometry={m.mouse} position={[2.0, 7.6, -3.9]} scale={[0.8, 1, 1.25]} castShadow><meshPhysicalMaterial color="#2c353a" roughness={0.3} clearcoat={0.5} /></mesh>
    <group position={[-0.2, 7.6, -4.6]} rotation-y={0.12}><RoundedBox args={[2.6, 0.12, 3.2]} radius={0.04} castShadow><meshStandardMaterial color="#2f6f86" roughness={0.6} /></RoundedBox><mesh position-y={0.07} rotation-x={-Math.PI / 2}><planeGeometry args={[2.3, 2.9]} /><meshStandardMaterial color="#f2efe6" roughness={0.8} /></mesh>{[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[-0.1, 0.075, -1 + i * 0.42]} rotation-x={-Math.PI / 2}><planeGeometry args={[1.7, 0.07]} /><meshStandardMaterial color="#8d979a" /></mesh>)}</group>
    <group position={[-5.9, 7.6, -4.4]}><mesh geometry={m.lamp} castShadow><Metal kind="brass" rough={0.4} /></mesh><mesh geometry={m.shade} position-y={2.7}><meshStandardMaterial color="#f0c477" emissive="#e8a548" emissiveIntensity={0.9} side={2} roughness={0.7} /></mesh><pointLight position={[0, 2.5, 0.3]} color="#ffcf8a" intensity={26} distance={12} /></group>
    <RoundedBox args={[20.4, 5.4, 0.3]} radius={0.06} position={[0, 4.3, -8.3]} receiveShadow><meshStandardMaterial color="#6a5848" roughness={0.6} /></RoundedBox>
    {[-7.4, 7.4].map(x => <group key={x} position={[x, 0, -5.9]}><RoundedBox args={[4.6, 6.5, 4.6]} radius={0.12} position-y={3.7} castShadow receiveShadow><meshStandardMaterial color="#7a6552" roughness={0.55} /></RoundedBox>{[1.6, 3.7, 5.8].map(y => <group key={y} position={[0, y, 2.32]}><RoundedBox args={[4.2, 1.9, 0.12]} radius={0.05} castShadow><meshStandardMaterial color="#8d7661" roughness={0.5} /></RoundedBox><mesh position={[0, 0.5, 0.16]}><boxGeometry args={[1.3, 0.12, 0.14]} /><Metal kind="stainless" /></mesh></group>)}</group>)}
    <group position={[-2.6, 0, -0.6]}><mesh geometry={m.seat} position-y={4.6} castShadow><meshStandardMaterial color="#274a58" roughness={0.75} /></mesh><mesh position-y={2.5}><cylinderGeometry args={[0.2, 0.2, 4.4, 20]} /><Metal kind="stainless" /></mesh>{[0, 1, 2, 3, 4].map(i => <group key={i} rotation-y={i * 1.2566}><mesh position={[1, 0.4, 0]} rotation-z={-0.1}><boxGeometry args={[2, 0.18, 0.32]} /><meshStandardMaterial color="#2b3439" metalness={0.4} roughness={0.5} /></mesh><mesh position={[1.9, 0.22, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.22, 0.22, 0.2, 18]} /><meshStandardMaterial color="#15191c" /></mesh></group>)}</group>
  </group>
}

export default function Quiz() {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<(number | null)[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) && a.length === QS.length ? a : QS.map(() => null) } catch { return QS.map(() => null) } })
  const [finale, setFinale] = useState(false)
  const q = QS[i], mine = picked[i]
  const answered = picked.filter(x => x !== null).length, right = picked.filter((x, k) => x === QS[k].answer).length
  const choose = (k: number) => {
    if (mine !== null) return
    const n = picked.map((x, j) => j === i ? k : x); setPicked(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* 忽略 */ }
    if (n.every(x => x !== null)) setTimeout(() => setFinale(true), 1400)
  }
  const resetAll = () => { setPicked(QS.map(() => null)); setI(0); setFinale(false); try { localStorage.removeItem(KEY) } catch { /* 忽略 */ } }
  const done = { all: answered === QS.length, pass: right >= 7 }
  const hint = mine === null ? '选一个答案' : mine === q.answer ? '答对了' : `答错了：可以回到第 ${q.lesson} 课再做一遍`
  return (
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title={TITLE} lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Room at="quiz" labels={[]}><Reading /></Room>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。穿过去、反射回来、自己发出来，这几种成像你已经分清了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
          <LabButton primary className="mx-auto mt-4" onClick={() => setFinale(false)}>看每题的讲解</LabButton>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>第 {i + 1} / {QS.length} 题 · 对应第 {q.lesson} 课</span><span className="tabular-nums">答对 {right} / {answered}</span></div>
          <div className="mt-2 flex gap-1">{QS.map((x, k) => <button key={k} onClick={() => setI(k)} aria-label={`第 ${k + 1} 题`} className={cn('h-1.5 flex-1 rounded-full', picked[k] === null ? 'bg-white/15' : picked[k] === x.answer ? 'bg-[#35c7b3]' : 'bg-[#ff6b6b]', k === i && 'ring-2 ring-white/60')} />)}</div>
          <p className="mt-4 text-[16px] leading-relaxed font-medium">{q.q}</p>
          <div className="mt-4 flex flex-col gap-2">
            {q.options.map((o, k) => {
              const isRight = mine !== null && k === q.answer, isWrong = mine === k && k !== q.answer
              return (
                <button key={k} onClick={() => choose(k)} disabled={mine !== null}
                  className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[15px] transition-colors', isRight ? 'bg-[#35c7b3]/25 text-white' : isWrong ? 'bg-[#ff6b6b]/25 text-white' : mine !== null ? 'bg-white/6 text-white/50' : 'bg-white/10 hover:bg-white/18')}>
                  <span className={cn('grid size-6 flex-none place-items-center rounded-full text-[13px] font-semibold', isRight ? 'bg-[#35c7b3] text-[#06231f]' : isWrong ? 'bg-[#ff6b6b] text-white' : 'bg-white/12')}>{isRight ? <Check className="size-3.5" strokeWidth={3.5} /> : isWrong ? <Cross className="size-3.5" strokeWidth={3.5} /> : 'ABCD'[k]}</span>{o}
                </button>
              )
            })}
          </div>
          {mine !== null && <p className="hint-in mt-4 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed text-white/85">{q.why}</p>}
        </Glass>
      }
      actions={<>
        <LabButton onClick={() => setI(k => Math.max(0, k - 1))} disabled={i === 0}><ArrowLeft className="size-4" />上一题</LabButton>
        <LabButton primary={mine !== null} pulse={mine !== null && i < QS.length - 1} onClick={() => setI(k => Math.min(QS.length - 1, k + 1))} disabled={i === QS.length - 1}>下一题<ArrowRight className="size-4" /></LabButton>
        {mine !== null && mine !== q.answer && <LabButton onClick={() => goLesson(q.lesson)}>回第 {q.lesson} 课</LabButton>}
      </>}
      extras={null}
    />
  )
}
