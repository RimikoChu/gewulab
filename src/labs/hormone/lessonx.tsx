// 激素调节和稳态 · 拓展课 门诊里的三个问题：胰岛素为什么只能注射；吓一跳以后；盐里为什么加碘。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useStory } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { NORMAL, axisOf, iodized, scare, thyroidSize, treated } from './physics'
import SceneX, { type Topic } from './scenex'
import { Big, Chart, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'ins', text: '同样的剂量，口服一次、注射一次，比两条血糖曲线', note: '胰岛素是蛋白质，口服会在消化道里被分解' },
  { id: 'scare', text: '让指示牌倒下，看心率；阻断肾上腺素再来一次', note: '尖峰靠神经，慢慢落下的尾巴靠肾上腺素' },
  { id: 'iodine', text: '把缺碘的饮食换成加碘盐，看甲状腺', note: '三项激素回到 100 左右，甲状腺慢慢变回原样' },
]
const NAMES: Record<Topic, string> = { ins: '胰岛素', scare: '吓一跳', iodine: '加碘盐' }
const n0 = (x: number) => x.toFixed(0)

export default function LessonX() {
  const T = useTasks('gewu:hormone:x', TASKS)
  const [topic, setTopic] = useState<Topic>('ins')
  const st = useStory()
  const [how, setHow] = useState<'oral' | 'inject' | null>(null)
  const [tried, setTried] = useState<string[]>([])
  const [blocked, setBlocked] = useState(false)
  const [salt, setSalt] = useState(false)
  const END: Record<Topic, number> = { ins: 1, scare: 60, iodine: 6 }
  const over = st.now >= END[topic]
  const ax = topic === 'iodine' && salt ? iodized(st.now) : axisOf('iodine')
  const oral = (h: 'oral' | 'inject') => { if (st.busy) return; setHow(h); st.reset(); st.play(1, 0.14) }
  const fall = (b: boolean) => { if (st.busy) return; setBlocked(b); st.reset(); st.play(60, 7) }
  const eat = () => { if (st.busy) return; setSalt(true); st.reset(); st.play(6, 1) }
  useEffect(() => {
    if (!over) return
    const k = topic === 'ins' ? `ins-${how}` : topic === 'scare' ? `scare-${blocked ? 'b' : 'a'}` : 'iodine', n = tried.includes(k) ? tried : [...tried, k]; setTried(n)
    T.check(i => i === 'ins' ? n.includes('ins-oral') && n.includes('ins-inject') : i === 'scare' ? n.includes('scare-a') && n.includes('scare-b') : n.includes('iodine'))
  }, [over])   // eslint-disable-line react-hooks/exhaustive-deps
  const change = (t: Topic) => { if (st.busy) return; setTopic(t); setHow(null); setBlocked(false); setSalt(false); st.reset() }
  const reset = () => { change('ins'); setTopic('ins'); setTried([]); st.reset(); setHow(null); setSalt(false); setBlocked(false); T.reset() }
  const todo = T.current?.id as Topic | undefined
  const want = todo && todo !== topic ? todo : null
  const step = !todo || st.busy || want ? null : todo === 'ins' ? (tried.includes('ins-oral') ? 'inject' : 'oral') : todo === 'scare' ? (tried.includes('scare-a') ? 'block' : 'fall') : 'eat'
  const BTN: { key: string; text: string; go: () => void }[] = topic === 'ins' ? [{ key: 'oral', text: '口服', go: () => oral('oral') }, { key: 'inject', text: '注射', go: () => oral('inject') }] : topic === 'scare' ? [{ key: 'fall', text: '指示牌倒下', go: () => fall(false) }, { key: 'block', text: '阻断肾上腺素再来', go: () => fall(true) }] : [{ key: 'eat', text: '换成加碘盐', go: eat }]
  const hint = T.finale || !todo ? '三个问题都弄清楚了。'
    : st.busy ? (topic === 'ins' ? (how === 'oral' ? '看消化道里的胰岛素…' : '看胰岛素进了哪里…') : topic === 'scare' ? (st.now < 4 ? '一声巨响，心跳一下子加快…' : blocked ? '没有肾上腺素，很快就平静了…' : '响声早就停了，心跳还要过一阵才慢下来…') : '一个月一个月过去，看甲状腺的大小…')
    : want ? (want === 'scare' ? '到候诊区去，看看“吓一跳”' : '最后到诊台去，看看“加碘盐”')
    : step === 'oral' ? '治疗糖尿病的胰岛素，能不能当药片吃？先试口服' : step === 'inject' ? '血糖一点没降。同样的剂量，改成注射' : step === 'fall' ? '有人在候诊。让旁边的指示牌突然倒下' : step === 'block' ? '心率有一个尖峰，还有一条长尾巴。阻断肾上腺素再来一次' : '这是长期缺碘、肿大的甲状腺。把盐换成加碘盐'
  const gx = Array.from({ length: 49 }, (_, i) => i * 2.5), shown = (k: 'oral' | 'inject') => how === k ? st.now * 120 : tried.includes(`ins-${k}`) ? 120 : -1
  const line = (k: 'oral' | 'inject', color: string) => { const e = shown(k); return { color, faint: how !== k, pts: gx.filter(x => x <= e).map(x => [x, treated(x, k)] as [number, number]) } }
  const hr = (b: boolean, color: string) => { const e = topic === 'scare' && blocked === b ? st.now : tried.includes(b ? 'scare-b' : 'scare-a') ? 60 : -1; return { color, faint: blocked !== b, pts: Array.from({ length: 121 }, (_, i) => i / 2).filter(x => x <= e).map(x => [x, 0.12 + scare(x, b)] as [number, number]) } }

  return <LabShell title={TITLE} lessons={LESSONS} current="x" narration={voiced(NARRATION['x'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={reset} hint={hint} actionsLabel="试一试"
    stage={<SceneX topic={topic} how={how} blocked={blocked} story={st} size={thyroidSize(ax.tsh)} salt={salt} />}
    lesson={<LessonBlock no="拓展" title="门诊里的三个问题" concept="用学过的调节，解释三件常见的事" tasks={TASKS} done={T.done} current={todo}
      theory={<>
        <p>胰岛素是蛋白质类激素，口服会被消化道里的酶分解，只能注射。</p>
        <p className="mt-2">突然受惊时，神经先让心跳加快，同时肾上腺素分泌增加，随血液到全身，让这种状态多维持一阵：神经调节快而短，激素调节慢而长。</p>
        <p className="mt-2">碘是合成甲状腺激素的原料。长期缺碘，甲状腺激素不足，促甲状腺激素增多，甲状腺就会肿大；补上碘，负反馈恢复，上面两级也降回来。</p>
      </>} />}
    finale={T.finale && <Finale kicker="三个小实验都做完了" title="激素的化学本质、作用快慢、合成原料，都能在门诊里遇到" text="胰岛素只能注射；受惊后的心跳靠神经和肾上腺素接力；盐里加碘，是为了有原料合成甲状腺激素。" notes="曲线都是示意，不能当作用药的依据。" />}
    panel={<Glass className="px-4 py-4">
      {topic === 'ins' && <>
        <Big label="这位病人现在的血糖（模型）" value={treated(how ? st.now * 120 : 0, how ?? 'oral').toFixed(1)} unit="mmol/L" />
        <H>喝葡萄糖水以后的血糖（示意）</H>
        <Chart x={[0, 120]} y={[0, 20]} yTicks={[0, 5, 10, 15, 20]} xTicks={[0, 30, 60, 90, 120]} xLabel="min" yLabel="血糖 / (mmol/L)" band={{ from: NORMAL[0], to: NORMAL[1], label: '正常空腹' }} series={[line('oral', '#ff8d7a'), line('inject', '#7fe3d4')]} h={180} />
        <Legend items={[['#ff8d7a', '口服'], ['#7fe3d4', '注射']]} />
        <H>胰岛素到哪去了</H>
        <div className="flex flex-col gap-1.5"><Row name="口服" seen={tried.includes('ins-oral')} text={tried.includes('ins-oral') ? '在消化道里被分解，血糖没降' : '—'} /><Row name="注射" seen={tried.includes('ins-inject')} text={tried.includes('ins-inject') ? '完整地进入血液，血糖降下来' : '—'} /></div>
      </>}
      {topic === 'scare' && <>
        <H>心率随时间的变化（示意，只画形状）</H>
        <Chart x={[0, 60]} y={[0, 1]} yTicks={[]} xTicks={[0, 15, 30, 45, 60]} xLabel="s" yLabel="心率" series={[hr(false, '#ffb04a'), hr(true, '#8fd2ff')]} h={190} />
        <Legend items={[['#ffb04a', '平常的人'], ['#8fd2ff', '阻断肾上腺素']]} />
        <H>两段各靠什么</H>
        <div className="flex flex-col gap-1.5"><Row name="尖峰" seen={tried.includes('scare-a')} text={tried.includes('scare-a') ? '神经调节：来得快，去得也快' : '—'} /><Row name="长尾巴" seen={tried.includes('scare-b')} text={tried.includes('scare-b') ? '肾上腺素：来得慢，维持得久' : '—'} /></div>
      </>}
      {topic === 'iodine' && <>
        <div className="grid grid-cols-3"><Big label="TRH" value={n0(ax.trh)} /><Big label="TSH" value={n0(ax.tsh)} /><Big label="甲状腺激素" value={n0(ax.th)} /></div>
        <H>换成加碘盐以后（模型，正常都是 100）</H>
        <Chart x={[0, 6]} y={[0, 200]} yTicks={[0, 50, 100, 150, 200]} xTicks={[0, 1, 2, 3, 4, 5, 6]} xLabel="月" yLabel="相对值" lines={[{ v: 100, label: '正常' }]} series={[['#c58bff', 'trh'], ['#4cc3ff', 'tsh'], ['#ffb43a', 'th']].map(([c, k]) => ({ color: c, pts: salt ? Array.from({ length: 31 }, (_, i) => [st.now * i / 30, iodized(st.now * i / 30)[k as 'trh' | 'tsh' | 'th']] as [number, number]) : [] }))} h={180} />
        <Legend items={[['#c58bff', 'TRH'], ['#4cc3ff', 'TSH'], ['#ffb43a', '甲状腺激素']]} />
      </>}
    </Glass>}
    actions={<>{BTN.map(b => <LabButton key={b.key} primary={step === b.key} pulse={step === b.key} disabled={st.busy || (b.key === 'eat' && salt)} onClick={b.go}>{b.text}</LabButton>)}</>}
    extras={<Control label="哪一个问题">
      <Segmented label="问题" pulse={!!want && !st.busy} want={want} value={topic} disabled={st.busy} onChange={t => change(t as Topic)} options={(Object.keys(NAMES) as Topic[]).map(k => ({ value: k, label: NAMES[k] }))} />
    </Control>}
  />
}
