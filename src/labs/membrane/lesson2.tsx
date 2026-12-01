// 物质进出细胞 · 第 2 课 质壁分离和复原：先剖开一个细胞认原生质层；用 0.3 g/mL 蔗糖溶液引流，看质壁分离；认出壁和原生质层之间的蔗糖溶液；再用清水引流，看复原。
import { useEffect, useRef, useState } from 'react'
import { Glass, LabButton, LabShell, LessonBlock, ParamTile, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { CELL, CellField, LAYERS, fieldToWorld, layout } from './field'
import { useAfter, useTick, useTween, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { MEAN, TEXTBOOK_C, canRecover, fraction, vacuoleRatio } from './physics'
import { Bench2, FIELD } from './scene2'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, Place, ST, TOP } from './world'

const TASKS: Task[] = [
  { id: 'look', text: '先看泡在清水里的细胞：剖开一个，认一认原生质层是哪几层', note: '细胞膜、液泡膜和两层膜之间的细胞质，合起来叫原生质层' },
  { id: 'plas', text: '用 0.3 g/mL 的蔗糖溶液引流，看质壁分离，读液泡体积', note: '液泡缩到约 50%，颜色变深；原生质层和细胞壁分开了' },
  { id: 'gap', text: '点一下细胞壁和原生质层之间的空隙，认出里面是什么', note: '是外面的蔗糖溶液：细胞壁是全透的' },
  { id: 'back', text: '用清水引流，看质壁分离复原', note: '液泡回到 100%，原生质层又贴紧了细胞壁' },
]
const N = 30, CELLS12 = layout(N, FIELD.R), O: V3 = [ST.l2, TOP, BZ]
const CUT = 0
type Bath = 'water' | 'sucrose'
const SPEED = 0.16

export default function Lesson2() {
  const [bath, setBath] = useState<Bath>('water')
  const [lit, setLit] = useState(0)            // 剖开的细胞点亮到第几样（0 没剖开，1–5）
  const [gap, setGap] = useState(false)
  const [moves, setMoves] = useState(0)        // 第几次引流（用来判断“这一次引流做完了没有”）
  const avg = useRef(1)
  const T = useTasks('gewu:membrane:2', TASKS)
  // 剖开：一样一样点亮，五样都点过就收起来
  useEffect(() => { if (lit === 0 || lit > LAYERS.length) return; const t = setTimeout(() => setLit(l => l + 1), 1500); return () => clearTimeout(t) }, [lit])
  useEffect(() => { if (lit > LAYERS.length) { T.check(id => id === 'look'); const t = setTimeout(() => setLit(0), 900); return () => clearTimeout(t) } }, [lit])   // eslint-disable-line react-hooks/exhaustive-deps
  const c = bath === 'sucrose' ? TEXTBOOK_C : 0
  const ratio = vacuoleRatio(c), ratios = CELLS12.map((_, i) => vacuoleRatio(c, MEAN * (0.94 + 0.12 * ((i * 7) % 5) / 4)))
  // 引流：盖玻片下的液体先换掉，细胞跟着慢慢变
  const wet = useTween(moves % 2 ? 1 : 0, 0.5)
  const settled = useAfter(moves > 0, (Math.abs(1 - 0.5) / SPEED) * 1000 + 1600, moves)
  useTick(moves > 0 && !settled, 120)
  useEffect(() => { if (!settled) return; if (bath === 'sucrose') T.check(id => id === 'plas'); else if (T.done.gap) T.check(id => id === 'back') }, [settled])   // eslint-disable-line react-hooks/exhaustive-deps
  const draw = (b: Bath) => { setBath(b); setMoves(m => m + 1); setGap(false) }
  const pickGap = () => { if (bath !== 'sucrose' || !settled) return; setGap(true); T.check(id => id === 'gap' && !!T.done.plas) }
  const resetAll = () => { setBath('water'); setLit(0); setGap(false); setMoves(0); T.reset() }

  const task = T.current, cutting = lit > 0, gapMode = !!T.done.look && bath === 'sucrose'
  const { hint, next }: { hint: string; next: 'cut' | 'suc' | 'gap' | 'water' | null } = (() => {
    if (!task) return { hint: '原生质层相当于一层半透膜。', next: null }
    if (cutting) return { hint: `剖开一个细胞，从外往里：${LAYERS.slice(0, Math.min(lit, 5)).join('、')}…`, next: null }
    if (moves > 0 && !settled) return { hint: bath === 'sucrose' ? '蔗糖溶液流进来了，细胞在失水…' : '清水流进来了，细胞在吸水…', next: null }
    if (task.id === 'look') return { hint: '先认一认原生质层是哪几层', next: 'cut' }
    if (task.id === 'plas') return { hint: '在盖玻片一侧滴蔗糖溶液，另一侧用吸水纸吸', next: 'suc' }
    if (task.id === 'gap') return bath === 'sucrose' ? { hint: '液泡缩到一半了。壁和原生质层之间是什么？点一下', next: 'gap' } : { hint: '先用蔗糖溶液引流', next: 'suc' }
    return { hint: '再用清水引流，看它能不能恢复', next: 'water' }
  })()

  const cc = CELLS12[CUT], at = (x: number, y: number, z = CELL.d / 2): V3 => { const p = fieldToWorld(FIELD.pos, FIELD.tilt, [x, y, z]); return [O[0] + p[0], O[1] + p[1], O[2] + p[2]] }
  const LAYER_AT: [number, number, number][] = [[-CELL.w / 2, CELL.h / 2, 0], [-CELL.w / 2 + 0.14, -CELL.h / 2 + 0.12, 1], [CELL.w / 2 - 0.12, CELL.h / 2 - 0.1, 0], [CELL.w / 2 - 0.25, -CELL.h / 2 + 0.16, 1], [0.1, 0.0, 0]]
  const v = avg.current
  const gapAt = CELLS12[1] ?? cc
  const labels: Label[] = [
    ...(cutting ? LAYERS.map((name, k) => ({ id: `ly${k}`, at: at(cc[0] + LAYER_AT[k][0], cc[1] + LAYER_AT[k][1], 0), ax: LAYER_AT[k][0] < 0 ? 1 : 0, className: `${lit === k + 1 ? 'scene-tag key' : 'scene-tag'} -translate-y-1/2 ${LAYER_AT[k][0] < 0 ? '-translate-x-2' : 'translate-x-2'} transition-opacity`, style: { opacity: lit > k ? 1 : 0 }, children: name })) : []),
    ...(!cutting ? [{ id: 'v', at: at(0, -FIELD.R - 0.12), ax: 0.5, className: 'scene-tag key', children: <><small>液泡体积</small>{Math.round(v * 100)}%<small className="ml-3">外界溶液</small>{bath === 'sucrose' ? '0.30 g/mL 蔗糖溶液' : '清水'}</> }] : []),
    ...(gap ? [{ id: 'gap', at: at(gapAt[0] + CELL.w / 2 - 0.1, gapAt[1] + CELL.h / 2 - 0.08), ax: 0, className: 'scene-tag translate-x-2 -translate-y-full', children: '这里是蔗糖溶液（细胞壁是全透的）' }] : []),
    { id: 'ms', at: [O[0] - 2.5, O[1] + 2.6, O[2] + 0.2], ax: 1, name: true, className: 'scene-name -translate-x-2', children: '显微镜' },
    { id: 'pp', at: [O[0] - 1.9, O[1] + 0.9, O[2] + 0.3], ax: 0, name: true, className: 'scene-name translate-x-2', children: '吸水纸' },
    { id: 'db', at: [O[0] - 4.0, O[1] + 0.6, O[2] + 0.6], ax: 1, name: true, className: 'scene-name -translate-x-2', children: '滴瓶' },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="临时装片"
      stage={<Place at={cutting ? 'cut' : 'scope'} labels={labels}><group position={O}>
        <Bench2 wet={wet.ref.current} liquid={bath === 'sucrose' ? '#e8c88a' : '#cfe6ee'}>
          <CellField n={N} R={FIELD.R} ratios={ratios} cut={{ index: CUT, on: cutting, lit }} speed={SPEED} liquid={bath === 'sucrose' ? '#e9dbb4' : '#d6ebf0'} avg={avg} onCell={() => pickGap()} />
        </Bench2>
      </group></Place>}
      lesson={<LessonBlock no="2" title="质壁分离和复原" concept="原生质层相当于一层半透膜" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>成熟植物细胞的<b className="text-white">原生质层</b>（细胞膜、液泡膜，以及两层膜之间的细胞质）相当于一层半透膜，细胞液有一定的浓度，和外界溶液之间可以发生渗透作用。</p>
          <p className="mt-2">外界溶液浓度大于细胞液浓度时，细胞失水，原生质层和细胞壁分离，叫<b className="text-white">质壁分离</b>（“质”指原生质层）。外界溶液浓度小于细胞液浓度时，细胞吸水，<b className="text-white">质壁分离复原</b>。</p>
          <p className="mt-2">细胞壁是全透的，伸缩性比原生质层小，所以细胞的大小基本不变。</p>
        </>} />}
      finale={T.finale && <Finale kicker="失水、吸水都看过了" title="外界溶液浓，细胞失水，质壁分离；外界溶液稀，细胞吸水，质壁分离复原" text="原生质层相当于一层半透膜：0.3 g/mL 的蔗糖溶液里，液泡缩到约 50%，颜色变深；换回清水，又回到 100%。细胞壁几乎不动。" notes="液泡体积来自简化的模型（把细胞当成理想的渗透计），是约数。" />}
      panel={
        <Glass className="px-4 py-4">
          <div className="text-center">
            <div className="text-[13px] text-white/60">液泡体积（占原来）</div>
            <div className="mt-1 text-[44px] leading-none font-bold tracking-tight tabular-nums">{Math.round(v * 100)}<span className="ml-1 text-[15px] font-medium text-white/55">%</span></div>
            <div className="mt-1 text-[12px] text-white/50">{bath === 'sucrose' ? `模型值约 ${Math.round(ratio * 100)}%` : '泡在清水里'}</div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <ParamTile symbol="外界溶液" value={bath === 'sucrose' ? '0.30' : '清水'} unit={bath === 'sucrose' ? 'g/mL · 蔗糖溶液' : '浓度 0'} />
            <ParamTile symbol="细胞液" value={`约 ${MEAN.toFixed(2)}`} unit="g/mL · 相当于蔗糖溶液" />
          </div>
          <H>看到的</H>
          <div className="flex flex-col gap-1.5">
            <Row name="液泡颜色" text={v < 0.8 ? '变深' : '浅'} on={v < 0.8} />
            <Row name="质壁分离" text={bath === 'sucrose' && settled ? (fraction(c).p === 1 ? '视野里的细胞都发生了' : '有的发生了') : v < 0.98 ? '正在变化' : '没有'} />
            <Row name="细胞大小" text="基本不变" />
            <Row name="能否复原" text={T.done.back ? '能' : canRecover(TEXTBOOK_C) ? '换清水试试' : '—'} seen={T.done.plas} />
          </div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'suc'} disabled={cutting || (moves > 0 && !settled)} onClick={() => draw('sucrose')}>引流蔗糖溶液</LabButton>
        <LabButton pulse={next === 'water'} disabled={cutting || (moves > 0 && !settled)} onClick={() => draw('water')}>引流清水</LabButton>
        <LabButton pulse={next === 'gap' || next === 'cut'} disabled={gapMode ? !settled || gap : cutting || (moves > 0 && !settled)} onClick={gapMode ? pickGap : () => setLit(1)}>{gapMode ? '看看空隙里是什么' : '剖开看原生质层'}</LabButton>
      </>}
      extras={null}
    />
  )
}
