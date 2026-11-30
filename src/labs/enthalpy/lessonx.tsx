// 化学反应与热能 · 拓展课：两个小专题共用一页，分段选择切换。
// 火箭推进剂：在贮罐区前，把氧化剂的质量也算进去，比较氢和氧、甲烷和氧“每克推进剂放多少热”。
// 自热包和冰袋：化验室东北角的小桌上，一只自热包、一只冰袋，各插一支温度计；加水、捏破水囊，看温度，再归类。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Control, Glass as Panel, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { Glove, HeatPack, IcePack, Thermometer, thermoY } from './gear'
import { Puffs } from './fx'
import { LESSONS, goLesson } from './lessons'
import { ease, seg, useRun } from './parts'
import { PROP, propPerGram, signed, type PropKey } from './physics'
import { ST, TANK, TOP, u, type V3 } from './layout'
import { resetLive } from './live'
import { Place } from './world'

type Topic = 'rocket' | 'pack'
const TASKS: Task[] = [
  { id: 'h2', text: '火箭：给氢和氧算“每克推进剂放多少热”', note: '18 g 推进剂（2 g 氢 + 16 g 氧）放 241.8 kJ：每克 13.4 kJ' },
  { id: 'ch4', text: '再给甲烷和氧算一次，比一比', note: '80 g 推进剂（16 g 甲烷 + 64 g 氧）放 802.3 kJ：每克 10.0 kJ。连氧一起算，氢氧仍然领先，但差距小多了' },
  { id: 'heat', text: '往自热包里加水，看温度计', note: '温度计上升：生石灰和水反应生成氢氧化钙，放出热量' },
  { id: 'ice', text: '捏破冰袋里的水囊，看温度计', note: '温度计下降：硝酸铵溶于水吸收热量' },
  { id: 'sort', text: '把两样分别归到“化学反应”和“溶解”', note: '自热包里生成了新物质，是化学反应；冰袋里硝酸铵只是溶解在水里，没有新物质生成' },
]
const NOOK = ST.nook, Y = TOP * 0.88 + 0.09
const PACK: V3 = [NOOK.x - u(0.1), Y, NOOK.z + u(0.04)], ICE: V3 = [NOOK.x + u(0.12), Y, NOOK.z + u(0.04)]
const TH = { lo: -10, hi: 70, len: 0.2 }

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('rocket')
  const [calc, setCalc] = useState<Record<PropKey, boolean>>({ h2: false, ch4: false })
  const [wet, setWet] = useState(false), [burst, setBurst] = useState(false), [sorted, setSorted] = useState(false)
  const T = useTasks('gewu:enthalpy:x', TASKS)
  useEffect(() => { resetLive() }, [])
  const add = useRun(4.5, () => { setWet(true); T.check(id => id === 'heat') })
  const press = useRun(4.5, () => { setBurst(true); T.check(id => id === 'ice') })
  const busy = add.busy || press.busy
  const resetAll = () => { add.snap(0); press.snap(0); setTopic('rocket'); setCalc({ h2: false, ch4: false }); setWet(false); setBurst(false); setSorted(false); T.reset() }
  const nextProp: PropKey | null = !calc.h2 ? 'h2' : !calc.ch4 ? 'ch4' : null
  const doCalc = () => { if (!nextProp) return; setCalc(c => ({ ...c, [nextProp]: true })); T.check(id => id === nextProp) }

  const hk = add.busy ? ease(seg(add.t, 0.8, 4.4)) : wet ? 1 : 0
  const ik = press.busy ? ease(seg(press.t, 0.8, 4.4)) : burst ? 1 : 0
  const tHot = 20 + 45 * hk, tCold = 20 - 16 * ik     // 只画温度计的升降，不写数值

  const task = T.current
  const want: Topic = !T.done.ch4 ? 'rocket' : 'pack'
  const { hint, next }: { hint: string; next: string | null } = !task ? { hint: '比推进剂要连氧化剂一起算；自热包靠化学反应放热，冰袋靠溶解吸热。', next: null }
    : add.busy ? { hint: '往自热包里倒一点水…', next: null }
    : press.busy ? { hint: '捏破冰袋里的水囊，揉一揉…', next: null }
    : topic !== want ? { hint: '换到“自热包和冰袋”', next: 'topic' }
    : topic === 'rocket' ? { hint: nextProp === 'h2' ? '火箭在太空里没有空气，氧也得自己带。算氢和氧这一组' : '再算甲烷和氧这一组', next: 'calc' }
    : !wet ? { hint: '往自热包里加水', next: 'add' }
    : !burst ? { hint: '捏破冰袋里的水囊', next: 'press' }
    : { hint: '一个变热、一个变凉。把它们归类', next: 'sort' }

  const labels: Label[] = topic === 'rocket' ? [
    { id: 'h2', at: [TANK.h2.x, TANK.h2.y + TANK.h2.r + 5, TANK.h2.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液氢' },
    { id: 'o2', at: [TANK.o2.x, TANK.o2.h + 14, TANK.o2.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液氧' },
    { id: 'ch4', at: [TANK.ch4.x, 26, TANK.ch4.z], ax: 0.5, className: 'scene-tag -translate-y-full', children: '液态甲烷' },
  ] : [
    { id: 'th', at: [PACK[0] - u(0.012), PACK[1] + u(0.05 + thermoY(tHot, TH.lo, TH.hi, TH.len)), PACK[2]], ax: 1, className: 'scene-tag key -translate-y-1/2', children: <><small>自热包</small>{hk > 0.5 ? '变热' : '室温'}</> },
    { id: 'tc', at: [ICE[0] + u(0.012), ICE[1] + u(0.03 + thermoY(tCold, TH.lo, TH.hi, TH.len)), ICE[2]], ax: 0, className: 'scene-tag key -translate-y-1/2', children: <><small>冰袋</small>{ik > 0.5 ? '变凉' : '室温'}</> },
    ...(sorted ? [
      { id: 's1', at: [PACK[0], PACK[1] - u(0.01), PACK[2] + u(0.08)] as V3, ax: 0.5, className: 'scene-tag', children: '化学反应' },
      { id: 's2', at: [ICE[0], ICE[1] - u(0.01), ICE[2] + u(0.08)] as V3, ax: 0.5, className: 'scene-tag', children: '溶解' },
    ] : []),
  ]
  const acts = topic === 'rocket'
    ? [{ key: 'calc', text: nextProp === 'ch4' ? '算甲烷和氧' : '算氢和氧', on: doCalc, dis: !nextProp }]
    : [{ key: 'add', text: '加水', on: () => { if (!busy && !wet) add.run() }, dis: busy || wet }, { key: 'press', text: '捏破水囊', on: () => { if (!busy && !burst) press.run() }, dis: busy || burst || !wet }, { key: 'sort', text: '归类', on: () => { setSorted(true); T.check(id => id === 'sort') }, dis: busy || !wet || !burst || sorted }]
  return (
    <LabShell title="化学反应与热能" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={topic === 'rocket' ? '火箭推进剂' : '自热包和冰袋'}
      stage={<Place at={topic === 'rocket' ? 'x1' : 'x2'} labels={labels}>
        {topic === 'pack' && <>
          <group position={PACK}><HeatPack wet={hk > 0.2} /></group>
          <group position={[PACK[0] + u(0.03), PACK[1] + u(0.045), PACK[2] - u(0.01)]} rotation-z={0.12}><Thermometer t={tHot} lo={TH.lo} hi={TH.hi} len={TH.len} /></group>
          <Puffs at={[PACK[0], PACK[1] + u(0.07), PACK[2]]} on={hk > 0.3} opt={{ rate: 6, life: 2.6, size: [u(0.025), u(0.08)], speed: u(0.04), color: '#f6f6f2', opacity: 0.25, spread: 0.4, jitter: u(0.03) }} />
          {add.busy && add.t < 1.6 && <group position={[PACK[0] + u(0.06), PACK[1] + u(0.16), PACK[2]]} rotation={[0, 0, 1.0]}>
            <mesh position-y={u(0.04)}><cylinderGeometry args={[u(0.022), u(0.022), u(0.1), 24]} /><meshPhysicalMaterial color="#cfe6ee" transparent opacity={0.4} roughness={0.05} clearcoat={1} /></mesh>
            <group position={[u(0.025), u(0.04), 0]} rotation-z={-1.2}><Glove s={u(0.005)} /></group>
          </group>}
          <group position={ICE}><IcePack burst={ik > 0.1} /></group>
          <group position={[ICE[0] - u(0.02), ICE[1] + u(0.028), ICE[2] - u(0.01)]} rotation-z={-0.1}><Thermometer t={tCold} lo={TH.lo} hi={TH.hi} len={TH.len} /></group>
          {press.busy && press.t < 3 && <group position={[ICE[0] + u(0.02), ICE[1] + u(0.05), ICE[2]]} rotation={[0.3, 0, Math.PI]}><Glove s={u(0.006)} /></group>}
        </>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="火箭和生活" concept="放热吸热，身边处处都有" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>火箭在太空里没有空气可用，氧化剂也得自己带上。比较推进剂，要用“燃料加氧化剂”的总质量来除。</p>
          <ul className="mt-3 flex flex-col gap-1.5 text-[14px] text-white/80">
            <li className="font-formula">{PROP.h2.eq}　ΔH = {signed(PROP.h2.dh, 1)} kJ/mol</li>
            <li className="font-formula">{PROP.ch4.eq}　ΔH = {signed(PROP.ch4.dh, 1)} kJ/mol</li>
            <li>有一种自热包里装的是生石灰，加水后 CaO + H₂O = Ca(OH)₂，放出热量</li>
            <li>有一种冰袋里装的是硝酸铵和一小袋水，捏破水袋，硝酸铵溶于水吸收热量；这是溶解，不是化学反应</li>
          </ul>
          <p className="mt-3 text-[13.5px] text-white/65">甲烷和氧那一行的 ΔH 由燃烧热 −890.3 和 2 × 44.0 用盖斯定律算出（水按气态）。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">拓展做完了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">比火箭推进剂要连氧化剂一起算；生活里的放热、吸热，有的来自化学反应，有的来自溶解</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          {topic === 'rocket' ? <>
            <div className="text-[13px] text-white/60">每克推进剂放出的热</div>
            {(['h2', 'ch4'] as PropKey[]).map(k => <div key={k} className="mt-3 rounded-xl bg-white/8 px-3.5 py-3">
              <div className="flex items-baseline justify-between"><span className="text-[15px] font-semibold">{PROP[k].name}</span><span className="text-[26px] font-bold tabular-nums">{calc[k] ? propPerGram(k).toFixed(1) : '—'}<span className="ml-1 text-[13px] font-medium text-white/55">kJ/g</span></span></div>
              <div className="mt-1 font-formula text-[13px] text-white/65">{PROP[k].eq}</div>
              {calc[k] && <div className="hint-in mt-1 text-[13.5px] tabular-nums text-white/80">{(-PROP[k].dh).toFixed(1)} kJ ÷ ({PROP[k].parts}) g = {propPerGram(k).toFixed(1)} kJ/g</div>}
            </div>)}
          </> : <>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/8 px-2 py-3"><div className="text-[13px] text-white/60">自热包</div><div className="mt-1 text-[22px] font-bold">{hk > 0.5 ? '变热' : '—'}</div><div className="mt-1 text-[12.5px] text-white/55">{sorted ? '化学反应' : ''}</div></div>
              <div className="rounded-xl bg-white/8 px-2 py-3"><div className="text-[13px] text-white/60">冰袋</div><div className="mt-1 text-[22px] font-bold">{ik > 0.5 ? '变凉' : '—'}</div><div className="mt-1 text-[12.5px] text-white/55">{sorted ? '溶解' : ''}</div></div>
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">温度计只看升降，不读数值。判断是不是化学反应，看有没有新物质生成。</p>
          </>}
        </Panel>
      }
      actions={<>
        {acts.map(a => <LabButton key={a.key} primary={next === a.key} pulse={next === a.key} onClick={a.on} disabled={a.dis}>{a.text}</LabButton>)}
      </>}
      extras={
        <Control label="专题">
          <Segmented label="专题" pulse={next === 'topic'} want={want} value={topic} disabled={busy} onChange={v => setTopic(v as Topic)} options={[{ value: 'rocket', label: '火箭推进剂' }, { value: 'pack', label: '自热包和冰袋' }]} />
        </Control>
      }
    />
  )
}
