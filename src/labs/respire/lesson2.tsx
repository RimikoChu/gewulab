// 酶和细胞呼吸 · 第 2 课 一种酶管一类事：淀粉、蔗糖各加淀粉酶，60 ℃ 保温 5 min，再用斐林试剂水浴加热检验；
// 回答能不能改用碘液；最后在放大的淀粉酶模型上试一试，淀粉和蔗糖哪个能嵌进活性部位。
import { useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { IODINE_Q, SUBSTRATE, WARM, fehling, fits, reducingSugar, type Substrate } from './physics'
import { BATH2, Bench2, ENZ } from './scene2'
import { Choice, Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, M, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'warm', text: '两支试管各加 2 mL 底物和 2 mL 淀粉酶溶液，放进 60 ℃ 水浴保温 5 min', note: '淀粉酶在 60 ℃ 下活性最高' },
  { id: 'fehling', text: '各加斐林试剂，水浴加热，看颜色', note: '1 号出现砖红色沉淀，2 号还是蓝色' },
  { id: 'iodine', text: '回答：这个实验能不能改用碘液检验？', note: '不能：蔗糖不管有没有被水解，遇碘液都不变色' },
  { id: 'fit', text: '在模型上试一试：淀粉和蔗糖哪个能嵌进淀粉酶的活性部位', note: '淀粉合得上，蔗糖被弹开' },
]
const O: V3 = [ST.l2, TOP, BZ + 0.75]
const at = (p: V3, dy = 0): V3 => [O[0] + p[0], O[1] + p[1] + dy, O[2] + p[2]]
const SUBS: Substrate[] = ['starch', 'sucrose']

export default function Lesson2() {
  const [warmed, setWarmed] = useState(false), [tested, setTested] = useState(false), [fitStep, setFitStep] = useState(0), [ans, setAns] = useState<number | null>(null)
  const T = useTasks('gewu:respire:2', TASKS)
  const warm = useRun(5200, () => { setWarmed(true); T.check(id => id === 'warm') })
  const feh = useRun(5200, () => { setTested(true); T.check(id => id === 'fehling') })
  const fit = useRun(3800, () => { const n = fitStep + 1; setFitStep(n); fit.stop(0); if (n >= 2) T.check(id => id === 'fit') })
  const busy = warm.busy || feh.busy || fit.busy
  useTick(busy, 100)
  const pickAns = (k: number) => { setAns(k); if (k === IODINE_Q.answer) T.check(id => id === 'iodine') }
  const resetAll = () => { warm.stop(); feh.stop(); fit.stop(); setWarmed(false); setTested(false); setFitStep(0); setAns(null); T.reset() }

  const task = T.current
  const { hint, next }: { hint: string; next: 'warm' | 'feh' | 'q' | 'fit' | null } = (() => {
    if (!task) return { hint: '每一种酶只能催化一种或一类化学反应。', next: null }
    if (warm.busy) return { hint: '60 ℃ 保温中…', next: null }
    if (feh.busy) return { hint: '加了斐林试剂，正在水浴加热…', next: null }
    if (fit.busy) return { hint: fitStep === 0 ? '淀粉链靠近活性部位…' : '蔗糖靠近活性部位…', next: null }
    if (!warmed) return { hint: '1 号装淀粉溶液，2 号装蔗糖溶液。各加淀粉酶，放进 60 ℃ 水浴', next: 'warm' }
    if (!tested) return { hint: '保温 5 分钟到了。加斐林试剂，水浴加热看颜色', next: 'feh' }
    if (ans !== IODINE_Q.answer) return { hint: '能不能改用碘液检验？在面板上选一选', next: 'q' }
    if (fitStep === 0) return { hint: '为什么只水解淀粉？在模型上试试淀粉', next: 'fit' }
    return { hint: '淀粉嵌进去了。再试试蔗糖', next: 'fit' }
  })()
  const autoStep = () => { if (next === 'q') { pickAns(IODINE_Q.answer); return true } return false }

  const timer = warmed ? WARM.min : warm.busy ? Math.min(WARM.min, Math.floor(warm.p.current * 1.15 * WARM.min * 10) / 10) : 0
  const red = tested || (feh.busy && feh.p.current > 0.6)
  const labels: Label[] = [
    ...(tested || feh.busy ? SUBS.map((s, i) => ({ id: s, at: at([BATH2[0] + (i - 0.5) * 0.125 * M, 0.2 * M, BATH2[2]]), ax: 0.5, className: `scene-tag -translate-y-full ${tested ? 'key' : ''}`, children: <><small>{i + 1} 号 · {SUBSTRATE[s].replace('溶液', '')}</small>{red ? fehling(s) : '蓝色'}</> })) : []),
    ...(warm.busy ? [{ id: 't', at: at([BATH2[0], 0.24 * M, 0.1 * M]), ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>60 ℃ 保温</small>{timer.toFixed(1)} min</> }] : []),
    ...(fitStep > 0 || fit.busy ? [{ id: 'm', at: at([ENZ[0] + 0.15 * M, ENZ[1] + 0.12 * M, ENZ[2]]), ax: 0, className: 'scene-tag key', children: <><small>活性部位</small>{fit.busy ? (fitStep === 0 ? '淀粉…' : '蔗糖…') : fitStep >= 2 ? '蔗糖合不上，被弹开' : '淀粉嵌进去了'}</> }] : []),
    { id: 'n1', at: at([BATH2[0], ENZ[1] - 0.11 * M, ENZ[2]]), ax: 0.5, name: true, className: 'scene-name', children: '淀粉酶（放大的模型）' },
    { id: 'n2', at: at([0.34 * M, 0.11 * M, -0.04 * M]), ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '淀粉酶溶液 · 斐林试剂' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="专一性实验" autoStep={autoStep}
      stage={<Place at={fit.busy || fitStep > 0 || (tested && ans === IODINE_Q.answer) ? 'l2m' : 'l2'} labels={labels}><group position={O}>
        <Bench2 run={{ warm: warm.p, fehling: feh.p, fit: fit.p }} warmed={warmed} tested={tested} fitStep={fitStep} temp="60.0" />
      </group></Place>}
      lesson={<LessonBlock no="2" title="一种酶管一类事" concept="每一种酶只能催化一种或一类化学反应" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>淀粉和蔗糖都是非还原糖。淀粉酶能催化淀粉水解成麦芽糖，麦芽糖是还原糖；淀粉酶不能催化蔗糖水解。</p>
          <p className="mt-2">还原糖与斐林试剂在水浴加热的条件下生成砖红色沉淀。1 号出现砖红色沉淀，2 号没有，说明淀粉酶只催化淀粉水解：<b className="text-white">酶具有专一性</b>。</p>
          <p className="mt-2">不能改用碘液：碘液只能检验淀粉还在不在。蔗糖不管有没有被水解，遇碘液都不变色，看不出淀粉酶对蔗糖有没有作用。</p>
          <p className="mt-2">酶还具有<b className="text-white">高效性</b>：催化效率是无机催化剂的 10⁷–10¹³ 倍。酿酒先用淀粉酶把粮食里的淀粉变成糖，酵母菌才用得上；加酶洗衣粉里的蛋白酶只对付蛋白质类的污渍。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两支试管一红一蓝" title="淀粉酶只能催化淀粉水解，不能催化蔗糖水解。酶具有专一性" notes="活性部位的模型是示意：只表示形状合得上才能催化，不是真实的分子结构。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>{`两支试管（${WARM.T} ℃ 保温 ${WARM.min} min）`}</H>
          <div className="flex flex-col gap-1.5">
            {SUBS.map((s, i) => <Row key={s} name={`${i + 1} 号`} seen={warmed} on={tested && reducingSugar(s)} text={<>{SUBSTRATE[s]} + 淀粉酶<span className="text-white/55"> · </span>{tested ? fehling(s) : warmed ? '已保温' : '—'}</>} />)}
          </div>
          <H>水解了没有</H>
          <div className="flex flex-col gap-1.5">
            {SUBS.map(s => <Row key={s} name={SUBSTRATE[s].replace('溶液', '')} seen={tested} text={tested ? (reducingSugar(s) ? '水解成麦芽糖（还原糖）' : '没有被水解') : '—'} />)}
          </div>
          <H>想一想</H>
          <Choice q={IODINE_Q.q} options={IODINE_Q.options} answer={IODINE_Q.answer} picked={ans} onPick={pickAns} disabled={!tested} wrongHint="想一想：蔗糖没被水解时遇碘液变不变色？水解了以后呢？" />
          {fitStep > 0 && <><H>活性部位</H><div className="flex flex-col gap-1.5">{SUBS.slice(0, fitStep).map(s => <Row key={s} name={SUBSTRATE[s].replace('溶液', '')} on={fits(s)} text={fits(s) ? '形状合得上，嵌进去被水解' : '形状合不上，被弹开'} />)}</div></>}
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'warm'} pulse={next === 'warm'} disabled={warmed || busy} onClick={() => warm.start()}>加酶并保温</LabButton>
        <LabButton primary={next === 'feh'} pulse={next === 'feh'} disabled={!warmed || tested || busy} onClick={() => feh.start()}>加斐林试剂并加热</LabButton>
        <LabButton primary={next === 'fit'} pulse={next === 'fit'} disabled={ans !== IODINE_Q.answer || fitStep >= 2 || busy} onClick={() => fit.start()}>试一试活性部位</LabButton>
      </>}
      extras={null}
    />
  )
}
