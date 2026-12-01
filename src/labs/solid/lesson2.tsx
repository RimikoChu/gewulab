// 立体几何 · 第 2 课 装多少沙（柱、锥、台、球的体积；祖暅原理）
import { useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import Scene2 from './scene2'
import { useKeys, useMotion } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { NARRATION } from './narration'
import { VOICE } from './voice'
import { coneVol, CUT_D, cylinderVol, frustumVol, fx, GROUPS, piOf, piText, pours, sliceHemisphere, sliceRing, sphereVol, VESSELS, type GroupKey } from './physics'
import type { SandState } from './station2'
import { Big, F, Step, Table } from './ui'

const TASKS: Task[] = [
  { id: 'cone', text: '用圆锥杯往圆柱筒里倒沙，数倒几次满', note: '3 次：圆锥 12π ≈ 37.70 dm³，圆柱 36π ≈ 113.10 dm³' },
  { id: 'slice', text: '换到半球这一组，在口沿下 1 dm、2 dm 各切一刀', note: '两个截面一样大：25.13 和 25.13，15.71 和 15.71 dm²' },
  { id: 'hemi', text: '把半球碗的沙倒进挖去圆锥的圆柱筒', note: '正好满：半球 18π ≈ 56.55 dm³，球的体积是 ⁴⁄₃πR³' },
  { id: 'frus', text: '换圆台杯：装满沙，和“大圆锥减小圆锥”比', note: '37.70 − 4.71 = 32.99 dm³' },
]
const KEYS = Object.keys(GROUPS) as GroupKey[]
const N_POUR = pours(coneVol(VESSELS.cup.r, VESSELS.cup.h), cylinderVol(VESSELS.tube.r, VESSELS.tube.h))
const V = {
  tube: cylinderVol(3, 4), cup: coneVol(3, 4), bowl: sphereVol(3) / 2, ring: cylinderVol(3, 3), coneIn: coneVol(3, 3), frus: frustumVol(1.5, 3, 2), small: coneVol(1.5, 2),
}

export default function Lesson2() {
  const [group, setGroup] = useState<GroupKey>('cone')
  const [n, setN] = useState(0)                                  // 圆锥杯已经倒了几次
  const [poured, setPoured] = useState({ hemi: false, frus: false })
  const [cuts, setCuts] = useState<number[]>([])
  const [rec, setRec] = useState<GroupKey[]>([])
  const [src, setSrc] = useState<SandState['src']>(null)
  const P = useMotion(0)                                          // 正在倒的那一次：0 → 1
  const D = useMotion(-1)                                         // 光幕离口沿多深；−1 是没开
  const T = useTasks('gewu:solid:2', TASKS)
  const busy = P.busy || D.busy

  const pour = () => {
    if (busy) return
    const s: SandState['src'] = group === 'cone' ? 'cup' : group === 'hemi' ? 'bowl' : 'scoop'
    if ((group === 'cone' && n >= N_POUR - 1e-9) || (group !== 'cone' && poured[group])) return
    setSrc(s); P.jump(0)
    P.go(1, 0.38, () => {
      setSrc(null); P.jump(0)
      if (group === 'cone') setN(k => k + 1)
      else setPoured(q => ({ ...q, [group]: true }))
    })
  }
  const cut = () => {
    if (busy || group !== 'hemi') return
    const d = !cuts.includes(CUT_D[0]) ? CUT_D[0] : !cuts.includes(CUT_D[1]) ? CUT_D[1] : D.v === CUT_D[0] ? CUT_D[1] : CUT_D[0]
    if (D.v < 0) D.jump(0)
    D.go(d, 1.2, () => {
      const next = cuts.includes(d) ? cuts : [...cuts, d]; setCuts(next)
      T.check(id => id === 'slice' && CUT_D.every(x => next.includes(x)))
    })
  }
  const canRecord = (group === 'cone' && n >= N_POUR - 1e-9) || (group !== 'cone' && poured[group])
  const record = () => {
    if (busy || !canRecord || rec.includes(group)) return
    setRec([...rec, group])
    T.check(id => id === group)
  }
  const choose = (g: GroupKey) => { if (busy) return; setGroup(g); if (g !== 'hemi') D.jump(-1) }
  const resetAll = () => { P.jump(0); D.jump(-1); setGroup('cone'); setN(0); setPoured({ hemi: false, frus: false }); setCuts([]); setRec([]); setSrc(null); T.reset() }
  useKeys(['ArrowUp', 'ArrowDown'], k => { if (group !== 'hemi' || busy) return; const d = Math.max(0, Math.min(3, (D.v < 0 ? 0 : D.v) + (k === 'ArrowUp' ? -0.5 : 0.5))); D.jump(d) })

  const task = T.current
  const wantGroup: GroupKey = task?.id === 'slice' || task?.id === 'hemi' ? 'hemi' : task?.id === 'frus' ? 'frus' : 'cone'
  const { hint, next }: { hint: string; next: 'group' | 'pour' | 'cut' | 'record' | null } = (() => {
    if (!task) return { hint: '圆锥是等底等高圆柱的三分之一；处处截面相等，体积就相等。', next: null }
    if (P.busy) return { hint: '沙子倒下去…', next: null }
    if (D.busy) return { hint: '光幕降下去…', next: null }
    if (group !== wantGroup) return { hint: `在“哪一组”里选“${GROUPS[wantGroup]}”`, next: 'group' }
    if (task.id === 'cone') return n >= N_POUR - 1e-9 ? { hint: '圆柱筒正好满了：记录', next: 'record' } : n === 0 ? { hint: '用圆锥杯往圆柱筒里倒一次沙', next: 'pour' } : { hint: `再倒一次（已经倒了 ${n} 次）`, next: 'pour' }
    if (task.id === 'slice') return !cuts.includes(CUT_D[0]) ? { hint: '切一刀：光幕停在口沿下 1 dm，比一比两个截面', next: 'cut' } : { hint: '再切一刀：光幕降到口沿下 2 dm', next: 'cut' }
    if (task.id === 'hemi') return poured.hemi ? { hint: '正好满：记录', next: 'record' } : { hint: '把半球碗里的沙倒进挖去圆锥的圆柱筒', next: 'pour' }
    return poured.frus ? { hint: '记录：和“大圆锥减小圆锥”比一比', next: 'record' } : { hint: '用铲子把圆台杯装满沙', next: 'pour' }
  })()

  // 画面上的沙面：倒的那一次按进度慢慢升
  const flow = Math.min(1, Math.max(0, (P.v - 0.3) / 0.45))
  const s: SandState = {
    tube: (n + (src === 'cup' ? flow : 0)) / N_POUR * VESSELS.tube.h,
    ring: poured.hemi ? VESSELS.ring.h : src === 'bowl' ? flow * VESSELS.ring.h : 0,
    bowl: poured.hemi ? 0 : src === 'bowl' ? 1 - flow : 1,
    frus: poured.frus ? VESSELS.frus.h : src === 'scoop' ? flow * VESSELS.frus.h : 0,
    pour: P.v, src, cut: group === 'hemi' && D.v >= 0 ? D.v : null, showWhy: group === 'hemi' && cuts.length > 0, showSmall: group === 'frus' && poured.frus,
  }
  const d = s.cut
  return (
    <LabShell title="立体几何" lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="沙和光幕"
      stage={<Scene2 group={group} s={s} />}
      lesson={<LessonBlock no="2" title="装多少沙" concept="处处截面相等，体积就相等" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>柱体 <F>V = Sh</F>，锥体 <F>V = ⅓Sh</F>：等底等高的圆锥，体积是圆柱的三分之一。</p>
          <p className="mt-2">台体 <F>V = ⅓h(S′ + √(S′S) + S)</F>，也就是大锥体减去截掉的小锥体。</p>
          <p className="mt-2"><b className="text-white">祖暅原理</b>：夹在两个平行平面之间的两个几何体，被平行于这两个平面的任意平面所截，如果截得的两个截面的面积总相等，那么这两个几何体的体积相等。</p>
          <p className="mt-2">半球在离大圆 <F>d</F> 处截面是 π(<F>R² − d²</F>)；圆柱挖去圆锥在同一处是 π<F>R²</F> − π<F>d²</F>。处处相等，所以 <F>V半球 = πR³ − ⅓πR³ = ⅔πR³</F>，<F>V球 = ⁴⁄₃πR³</F>。</p>
        </>} />}
      finale={T.finale && (
        <Glass className="px-5 py-4">
          <p className="text-[13px] tracking-[0.18em] text-[#7fe3d4]">三组容器都比过了</p>
          <p className="mt-1.5 text-[19px] leading-snug font-bold">圆锥的体积是等底等高圆柱的三分之一。半球和“圆柱挖去圆锥”在每个高度上截面都相等，所以体积相等：球的体积是 ⁴⁄₃πR³。</p>
        </Glass>
      )}
      panel={
        <Glass className="px-4 py-4">
          {group === 'cone' && <>
            <Big cap="V锥 = ⅓πr²h" value={n > 0 ? fx(V.cup) : '—'} unit="dm³" color="#ffb877" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <ParamTile symbol="r, h" value="3, 4" unit="dm · 两只一样" />
              <ParamTile symbol="次数" value={String(n)} unit={`次 · 倒满要 ${fx(N_POUR, 0)} 次`} />
            </div>
            <Step k="圆柱筒 πr²h">{piText(piOf(V.tube))} dm³</Step>
            <Step k="圆锥杯 ⅓πr²h" on={n > 0}>{piText(piOf(V.cup))} dm³</Step>
            <Step k="113.10 ÷ 37.70" on={n >= N_POUR - 1e-9}>{fx(N_POUR, 0)}</Step>
          </>}
          {group === 'hemi' && <>
            <Big cap={d === null ? '光幕' : '光幕在口沿下'} value={d === null ? '—' : fx(d)} unit="dm" color={'#7fe3ee'} />
            <Step k="半球的截面 π(3² − d²)" on={d !== null}>{d === null ? '—' : `${fx(sliceHemisphere(3, d))} dm²`}</Step>
            <Step k="环形截面 π·3² − π·d²" on={d !== null}>{d === null ? '—' : `${fx(sliceRing(3, d))} dm²`}</Step>
            <Step k="半球碗 ⅔πR³" on={poured.hemi}>{piText(piOf(V.bowl))} dm³</Step>
            <Step k="圆柱 − 圆锥" on={poured.hemi}>{fx(V.ring)} − {fx(V.coneIn)} = {fx(V.ring - V.coneIn)} dm³</Step>
            <Step k="整只球 ⁴⁄₃πR³" on={poured.hemi}>{piText(piOf(2 * V.bowl))} dm³</Step>
            <p className="mt-2 text-[13px] text-white/55">键盘 ↑↓ 可以把光幕上下挪 0.5 dm。</p>
          </>}
          {group === 'frus' && <>
            <Big cap="V台 = ⅓πh(r′² + r′r + r²)" value={poured.frus ? fx(V.frus) : '—'} unit="dm³" color="#ffb877" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <ParamTile symbol="r′, r" value="1.5, 3" unit="dm · 上下底半径" />
              <ParamTile symbol="h" value="2" unit="dm · 高" />
            </div>
            <Step k="大圆锥 r 3，高 4" on={poured.frus}>{piText(piOf(V.cup))} dm³</Step>
            <Step k="小圆锥 r 1.5，高 2" on={poured.frus}>{piText(piOf(V.small))} dm³</Step>
            <Step k="相减" on={poured.frus}>{fx(V.cup)} − {fx(V.small)} = {fx(V.cup - V.small)} dm³</Step>
          </>}
          <Table title="记录" head={['容器', '体积（dm³）', '对照']} rows={rec.map(g => g === 'cone' ? ['圆锥杯', fx(V.cup), `圆柱 ${fx(V.tube)}`] : g === 'hemi' ? ['半球碗', fx(V.bowl), `圆柱 − 圆锥 ${fx(V.ring - V.coneIn)}`] : ['圆台杯', fx(V.frus), `大锥 − 小锥 ${fx(V.cup - V.small)}`])} />
        </Glass>
      }
      actions={<>
        <LabButton primary={next === 'pour'} pulse={next === 'pour'} onClick={pour} disabled={busy || (group === 'cone' ? n >= N_POUR - 1e-9 : poured[group])}>倒一次沙</LabButton>
        <LabButton primary={next === 'cut'} pulse={next === 'cut'} onClick={cut} disabled={busy || group !== 'hemi'}>切一刀</LabButton>
        <LabButton primary={next === 'record'} pulse={next === 'record'} onClick={record} disabled={busy || !canRecord || rec.includes(group)}>记录</LabButton>
      </>}
      extras={
        <Control label="哪一组">
          <Segmented label="哪一组" pulse={next === 'group'} want={wantGroup} value={group} disabled={busy} onChange={v => choose(v as GroupKey)} options={KEYS.map(k => ({ value: k, label: GROUPS[k] }))} />
        </Control>
      }
    />
  )
}
