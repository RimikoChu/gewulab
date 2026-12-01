// 物质进出细胞 · 第 3 课 细胞液有多浓：粗梯度五皿找范围，细梯度四皿把范围收窄；0.50 那一皿换回清水不复原，0.30 那一皿能复原。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { CellField } from './field'
import { useAfter, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { CELLS, COARSE, FINE, MEAN, bracket, canRecover, fraction, vacuoleRatio } from './physics'
import { Bench3, FIELD3 } from './scene3'
import { fieldToWorld } from './field'
import { Chart, Finale, H } from './ui'
import { VOICE } from './voice'
import { BZ, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'coarse', text: '做粗梯度（0.10–0.50 g/mL 五皿），一皿一皿数质壁分离的细胞', note: '0.10 一个都没分离，0.20 全部分离：细胞液浓度在 0.10–0.20 之间' },
  { id: 'fine', text: '在 0.10–0.20 之间做细梯度（0.12、0.14、0.16、0.18），再数一遍', note: '0.14 有 30%，0.16 有 70%：收窄到 0.14–0.16 g/mL' },
  { id: 'dead', text: '把 0.50 那一皿换回清水，看能不能复原', note: '不复原：外界溶液太浓，细胞失水过多死了' },
  { id: 'live', text: '再把 0.30 那一皿换回清水', note: '复原了：细胞还活着' },
]
const O: V3 = [ST.l3, TOP, BZ]
const N = 20, C0 = Array.from({ length: N }, (_, i) => CELLS[(i * 7) % N])
const f2 = (c: number) => c.toFixed(2)

export default function Lesson3() {
  const [made, setMade] = useState({ coarse: false, fine: false })
  const [sel, setSel] = useState<number | null>(null)
  const [seen, setSeen] = useState<number[]>([])
  const [water, setWater] = useState<number[]>([])
  const [ver, setVer] = useState(0)            // 换了一皿、或者换了清水：视野重新开始变化
  const avg = useRef(1)
  const T = useTasks('gewu:membrane:3', TASKS)
  const settled = useAfter(sel !== null, 2600, ver)
  useEffect(() => {
    if (!settled || sel === null) return
    if (water.includes(sel)) { T.check(id => (id === 'dead' && sel === 0.5) || (id === 'live' && sel === 0.3 && !!T.done.dead)); return }
    const s = seen.includes(sel) ? seen : [...seen, sel]; setSeen(s)
    T.check(id => (id === 'coarse' && COARSE.every(c => s.includes(c))) || (id === 'fine' && FINE.every(c => s.includes(c))))
  }, [settled])   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (c: number) => { setSel(c); setVer(v => v + 1) }
  const resetAll = () => { setMade({ coarse: false, fine: false }); setSel(null); setSeen([]); setWater([]); setVer(v => v + 1); T.reset() }

  const task = T.current
  const opts = task?.id === 'fine' && made.fine ? FINE : COARSE
  const nextOf = (list: number[]) => list.find(c => !seen.includes(c))
  const { hint, next, want }: { hint: string; next: 'coarse' | 'fine' | 'pick' | 'water' | null; want?: number } = (() => {
    if (!task) return { hint: '刚好不分离和刚好分离之间，就是细胞液的浓度。', next: null }
    if (sel !== null && !settled) return { hint: water.includes(sel) ? '换成清水了，看细胞能不能吸水恢复…' : `${f2(sel)} g/mL 那一皿：表皮泡在里面，细胞在变…`, next: null }
    if (task.id === 'coarse') {
      if (!made.coarse) return { hint: '先做粗梯度：五皿从 0.10 到 0.50 g/mL，每皿放一片表皮', next: 'coarse' }
      const c = nextOf(COARSE)!; return { hint: `换到 ${f2(c)} g/mL 那一皿，数一数`, next: 'pick', want: c }
    }
    if (task.id === 'fine') {
      if (!made.fine) return { hint: '细胞液浓度在 0.10 和 0.20 之间。在这个区间里做细梯度', next: 'fine' }
      const c = nextOf(FINE)!; return { hint: `换到 ${f2(c)} g/mL 那一皿，数一数`, next: 'pick', want: c }
    }
    if (task.id === 'dead') return sel !== 0.5 ? { hint: '选回 0.50 g/mL 那一皿', next: 'pick', want: 0.5 } : { hint: '把这一皿换回清水，看能不能复原', next: 'water' }
    return sel !== 0.3 ? { hint: '不复原。再选 0.30 g/mL 那一皿', next: 'pick', want: 0.3 } : { hint: '把 0.30 这一皿也换回清水', next: 'water' }
  })()

  // 视野里每个细胞：泡在 sel 里的液泡体积；换回清水的，活的复原，死的不变
  const back = sel !== null && water.includes(sel), dead = back && !canRecover(sel!)
  const ratios = C0.map(c0 => sel === null || (back && !dead) ? 1 : vacuoleRatio(sel, c0))
  const fr = sel === null ? null : fraction(sel)
  const seenC = seen.filter(c => COARSE.includes(c)), seenF = seen.filter(c => FINE.includes(c))
  const band = task?.id === 'coarse' || !T.done.coarse ? (seenC.length === 5 ? bracket(COARSE) : null) : seenF.length === 4 ? bracket(FINE) : bracket(COARSE)
  const allPts = [...COARSE, ...FINE].sort((a, b) => a - b)
  const curve = Array.from({ length: 41 }, (_, i) => { const c = 0.1 + i * 0.01; return { x: c, y: vacuoleRatio(c) * 100 } })
  const at = (x: number, y: number): V3 => { const p = fieldToWorld(FIELD3.pos, FIELD3.tilt, [x * FIELD3.k, y * FIELD3.k, 0.2]); return [O[0] + p[0], O[1] + p[1], O[2] + p[2]] }
  const labels: Label[] = [
    { id: 'f', at: at(0, -FIELD3.R - 0.1), ax: 0.5, className: 'scene-tag key', children: sel === null ? <>泡在清水里的表皮</> : <><small>{f2(sel)} g/mL{back ? ' → 清水' : ''}</small>{back ? (dead ? '不复原' : '复原了') : settled ? `质壁分离 ${fr!.n} / ${fr!.of}（${Math.round(fr!.p * 100)}%）` : '数一数…'}</> },
    { id: 'tr', at: [O[0] - 0.7, O[1] + 0.1, O[2] + 0.95], ax: 1, name: true, className: 'scene-name -translate-x-2', children: '梯度盘' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="3" narration={voiced(NARRATION['3'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="浓度梯度"
      stage={<Place at="tray" labels={labels}><group position={O}>
        <Bench3 filled={new Set([...(made.coarse ? COARSE : []), ...(made.fine ? FINE : [])])} water={new Set(water)} sel={sel} onPick={c => { if (opts.includes(c) && (sel === null || settled)) pick(c) }}>
          <CellField key={ver} from={C0.map(c0 => sel === null ? 1 : back ? vacuoleRatio(sel, c0) : 1)} n={N} R={FIELD3.R} ratios={ratios} dead={C0.map(() => dead)} speed={0.3} liquid={sel !== null && !back ? '#e9dbb4' : '#d6ebf0'} avg={avg} />
        </Bench3>
      </group></Place>}
      lesson={<LessonBlock no="3" title="细胞液有多浓" concept="刚好不分离和刚好分离之间，就是细胞液的浓度" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>细胞液的浓度没法直接量。把同一片表皮分别放进一排不同浓度的蔗糖溶液里：外界溶液比细胞液浓，细胞才失水、发生质壁分离。</p>
          <p className="mt-2">一片表皮里各个细胞的细胞液浓度不完全一样，所以浓度慢慢升高时，发生质壁分离的细胞越来越多。<b className="text-white">刚好不发生</b>和<b className="text-white">刚好发生</b>（约一半细胞分离）的两个浓度之间，就是细胞液浓度所在的范围。梯度越密，估得越准。</p>
          <p className="mt-2">外界溶液浓度过高，细胞失水过多而死亡，再放回清水也不能复原。</p>
        </>} />}
      finale={T.finale && <Finale kicker="粗梯度、细梯度、复原都做完了" title={`这片表皮的细胞液浓度在 ${f2(bracket(FINE)![0])}–${f2(bracket(FINE)![1])} g/mL 之间`} text="外界溶液过浓，细胞会因失水过多而死亡，不能再复原。" notes={`细胞液浓度是示意值（这片表皮平均约 ${f2(MEAN)} g/mL），曲线来自简化的模型。`} />}
      panel={
        <Glass className="px-4 py-4">
          <H>质壁分离的细胞比例（模型）</H>
          <Chart xr={[0.08, 0.52]} yr={[0, 100]} xt={[0.1, 0.2, 0.3, 0.4, 0.5]} yt={[0, 50, 100]} xLabel="蔗糖溶液浓度（g/mL）" yLabel="比例（%）" fmtX={x => x.toFixed(1)} band={band}
            lines={seen.length > 1 ? [{ pts: allPts.filter(c => seen.includes(c)).map(c => ({ x: c, y: fraction(c).p * 100 })), color: '#7fe3d4' }] : []}
            dots={seen.map(c => ({ x: c, y: fraction(c).p * 100, color: FINE.includes(c) ? '#ffe9a8' : '#7fe3d4' }))} />
          {band && <p className="-mt-1 text-center text-[13.5px] text-[#ffe9a8]">细胞液浓度在 {f2(band[0])}–{f2(band[1])} g/mL 之间</p>}
          <H>平均液泡体积（模型）</H>
          <Chart xr={[0.08, 0.52]} yr={[0, 100]} xt={[0.1, 0.2, 0.3, 0.4, 0.5]} yt={[0, 50, 100]} xLabel="蔗糖溶液浓度（g/mL）" yLabel="液泡体积（%）" fmtX={x => x.toFixed(1)}
            lines={[{ pts: curve, color: '#c48ad8', dash: true }]} dots={seen.map(c => ({ x: c, y: vacuoleRatio(c) * 100, color: '#c48ad8' }))} />
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'coarse'} disabled={made.coarse} onClick={() => setMade(m => ({ ...m, coarse: true }))}>做粗梯度</LabButton>
        <LabButton pulse={next === 'fine'} disabled={!T.done.coarse || made.fine} onClick={() => setMade(m => ({ ...m, fine: true }))}>做细梯度</LabButton>
        <LabButton pulse={next === 'water'} disabled={sel === null || water.includes(sel) || !settled} onClick={() => { setWater(w => [...w, sel!]); setVer(v => v + 1) }}>换回清水</LabButton>
      </>}
      extras={
        <Control label="看哪一皿（g/mL）">
          <Segmented label="看哪一皿" pulse={next === 'pick'} want={want !== undefined ? String(want) : null} value={sel === null ? '' : String(sel)} disabled={!made.coarse || (sel !== null && !settled)} onChange={v => pick(Number(v))} options={opts.map(c => ({ value: String(c), label: f2(c) }))} />
        </Control>
      }
    />
  )
}
