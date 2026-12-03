// 激素调节和稳态 · 随堂检测：九道选择题，每题对应前面的一课。答完立刻看对错和讲解。背景是体温观察舱。题目里的数都从计算核心取。
import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { voiced } from '@/lab-kit/narration'
import { cn } from '@/lib/utils'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { axisOf, glucose, heat, insulin, phText, water } from './physics'
import { Exhibit6 } from './scene6'
import { VOICE } from './voice'
import { Room } from './world'

interface Q { lesson: string; q: string; options: string[]; answer: number; why: string }
const I = axisOf('iodine'), C = heat(5, 'settled'), N = heat(25, 'settled'), S = water('salty')
const QS: Q[] = [
  { lesson: '1', q: '下列物质中，属于内环境成分的是：', options: ['血红蛋白', '呼吸酶', '唾液淀粉酶', '血浆蛋白'], answer: 3, why: '血红蛋白在红细胞里，呼吸酶在细胞里，唾液淀粉酶在消化道里。只有血浆蛋白在血浆里。' },
  { lesson: '2', q: '“模拟生物体维持 pH 的稳定”实验中，肝匀浆的曲线更接近缓冲液而不是自来水，说明：', options: ['肝匀浆的 pH 永远不变', '肝匀浆里含有缓冲物质', '自来水里含有缓冲物质', '加多少酸碱都没有影响'], answer: 1, why: `滴 30 滴盐酸，自来水降到 ${phText('water', 30, 'acid')}，肝匀浆还有约 ${phText('liver', 30, 'acid')}。它也动了一点：稳态是相对稳定，调节能力有限度。` },
  { lesson: '3', q: '把稀盐酸直接注入狗的静脉，胰腺不分泌胰液；把小肠黏膜加稀盐酸磨碎后的提取液注入静脉，胰腺分泌胰液。这说明：', options: ['盐酸直接刺激了胰腺', '胰液分泌只受神经调节', '小肠黏膜在盐酸作用下产生了能促进胰液分泌的物质', '促胰液素是胰腺分泌的'], answer: 2, why: '盐酸本身不起作用，提取液起作用，说明有用的是黏膜在盐酸作用下产生的物质，它就是促胰液素，由小肠黏膜分泌。' },
  { lesson: '4', q: '饭后一小时，健康人血液中含量明显升高的激素和它的来源是：', options: ['胰高血糖素，胰岛 A 细胞', '胰岛素，胰岛 B 细胞', '胰岛素，胰岛 A 细胞', '甲状腺激素，垂体'], answer: 1, why: `血糖升高，胰岛 B 细胞分泌的胰岛素增多。第 4 课的模型里，60 min 时胰岛素约是平时的 ${(insulin(glucose(60, 'healthy'), 'healthy') / 100).toFixed(0)} 倍。` },
  { lesson: '4', q: '胰高血糖素能使血糖升高，它主要促进：', options: ['肌糖原分解成葡萄糖', '肝糖原分解和非糖物质转化', '葡萄糖氧化分解', '葡萄糖合成糖原'], answer: 1, why: '胰高血糖素主要作用于肝，促进肝糖原分解和非糖物质转化。肌糖原不能直接分解成葡萄糖进入血液。' },
  { lesson: '5', q: '某人长期缺碘，他血液中甲状腺激素、促甲状腺激素的变化分别是：', options: ['升高、升高', '降低、降低', '降低、升高', '升高、降低'], answer: 2, why: `缺少原料，甲状腺激素降低（模型里约 ${I.th.toFixed(0)}）；对垂体的抑制减弱，促甲状腺激素升高（约 ${I.tsh.toFixed(0)}）。` },
  { lesson: '6', q: '一个人从 25 ℃ 的室内走到 5 ℃ 的室外，体温仍是 37 ℃。和在室内相比，他的：', options: ['产热量增加，散热量减少', '产热量增加，散热量增加', '产热量不变，散热量减少', '产热量减少，散热量减少'], answer: 1, why: `体温恒定时产热等于散热。寒冷时两者都比室内多：第 6 课里从 ${N.make} 都变成 ${C.make}。` },
  { lesson: '7', q: '关于抗利尿激素，下列说法正确的是：', options: ['由垂体合成并分泌', '由下丘脑分泌、垂体释放', '作用于肾小球', '细胞外液渗透压降低时释放增多'], answer: 1, why: '抗利尿激素由下丘脑分泌、垂体释放，作用于肾小管和集合管；细胞外液渗透压升高时释放增多。' },
  { lesson: '7', q: '吃了很咸的食物后，下列变化的先后顺序正确的是：①抗利尿激素增多　②细胞外液渗透压升高　③尿量减少　④肾小管和集合管重吸收水增多', options: ['②①④③', '①②③④', '②④①③', '①④②③'], answer: 0, why: `先是渗透压升高，接着抗利尿激素增多，重吸收的水增多，最后尿量减少（第 7 课里从 ${water(null).urine.toFixed(1)} 降到 ${S.urine.toFixed(1)} mL/min）。` },
]
const TASKS: Task[] = [{ id: 'all', text: '做完九道题', note: '全部答过了' }, { id: 'pass', text: '答对七道以上', note: '掌握得不错' }]
const KEY = 'gewu:hormone:q'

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
      stage={<Room at="quiz" labels={[]}><Exhibit6 env={25} make={N.make} lose={N.lose} swell={0} sweat={0} shiver={false} nerve={false} hormone={false} /></Room>}
      lesson={<LessonBlock no="随堂检测" title="随堂检测" concept="九道题，看看都弄懂了没有" tasks={TASKS} done={done}
        theory={<p>每道题对应前面的一课。答错的题，回到那一课把任务再做一遍，比看答案更管用。题目可以反复做，点右上角“重做本课”清空。</p>} />}
      finale={finale && (
        <Glass className="w-[min(92vw,400px)] px-6 py-5 text-center">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">九道题都答完了</p>
          <p className="mt-2 text-[44px] leading-none font-bold tabular-nums">{right}<span className="text-[20px] font-medium text-white/55"> / {QS.length}</span></p>
          <p className="mt-3 text-[14px] leading-relaxed text-white/75">{right === QS.length ? '全对。从内环境到水盐平衡，这几节你已经弄懂了。' : right >= 7 ? '掌握得不错。答错的题回到对应那一课再看看。' : '有几处还不稳。把答错的题对应的那一课再做一遍。'}</p>
          <LabButton primary className="mx-auto mt-4" onClick={() => setFinale(false)}>看每题的讲解</LabButton>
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
