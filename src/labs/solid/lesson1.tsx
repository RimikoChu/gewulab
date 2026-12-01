// 立体几何 · 第 1 课 把外皮摊平（柱、锥、台的侧面展开图和表面积）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { useMotion } from './hooks'
import { voiced } from '@/lab-kit/narration'
import Scene1 from './scene1'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { degText, fx, MODELS, piText, unfoldOf, type ModelKey } from './physics'
import { Big, F, Table } from './ui'

const TASKS: Task[] = [
  { id: 'cyl', text: '剪开圆柱，量一量', note: '矩形：长 18.85 dm，宽 4 dm，侧面积 24π ≈ 75.40 dm²' },
  { id: 'cone', text: '剪开圆锥，量扇形的半径和圆心角', note: '半径 5 dm，圆心角 216°，侧面积 15π ≈ 47.12 dm²' },
  { id: 'frus', text: '剪开圆台，看扇环', note: '大扇形剪掉小扇形：侧面积 11.25π ≈ 35.34 dm²' },
  { id: 'pyr', text: '剪开正四棱锥，量三角形的高', note: '是斜高 5 dm，不是棱锥的高 4 dm：侧面积 60 dm²' },
]
const KEYS = Object.keys(MODELS) as ModelKey[]
const FORMULA: Record<ModelKey, string> = { cyl: 'S侧 = 2πrh', cone: 'S侧 = πrl', frus: 'S侧 = π(r′ + r)l', pyr: 'S侧 = 4 × ½ah′' }
const OPEN_HINT: Record<ModelKey, string> = {
  cyl: '剪开圆柱：沿一条母线划开，摊平在垫子上',
  cone: '剪开圆锥：沿一条母线划开，摊平在垫子上',
  frus: '剪开圆台：沿一条母线划开，摊平在垫子上',
  pyr: '剪开正四棱锥：沿侧棱划开，把四个侧面摊平',
}

export default function Lesson1() {
  const [model, setModel] = useState<ModelKey>('cyl')
  const [open, setOpen] = useState(false)
  const [measured, setMeasured] = useState(false)
  const [rows, setRows] = useState<ModelKey[]>([])
  const T = useTasks('gewu:solid:1', TASKS)
  const U = useMotion(0), u = U.v
  const flat = u > 0.999, busy = u > 0.001 && u < 0.999
  const info = unfoldOf(model)

  const choose = (k: ModelKey) => { if (busy) return; U.jump(0); setModel(k); setOpen(false); setMeasured(false) }
  const measure = () => {
    if (!flat || measured) return
    setMeasured(true)
    if (!rows.includes(model)) setRows([...rows, model])
    T.check(id => id === model)
  }
  const resetAll = () => { U.jump(0); setModel('cyl'); setOpen(false); setMeasured(false); setRows([]); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'model' | 'open' | 'measure' | null } = (() => {
    if (!task) return { hint: '圆柱摊开是矩形，圆锥是扇形，圆台是扇环。', next: null }
    if (busy) return { hint: open ? '美工刀划开一条线，外皮慢慢摊平…' : '卷回去…', next: null }
    if (model !== task.id) return { hint: `在“模型”里选“${MODELS[task.id as ModelKey].name}”`, next: 'model' }
    if (!open) return { hint: OPEN_HINT[model], next: 'open' }
    if (!measured) return { hint: model === 'pyr' ? '量一量：三角形的高是多少？' : '量一量展开图', next: 'measure' }
    return { hint: '量好了', next: null }
  })()

  const area = info.area
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="卡纸模型"
      stage={<Scene1 model={model} u={u} measured={measured} />}
      lesson={<LessonBlock no="1" title="把外皮摊平" concept="剪开摊平，曲面的面积就能量" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>把立体图形的表面沿一些线剪开、摊在平面上，得到的平面图形叫它的<b className="text-white">展开图</b>。</p>
          <p className="mt-2">圆柱的侧面展开是矩形，长是底面周长 2π<F>r</F>，宽是高 <F>h</F>：<F>S侧 = 2πrh</F>。</p>
          <p className="mt-2">圆锥的侧面展开是扇形，半径是母线 <F>l</F>，弧长是底面周长 2π<F>r</F>：<F>S侧 = πrl</F>。</p>
          <p className="mt-2">圆台的侧面展开是扇环，等于大扇形减小扇形：<F>S侧 = π(r′ + r)l</F>。</p>
          <p className="mt-2">表面积 = 侧面积 + 底面积。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">四只模型都剪开量过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">圆柱的侧面摊开是矩形，圆锥是扇形，圆台是扇环。扇形的半径是母线，弧长是底面的周长。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <Big cap={FORMULA[model]} value={measured ? fx(area.side) : '—'} unit="dm²" color="#ffb877" />
          {measured && area.sideK !== undefined && <p className="mt-1 text-center text-[13.5px] text-white/70">= {piText(area.sideK)}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            {model === 'cyl' && <><ParamTile symbol="r" value="3" unit="dm · 底面半径" /><ParamTile symbol="h" value="4" unit="dm · 高" /></>}
            {model === 'cone' && <><ParamTile symbol="r" value="3" unit="dm · 底面半径" /><ParamTile symbol="l" value={measured ? '5' : '?'} unit="dm · 母线" /></>}
            {model === 'frus' && <><ParamTile symbol="r′, r" value="1.5, 3" unit="dm · 上下底半径" /><ParamTile symbol="l" value={measured ? '2.5' : '?'} unit="dm · 母线" /></>}
            {model === 'pyr' && <><ParamTile symbol="a" value="6" unit="dm · 底边" /><ParamTile symbol="h′" value={measured ? '5' : '?'} unit="dm · 斜高" /></>}
            <ParamTile symbol="展开图" value={measured ? info.shape : '—'} unit={measured && 'angle' in info ? `圆心角 ${degText(info.angle as number)}` : measured ? info.dims.map(([k, v]) => `${k} ${fx(v)}`).join('，') : '剪开以后量'} />
            <ParamTile symbol="S表" value={measured ? fx(area.total) : '—'} unit="dm² · 表面积" />
          </div>
          <Table title="记录" head={['模型', '展开图', '侧面积', '表面积']} rows={rows.map(k => { const q = unfoldOf(k); return [MODELS[k].name, q.shape, fx(q.area.side), fx(q.area.total)] })} />
          {rows.length === 0 && <p className="mt-3 text-[13px] text-white/55">剪开摊平以后，按“量一量”记一行。</p>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'open'} pulse={next === 'open'} onClick={() => { setOpen(true); U.go(1, 0.3) }} disabled={busy || open}>剪开摊平</LabButton>
        <LabButton primary={next === 'measure'} pulse={next === 'measure'} onClick={measure} disabled={!flat || measured}>量一量</LabButton>
        <LabButton onClick={() => { setOpen(false); setMeasured(false); U.go(0, 0.5) }} disabled={busy || !open}>合回去</LabButton>
      </>}
      extras={
        <Control label="模型">
          <Segmented label="模型" pulse={next === 'model'} want={(task?.id as ModelKey) ?? null} value={model} disabled={busy} onChange={v => choose(v as ModelKey)} options={KEYS.map(k => ({ value: k, label: MODELS[k].name }))} />
        </Control>
      }
    />
  )
}
