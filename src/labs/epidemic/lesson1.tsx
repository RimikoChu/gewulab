// 传染病和数学模型 · 第 1 课 一个人传给几个人：跟一位感染者在主街上过完 5 天，数他接触了多少人、传给了几个人；
// 换三种措施再过 5 天，最后把三种措施对上传染病流行的三个环节。
import { useMemo, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { STOPS, WALK_Z } from './layout'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { LINKS, LINK_OF, MEASURES, contacts, r0Of, type LinkKey, type MeasureKey } from './physics'
import { Scene1, contactList, personAt, walkerAt } from './scene1'
import { Big, Finale, H, Row, useRun, valTag } from './ui'
import { VOICE } from './voice'
import { Place, type SpotKey } from './world'

type Sorted = Exclude<MeasureKey, 'none'>
const KEYS: MeasureKey[] = ['none', 'mask', 'fewer', 'isolate'], SORT: Sorted[] = ['mask', 'fewer', 'isolate']
const TASKS: Task[] = [
  { id: 'none', text: '不采取措施，过完 5 天：数接触人次和传给几人', note: '接触 50 人次，平均传给 2 人。R₀ = 2 是平均数：有人一个没传，有人传了好几个' },
  { id: 'mask', text: '戴口罩（每次传上的概率减半），再过 5 天', note: '概率从 0.04 降到 0.02：平均传给 1 人' },
  { id: 'fewer', text: '少聚集（每天只接触 5 人），再过 5 天', note: '接触只剩 25 人次：平均传给 1 人' },
  { id: 'isolate', text: '及早隔离（传染期缩到 2.5 天），再过 5 天', note: '第 3 天中午起居家：接触 25 人次，平均传给 1 人' },
  { id: 'links', text: '把三种措施对上传染病流行的三个环节', note: '少聚集、戴口罩切断传播途径；及早隔离控制传染源' },
]
const ASK: Record<MeasureKey, string> = {
  none: '一位感染者从家里出门了。按“过完 5 天”，跟着他过 5 天',
  mask: '他戴上了口罩：每次接触传上的概率减半。按“过完 5 天”',
  fewer: '少去人多的地方：每天只接触 5 个人。按“过完 5 天”',
  isolate: '发病后及早隔离：第 3 天中午起就不出门了。按“过完 5 天”',
}
const DONE: Record<MeasureKey, string> = {
  none: '5 天里接触 50 人次，头顶变红的 2 人。按“记录”',
  mask: '戴口罩：还是接触 50 人次，传上的只有 1 人。按“记录”',
  fewer: '少聚集：接触 25 人次，传上 1 人。按“记录”',
  isolate: '及早隔离：接触 25 人次，传上 1 人。按“记录”',
}
const SPOTS: SpotKey[] = ['s1a', 's1b', 's1c', 's1d', 's1e']

export default function Lesson1() {
  const [m, setM] = useState<MeasureKey>('none')
  const [rows, setRows] = useState<MeasureKey[]>([])
  const [sorted, setSorted] = useState<Partial<Record<Sorted, LinkKey>>>({})
  const [wrong, setWrong] = useState<string | null>(null)
  const T = useTasks('gewu:epidemic:1', TASKS)
  const R = useRun()
  const M = MEASURES[m], D = M.D, t = R.v, ran = t >= D - 1e-6
  const list = useMemo(() => contactList(m), [m])
  const met = list.filter(c => t >= c.t).length, reds = list.filter(c => t >= c.t && c.red).length
  const choose = (k: MeasureKey) => { if (R.running) return; setM(k); R.set(0) }
  const go = () => { if (R.running || ran) return; R.go(D, 1 / 2.6) }
  const record = () => { if (!ran || rows.includes(m)) return; const n = [...rows, m]; setRows(n); T.check(id => n.includes(id as MeasureKey)) }
  const place = (s: Sorted, l: LinkKey) => {
    if (LINK_OF[s] !== l) { setWrong(`${MEASURES[s].name}管的不是“${LINKS[l]}”：想一想它改的是 c、p、D 里的哪一个`); return }
    setWrong(null); const n = { ...sorted, [s]: l }; setSorted(n)
    if (SORT.every(k => n[k])) T.check(id => id === 'links')
  }
  const resetAll = () => { setM('none'); R.set(0); setRows([]); setSorted({}); setWrong(null); T.reset() }

  const task = T.current
  const { hint, nx }: { hint: string; nx: 'go' | 'record' | 'm' | 'sort' | null } = (() => {
    if (!task) return { hint: '三种措施各管一个因子：R₀ = c × p × D。', nx: null }
    if (R.running) return { hint: `第 ${Math.min(Math.ceil(t + 1e-6), 5)} 天…`, nx: null }
    if (task.id === 'links') return { hint: wrong ?? '把三种措施对上传染病流行的三个环节：在右边逐个选', nx: 'sort' }
    if (m !== task.id) return { hint: `把措施换成“${MEASURES[task.id as MeasureKey].name}”`, nx: 'm' }
    if (!ran) return { hint: ASK[m], nx: 'go' }
    return { hint: DONE[m], nx: 'record' }
  })()
  const autoStep = () => { if (nx !== 'sort') return false; const s = SORT.find(k => !sorted[k]); if (s) place(s, LINK_OF[s]); return true }

  // 镜头：过日子时跟着感染者走到当天那一处；过完 5 天拉远看整条街
  const day = Math.min(4, Math.floor(t)), at: SpotKey = ran && t > 0 && !R.running && D === 5 ? 's1all' : SPOTS[ran && D < 5 ? 0 : day]
  const W = walkerAt(t, D), linksOn = task?.id === 'links' || !task
  const labels: Label[] = [
    valTag('day', [W.p[0], 2.35, W.p[2]], t > 0 && !ran ? `第 ${Math.min(day + 1, 5)} 天` : ran ? '5 天过完' : '第 1 天', `${met} 人次 · 传上 ${reds} 人`),
    ...(linksOn ? [
      { id: 'src', at: [W.p[0], 2.9, W.p[2]] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: '传染源' },
      { id: 'route', at: [W.p[0] + 1.3, 1.7, WALK_Z - 1.2] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-1/2', children: '传播途径' },
      { id: 'host', at: [personAt(day, 4)[0], 2.6, personAt(day, 4)[2]] as [number, number, number], ax: 0.5, className: 'scene-tag -translate-y-full', children: '易感人群' },
    ] : []),
    ...STOPS.map((s, i) => ({ id: `n${i}`, at: [s.x, 3.1, WALK_Z - 2.6] as [number, number, number], ax: 0.5, name: true, className: 'scene-name -translate-y-1/2', children: s.name })),
  ]
  return (
    <LabShell title="传染病和数学模型" lessons={LESSONS} current="1" narration={voiced(NARRATION['1'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="跟着这位感染者"
      autoStep={autoStep}
      stage={<Place at={at} labels={labels}><Scene1 m={m} t={t} mask={m === 'mask'} links={linksOn} big={at === 's1all'} onWalker={() => choose(m === 'mask' ? 'none' : 'mask')} /></Place>}
      lesson={<LessonBlock no="1" title="一个人传给几个人" concept="接触人数 × 传染概率 × 传染天数 = R₀" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>传染病能够在人群中流行，必须同时具备<b>传染源、传播途径和易感人群</b>三个基本环节，缺少其中任何一个环节，流行就不能发生。预防措施相应分为控制传染源、切断传播途径、保护易感人群三类。</p>
          <p className="mt-2">一位感染者每天接触 c 个人，每次接触传上的概率是 p，能传染别人的日子有 D 天。周围都是易感者时，他一共接触 c × D 人次，平均传给 <b>R₀ = c × p × D</b> 个人，叫基本传染数。</p>
          <p className="mt-2 text-white/60">这里的病原体是虚构的，c、p、D 和三种措施的效果都是为了好算取的示意值。点那位感染者，可以给他戴上或摘下口罩。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三种措施都试过了" title="R₀ = c × p × D，三种措施各管一个因子" text="少聚集减少接触人数 c，戴口罩降低每次传上的概率 p，这两样都是切断传播途径；及早隔离缩短能传人的天数 D，是控制传染源。第三类措施——保护易感人群——在第 5 课。" notes="画面里按平均数画：50 次接触里正好 2 次传上。真实情况里，有人一个没传，有人传了好几个。" onClose={() => T.setFinale(false)} />}
      panel={
        <Glass className="px-4 py-4">
          <Big formula="R₀ = c × p × D" value={ran ? String(+r0Of(m).toFixed(2)) : '—'} unit="人" />
          <H>关键参数（{M.name} · 示意）</H>
          <div className="grid grid-cols-3 gap-2">
            <ParamTile symbol="c" value={String(M.c)} unit="人/天 · 接触" />
            <ParamTile symbol="p" value={String(M.p)} unit="每次传上" />
            <ParamTile symbol="D" value={String(M.D)} unit="天 · 传染期" />
          </div>
          <H>记下的数</H>
          <div className="flex flex-col gap-1.5">
            {KEYS.map(k => <Row key={k} name={MEASURES[k].name} on={k === m} dim={!rows.includes(k)} value={rows.includes(k) ? `${contacts(k)} 人次 · 传给 ${+r0Of(k).toFixed(2)} 人` : '—'} />)}
          </div>
          {linksOn && <>
            <H>三种措施各管哪个环节</H>
            <div className="flex flex-col gap-2">
              {SORT.map(s => (
                <div key={s} className="rounded-xl bg-white/6 px-3 py-2">
                  <div className="text-[13.5px] text-white/80">{MEASURES[s].name}</div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1">
                    {(Object.keys(LINKS) as LinkKey[]).map(l => <button key={l} onClick={() => place(s, l)} disabled={!!sorted[s]}
                      className={cn('h-9 rounded-lg text-[13px]', sorted[s] === l ? 'bg-[#35c7b3] font-semibold text-[#06231f]' : 'bg-white/10 text-white/80 hover:bg-white/18 disabled:opacity-40')}>{LINKS[l]}</button>)}
                  </div>
                </div>
              ))}
              <p className="text-[12.5px] text-white/50">易感人群：保护它的措施（接种疫苗）在第 5 课。</p>
            </div>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={nx === 'go'} onClick={go} disabled={R.running || ran}>过完 5 天</LabButton>
        <LabButton pulse={nx === 'record'} onClick={record} disabled={!ran || rows.includes(m)}>记录</LabButton>
      </>}
      extras={<Control label="措施"><Segmented label="措施" pulse={nx === 'm'} want={nx === 'm' ? (task?.id as MeasureKey) : null} value={m} disabled={R.running} onChange={choose} options={KEYS.map(k => ({ value: k, label: MEASURES[k].name }))} /></Control>}
    />
  )
}
