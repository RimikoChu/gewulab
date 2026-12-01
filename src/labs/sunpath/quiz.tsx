// 昼夜长短和正午太阳高度 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是从空中斜看过去的整个小区：广场的地球仪、立杆、两栋住宅楼。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { cn } from '@/lib/utils'
import { LabStage } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { FAR, SPOT, type Want } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const QS: Q[] = [
  { lesson: '1', q: '国庆节（10 月 1 日）这天，太阳直射点的位置和移动方向是：', options: ['北半球，向北移', '北半球，向南移', '南半球，向南移', '南半球，向北移'], answer: 2, why: '秋分（9 月 23 日前后）已经过了，直射点在南半球，还要继续往南移，到冬至才到南回归线。' },
  { lesson: '2', q: '某地某天的昼弧是 210°，这一天的昼长和日出的地方时是：', options: ['14 小时，5:00', '14 小时，7:00', '10 小时，7:00', '12 小时，6:00'], answer: 0, why: '昼长 = 210° ÷ 15° = 14 小时；日出 = 12 时 − 14 ÷ 2 = 5 时。' },
  { lesson: '3', q: '北半球夏至日，下列四地白昼最长的是：', options: ['海口（20°N）', '上海（31°N）', '北京（40°N）', '漠河（53°N）'], answer: 3, why: '直射点在北半球时，北半球越往北昼越长。注意这和正午太阳高度的规律不一样。' },
  { lesson: '3', q: '北纬 31° 某地冬至日昼长 9 小时 59 分。同一天南纬 31° 的昼长是：', options: ['9 小时 59 分', '12 小时', '14 小时 01 分', '24 小时'], answer: 2, why: '南北半球同纬度的昼夜长短正好相反：南纬 31° 的昼长等于北纬 31° 的夜长，24 时 − 9 时 59 分 = 14 时 01 分。' },
  { lesson: '4', q: '上海（取 31°N）冬至日的正午太阳高度是：', options: ['82°26′', '59°', '35°34′', '23°26′'], answer: 2, why: '冬至直射点在南半球，和上海不在同一个半球，纬度差要相加：90° −（31° + 23°26′）= 35°34′。' },
  { lesson: '4', q: '海口（取 20°N）一年里正午立杆的影子：', options: ['始终朝北', '始终朝南', '大部分时间朝北，夏至前后一段时间朝南', '大部分时间朝南，冬至前后朝北'], answer: 2, why: '海口在回归线之间。5 月下旬到 7 月下旬，直射点在海口以北，正午太阳在北边，影子朝南；其余时间朝北。' },
  { lesson: '5', q: '同样高的两栋住宅楼，为保证后楼底层冬至正午有阳光，哈尔滨和广州相比：', options: ['哈尔滨的楼间距应更大', '广州的楼间距应更大', '一样大', '和纬度无关'], answer: 0, why: '纬度越高，冬至正午太阳高度越小，影子越长，楼间距就要越大。' },
  { lesson: '6', q: '北京（取 40°N）一台可调的太阳能热水器，要让集热板在冬至正午正对太阳，集热板和地面的夹角应调到：', options: ['26°34′', '40°', '63°26′', '16°34′'], answer: 2, why: '倾角 = 90° − 正午太阳高度 = 纬度差 = 40° + 23°26′ = 63°26′。26°34′ 是那天的正午太阳高度，不是倾角。' },
  { lesson: '7', q: '上海某天日出时太阳在东偏南方向，正午立杆的影子朝北，而且一天比一天短。这一天最可能在：', options: ['3 月 21 日到 6 月 22 日之间', '6 月 22 日到 9 月 23 日之间', '9 月 23 日到 12 月 22 日之间', '12 月 22 日到次年 3 月 21 日之间'], answer: 3, why: '日出东南，说明直射点在南半球；正午影子一天比一天短，说明正午太阳越来越高，直射点在往北移。两条合起来就是冬至以后、春分以前。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:sunpath:q'

export default function Quiz() {
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<(number | null)[]>(() => { try { const a = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(a) && a.length === QS.length ? a : QS.map(() => null) } catch { return QS.map(() => null) } })
  const [finale, setFinale] = useState(false)
  const q = QS[i], mine = picked[i]
  const answered = picked.filter(x => x !== null).length, right = picked.filter((x, k) => x === QS[k].answer).length
  const choose = (k: number) => {
    if (mine !== null) return
    const n = picked.map((x, j) => j === i ? k : x); setPicked(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* 忽略 */ }
    if (n.every(x => x !== null)) setTimeout(() => setFinale(true), 1400)
  }
  const resetAll = () => { setPicked(QS.map(() => null)); setI(0); setFinale(false); try { localStorage.removeItem(KEY) } catch { /* 忽略 */ } }
  const done = { all: answered === QS.length, pass: right >= 7 }
  const hint = mine === null ? '选一个答案' : mine === q.answer ? '答对了' : `答错了：可以回到第 ${q.lesson} 课再做一遍`
  const s = SPOT.overview
  return (
    <LabShell narration={voiced(NARRATION['q'], VOICE)} autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="q" onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<LabStage<Want> labels={[]} target={s.target} span={s.span} view={s.view} {...FAR} world={{ globe: { N: 173, beam: true } }}>{null}</LabStage>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。昼夜长短和正午太阳高度你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          <div className="flex items-center justify-between text-[12.5px] text-white/55"><span>第 {i + 1} / {QS.length} 题 · 对应第 {q.lesson} 课</span><span className="tabular-nums">答对 {right} / {answered}</span></div>
          <div className="mt-2 flex gap-1">{QS.map((x, k) => <button key={k} onClick={() => setI(k)} aria-label={`第 ${k + 1} 题`} className={cn('h-1.5 flex-1 rounded-full', picked[k] === null ? 'bg-white/15' : picked[k] === x.answer ? 'bg-[#35c7b3]' : 'bg-[#ff6b6b]', k === i && 'ring-2 ring-white/60')} />)}</div>
          <p className="mt-4 text-[16px] leading-relaxed font-medium">{q.q}</p>
          <div className="mt-4 flex flex-col gap-2">
            {q.options.map((o, k) => {
              const isRight = mine !== null && k === q.answer, isWrong = mine === k && k !== q.answer
              return (
                <button key={k} onClick={() => choose(k)} disabled={mine !== null}
                  className={cn('flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-[15px] transition-colors', isRight ? 'bg-[#35c7b3]/25 text-white' : isWrong ? 'bg-[#ff6b6b]/25 text-white' : mine !== null ? 'bg-white/6 text-white/50' : 'bg-white/10 hover:bg-white/18')}>
                  <span className={cn('grid size-6 flex-none place-items-center rounded-full text-[13px] font-semibold', isRight ? 'bg-[#35c7b3] text-[#06231f]' : isWrong ? 'bg-[#ff6b6b] text-white' : 'bg-white/12')}>{isRight ? <Check className="size-3.5" strokeWidth={3.5} /> : isWrong ? <X className="size-3.5" strokeWidth={3.5} /> : 'ABCD'[k]}</span>{o}
                </button>
              )
            })}
          </div>
          {mine !== null && <p className="hint-in mt-4 rounded-xl bg-white/8 px-3.5 py-3 text-[14px] leading-relaxed text-white/85">{q.why}</p>}
        </Glass>
      }
      actions={<>
        <LabButton onClick={() => setI(k => Math.max(0, k - 1))} disabled={i === 0}><ArrowLeft className="size-4" />上一题</LabButton>
        <LabButton primary={mine !== null} pulse={mine !== null && i < QS.length - 1} onClick={() => setI(k => Math.min(QS.length - 1, k + 1))} disabled={i === QS.length - 1}>下一题<ArrowRight className="size-4" /></LabButton>
        {mine !== null && mine !== q.answer && <LabButton onClick={() => goLesson(q.lesson)}>回第 {q.lesson} 课</LabButton>}
      </>}
      extras={null}
    />
  )
}
