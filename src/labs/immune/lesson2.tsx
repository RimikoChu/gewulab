// 免疫调节 · 第 2 课 三道防线：同一批病原体，皮肤完好时全挡在外面；划破了就闯进去一些，巨噬细胞和溶菌酶清掉大半，漏网的进淋巴管。
import { useEffect, useMemo, useState } from 'react'
import type * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { COLOR, Cell, GEO, Swarm, drift } from './cells'
import { mix, rng, smooth, useStory, type Story, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { NARRATION } from './narration'
import { GERMS, defense, type Germ, type Skin } from './physics'
import { Big, Finale, H, Legend, Row } from './ui'
import { VOICE } from './voice'
import { Room, SKIN, SKIN_X } from './world'

const TASKS: Task[] = [
  { id: 'intact', text: '皮肤完好时撒一批病原体，数进去几个', note: `${defense('intact').landed} 个全被挡在外面：皮肤是第一道防线` },
  { id: 'broken', text: '划破皮肤，再撒一批', note: `闯进 ${defense('broken').entered} 个，吞噬细胞和杀菌物质清掉 ${defense('broken').eaten} 个：第二道防线` },
  { id: 'virus', text: '换成病毒再撒一批，和细菌比一比', note: '数字一样：前两道防线不针对某一类特定的病原体' },
]
const T_END = 9.5
const D = defense('broken'), N = D.landed
const M1: V3 = [SKIN_X - 3.4, -2.2, -2.6], M2: V3 = [SKIN_X + 4.6, -1.6, -3.0], MOUTH: V3 = [SKIN_X + 3.2, -4.6, -2.2]
/** 每个病原体落在皮肤上的哪一点；前 20 个正好落在伤口那一条里 */
function spots() {
  const rnd = rng(8), out: V3[] = []
  for (let i = 0; i < N; i++) {
    const inWound = i < D.entered, x = inWound ? (rnd() - 0.5) * 3.4 : (rnd() < 0.5 ? -1 : 1) * (3.2 + rnd() * 9.6)
    out.push([SKIN_X + x, SKIN.top + 0.22, -0.5 - rnd() * 8.4])
  }
  return out
}
/** 第 i 个病原体此刻在哪、多大。闯进去的 20 个：前 16 个被清掉（14 个被吞，2 个被溶菌酶杀死），后 4 个进了毛细淋巴管 */
function germAt(i: number, t: number, land: V3, broken: boolean): { p: V3; s: number } {
  const t0 = 0.2 + (i * 37 % N) * 0.014, fall = smooth(t0, t0 + 1.7, t), top: V3 = [land[0] + 0.8, land[1] + 1.9 + (i % 7) * 0.36, land[2]]
  if (!broken || i >= D.entered) return { p: mix(top, land, fall), s: 1 }
  const deep: V3 = [land[0] * 0.5 + SKIN_X * 0.5 + ((i % 5) - 2) * 0.55, -0.4 - (i % 4) * 0.8, -1.6 - (i % 3) * 0.7], inT = smooth(t0 + 1.5, t0 + 3.3, t), p = mix(mix(top, land, fall), deep, inT)
  if (i < 14) { const m = i % 2 ? M2 : M1, k = smooth(4.2 + i * 0.1, 5.6 + i * 0.1, t); return { p: mix(p, m, k), s: 1 - smooth(5.2 + i * 0.1, 5.9 + i * 0.1, t) } }
  if (i < D.eaten) return { p, s: 1 - smooth(5.6, 6.6, t) }
  const k = smooth(5.6, 7.2, t), out = smooth(7.2, 9, t)
  return { p: mix(mix(p, MOUTH, k), [SKIN_X + 12, -4.3, -3.6], out), s: 1 - smooth(8.4, 9.2, t) }
}

function Scene2({ story, skin, germ }: { story: Story; skin: Skin; germ: Germ }) {
  const land = useMemo(spots, []), T = () => story.ref.current, broken = skin === 'broken'
  const place = (kind: Germ) => (i: number, o: THREE.Object3D, c: number) => {
    const g = germAt(i, T(), land[i], broken), d = drift(i, c, 0.05)
    o.position.set(g.p[0] + d[0], g.p[1] + d[1] * 0.4, g.p[2] + d[2]); o.rotation.set(i, i * 1.3 + c * 0.2, i * 0.7); o.scale.setScalar(germ === kind ? g.s * (kind === 'virus' ? 0.62 : 0.5) : 0)
  }
  const lunge = (home: V3, k: number) => () => ({ p: mix(home, [SKIN_X + 0.4, -0.9, -2.2], 0.22 * smooth(3.6, 4.8, T()) * (1 - smooth(6.2, 7.4, T())) * (broken ? 1 : 0)), glow: broken ? 0.3 * smooth(4.4, 5.4, T()) * (1 - smooth(6.4, 7.4, T())) : 0, squash: k })
  return <group>
    <Cell kind="macro" seed={1} f={lunge(M1, 0)} />
    <Cell kind="macro" seed={5} f={lunge(M2, 0.1)} />
    <Swarm geo={GEO.germ()} n={N} color={COLOR.germ} f={place('bacteria')} />
    <Swarm geo={GEO.virus()} n={N} color={COLOR.virus} f={place('virus')} />
    {/* 溶菌酶：组织液里的杀菌物质，平时飘着，有病原体闯进来就贴上去 */}
    <Swarm geo={GEO.lysozyme()} n={8} color={COLOR.lysozyme} f={(i, o, c) => {
      const home: V3 = [SKIN_X - 6 + i * 1.6, -3.6 + (i % 3) * 0.9, -1.4 - (i % 2) * 1.6], d = drift(i, c, 0.3)
      const tgt = germAt(14 + (i % 2), T(), land[14 + (i % 2)], broken).p, k = broken && i < 4 ? smooth(4.2, 5.4, T()) * (1 - smooth(6.6, 7.6, T())) : 0, p = mix(home, [tgt[0] + (i - 1.5) * 0.25, tgt[1] + 0.3, tgt[2] + 0.3], k)
      o.position.set(p[0] + d[0] * (1 - k), p[1] + d[1] * (1 - k), p[2]); o.rotation.set(i, c * 0.3 + i, 0); o.scale.setScalar(1.5)
    }} />
  </group>
}

export default function Lesson2() {
  const [skin, setSkin] = useState<Skin>('intact')
  const [germ, setGerm] = useState<Germ>('bacteria')
  const [ran, setRan] = useState<string | null>(null)       // 这一批是在什么条件下撒的
  const [got, setGot] = useState<string[]>([])
  const story = useStory()
  const T = useTasks('gewu:immune:2', TASKS)
  const key = `${skin}:${germ}`, t = story.now, done = ran !== null && !story.busy && t >= T_END
  useEffect(() => { if (done && ran && !got.includes(ran)) setGot([...got, ran]) }, [done])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { T.check(id => id === 'intact' ? got.some(k => k.startsWith('intact')) : id === 'broken' ? got.includes('broken:bacteria') : got.includes('broken:virus')) }, [got])   // eslint-disable-line react-hooks/exhaustive-deps
  const sprinkle = () => { if (story.busy) return; story.jump(0); setRan(key); story.play(T_END) }
  const clear = () => { story.jump(0); setRan(null) }
  const resetAll = () => { setSkin('intact'); setGerm('bacteria'); setGot([]); clear(); T.reset() }
  const task = T.current, r = defense(skin, germ), broken = skin === 'broken'
  const { hint, next, want }: { hint: string; next: 'go' | 'cut' | 'germ' | null; want?: Germ } = (() => {
    if (story.busy) return { hint: t < 2.4 ? `${GERMS[germ]}落到皮肤上了…` : !broken ? '角质层的细胞码得严严实实，一个也钻不进去…' : t < 4.2 ? '有的从伤口闯了进去…' : t < 7 ? '巨噬细胞把它们吞掉，溶菌酶也在杀菌…' : '漏网的几个进了毛细淋巴管…', next: null }
    if (!task) return { hint: '前两道防线不分对象，生来就有；漏网的交给第三道防线。', next: null }
    if (task.id === 'intact') return broken ? { hint: '先让伤口长好', next: 'cut' } : { hint: '皮肤是完好的。按“撒一批病原体”，看能进去几个', next: 'go' }
    if (!broken) return { hint: `${r.landed} 个都被挡在外面。按“划破皮肤”`, next: 'cut' }
    if (task.id === 'broken') return germ !== 'bacteria' ? { hint: '先把病原体换回细菌', next: 'germ', want: 'bacteria' } : { hint: '皮肤破了一道口子。再按“撒一批病原体”', next: 'go' }
    if (germ !== 'virus') return { hint: `闯进 ${D.entered} 个，清掉 ${D.eaten} 个，还剩 ${D.left} 个。把病原体换成病毒`, next: 'germ', want: 'virus' }
    return { hint: '这回是病毒。按“撒一批病原体”，和细菌比一比', next: 'go' }
  })()
  const show = (a: number) => ran !== null && t > a
  const labels: Label[] = [
    { id: 'l1', at: [SKIN_X - 12.5, SKIN.top + 1.2, -4], ax: 0, className: 'scene-tag -translate-y-full', children: <><small>第一道防线</small>皮肤</> },
    { id: 'l2', at: [M1[0] - 3.2, M1[1] - 1.2, M1[2]], ax: 1, className: 'scene-tag -translate-y-1/2', children: <><small>第二道防线</small>吞噬细胞、杀菌物质</> },
    { id: 'l3', at: [SKIN_X + 12.6, -5.6, -3.6], ax: 1, className: 'scene-tag', children: <><small>去淋巴结</small>第三道防线</> },
    { id: 'mac', at: [M2[0] + 2.6, M2[1] + 1.6, M2[2]], ax: 0, name: true, className: 'scene-name', children: '巨噬细胞' },
    { id: 'ly', at: [SKIN_X - 9, -4.6, -2], ax: 0.5, name: true, className: 'scene-name', children: '溶菌酶' },
    { id: 'lym', at: [SKIN_X + 6.5, -3.6, -2.4], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '毛细淋巴管' },
    { id: 'cap', at: [SKIN_X - 5, -0.2, -6.4], ax: 0.5, name: true, className: 'scene-name -translate-y-full', children: '毛细血管' },
    { id: 'kc', at: [SKIN_X + 13.4, SKIN.top - 0.5, 0], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '角质层' },
    { id: 'ep', at: [SKIN_X + 13.4, SKIN.top - 3.6, 0], ax: 0, name: true, className: 'scene-name -translate-y-1/2', children: '表皮' },
    { id: 'in', at: [SKIN_X, 0.6, 0.2], ax: 0.5, className: 'scene-tag key transition-opacity', style: { opacity: show(3.8) && broken ? 1 : 0 }, children: <><small>闯进体内</small>{r.entered} 个</> },
    { id: 'blk', at: [SKIN_X - 5, SKIN.top + 2.4, -2], ax: 0.5, className: 'scene-tag key -translate-y-full transition-opacity', style: { opacity: show(2.6) ? 1 : 0 }, children: <><small>挡在外面</small>{r.blocked} 个</> },
  ]
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="2" narration={voiced(NARRATION['2'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="皮肤和病原体"
      stage={<Room at="two" labels={labels} wound={broken}><Scene2 story={story} skin={skin} germ={germ} /></Room>}
      lesson={<LessonBlock no="2" title="三道防线" concept="前两道防线不分对象，生来就有" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p><b className="text-white">皮肤、黏膜</b>是保卫人体的第一道防线；体液中的<b className="text-white">杀菌物质</b>（如溶菌酶）和<b className="text-white">吞噬细胞</b>（如巨噬细胞和树突状细胞）是第二道防线。</p>
          <p className="mt-2">这两道防线人人生来就有，不针对某一类特定的病原体，而是对多种病原体都有防御作用，叫做<b className="text-white">非特异性免疫</b>。</p>
          <p className="mt-2">第三道防线是机体在个体发育过程中与病原体接触后获得的，主要针对特定的抗原起作用，叫做<b className="text-white">特异性免疫</b>：体液免疫和细胞免疫。</p>
        </>} />}
      finale={T.finale && <Finale kicker="三批病原体都撒过了" title="前两道防线是非特异性免疫，第三道是特异性免疫" text={`皮肤完好，${D.landed} 个病原体全被挡在外面。划破以后闯进 ${D.entered} 个，巨噬细胞和溶菌酶清掉 ${D.eaten} 个，剩 ${D.left} 个随淋巴去了淋巴结。换成病毒，数字一样：前两道防线不挑对象。`} notes="病原体的个数和各道防线拦下的比例是示意的；病原体画得比实际大得多。" />}
      panel={
        <Glass className="px-4 py-4">
          <Big label="闯过前两道防线的" value={show(8.6) ? (ran?.startsWith('broken') ? D.left : 0) : '—'} unit="个" />
          <H>这一批{GERMS[germ]}的去向</H>
          <div className="flex flex-col gap-1.5">
            <Row wide name="落到皮肤上" text={show(2.2) ? `${r.landed} 个` : '—'} seen={show(2.2)} />
            <Row wide name="挡在外面" text={show(2.6) ? `${r.blocked} 个` : '—'} seen={show(2.6)} on={show(2.6) && t < 4} />
            <Row wide name="闯进体内" text={show(3.8) ? `${r.entered} 个` : '—'} seen={show(3.8)} on={show(3.8) && t < 5.5} />
            <Row wide name="被清掉" text={show(6.8) ? `${r.eaten} 个` : '—'} seen={show(6.8)} on={show(6.8) && t < 8.4} />
            <Row wide name="进了淋巴管" text={show(8.6) ? `${r.left} 个` : '—'} seen={show(8.6)} on={show(8.6)} />
          </div>
          <H>做过的几批</H>
          <div className="flex flex-col gap-1.5">
            {(['intact:bacteria', 'broken:bacteria', 'broken:virus'] as const).map(k => { const [s, g] = k.split(':') as [Skin, Germ], d = defense(s, g), ok = got.includes(k) || (k.startsWith('intact') && got.some(x => x.startsWith('intact'))); return <Row key={k} wide name={`${s === 'intact' ? '完好' : '破损'} · ${GERMS[g]}`} text={ok ? `进 ${d.entered}，清 ${d.eaten}，剩 ${d.left}` : '—'} seen={ok} /> })}
          </div>
          <Legend items={[[COLOR.germ, '细菌'], [COLOR.virus, '病毒'], [COLOR.macro, '巨噬细胞'], [COLOR.lysozyme, '溶菌酶']]} />
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'go'} onClick={sprinkle} disabled={story.busy}>撒一批病原体</LabButton>
        <LabButton pulse={next === 'cut'} onClick={() => { setSkin(broken ? 'intact' : 'broken'); clear() }} disabled={story.busy}>{broken ? '让伤口长好' : '划破皮肤'}</LabButton>
      </>}
      extras={
        <Control label="病原体">
          <Segmented label="病原体" pulse={next === 'germ'} want={want ?? null} value={germ} disabled={story.busy} onChange={g => { setGerm(g as Germ); clear() }} options={(Object.keys(GERMS) as Germ[]).map(g => ({ value: g, label: GERMS[g] }))} />
        </Control>
      }
    />
  )
}
