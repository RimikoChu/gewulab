// 海水里的化学 · 第 6 课 苦卤里提溴。提溴工段的剖面平视：酸化氯化罐 → 吹出塔（底下鼓热空气）→ 吸收塔（淋二氧化硫的水溶液）
// → 蒸馏釜和冷凝器 → 深色的液溴接收瓶。一步步开车：每一步之前面板给出要投的量，按下去看溴的颜色和浓度怎样变。
import { voiced } from '@/lab-kit/narration'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { useEffect, useState } from 'react'
import { Glass as Panel, LabButton, LabShell, LessonBlock, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { ABS, BLOW, BRT, RECV, STILL } from './layout'
import { LESSONS, goLesson } from './lessons'
import { useRun, type V3 } from './parts'
import { BR, SEA, bromine, enrich, fix, sig3 } from './physics'
import { FlowDots } from './plant'
import { BR_PIPE } from './plant'
import { Row } from './ui'
import { Place } from './world'

const R = bromine(BR.Vsea), E = enrich(R.nBr, BR.Vsea, BR.Vabs)
const TASKS: Task[] = [
  { id: 'read', text: '读出 1000 m³ 海水里有多少溴离子', note: '65.0 kg，813 mol' },
  { id: 'ox1', text: '通氯气把溴离子氧化：要多少氯气', note: '406 mol 氯气（28.8 kg）：Cl₂ + 2Br⁻ = Br₂ + 2Cl⁻' },
  { id: 'abs', text: '吹出并用二氧化硫的水溶液吸收', note: '406 mol 二氧化硫（26.0 kg）；溴从 1000 m³ 赶进 1 m³，浓度升了 1000 倍' },
  { id: 'dist', text: '再通氯气，蒸馏，得到液溴', note: '又用 406 mol 氯气，得到 65.0 kg 液溴' },
  { id: 'why', text: '想一想：第一次氧化之后为什么不直接蒸馏', note: '海水里的溴太稀，直接蒸馏要把 1000 m³ 水都加热；先富集到 1 m³ 再蒸，省得多' },
]
const STEP = [
  { btn: '通氯气', need: '要通的氯气', n: R.ox1.n, kg: R.ox1.kg, extra: `标准状况下 ${fix(R.ox1.m3, 2)} m³`, eq: 'Cl₂ + 2Br⁻ = Br₂ + 2Cl⁻' },
  { btn: '吹出并吸收', need: '要的二氧化硫', n: R.so2.n, kg: R.so2.kg, extra: '溶在水里淋下来', eq: 'Br₂ + SO₂ + 2H₂O = 2HBr + H₂SO₄' },
  { btn: '再氧化并蒸馏', need: '再通的氯气', n: R.ox2.n, kg: R.ox2.kg, extra: `得到液溴 ${fix(R.br2.kg, 1)} kg`, eq: '2HBr + Cl₂ = 2HCl + Br₂' },
]

export default function Lesson6() {
  const [stage, setStage] = useState(0)
  const T = useTasks('gewu:seawater:6', TASKS)
  const run = useRun(8, () => { const s = stage + 1; setStage(s); T.check(id => id === ['ox1', 'abs', 'dist'][s - 1]) })
  const resetAll = () => { run.snap(0); setStage(0); T.reset() }
  // 第一项进来就打勾；看到“1000 倍”以后过一会儿，第五项打勾
  useEffect(() => { if (!T.done.read) T.check(id => id === 'read') }, [T.done.read])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (stage < 2 || T.done.why) return; const t = setTimeout(() => T.check(id => id === 'why'), 2600); return () => clearTimeout(t) }, [stage, T.done.why])   // eslint-disable-line react-hooks/exhaustive-deps
  const br = stage + (run.busy ? run.k : 0)
  const task = T.current
  const { hint, next }: { hint: string; next: boolean } = (() => {
    if (run.busy) return { hint: ['往酸化过的海水里通氯气…', '热空气从吹出塔底鼓上来，把溴吹进吸收塔…', '吸收液里再通氯气，送进蒸馏釜加热…'][stage], next: false }
    if (stage < 3) return { hint: [`第一步：通 ${sig3(R.ox1.n)} mol 氯气，把溴离子氧化`, `第二步：用热空气吹出溴，用二氧化硫的水溶液吸收`, `第三步：再通 ${sig3(R.ox2.n)} mol 氯气，蒸馏出液溴`][stage], next: true }
    if (task) return { hint: '溴从 1000 m³ 海水赶进 1 m³ 吸收液，浓度升了 1000 倍', next: false }
    return { hint: '先氧化，再吹出吸收，把溴富集起来，最后再氧化、蒸馏。', next: false }
  })()
  const cur = STEP[Math.min(2, stage)]
  const L = (id: string, at: V3, txt: React.ReactNode, key = false, ax = 0.5): Label => ({ id, at, ax, className: `scene-tag ${key ? 'key' : ''} -translate-y-full`, children: txt })
  const labels: Label[] = [
    L('t', [BRT.x, BRT.y0 + BRT.h + 1.5, BRT.z + 1], <><small>酸化氯化罐</small>{br < 0.3 ? '海水' : '泛出淡黄色'}</>, br > 0 && br < 1),
    L('b', [BLOW.x, BLOW.y1 + 2.8, BLOW.z + 1], <><small>吹出塔</small>{br > 1 && br < 2 ? '热空气吹出溴' : '鼓热空气'}</>, br > 1 && br < 2),
    L('a', [ABS.x + 1, ABS.y1 + 2.0, ABS.z + 1], <><small>吸收塔</small>{br < 1.4 ? '淋二氧化硫的水溶液' : br < 2 ? '颜色被吸收' : br < 2.3 ? '吸收液无色' : '吸收液变深橙红'}</>, br > 1.4 && br < 2.6),
    L('s', [STILL.x - 0.4, STILL.y0 + STILL.h + 2.4, STILL.z + 1], <><small>蒸馏釜</small>{br > 2 ? '加热蒸馏' : '待料'}</>, br > 2.3 && br < 3),
    L('r', [RECV.x + 0.6, 2.3, RECV.z + 0.6], <><small>液溴</small>{br >= 3 ? `${fix(R.br2.kg, 1)} kg` : br > 2.4 ? '一滴滴流进来' : '深色瓶'}</>, br >= 2.6, 0),
  ]
  return (
    <LabShell title="海水里的化学" lessons={LESSONS} current="6" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} narration={voiced(NARRATION['6'], VOICE)} actionsLabel="提溴开车"
      stage={<Place at="l6" labels={labels} cut="br" br={br}>
        <FlowDots pts={BR_PIPE.cl1} on={br > 0.05 && br < 0.9} color="#d8e64a" r={0.13} />
        <FlowDots pts={BR_PIPE.t2b} on={br > 1.02 && br < 1.5} color="#cbbf6a" r={0.14} />
        <FlowDots pts={BR_PIPE.air} on={br > 1.05 && br < 1.95} color="#ffb070" r={0.16} />
        <FlowDots pts={BR_PIPE.b2a} on={br > 1.25 && br < 1.95} color="#e08030" r={0.18} />
        <FlowDots pts={BR_PIPE.so2} on={br > 1.1 && br < 1.95} color="#f0e070" r={0.1} />
        <FlowDots pts={BR_PIPE.a2s} on={br > 2.1 && br < 2.5} color="#d8601a" r={0.1} />
        <FlowDots pts={BR_PIPE.cl2} on={br > 2.05 && br < 2.5} color="#d8e64a" r={0.1} />
        <FlowDots pts={BR_PIPE.vap} on={br > 2.4 && br < 2.98} color="#c0502a" r={0.12} />
        <FlowDots pts={BR_PIPE.down} on={br > 2.5 && br < 2.98} color="#6a160a" r={0.07} speed={1.2} />
      </Place>}
      lesson={<LessonBlock no="6" title="苦卤里提溴" concept="先氧化，再吹出吸收，把溴富集起来" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>海水里的溴以溴离子的形式存在，含量很低。提溴分几步：</p>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-5 text-[14px] text-white/85">
            <li>酸化海水，通氯气把 Br⁻ 氧化成 Br₂：Cl₂ + 2Br⁻ = Br₂ + 2Cl⁻</li>
            <li>溴易挥发，用热空气把它吹出来，用二氧化硫的水溶液吸收：Br₂ + SO₂ + 2H₂O = 2HBr + H₂SO₄。溴从很多海水里被赶进很少的吸收液，这一步叫富集</li>
            <li>再通氯气：2HBr + Cl₂ = 2HCl + Br₂，蒸馏得到液溴</li>
          </ol>
          <p className="mt-3">液溴是深红棕色的液体，易挥发，存放在深色瓶里。</p>
          <p className="mt-3 text-[13.5px] text-white/65">每一步都按完全反应、没有损失算。海水的溴离子含量取约 {SEA.br} g/L；真实工厂处理的常是晒盐后的苦卤或浓缩海水，溴比海水浓。吸收液的体积 1 m³ 是为了看清富集定的。酸化用的硫酸不计量。</p>
        </>} />}
      finale={T.finale && (
        <Panel className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">65.0 kg 液溴提出来了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">海水里的溴太稀，要先把它赶到很少的水里去</p>
          <p className="mt-2 text-[14px] leading-relaxed text-white/70">用氯气把它氧化出来，用空气吹出、用二氧化硫吸收，浓度升 1000 倍，再氧化、蒸馏。两次一共用了 {fix(R.cl2Total.kg, 1)} kg 氯气。</p>
        </Panel>
      )}
      panel={
        <Panel className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">{stage < 3 ? `第 ${stage + 1} 步 · ${cur.need}` : '得到的液溴'}</div>
            <div className="mt-1 text-[44px] leading-none font-bold tabular-nums">{stage < 3 ? sig3(cur.n) : fix(R.br2.kg, 1)}<span className="ml-1 text-[15px] font-medium text-white/55">{stage < 3 ? 'mol' : 'kg'}</span></div>
            {stage < 3 && <p className="mt-1 text-[13px] text-white/60">{fix(cur.kg, 1)} kg · {cur.extra}</p>}
            {stage < 3 && <p className="mt-1 font-formula text-[13.5px] text-white/75">{cur.eq}</p>}
          </div>
          <h2 className="mt-4 text-[12.5px] text-white/55">1000 m³ 海水（溴离子约 {SEA.br} g/L）</h2>
          <div className="mt-1 flex flex-col">
            <Row name="溴离子" value={`${fix(R.mBr, 1)} kg · ${sig3(R.nBr)}`} unit="mol" />
            <Row name="第一次氯气" value={stage >= 1 ? `${sig3(R.ox1.n)} mol · ${fix(R.ox1.kg, 1)}` : '—'} unit={stage >= 1 ? 'kg' : ''} dim={stage < 1} />
            <Row name="二氧化硫" value={stage >= 2 ? `${sig3(R.so2.n)} mol · ${fix(R.so2.kg, 1)}` : '—'} unit={stage >= 2 ? 'kg' : ''} dim={stage < 2} />
            <Row name="第二次氯气" value={stage >= 3 ? `${sig3(R.ox2.n)} mol · ${fix(R.ox2.kg, 1)}` : '—'} unit={stage >= 3 ? 'kg' : ''} dim={stage < 3} />
          </div>
          <h2 className="mt-3 text-[12.5px] text-white/55">富集（吸收液 1 m³，示意）</h2>
          <div className="mt-1 flex flex-col">
            <Row name="吹出前的浓度" value={sig3(E.c1)} unit="mol/L" />
            <Row name="吸收液里的浓度" value={stage >= 2 ? sig3(E.c2) : '—'} unit="mol/L" dim={stage < 2} />
            <Row name="浓了" value={stage >= 2 ? fix(E.times, 0) : '—'} unit="倍" warn={false} dim={stage < 2} hi={stage >= 2} />
          </div>
        </Panel>
      }
      actions={<>
        {[0, 1, 2].map(i => <LabButton key={i} primary={next && stage === i} pulse={next && stage === i} onClick={() => run.run()} disabled={run.busy || stage !== i}>{STEP[i].btn}</LabButton>)}
      </>}
      extras={null}
    />
  )
}
