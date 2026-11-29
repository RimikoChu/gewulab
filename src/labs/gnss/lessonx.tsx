// 卫星定位 · 拓展课：三个小专题。天上的钟走得快（相对论）、旁边有个知道答案的（差分定位）、没有手机信号的地方（短报文）。随堂检测不考。
import { useEffect, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import SceneX, { type Topic } from './scenex'
import { useRun } from './anim'
import { LESSONS, goLesson } from './lessons'
import { DIFF, clockDrift, range } from './physics'
import { NARRATION } from './narration'
import { VOICE } from './voice'

const TASKS: Task[] = [
  { id: 'clock', text: '天上的钟：飞一天，再乘上光速', note: '星上的钟每天快约 39 μs；不修正，一天下来距离差约 12 km' },
  { id: 'diff', text: '差分：基准站比一比，手机减掉差值', note: '基准站知道自己在哪儿，把大气多算的几米告诉附近的手机' },
  { id: 'msg', text: '短报文：让海上的渔船发一条报文', note: '没有手机信号的地方，也能经北斗卫星把位置和情况报出去' },
]
const TOPICS: { value: Topic; label: string }[] = [{ value: 'clock', label: '天上的钟' }, { value: 'diff', label: '差分' }, { value: 'msg', label: '短报文' }]
const D = clockDrift()
const us = (v: number) => `${v.toFixed(1)} μs`

export default function LessonX() {
  const [topic, setTopic] = useState<Topic>('clock')
  const [flown, setFlown] = useState(false)
  const [times, setTimes] = useState(false)
  const [compared, setCompared] = useState(false)
  const [subbed, setSubbed] = useState(false)
  const day = useRun(), sub = useRun(), msg = useRun()
  const T = useTasks('gewu:gnss:x', TASKS)
  const busy = day.busy || sub.busy || msg.busy
  const pick = (t: Topic) => { if (!busy) setTopic(t) }
  const b1 = () => {
    if (busy) return
    if (topic === 'clock') { setFlown(true); day.run(3.5) }
    else if (topic === 'diff') setCompared(true)
    else msg.run(4.5, 0)
  }
  const b2 = () => {
    if (busy) return
    if (topic === 'clock') { if (!day.done) return; setTimes(true); T.check(id => id === 'clock') }
    else if (topic === 'diff') { if (!compared) return; setSubbed(true); sub.run(2.2) }
  }
  useEffect(() => { if (sub.done && subbed) T.check(id => id === 'diff') }, [sub.done])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (msg.done) T.check(id => id === 'msg') }, [msg.done])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { setTopic('clock'); setFlown(false); setTimes(false); setCompared(false); setSubbed(false); day.reset(); sub.reset(); msg.reset(); T.reset() }

  const task = T.current, want = (task?.id as Topic) ?? null
  const { hint, next }: { hint: string; next: 'topic' | 'b1' | 'b2' | null } = (() => {
    if (!task) return { hint: '都做完了。这三样都是北斗在定位之外要操心、或者能多做的事。', next: null }
    if (busy) return { hint: topic === 'clock' ? '卫星在飞，两只钟在走…' : topic === 'diff' ? '定位点在挪回去…' : '报文在路上…', next: null }
    if (topic !== want) return { hint: `换到“${TOPICS.find(t => t.value === want)!.label}”`, next: 'topic' }
    if (topic === 'clock') return !flown || !day.done ? { hint: '让卫星飞一天，看两只钟差多少', next: 'b1' } : { hint: '把这个钟差乘上光速，换成距离', next: 'b2' }
    if (topic === 'diff') return !compared ? { hint: '让基准站比一比：量出来的和应有的距离', next: 'b1' } : { hint: '把差值发给手机，让手机减掉', next: 'b2' }
    return { hint: '让海上的渔船发一条报文', next: 'b1' }
  })()

  const net = D.net * day.p
  const screen = { title: '差分定位', rows: [{ k: '基准站发来的差值', v: compared ? `−${DIFF} m` : '—', hi: compared }, { k: '定位', v: subbed && sub.done ? '已修正' : '偏开了几米', red: !(subbed && sub.done) }] }
  const label1 = topic === 'clock' ? '飞一天' : topic === 'diff' ? '基准站比一比' : '发一条报文'
  const label2 = topic === 'clock' ? '乘上光速' : topic === 'diff' ? '手机减掉' : '—'
  return (
    <LabShell narration={voiced(NARRATION['x'], VOICE)} title="卫星定位" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="动手"
      stage={<SceneX topic={topic} days={flown ? us(net) : '0 μs'} clocks={['.000000', `.${String(Math.round(net)).padStart(6, '0')}`]}
        dist={times ? `约 ${range(D.net * 1e-6).toFixed(0)} km` : null} diff={compared ? `多算了 ${DIFF} m（示意）` : null} sub={subbed ? sub.p : 0} msg={msg.p} screen={screen} />}
      lesson={<LessonBlock no="拓展" title="三个小专题" concept="定位之外，北斗还要操心的事" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">天上的钟</b>：卫星飞得快，按狭义相对论它的钟每天慢约 7 μs；卫星所在的地方引力弱，它的钟每天又快约 46 μs。合起来每天快约 39 μs，所以星上的钟出厂前就要调慢一点。</p>
          <p className="mt-2"><b className="text-white">差分</b>：基准站的位置早就精确测好了。它把“量出来的距离”和“应有的距离”一比，就知道此刻大气让距离多算了几米，再把这个差值发给附近的手机去减掉。更准的定位还要用到信号的波长。</p>
          <p className="mt-2"><b className="text-white">短报文</b>：北斗除了定位，还能通过卫星收发短报文。远洋的渔船、无人区的科考队、通信中断的灾区，可以用它报告位置和情况。</p>
          <p className="mt-3 text-[13.5px] text-white/65">相对论的两个公式超出高中教材，这里只给结果。差分的 4.2 m 是示意值。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-6 py-5">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三个小专题都看过了</p>
          <p className="mt-2 text-[21px] leading-snug font-bold">钟要修正，误差可以就近减掉，没有手机信号也能报平安</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">星上的钟每天快约 39 μs，不修正就差约 12 km；基准站帮附近的手机减掉大气带来的误差；短报文经卫星送到地面站。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {topic === 'clock' && <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">一天下来星上的钟快了</div>
              <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{flown ? net.toFixed(1) : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">μs</span></div>
              {times && <p className="mt-1.5 text-[13.5px] text-[#ffb4a8]">× 光速 ≈ {range(D.net * 1e-6).toFixed(0)} km</p>}
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <ParamTile symbol="狭义相对论" value={flown ? `慢 ${us(-D.sr * day.p)}` : '—'} unit="飞得快，钟变慢" />
              <ParamTile symbol="引力" value={flown ? `快 ${us(D.gr * day.p)}` : '—'} unit="引力弱，钟变快" />
            </div>
          </>}
          {topic === 'diff' && <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">基准站算出的差值</div>
              <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{compared ? `+${DIFF}` : '—'}<span className="ml-1 text-[15px] font-medium text-white/55">m</span></div>
              <p className="mt-1.5 text-[13px] text-white/55">量出来的距离 − 应有的距离（示意）</p>
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-white/70">附近的手机受到的大气影响差不多，减掉这个差值，定位点就挪回来了。</p>
          </>}
          {topic === 'msg' && <>
            <div className="text-center">
              <div className="text-[13px] text-white/60">报文</div>
              <div className="mt-1 text-[34px] leading-none font-bold tracking-tight">{msg.done ? '已送达' : msg.busy ? '在路上' : '未发送'}</div>
            </div>
            <p className="mt-4 text-[13.5px] leading-relaxed text-white/70">渔船 → 北斗卫星 → 地面站。远海没有手机信号，靠的是天上的卫星。</p>
          </>}
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'b1'} onClick={b1} disabled={busy}>{label1}</LabButton>
        <LabButton pulse={next === 'b2'} onClick={b2} disabled={busy || topic === 'msg' || (topic === 'clock' && !day.done) || (topic === 'diff' && !compared)}>{label2}</LabButton>
      </>}
      extras={
        <Control label="小专题（拓展）">
          <Segmented label="小专题" pulse={next === 'topic'} want={want} value={topic} onChange={t => pick(t as Topic)} disabled={busy} options={TOPICS} />
        </Control>
      }
    />
  )
}
