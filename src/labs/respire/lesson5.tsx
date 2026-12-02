// 酶和细胞呼吸 · 第 5 课 酵母菌怎样呼吸：接好有氧（甲）、无氧（乙）两套装置，看两瓶石灰水谁更浑；各取滤液加酸性重铬酸钾溶液检验酒精；
// 回答甲装置能不能去掉氢氧化钠那一瓶。
import { useEffect, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { NAOH_Q, PER_GLUCOSE, TURBID, co2Ratio, dichromate, turbid } from './physics'
import { A, B, Bench5, RACK5, pos } from './scene5'
import { Choice, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { Place, ST, TOP } from './world'
import { TABLE } from './plant'

const TASKS: Task[] = [
  { id: 'a', text: '接好甲装置（有氧）：气泵 → 氢氧化钠溶液 → 酵母菌培养液 → 澄清石灰水，开泵', note: '空气先通过氢氧化钠溶液，除去其中的二氧化碳' },
  { id: 'b', text: '接好乙装置（无氧）：先封口放置一会儿，再连石灰水', note: '先耗尽瓶里原有的氧气，保证是无氧条件' },
  { id: 'lime', text: '比一比两瓶石灰水', note: '都变浑浊，甲更快、更浑：有氧时放出的二氧化碳多' },
  { id: 'alc', text: '各取滤液加酸性重铬酸钾溶液', note: '只有乙由橙色变成灰绿色：无氧时产生了酒精' },
  { id: 'q', text: '回答：甲装置去掉氢氧化钠那一瓶行不行？', note: '不行：空气里的二氧化碳会使石灰水变浑，干扰结果' },
]
const O: V3 = [ST.l5, TOP, TABLE.z + 0.45]
const at = (p: V3, dy = 0): V3 => [O[0] + p[0], O[1] + p[1] + dy, O[2] + p[2]]
const LEVEL = (x: number) => x < 0.25 ? 0 : x < 0.75 ? 1 : 2

export default function Lesson5() {
  const [pumpOn, setPumpOn] = useState(false), [bLinked, setBLinked] = useState(false), [cleared, setCleared] = useState(false), [tested, setTested] = useState(false), [ans, setAns] = useState<number | null>(null)
  const [turb, setTurb] = useState({ a: 0, b: 0 }), [naohTag, setNaohTag] = useState(false)
  const T = useTasks('gewu:respire:5', TASKS)
  const pump = useRun(2400, () => { setPumpOn(true); T.check(id => id === 'a') })
  const seal = useRun(4200, () => { setBLinked(true); T.check(id => id === 'b') })
  const test = useRun(3400, () => { setTested(true); T.check(id => id === 'alc') })
  const busy = pump.busy || seal.busy || test.busy
  useTick(busy, 120)
  // 石灰水慢慢变浑：甲开泵以后，乙接上以后；甲最后到“很浑浊”，乙到“浑浊”
  useEffect(() => {
    if (!pumpOn) return
    const t = setInterval(() => setTurb(v => {
      const a = Math.min(turbid('aer') / 2, v.a + 0.012), b = bLinked ? Math.min(turbid('ana') / 2, v.b + 0.008) : v.b
      return { a, b }
    }), 60)
    return () => clearInterval(t)
  }, [pumpOn, bLinked])
  useEffect(() => { if (bLinked && turb.a >= 0.99 && turb.b >= 0.49 && !cleared) { setCleared(true); T.check(id => id === 'lime') } }, [turb, bLinked, cleared])   // eslint-disable-line react-hooks/exhaustive-deps
  const pickAns = (k: number) => { setAns(k); if (k === NAOH_Q.answer) T.check(id => id === 'q') }
  const resetAll = () => { pump.stop(); seal.stop(); test.stop(); setPumpOn(false); setBLinked(false); setCleared(false); setTested(false); setAns(null); setTurb({ a: 0, b: 0 }); setNaohTag(false); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'pump' | 'seal' | 'test' | 'q' | null } = (() => {
    if (!task) return { hint: '酵母菌有氧、无氧都能呼吸，产物不同。', next: null }
    if (pump.busy) return { hint: '气泵开了，空气一路往后走…', next: null }
    if (seal.busy) return { hint: '乙瓶封口放置，瓶里的氧气在被耗尽…', next: null }
    if (test.busy) return { hint: '滤液加进去了，看颜色…', next: null }
    if (!pumpOn) return { hint: '甲装置：空气先过氢氧化钠溶液，再通进酵母菌培养液。开气泵', next: 'pump' }
    if (!bLinked) return { hint: '乙装置的瓶子先封口放一会儿，再连石灰水', next: 'seal' }
    if (!cleared) return { hint: '两瓶石灰水都在变浑，等一等…', next: null }
    if (!tested) return { hint: '甲比乙浑。各取 2 mL 滤液，加酸性重铬酸钾溶液', next: 'test' }
    return { hint: '甲装置去掉氢氧化钠那一瓶行不行？在面板上选一选', next: 'q' }
  })()
  const autoStep = () => { if (next === 'q') { pickAns(NAOH_Q.answer); return true } return false }

  const showNaoh = naohTag || pump.busy || (pumpOn && !bLinked)
  const sealing = seal.busy ? seal.p.current : 0
  const labels: Label[] = [
    { id: 'ja', at: at(pos(A.pump, 0.12)), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '甲 · 有氧' },
    { id: 'jb', at: at(pos(B.yeast, 0.34)), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '乙 · 无氧' },
    ...(showNaoh ? [{ id: 'n', at: at(pos(A.naoh, 0.33)), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>氢氧化钠溶液</small>除去空气中的二氧化碳</> }] : []),
    ...(seal.busy ? [{ id: 's', at: at(pos(B.yeast, 0.3)), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>封口放置</small>先耗尽瓶里的氧气 {'●'.repeat(1 + Math.floor(sealing * 4))}</> }] : []),
    ...(pumpOn ? [{ id: 'la', at: at(pos(A.lime, 0.0)), ax: 0.5, className: `scene-tag translate-y-2 ${cleared ? 'key' : ''}`, children: <><small>甲的石灰水</small>{TURBID[LEVEL(turb.a)]}</> }] : []),
    ...(bLinked ? [{ id: 'lb', at: at(pos(B.lime, 0.0)), ax: 0.5, className: `scene-tag translate-y-2 ${cleared ? 'key' : ''}`, children: <><small>乙的石灰水</small>{TURBID[LEVEL(turb.b)]}</> }] : []),
    ...(tested ? [{ id: 't', at: at(pos(RACK5, 0.2)), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>甲 {dichromate('aer')} · 乙</small>{dichromate('ana')}</> }] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="5" narration={voiced(NARRATION['5'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="两套装置" autoStep={autoStep}
      stage={<Place at="l5" labels={labels}><group position={O}>
        <group onClick={e => { e.stopPropagation(); setNaohTag(t => !t) }}><Bench5 pumpOn={pumpOn} bLinked={bLinked} turbA={turb.a} turbB={turb.b} tested={tested} seal={seal.p} test={test.p} /></group>
      </group></Place>}
      lesson={<LessonBlock no="5" title="酵母菌怎样呼吸" concept="酵母菌有氧、无氧都能呼吸，产物不同" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>酵母菌是单细胞真菌，在有氧和无氧的条件下都能生存，属于兼性厌氧菌。这个实验是对比实验：设置两个实验组（有氧、无氧），比较结果。</p>
          <p className="mt-2"><b className="text-white">检测二氧化碳</b>：使澄清石灰水变浑浊，也可使溴麝香草酚蓝溶液由蓝变绿再变黄。<b className="text-white">检测酒精</b>：橙色的重铬酸钾溶液在酸性条件下与酒精发生化学反应，变成灰绿色。</p>
          <p className="mt-2">两处讲究：甲装置里空气先通过氢氧化钠溶液，除去空气中的二氧化碳；乙装置的培养液瓶要先封口放置一段时间，耗尽瓶中原有的氧气，再连通石灰水。</p>
          <p className="mt-2">消耗等量葡萄糖时，有氧呼吸放出 {PER_GLUCOSE.aer.co2} 分子二氧化碳，无氧呼吸放出 {PER_GLUCOSE.ana.co2} 分子，比是 {co2Ratio()} : 1。酿酒时先通气让酵母菌大量繁殖，再密封让它产酒精。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两套装置比完了" title="酵母菌在有氧条件下产生大量二氧化碳和水；在无氧条件下产生酒精和少量二氧化碳" notes="装置里的瓶子按 500 mL 锥形瓶画；石灰水变浑的快慢做了加速。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>两套装置</H>
          <div className="flex flex-col gap-1.5">
            <Row name="甲 · 有氧" seen={pumpOn} on={cleared} text={<>石灰水{pumpOn ? TURBID[LEVEL(turb.a)] : '—'}<span className="text-white/55"> · </span>重铬酸钾{tested ? dichromate('aer') : '—'}</>} />
            <Row name="乙 · 无氧" seen={bLinked} on={tested} text={<>石灰水{bLinked ? TURBID[LEVEL(turb.b)] : '—'}<span className="text-white/55"> · </span>重铬酸钾{tested ? dichromate('ana') : '—'}</>} />
          </div>
          <H>消耗 1 分子葡萄糖放出</H>
          <div className="flex flex-col gap-1.5">
            <Row name="有氧" seen={cleared} text={cleared ? `${PER_GLUCOSE.aer.co2} 分子二氧化碳` : '—'} />
            <Row name="无氧" seen={cleared} text={cleared ? `${PER_GLUCOSE.ana.co2} 分子二氧化碳、${PER_GLUCOSE.ana.etoh} 分子酒精` : '—'} />
          </div>
          {cleared && <p className="mt-2 text-[13.5px] text-[#ffe9a8]">等量葡萄糖，二氧化碳 {co2Ratio()} : 1</p>}
          <H>想一想</H>
          <Choice q={NAOH_Q.q} options={NAOH_Q.options} answer={NAOH_Q.answer} picked={ans} onPick={pickAns} disabled={!tested} wrongHint="想一想：空气里本来就有二氧化碳，它进了石灰水会怎样？" />
          <p className="mt-2 text-[12.5px] text-white/50">点氢氧化钠那只瓶子，看它的作用。</p>
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'pump'} pulse={next === 'pump'} disabled={pumpOn || busy} onClick={() => pump.start()}>开气泵</LabButton>
        <LabButton primary={next === 'seal'} pulse={next === 'seal'} disabled={!pumpOn || bLinked || busy} onClick={() => seal.start()}>连接乙装置</LabButton>
        <LabButton primary={next === 'test'} pulse={next === 'test'} disabled={!cleared || tested || busy} onClick={() => test.start()}>检验酒精</LabButton>
      </>}
      extras={null}
    />
  )
}
