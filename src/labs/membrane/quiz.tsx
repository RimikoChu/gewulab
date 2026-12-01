// 物质进出细胞 · 随堂检测：九道选择题，每题对应前面的一课，答完立刻看对错和讲解。背景是那一大片剖开的细胞膜。题目里的数都从计算核心取。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { FINE, bracket, fraction, layers, pump } from './physics'
import { VOICE } from './voice'
import { Place } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const f2 = (c: number) => c.toFixed(2), BR = bracket(FINE)!
const QS: Q[] = [
  { lesson: '1', q: '长颈漏斗里装蔗糖溶液，用半透膜封口后倒放进清水。液面升到最高、不再变化时，下列说法正确的是：', options: ['水分子不再通过半透膜', '水分子进出半透膜的速率相等', '漏斗内外溶液浓度相等', '蔗糖分子开始通过半透膜'], answer: 1, why: '液面停住时水分子还在进进出出，只是进出一样多。这时漏斗里仍然是蔗糖溶液，比清水浓，是液柱的压力挡住了更多的水进来。' },
  { lesson: '2', q: '洋葱鳞片叶外表皮细胞发生质壁分离时，细胞壁和原生质层之间充满了：', options: ['细胞液', '清水', '外界的蔗糖溶液', '空气'], answer: 2, why: '细胞壁是全透的，外界的蔗糖溶液可以进到细胞壁和原生质层之间；原生质层相当于半透膜，蔗糖进不去。' },
  { lesson: '2', q: '质壁分离的过程中，紫色洋葱表皮细胞的变化是：', options: ['液泡变大，颜色变浅', '液泡变小，颜色变深，吸水能力增强', '液泡变小，颜色变深，吸水能力减弱', '细胞明显变小'], answer: 1, why: '细胞失水，细胞液浓度升高，所以颜色变深、吸水能力增强；细胞壁伸缩性小，细胞大小基本不变。' },
  { lesson: '3', q: `同一片表皮分别泡在 ${FINE.map(f2).join('、')} g/mL 的蔗糖溶液里，发生质壁分离的细胞依次占 ${FINE.map(c => Math.round(fraction(c).p * 100) + '%').join('、')}。这片表皮细胞液的浓度大致相当于：`, options: ['小于 0.12 g/mL', '0.12–0.14 g/mL', `${f2(BR[0])}–${f2(BR[1])} g/mL`, '大于 0.18 g/mL'], answer: 2, why: `约一半细胞刚发生质壁分离的那一段：${f2(BR[0])} 时 ${Math.round(fraction(BR[0]).p * 100)}%，${f2(BR[1])} 时 ${Math.round(fraction(BR[1]).p * 100)}%。` },
  { lesson: '4', q: '人、鼠细胞融合实验中，两种颜色的荧光最后均匀分布，直接说明：', options: ['细胞膜具有选择透过性', '细胞膜上的蛋白质分子可以运动', '细胞膜由两层磷脂分子构成', '细胞膜外表面有糖被'], answer: 1, why: '荧光标记的是膜上的蛋白质，它们混匀说明蛋白质能运动，膜具有流动性（结构特点）。选择透过性是功能特性，不要混。' },
  { lesson: '5', q: '某物质进入细胞的速率随浓度差增大而增大，到一定程度后不再增大，加入呼吸抑制剂后速率不变。这种运输方式是：', options: ['自由扩散', '协助扩散', '主动运输', '胞吞'], answer: 1, why: '会饱和，说明要借助数量有限的转运蛋白；不受呼吸抑制剂影响，说明不消耗能量：是协助扩散。' },
  { lesson: '6', q: '根细胞吸收钾离子的速率随氧气浓度升高而升高，到一定浓度后不再升高。这时限制吸收速率的主要因素是：', options: ['氧气浓度', '土壤溶液里钾离子的浓度一定为零', '细胞膜上钾离子载体蛋白的数量', '温度一定过低'], answer: 2, why: `能量够了以后，速率受载体蛋白数量限制（第 6 课里氧气 10% 和 21% 时都是 ${pump(10).toFixed(1)}）。注意氧气为 0 时速率也不是 0（${pump(0).toFixed(1)}），因为无氧呼吸还能提供少量能量。` },
  { lesson: '7', q: '胰岛 B 细胞把胰岛素分泌到细胞外，胰岛素穿过的生物膜层数和是否消耗能量分别是：', options: ['1 层，消耗', '2 层，不消耗', `${layers('exo')} 层，消耗`, `${layers('exo')} 层，不消耗`], answer: 2, why: '胰岛素是蛋白质，靠胞吐分泌：囊泡和细胞膜融合，胰岛素没有穿过膜，但这个过程要消耗能量。' },
  { lesson: '5', q: '综合：下列物质进出细胞的方式，对应正确的是：', options: ['氧气进入肺泡细胞：协助扩散', '葡萄糖进入红细胞：主动运输', '小肠上皮细胞吸收氨基酸：主动运输', '消化酶的分泌：自由扩散'], answer: 2, why: '氧气是自由扩散；葡萄糖进入红细胞是协助扩散；小肠上皮细胞吸收氨基酸是主动运输；消化酶是蛋白质，靠胞吐分泌。' },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:membrane:q'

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
  return (
    <LabShell autoStep={() => { if (mine === null) choose(q.answer); else if (i < QS.length - 1) setI(i + 1); return true }} title={TITLE} lessons={LESSONS} current="q" narration={voiced(NARRATION['q'], VOICE)} onLesson={goLesson} onReset={resetAll} hint={hint} actionsLabel={`第 ${i + 1} / ${QS.length} 题`}
      stage={<Place at="quiz" labels={[]} />}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <div>
          <p className="text-[12.5px] tracking-[0.12em] text-[#7fe3d4]">九道题都答完了 · 答对 {right} / {QS.length}</p>
          <p className="mt-0.5 text-[18px] leading-snug font-bold">{right === QS.length ? '全对。水怎样进出、膜怎样搭成、物质走哪条路，这一章你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
        </div>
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
        <LabButton onClick={() => goLesson(q.lesson)} disabled={mine === null || mine === q.answer}>回第 {q.lesson} 课</LabButton>
      </>}
      extras={null}
    />
  )
}
