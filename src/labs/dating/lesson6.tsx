// 给地球测年龄 · 第 6 课 定年：把量出来的五个年龄挂上岩壁，用“谁先谁后”夹出每一层的年龄范围。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { S, faultX, rockAt, wallZ, type V3 } from './geo'
import { LESSONS, TITLE, goLesson } from './lessons'
import { PickWall, Trace } from './marks'
import { NARRATION } from './narration'
import { LAYERS, MEASURED, UNITS, bracket, yi, type FossilKey, type MKey, type UnitKey } from './physics'
import Scene6, { BX, MAGE, MNAME } from './scene6'
import { Ask, Big, Fin, Fossil, H, Line, Note, useArrows, useSpace } from './ui'
import { VOICE } from './voice'
import { Place } from './world'

const UKS = Object.keys(UNITS) as UnitKey[]
/** 每一样的两条依据、括号的位置、加亮哪几种岩石、里面的化石 */
const WHY: Record<UnitKey, { old: string; young: string; y: [number, number]; mark: [number, number]; fossils: FossilKey[]; at: number }> = {
  l1: { old: '压在花岗岩基底上', young: '被火山灰甲盖住', y: [LAYERS.l1.y0, LAYERS.l1.y1], mark: [1, 0], fossils: ['trilobite'], at: 160 },
  l23: { old: '盖在火山灰甲上面', young: '被岩脉切穿', y: [LAYERS.l2.y0 + 6, LAYERS.l3.y1], mark: [2, 3], fossils: ['coral', 'fern'], at: 322 },
  fault: { old: '错开了岩脉', young: '被第 4 层盖住', y: [110, LAYERS.l3.y1], mark: [8, 0], fossils: [], at: 265 },
  l4: { old: '', young: '火山灰乙就夹在层里', y: [LAYERS.l4.y0, LAYERS.l4.y1], mark: [4, 0], fossils: ['track'], at: 480 },
}
const range = (u: UnitKey) => { const b = bracket(u); return b.inside ? `约 ${yi(MEASURED[b.inside])} 亿年前` : `${yi(b.oldAge)} 亿 – ${yi(b.youngAge)} 亿年前` }
const TASKS: Task[] = [
  { id: 'hang', text: '把五块年龄牌挂上岩壁', note: '四块用铀铅量的，一块用碳十四' },
  { id: 'l1', text: '第 1 层（三叶虫）：夹出范围', note: range('l1') }, { id: 'l23', text: '第 2、3 层（鱼、蕨类）：夹出范围', note: range('l23') },
  { id: 'fault', text: '断层：夹出范围', note: range('fault') }, { id: 'l4', text: '第 4 层（恐龙足迹）：定出年龄', note: `${yi(MEASURED.ashB)} 亿年前后` },
]
export default function Lesson6() {
  const [up, setUp] = useState(false), [u, setU] = useState<UnitKey>('l1'), [done, setDone] = useState<UnitKey[]>([]), [rows, setRows] = useState<UnitKey[]>([]), [info, setInfo] = useState<MKey | null>(null)
  const T = useTasks('gewu:dating:6', TASKS), b = bracket(u), d = done.includes(u), r = rows.includes(u), w = WHY[u]
  useEffect(() => { if (!info) return; const t = setTimeout(() => setInfo(null), 5000); return () => clearTimeout(t) }, [info])
  const hang = () => { if (up) return; setUp(true); T.check(id => id === 'hang') }
  const pick = (v: UnitKey) => setU(v)
  const clamp = () => { if (up && !d) setDone([...done, u]) }
  const save = () => { if (!d || r) return; const n = [...rows, u]; setRows(n); T.check(id => n.includes(id as UnitKey)) }
  const resetAll = () => { setUp(false); setU('l1'); setDone([]); setRows([]); setInfo(null); T.reset() }
  const want = UKS.find(x => !rows.includes(x)) ?? null, name = UNITS[u].name
  const { hint, next }: { hint: string; next: 'hang' | 'pick' | 'clamp' | 'save' | null } = (() => {
    if (!up) return { hint: '把前两课量出来的五个年龄挂到取样的地方', next: 'hang' }
    if (!want) return { hint: '点一块年龄牌，看它是怎么量出来的。', next: null }
    if (r) return { hint: `换成${UNITS[want].name}`, next: 'pick' }
    if (!d) return { hint: u === 'l4' ? '第 4 层里就夹着一层火山灰：定出它的年龄' : `${name}自己测不出年龄：用两边量得出的把它夹住`, next: 'clamp' }
    return { hint: `${name}：${range(u)}。记录下来`, next: 'save' }
  })()
  useSpace(() => { if (next === 'hang') hang(); else if (next === 'clamp') clamp(); else if (next === 'save') save() }); useArrows(UKS, u, pick)
  const at = (y: number): V3 => [(BX + 26) * S, y * S, wallZ(BX, 300) + 1.5], lit: MKey[] = !d ? [] : b.inside ? [b.inside] : [b.old, b.young]
  const labels: Label[] = [
    ...UKS.filter(() => up && !d).map((x): Label => ({ id: x, at: x === 'fault' ? [(faultX(70) + 24) * S, 70 * S, wallZ(faultX(70) + 24, 70) + 0.4] : [168 * S, WHY[x].at * S, wallZ(160, WHY[x].at) + 0.5], ax: 0, className: 'scene-tag -translate-y-1/2', style: { fontSize: 14, ...(x === u ? { background: '#ffe9a8' } : null) }, children: <>{UNITS[x].name}{rows.includes(x) && <small className="ml-1.5 mr-0!">{range(x)}</small>}</> })),
    ...(d ? [
      { id: 'rng', at: at((w.y[0] + w.y[1]) / 2), ax: 0, className: 'scene-tag key -translate-y-1/2', style: { fontSize: 16, background: 'rgba(10,30,32,0.82)', color: '#fff', border: '2px solid #4fe0c8', padding: '6px 9px' }, children: <span className="flex items-center gap-2">{w.fossils.map(f => <Fossil key={f} k={f} size={26} color="#ffe9c8" />)}<b>{range(u)}</b></span> },
      { id: 'yng', at: at(w.y[1] + (b.inside ? 18 : 14)), ax: 0, className: 'scene-tag -translate-y-1/2', style: { fontSize: 14 }, children: w.young },
      ...(w.old ? [{ id: 'old', at: at(w.y[0] - 14), ax: 0, className: 'scene-tag -translate-y-1/2', style: { fontSize: 14 }, children: w.old }] : []),
    ] as Label[] : []),
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="6" narration={voiced(NARRATION['6'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="岩壁"
      stage={<Place spot="l6" labels={labels} canyon={{ mark: up ? w.mark : [0, 0], dim: d ? 0.35 : 0 }}>
        <PickWall x0={-420} x1={420} onPick={(x, y) => { const k = rockAt(x, y).r, v: UnitKey | null = Math.abs(x - faultX(y)) < 18 && y < LAYERS.l4.y0 ? 'fault' : k === 'l1' ? 'l1' : k === 'l2' || k === 'l3' ? 'l23' : k === 'l4' || k === 'ashB' ? 'l4' : null; if (v && up) pick(v) }} />
        <Scene6 up={up} lit={info ? [info] : lit} br={d ? w.y : null} onTap={setInfo} />
        {d && u === 'fault' && <Trace pts={Array.from({ length: 12 }, (_, i) => [faultX(120 + i * 26), 120 + i * 26])} />}
      </Place>}
      lesson={<LessonBlock no="6" title="夹出每一层的年龄" concept="量得出的夹住量不出的" tasks={TASKS} done={T.done} current={T.current?.id}
        theory={<>
          <p>沉积岩的颗粒来自更老的岩石，一般不能直接测出它是哪一年沉积的。火山灰是同一时刻落下的，测出的年龄就是这一层面的年龄。</p>
          <p className="mt-3">把先后写成不等式：比甲新，比乙老，年龄就在乙和甲之间。第 5 层也一样：它盖在火山灰乙上面，峡谷切开以后洞里才有了火塘，所以在 {yi(MEASURED.ashB)} 亿年前到 11460 年前之间。</p>
          <p className="mt-3">地层有了年龄，里面的化石也就有了年龄。</p>
          <p className="mt-3 text-[13.5px] text-white/65">这是一道示意的峡谷，年龄是为教学编排的。</p>
        </>} />}
      finale={T.finale && <Fin top="每一层都有年龄了" big="先后关系加上几个量得出的年龄，把每一层夹在两个数之间" again="再看看岩壁" onAgain={() => T.setFinale(false)}>能测的夹层越多，夹得越紧。地质年代表上的界线，就是这样一点点夹出来的。</Fin>}
      panel={
        <Glass className="px-4 py-4">
          <Big sym={name} value={<span className="text-[26px] whitespace-nowrap">{d ? range(u) : '？'}</span>} unit="" />
          {info ? <Note>{MNAME[info]}，{MAGE(info)}：{info === 'hearth' ? '第 4 课用碳十四量的，剩 25%，两个半衰期。' : '第 5 课用锆石里的铅和铀量的。'}</Note> : d && (b.inside
            ? <div className="mt-4"><Line>火山灰乙在层内 480 m 高处，{yi(MEASURED.ashB)} 亿年前落下。第 4 层大约就是那前后沉积的。</Line></div>
            : <div className="mt-4 grid grid-cols-2 gap-2"><ParamTile symbol="不早于" value={yi(b.oldAge)} unit={`亿年前 · ${w.old}`} /><ParamTile symbol="不晚于" value={yi(b.youngAge)} unit={`亿年前 · ${w.young}${u === 'fault' ? '，层里有火山灰乙' : ''}`} /></div>)}
          {d && !info && u === 'l1' && <Note>范围有十一亿多年，太宽了：第 1 层下面是不整合面，中间缺了一大段记录。要夹紧，得在这一层里面或紧贴它的底下再找到能测的火山灰。</Note>}
          {rows.length > 0 && <><H>记录</H><div className="flex flex-col gap-1">{rows.map(x => <Line key={x} className="flex justify-between gap-2 py-1! text-[13px]!"><span className="whitespace-nowrap">{UNITS[x].name}</span><b className="whitespace-nowrap text-[#7fe3d4]">{range(x)}</b></Line>)}</div></>}
          {!up && <div className="mt-4"><Line>含化石的岩层自己测不出年龄。它上面、下面的火山灰和切过它的岩脉测得出。</Line></div>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'hang'} pulse={next === 'hang'} onClick={hang} disabled={up}>挂上年龄牌</LabButton>
        <LabButton primary={next === 'clamp'} pulse={next === 'clamp'} onClick={clamp} disabled={!up || d}>夹出这一层</LabButton>
        <LabButton primary={next === 'save'} pulse={next === 'save'} onClick={save} disabled={!d || r}>记录</LabButton>
      </>}
      extras={<Control label="对象"><Ask on={next === 'pick'}><Segmented label="对象" pulse={next === 'pick'} want={next === 'pick' ? want : null} value={u} disabled={!up} onChange={pick} options={UKS.map(x => ({ value: x, label: UNITS[x].name }))} /></Ask></Control>}
    />
  )
}
