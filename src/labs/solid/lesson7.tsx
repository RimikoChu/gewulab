// 立体几何 · 第 7 课 用坐标再算一遍（空间直角坐标系；法向量；用向量求二面角、线面角、点到平面的距离）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene7 from './scene7'
import { useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { degText, dot, fx, itemResult, ITEMS, len, N0, RNAME, ROOF, roofNormal, sub, vecText, type ItemKey } from './physics'
import { Big, F, Step } from './ui'

const TASKS: Task[] = [
  { id: 'roof', text: '屋面和楼板：求西坡的法向量，算夹角', note: 'cos = 4/5，36.87°：和第 6 课量的一样' },
  { id: 'ridge', text: '两坡屋面：法向量的夹角和二面角', note: '法向量夹角 73.74°，屋脊下是钝角：二面角 106.26°' },
  { id: 'brace', text: '斜撑 AE 和东坡屋面所成的角', note: 'sin θ ≈ 0.615，θ ≈ 37.92°（是正弦，不是余弦）' },
  { id: 'lamp', text: '楼板上的灯 P 到西坡屋面的距离', note: '12 ÷ 5 = 2.40 m：比到屋脊的 3 m 近' },
]
const KEYS = Object.keys(ITEMS) as ItemKey[]
const SHORT: Record<ItemKey, string> = { roof: '屋面和楼板', ridge: '两坡屋面', brace: '斜撑和东坡', lamp: '灯到西坡' }

export default function Lesson7() {
  const [item, setItem] = useState<ItemKey>('roof')
  const [seen, setSeen] = useState<string[]>([])
  const [normal, setNormal] = useState(false)
  const [calc, setCalc] = useState(false)
  const [aim, setAim] = useState<string | null>(null)
  const R = useMotion(0)                                    // 读坐标：一个点一个点测
  const T = useTasks('gewu:solid:7', TASKS)
  const busy = R.busy
  const need = ITEMS[item].pts as readonly string[]
  const allSeen = need.every(k => seen.includes(k))
  const res = itemResult(item)

  const choose = (k: ItemKey) => { if (busy) return; setItem(k); setSeen([]); setNormal(false); setCalc(false); setAim(null); R.jump(0) }
  const read = () => {
    if (busy || allSeen) return
    const todo = need.filter(k => !seen.includes(k)), got = [...seen]
    R.jump(0)
    const step = (i: number) => {
      if (i >= todo.length) { setAim(null); return }
      setAim(todo[i])
      R.go(i + 1, 1.1, () => { got.push(todo[i]); setSeen([...got]); step(i + 1) })
    }
    step(0)
  }
  const pick = (k: string) => { if (busy) return; setAim(k); if (!seen.includes(k)) setSeen(s => [...s, k]) }
  const findN = () => { if (busy || !allSeen || normal) return; setNormal(true) }
  const compute = () => { if (busy || !normal || calc) return; setCalc(true); T.check(id => id === item) }
  const resetAll = () => { choose('roof'); T.reset() }

  const task = T.current
  const want = (task?.id ?? 'lamp') as ItemKey
  const { hint, next }: { hint: string; next: 'item' | 'read' | 'normal' | 'calc' | null } = (() => {
    if (!task) return { hint: '有了坐标和法向量，角和距离都能算。', next: null }
    if (busy) return { hint: '全站仪的激光一个点一个点地测…', next: null }
    if (item !== want) return { hint: `在“算什么”里选“${SHORT[want]}”`, next: 'item' }
    if (!allSeen) return { hint: `读坐标：测 ${need.map(k => RNAME[k]).join('、')}`, next: 'read' }
    if (!normal) return { hint: item === 'brace' ? '求东坡屋面的法向量' : item === 'ridge' ? '求两坡屋面的法向量' : '求西坡屋面的法向量', next: 'normal' }
    if (!calc) return { hint: item === 'roof' ? '算一算：两个法向量的夹角' : item === 'ridge' ? '算一算：法向量夹角，再看屋脊下是锐角还是钝角' : item === 'brace' ? '算一算：AE 和法向量，算的是正弦' : '算一算：点到平面的距离', next: 'calc' }
    return { hint: '点一个节点，测它的坐标', next: null }
  })()

  const n1 = roofNormal('west'), n2 = roofNormal('east')
  const AE = sub(ROOF.E, ROOF.A), AP = sub(ROOF.P, ROOF.A)
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="7" narration={voiced(NARRATION['7'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="全站仪"
      stage={<Scene7 st={{ item, seen, aim, normal, calc, onPick: pick }} />}
      lesson={<LessonBlock no="7" title="用坐标再算一遍" concept="有了坐标，角和距离都能算" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>直线 <F>l</F> ⊥ 平面 α，取 <F>l</F> 的方向向量 <F>n</F>，叫做平面 α 的<b className="text-white">法向量</b>。求法：设 <F>n = (x, y, z)</F>，让它和平面内两个不共线的向量的数量积都为 0。</p>
          <p className="mt-2">两个平面的夹角和它们法向量的夹角相等或互补；二面角是锐角还是钝角，要看图。</p>
          <p className="mt-2">直线和平面所成的角 θ：<F>sin θ = |u·n| ÷ (|u||n|)</F>。</p>
          <p className="mt-2">点 P 到平面的距离：<F>d = |AP·n| ÷ |n|</F>，A 是平面内一点。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四个量都算出来了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">给每个点一个坐标，求出平面的法向量，二面角、线面角、点到面的距离都能算。两个法向量的夹角和二面角相等或互补，要看一眼图再定。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={item === 'lamp' ? '点到平面的距离' : item === 'brace' ? '线面角' : item === 'ridge' ? '二面角' : '屋面和楼板的夹角'} value={calc ? (item === 'lamp' ? fx(res.value) : degText(res.value)) : '—'} unit={item === 'lamp' ? 'm' : undefined} color="#ffb877" />
          <h2 className="mt-4 text-[12.5px] text-white/55">坐标</h2>
          {need.map(k => <Step key={k} k={RNAME[k]} on={seen.includes(k)}>{seen.includes(k) ? vecText(ROOF[k]) : '—'}</Step>)}
          <h2 className="mt-3 text-[12.5px] text-white/55">法向量和计算</h2>
          {(item === 'roof' || item === 'ridge' || item === 'lamp') && <Step k="西坡 n₁ ⊥ AD、AR₁" on={normal}>{normal ? `${vecText(n1)}` : '—'}</Step>}
          {(item === 'ridge' || item === 'brace') && <Step k="东坡 n₂ ⊥ BC、BR₁" on={normal}>{normal ? `${vecText(n2)}` : '—'}</Step>}
          {item === 'roof' && <Step k={<>cos = n₁·n₀ ÷ (|n₁||n₀|)</>} on={calc}>{calc ? `${fx(dot(n1, N0), 0)} ÷ (${fx(len(n1), 0)} × 1) = ${fx(res.cos ?? 0)}` : '—'}</Step>}
          {item === 'ridge' && <>
            <Step k="cos⟨n₁, n₂⟩" on={calc}>{calc ? `${fx(dot(n1, n2), 0)} ÷ ${fx(len(n1) * len(n2), 0)} = ${fx(res.cos ?? 0)}` : '—'}</Step>
            <Step k="法向量的夹角" on={calc}>{calc ? degText(res.normals ?? 0) : '—'}</Step>
            <Step k="屋脊下是钝角，取补角" on={calc}>{calc ? degText(res.value) : '—'}</Step>
          </>}
          {item === 'brace' && <>
            <Step k={<>AE，|AE|</>} on={calc}>{calc ? `${vecText(AE)}，√61 ≈ ${fx(len(AE))}` : '—'}</Step>
            <Step k="sin θ = |AE·n₂| ÷ (|AE||n₂|)" on={calc}>{calc ? `${fx(res.dotv ?? 0, 0)} ÷ (${fx(len(AE))} × 5) ≈ ${fx(res.sin ?? 0, 3)}` : '—'}</Step>
          </>}
          {item === 'lamp' && <>
            <Step k="AP" on={calc}>{calc ? vecText(AP) : '—'}</Step>
            <Step k="d = |AP·n₁| ÷ |n₁|" on={calc}>{calc ? `${fx(res.dotv ?? 0, 0)} ÷ ${fx(len(n1), 0)} = ${fx(res.value)} m` : '—'}</Step>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'read'} pulse={next === 'read'} onClick={read} disabled={busy || allSeen}>读坐标</LabButton>
        <LabButton primary={next === 'normal'} pulse={next === 'normal'} onClick={findN} disabled={busy || !allSeen || normal}>求法向量</LabButton>
        <LabButton primary={next === 'calc'} pulse={next === 'calc'} onClick={compute} disabled={busy || !normal || calc}>算一算</LabButton>
      </>}
      extras={
        <Control label="算什么">
          <Segmented label="算什么" pulse={next === 'item'} want={want} value={item} disabled={busy} onChange={v => choose(v as ItemKey)} options={KEYS.map(k => ({ value: k, label: SHORT[k] }))} />
        </Control>
      }
    />
  )
}
