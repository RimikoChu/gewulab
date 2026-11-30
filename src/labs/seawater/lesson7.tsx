// 海水里的化学 · 第 7 课 海水里提镁。提镁工段沿流程的斜侧长景，从贝壳堆到镁锭：贝壳烧成生石灰、化成石灰乳，
// 加进沉淀池把镁离子沉淀成氢氧化镁；过滤，加盐酸溶成氯化镁；脱水、电解熔融的氯化镁得到镁，放出的氯气沿管道回到盐酸合成炉。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Glass as Panel, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { MGL } from './layout'
import { LESSONS, goLesson } from './lessons'
import { useRun, type V3 } from './parts'
import { MG, SEA, f0, hclFromChlorine, magnesium, sig3 } from './physics'
import { Row } from './ui'
import { Place } from './world'

const R = magnesium(MG.Vsea)
const TASKS: Task[] = [
  { id: 'read', text: '读出 100 m³ 海水里有多少镁离子', note: '128 kg，5.33×10³ mol' },
  { id: 'lime', text: '投石灰乳：要烧多少贝壳，得到多少氢氧化镁', note: '贝壳（按碳酸钙算）533 kg；沉淀出氢氧化镁 309 kg' },
  { id: 'hcl', text: '过滤并加盐酸：要多少氯化氢', note: '1.07×10⁴ mol 氯化氢：Mg(OH)₂ + 2HCl = MgCl₂ + 2H₂O' },
  { id: 'mg', text: '脱水并电解：得到多少镁和氯气', note: '镁 128 kg，氯气 379 kg：MgCl₂(熔融) =(电解) Mg + Cl₂↑' },
  { id: 'loop', text: '对账：氯气做成氯化氢，够不够下一轮溶解', note: '5.33×10³ mol Cl₂ → 1.07×10⁴ mol HCl，正好够' },
]
const STEP = [
  { btn: '投石灰乳', eqs: ['CaCO₃ =(高温) CaO + CO₂↑', 'CaO + H₂O = Ca(OH)₂', 'MgCl₂ + Ca(OH)₂ = Mg(OH)₂↓ + CaCl₂'] },
  { btn: '过滤并溶解', eqs: ['Mg(OH)₂ + 2HCl = MgCl₂ + 2H₂O'] },
  { btn: '脱水并电解', eqs: ['MgCl₂·6H₂O =(HCl 气流，△) MgCl₂ + 6H₂O', 'MgCl₂(熔融) =(电解) Mg + Cl₂↑', 'H₂ + Cl₂ =(点燃) 2HCl'] },
]

export default function Lesson7() {
  const [stage, setStage] = useState(0)
  const T = useTasks('gewu:seawater:7', TASKS)
  const run = useRun(9, () => { const s = stage + 1; setStage(s); T.check(id => id === ['lime', 'hcl', 'mg'][s - 1]) })
  const resetAll = () => { run.snap(0); setStage(0); T.reset() }
  useEffect(() => { if (!T.done.read) T.check(id => id === 'read') }, [T.done.read])   // eslint-disable-line react-hooks/exhaustive-deps
  // 氯气回路亮起来以后（第三步走到七成），第五项打勾
  const mg = stage + (run.busy ? run.k : 0)
  useEffect(() => { if (mg > 2.72 && !T.done.loop) T.check(id => id === 'loop') }, [mg > 2.72])   // eslint-disable-line react-hooks/exhaustive-deps
  const task = T.current
  const { hint, next }: { hint: string; next: boolean } = (() => {
    if (run.busy) return { hint: ['贝壳送进石灰窑，石灰乳流进沉淀池…', '滤出白色的滤饼，掉进盐酸里溶解…', '氯化镁脱水后进电解槽，氯气沿管道回到盐酸合成炉…'][stage], next: false }
    if (stage < 3) return { hint: ['第一步：投石灰乳，把镁离子沉淀出来', '第二步：过滤，加盐酸把氢氧化镁溶成氯化镁', '第三步：脱水，电解熔融的氯化镁'][stage], next: true }
    if (task) return { hint: '氯气回去做盐酸，正好够下一轮用', next: false }
    return { hint: '先沉淀，再溶解，最后电解；氯在厂里转了一圈。', next: false }
  })()
  const L = (id: string, at: V3, txt: React.ReactNode, key = false, ax = 0.5): Label => ({ id, at, ax, className: `scene-tag ${key ? 'key' : ''} -translate-y-full`, children: txt })
  const P = MGL
  const all: Label[] = [
    L('k', [P.kiln.x, P.kiln.h + 2, P.kiln.z + 1], <><small>石灰窑</small>{mg > 0 ? `贝壳 ${f0(R.caco3)} kg` : '烧贝壳'}</>, mg > 0 && mg < 1),
    L('p', [P.pond.x, P.pond.h + 1.6, P.pond.z + 3], <><small>沉淀池 · 100 m³ 海水</small>{mg < 0.4 ? '镁离子很稀' : `Mg(OH)₂ ${f0(R.mgoh2)} kg`}</>, mg > 0.3 && mg < 1),
    L('d', [P.dis.x, P.dis.h + 1.6, P.dis.z + 1], <><small>溶解槽</small>{mg < 1 ? '盐酸' : mg < 1.5 ? '滤饼掉进来' : '澄清的氯化镁溶液'}</>, mg > 1 && mg < 2),
    L('c', [P.cell.x, P.cell.h + 2.2, P.cell.z + 1.4], <><small>电解槽</small>{mg < 2 ? '熔融的氯化镁' : `镁 ${f0(R.mg)} kg · 氯气 ${f0(R.cl2.kg)} kg`}</>, mg > 2 && mg < 3),
    L('h', [P.hcl.x - 1.2, P.hcl.h + 1.4, P.hcl.z + 1], <><small>盐酸合成炉</small>{mg > 2.6 ? '氯气回来做盐酸' : 'H₂ + Cl₂'}</>, mg > 2.6, 1),
  ]
  const show = stage === 0 ? ['k', 'p'] : stage === 1 ? ['p', 'd'] : ['c', 'h']
  const labels = all.filter(l => show.includes(l.id))
  const cur = STEP[Math.min(2, stage)]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="7" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['7'], VOICE)} actionsLabel="提镁开车"
      stage={<Place at={stage === 0 ? 'l7a' : stage === 1 ? 'l7b' : 'l7c'} labels={labels} cut="mg" mg={mg} />}
      lesson={<LessonBlock no="7" title="海水里提镁" concept="先沉淀，再溶解，最后电解" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>镁离子在海水里也很稀。办法是先让它变成沉淀从海水里出来，再变回溶液，最后电解：</p>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-[14px] text-white/85">
            <li>海边的贝壳（主要成分碳酸钙）煅烧成生石灰，加水成石灰乳，加进海水，沉淀出氢氧化镁</li>
            <li>过滤，加盐酸溶解，得到氯化镁溶液</li>
            <li>浓缩结晶，在氯化氢气流中脱水得到无水氯化镁；电解熔融的氯化镁得到镁和氯气</li>
            <li>氯气和氢气合成氯化氢，再去溶解氢氧化镁</li>
          </ol>
          <p className="mt-3">用石灰乳而不用氢氧化钠：贝壳就在海边，成本低。</p>
          <p className="mt-3 text-[13.5px] text-white/65">每一步按完全反应、没有损失算，所以氯“正好”循环；实际有损耗，要补充。贝壳按纯碳酸钙算；海水的镁离子含量取约 {SEA.mg} g/L。合成盐酸用的氢气来自电解车间，只画管道。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">物料账对上了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">石灰乳沉淀、盐酸溶解、电解出镁</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">100 m³ 海水得到 128 kg 镁。放出的 379 kg 氯气回去做盐酸，正好够下一轮溶解用。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{stage < 3 ? `第 ${stage + 1} 步` : '得到的镁'}</div>
            <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{stage < 3 ? cur.btn : f0(R.mg)}<span className="ml-1 text-[15px] font-medium text-white/55">{stage < 3 ? '' : 'kg'}</span></div>
            {stage < 3 && <div className="mt-1 flex flex-col gap-0.5 font-formula text-[13px] text-white/75">{cur.eqs.map(e => <span key={e}>{e}</span>)}</div>}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">100 m³ 海水的物料账（镁离子约 {SEA.mg} g/L）</h2>
          <div className="mt-1 flex flex-col">
            <Row name="镁离子" value={`${f0(R.mMg)} kg · ${sig3(R.n)}`} unit="mol" />
            <Row name="贝壳（CaCO₃）" value={stage >= 1 ? f0(R.caco3) : '—'} unit="kg" dim={stage < 1} />
            <Row name="生石灰（CaO）" value={stage >= 1 ? f0(R.cao) : '—'} unit="kg" dim={stage < 1} />
            <Row name="氢氧化镁" value={stage >= 1 ? f0(R.mgoh2) : '—'} unit="kg" dim={stage < 1} />
            <Row name="氯化氢" value={stage >= 2 ? `${sig3(R.hcl.n)} mol · ${f0(R.hcl.kg)}` : '—'} unit={stage >= 2 ? 'kg' : ''} dim={stage < 2} />
            <Row name="无水氯化镁" value={stage >= 3 ? f0(R.mgcl2) : '—'} unit="kg" dim={stage < 3} />
            <Row name="镁" value={stage >= 3 ? f0(R.mg) : '—'} unit="kg" dim={stage < 3} />
            <Row name="氯气" value={stage >= 3 ? `${f0(R.cl2.kg)} kg · 约 ${f0(R.cl2.m3)}` : '—'} unit={stage >= 3 ? 'm³' : ''} dim={stage < 3} />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">对账</h2>
          <div className="mt-1 flex flex-col">
            <Row name="氯气做成的氯化氢" value={T.done.loop ? sig3(hclFromChlorine(R.cl2.n)) : '—'} unit="mol" hi={!!T.done.loop} dim={!T.done.loop} />
            <Row name="溶解要用的氯化氢" value={stage >= 2 ? sig3(R.hcl.n) : '—'} unit="mol" dim={stage < 2} />
          </div>
        </Panel>
      }
      actions={<>
        {[0, 1, 2].map(i => <LabButton key={i} primary={next && stage === i} pulse={next && stage === i} onClick={() => run.run()} disabled={run.busy || stage !== i}>{STEP[i].btn}</LabButton>)}
      </>}
      extras={null}
    />
  )
}
