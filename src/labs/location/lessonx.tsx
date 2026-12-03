// 产业区位 · 拓展课 三个真实的选择：鲜花坐飞机、数据中心进山、奶茶店为什么扎堆。随堂检测不考。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { LESSONS, goLesson } from './lessons'
import { SLOT } from './city'
import { Airport, Crate, Plane, TeaStreet, crowd } from './extras'
import { Flowers } from './farm'
import { Fleet, Mover, People, useAfter } from './moves'
import { AIR, floorY, ground, siteX, siteZ } from './layout'
import { PLOTS, f, tariff, tempAt } from './physics'
import { Plant } from './plants'
import { Finale, Head, Lit } from './ui'
import { Place, type SpotKey } from './world'

type Topic = 'flower' | 'data' | 'tea'
const TASKS: Task[] = [
  { id: 'flower', text: '鲜花坐飞机：三种运法各运一次', note: '坐飞机到货最新鲜，花又值钱，划得来' },
  { id: 'data', text: '数据中心进山：放到市中心和山里比一比', note: '山里电便宜、天气凉，降温用电也少' },
  { id: 'tea', text: '奶茶店扎堆：一条街上开 1 家、3 家、6 家', note: '几家店一起，能把更多的人引过来' },
]
const NAME: Record<Topic, string> = { flower: '鲜花', data: '数据中心', tea: '奶茶店' }
interface Opt { k: string; t: string }
const OPTS: Record<Topic, Opt[]> = { flower: [{ k: 'truck', t: '普通卡车' }, { k: 'cool', t: '冷藏车' }, { k: 'plane', t: '飞机' }], data: [{ k: 'city', t: '放到市中心' }, { k: 'hill', t: '放到山里' }], tea: [{ k: '1', t: '开 1 家' }, { k: '3', t: '开到 3 家' }, { k: '6', t: '开到 6 家' }] }
const HINT: Record<string, string> = { truck: '先用普通卡车运一趟', cool: '花蔫了。换冷藏车', plane: '好多了，还不够新鲜。坐飞机', city: '先把数据中心放到市中心', hill: '电贵，天又热。放到上游的山里', 1: '街上先开 1 家奶茶店', 3: '客人不多。开到 3 家', 6: '街上热闹起来了。再开到 6 家' }
const SHOW: Record<string, [string, string, number, number]> = {
  truck: ['花瓣发蔫、掉落', '很低', 0.95, 12], cool: ['有一些打蔫', '中等', 0.4, 52], plane: ['和刚剪下来一样', '最高', 0, 96],
}
const TEA: Record<string, [string, number, string, number, number]> = { 1: ['少', 22, '不多', 45, 7], 3: ['多', 70, '最多', 88, 30], 6: ['更多', 96, '变少了', 58, 48] }
const Meter = ({ n, v, w, c = '#35c7b3' }: { n: string; v: string; w: number; c?: string }) => <div className="rounded-xl bg-white/[0.06] px-3 py-2.5"><div className="flex items-baseline justify-between text-[14px]"><span className="text-white/65">{n}</span><b className="text-[16px]">{v}</b></div><div className="mt-2 h-2.5 overflow-hidden rounded bg-white/10"><div className="h-full rounded transition-all duration-700" style={{ width: `${w}%`, background: c }} /></div></div>

export default function LessonX() {
  const T = useTasks('gewu:location:x', TASKS)
  const [topic, setTopic] = useState<Topic>('flower'), [pick, setPick] = useState<string | null>(null), [seen, setSeen] = useState<string[]>([])
  const set = useAfter(`${topic}${pick}`, topic === 'flower' ? 4.2 : 2.6, pick !== null)
  const resetAll = () => { setTopic('flower'); setPick(null); setSeen([]); T.reset() }
  useEffect(() => { if (set && pick) setSeen(l => l.includes(topic + pick) ? l : [...l, topic + pick]) }, [set, pick, topic])
  useEffect(() => { T.check(id => OPTS[id as Topic].every(o => seen.includes(id + o.k))) }, [seen])   // eslint-disable-line react-hooks/exhaustive-deps
  const task = T.current?.id as Topic | undefined, busy = pick !== null && !set
  let want: Topic | null = null, next: string | null = null, hint = ''
  if (!task) hint = '真实的选择，也是一笔区位的账。'
  else if (busy) hint = topic === 'flower' ? '花正在路上…' : topic === 'data' ? '数据中心正在搬过去…' : '新店开张，人来了…'
  else if (topic !== task) { want = task; hint = task === 'data' ? '换数据中心，看它为什么进山' : task === 'tea' ? '换奶茶店，看它们为什么扎堆' : '选鲜花' }
  else { next = OPTS[task].find(o => !seen.includes(task + o.k))?.k ?? null; hint = next ? HINT[next] : '' }
  const p = pick ?? '', hill = p === 'hill', fx = AIR.x - 2.3, fz = AIR.z + 2.35
  const at: SpotKey = topic === 'flower' ? 'x1' : topic === 'tea' ? 'x3' : hill ? 'x2' : 'x2c'
  const n = topic === 'tea' ? +(pick ?? '1') : 1, folk = useMemo(() => crowd(n, pick === null ? 4 : TEA[String(n)][4]), [n, pick === null])   // eslint-disable-line react-hooks/exhaustive-deps
  const cx = AIR.x + 1.5, cz = AIR.z + 2.35, cy = ground(cx, cz) + 0.03, y0 = floorY(siteX(0)) + 0.04, yc = ground(SLOT.core.x, SLOT.core.z) + 0.02
  const labels: Label[] = topic === 'flower' ? [
    { id: 'f', at: [fx, ground(fx, fz) + 0.7, fz], ax: 0.5, className: 'scene-tag -translate-y-full', children: '花田' },
    { id: 'c', at: [cx, cy + 1.45, cz], ax: 0.5, className: `scene-tag -translate-y-full ${set ? 'key' : ''}`, children: <><small>{set ? '送到市场时' : '要运的花'}</small>{set ? SHOW[p][0] : '刚剪下来'}</> },
    { id: 'a', at: [AIR.x + 1.7, 1.15, AIR.z - 0.8], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '小机场' },
  ] : topic === 'data' ? [{ id: 'd', at: hill ? [siteX(0), y0 + 1.1, siteZ(siteX(0)) - 0.4] : [SLOT.core.x, yc + 1.05, SLOT.core.z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>数据中心</small>{pick === null ? '放到哪里？' : hill ? '上游的山里' : '市中心'}</> }]
    : [{ id: 't', at: [SLOT.core.x, yc + 1.0, SLOT.core.z - 0.5], ax: 0.5, className: 'scene-tag -translate-y-full', children: <><small>步行街上</small>{pick === null ? '1 家奶茶店' : `${n} 家奶茶店`}</> }]
  return (
    <LabShell title="产业区位" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['x'], VOICE)} actionsLabel={topic === 'flower' ? '怎么运' : topic === 'data' ? '放到哪里' : '这条街上'}
      stage={<Place at={at} labels={labels} plaza={topic === 'flower' ? '' : 'core'}>
        <Airport /><Plane fly={topic === 'flower' && p === 'plane'} />
        <Flowers x={fx} z={fz} w={4.2} d={2.1} />
        {topic === 'flower' && <><Crate wilt={set ? SHOW[p][2] : 0} position={[cx, cy, cz]} scale={1.5} />{(p === 'truck' || p === 'cool') && <Fleet key={p} kind={p === 'cool' ? 'cool' : 'tip'} color={p === 'cool' ? '#f6f8f8' : '#d9688a'} n={4} x0={AIR.x - 4.4} x1={AIR.x + 2.6} gap={1.7} size={2.0} flat={[AIR.z + 3.75, ground(AIR.x, AIR.z) + 0.024]} />}</>}
        {topic === 'data' && (hill ? <Mover x={siteX(0)} y={y0}><group scale={1.1}><Plant kind="dc" /></group></Mover> : <Mover x={SLOT.core.x} z={SLOT.core.z} y={yc} held={pick === null}><group scale={0.72}><Plant kind="dc" /></group></Mover>)}
        {topic === 'data' && !hill && <mesh position={[SLOT.core.x, yc - 0.008, SLOT.core.z]} receiveShadow><boxGeometry args={[2.15, 0.02, 2.15]} /><meshStandardMaterial color="#cfc9bb" roughness={0.9} /></mesh>}
        {topic === 'tea' && <><TeaStreet n={n} /><People key={`${n}${pick === null}`} at={folk} h={0.125} /></>}
      </Place>}
      lesson={<LessonBlock no="拓展" title="三个真实的选择" concept="真实的选址，也是一笔区位账" tasks={TASKS} done={T.done} current={task}
        theory={<>
          <p>鲜花娇气，路上多耽搁一天就蔫；可它又轻又值钱，付得起飞机的运费。有了航空和冷藏运输，种花的地方可以离市场上千千米，云南的鲜花就这样卖到全国。</p>
          <p className="mt-3">数据中心不运货，用电却很多，一部分电还要花在给机器降温上。山里海拔高、气温低，又挨着便宜的水电，只要网络通畅就行。贵州就建了不少数据中心。</p>
          <p className="mt-3">同行挤在一条街上会抢生意，也会让整条街出名，一起把人流引过来。店太多了，每家分到的客人又会变少，和工业集聚是一个道理。</p>
        </>} />}
      finale={T.finale && <Finale t="真实的选址，也是一笔区位的账">鲜花靠航空和冷链走得远，数据中心跟着便宜的电和凉爽的气候走，奶茶店靠扎堆引来人流。看重的因素不同，选的地方就不同。</Finale>}
      panel={<Glass className="px-4 py-4">
        {topic === 'flower' ? <><Head title={pick ? `用${OPTS.flower.find(o => o.k === p)!.t}运` : '从花田到上千千米外的市场'} right="只比高低" /><div className="mt-3 flex flex-col gap-2"><Meter n="到货时的新鲜程度" v={set ? SHOW[p][0] : '—'} w={set ? (1 - SHOW[p][2]) * 100 : 0} c="#f08aa8" /><Meter n="每亩花田的收益" v={set ? SHOW[p][1] : '—'} w={set ? SHOW[p][3] : 0} /></div><p className="mt-3 text-[14px] leading-relaxed text-white/75">飞机的运费最贵，可是花新鲜才卖得上价钱，算下来还是最合算。</p></>
          : topic === 'data' ? <><Head title="数据中心的两笔电费" />
            <table className="mt-3 w-full text-center text-[14px] tabular-nums"><thead className="text-white/55"><tr><th /><th className="pb-1.5 font-normal">市中心</th><th className="pb-1.5 font-normal">上游山里</th></tr></thead><tbody>
              {([['海拔', `${PLOTS.plain.alt} m`, `${PLOTS.steep.alt} m`], ['年平均气温', `约 ${f(tempAt(PLOTS.plain.alt), 1)} ℃`, `约 ${f(tempAt(PLOTS.steep.alt), 1)} ℃`], ['每度电', `${f(tariff(80), 2)} 元`, `${f(tariff(0), 2)} 元`], ['降温用的电', '多', '少']] as const).map(([a, b, c]) => <tr key={a} className="border-t border-white/10"><td className="py-2 text-left text-white/65">{a}</td><td className={seen.includes('datacity') ? '' : 'text-white/35'}>{seen.includes('datacity') ? b : '—'}</td><td className={seen.includes('datahill') ? 'font-bold text-[#7fe3d4]' : 'text-white/35'}>{seen.includes('datahill') ? c : '—'}</td></tr>)}</tbody></table>
            <p className="mt-3 text-[14px] leading-relaxed text-white/75">它不运货，只要便宜的电、凉爽的气候和通畅的网络。</p></>
          : <><Head title={`街上有 ${n} 家奶茶店`} right="只比多少" /><div className="mt-3 flex flex-col gap-2"><Meter n="整条街的客人" v={set ? TEA[p][0] : '—'} w={set ? TEA[p][1] : 0} c="#e8a23a" /><Meter n="每家店的客人" v={set ? TEA[p][2] : '—'} w={set ? TEA[p][3] : 0} /></div><p className="mt-3 text-[14px] leading-relaxed text-white/75">几家店凑在一起，大家都知道来这条街喝奶茶，人就多了。店再多，客人又被分薄了。</p></>}
      </Glass>}
      actions={<>{OPTS[topic].map(o => <LabButton key={o.k} primary={next === o.k} pulse={next === o.k} disabled={busy} onClick={() => setPick(o.k)}>{o.t}</LabButton>)}</>}
      extras={<Control label="换一件"><Lit><Segmented label="换一件" pulse={want !== null} want={want} disabled={busy} value={topic} onChange={v => { setTopic(v as Topic); setPick(null) }} options={(Object.keys(NAME) as Topic[]).map(k => ({ value: k, label: NAME[k] }))} /></Lit></Control>}
    />
  )
}
