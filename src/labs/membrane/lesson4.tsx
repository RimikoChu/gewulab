// 物质进出细胞 · 第 4 课 膜是什么搭成的：把红细胞的脂质铺成单分子层量面积；人鼠细胞融合，37 ℃ 和低温各等 40 min；在放大的膜上认磷脂双分子层、三种位置的蛋白质和糖被。
import { useEffect, useRef, useState } from 'react'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { useRun, useTick, type V3 } from './kit'
import { LESSONS, TITLE, goLesson } from './lessons'
import { LIP, PROT, live, resetLive } from './mem'
import { NARRATION } from './narration'
import { FUSE_MIN, LIPID_RATIO, mixed, type Temp } from './physics'
import { FuseDots, REF_LEN, TroughRig } from './scene4'
import { TROUGH } from './gear'
import { Finale, H, Row } from './ui'
import { VOICE } from './voice'
import { BZ, FUSE, M, MEM, Place, ST, TOP, type SpotKey } from './world'

const TASKS: Task[] = [
  { id: 'spread', text: '把红细胞的脂质铺成单分子层，量出它是红细胞表面积的几倍', note: '正好 2 倍：细胞膜里的脂质排成连续的两层' },
  { id: 'warm', text: '让人、鼠细胞在 37 ℃ 下融合，等到 40 min，读混匀程度', note: '40 min 后两种荧光均匀分布：膜上的蛋白质能运动' },
  { id: 'cold', text: '换成低温再融合一次，同样等 40 min，比一比', note: '低温下混得很慢：温度影响膜的流动性' },
  { id: 'parts', text: '在放大的膜上依次认出磷脂双分子层、三种位置的蛋白质、糖被', note: '蛋白质有的镶在表面，有的部分嵌入，有的贯穿整个磷脂双分子层' },
]
const PARTS: { key: string; name: string; note: string }[] = [
  { key: 'lipid', name: '磷脂双分子层', note: '膜的基本支架：亲水的头朝外，疏水的尾朝里' },
  { key: 'peri', name: '镶在表面的蛋白质', note: '镶在磷脂双分子层的表面' },
  { key: 'part', name: '部分嵌入的蛋白质', note: '一部分嵌在磷脂双分子层里' },
  { key: 'trans', name: '贯穿的蛋白质', note: '贯穿整个磷脂双分子层' },
  { key: 'glyco', name: '糖被', note: '细胞膜外表面的糖类分子，和蛋白质或脂质结合' },
]
const O: V3 = [ST.l4, TOP, BZ]
const TEMP: Record<Temp, string> = { warm: '37 ℃', cold: '低温' }

export default function Lesson4() {
  const [view, setView] = useState<SpotKey>('trough')
  const [temp, setTemp] = useState<Temp>('warm')
  const [fused, setFused] = useState<Temp | null>(null)
  const [part, setPart] = useState(0)          // 认到第几种（0 还没开始）
  const T = useTasks('gewu:membrane:4', TASKS)
  const spread = useRun(4200, () => T.check(id => id === 'spread'))
  const fuse = useRun(7000, () => T.check(id => id === fused))
  useTick(spread.busy || fuse.busy, 80)
  const mix = useRef(0)
  const t = fuse.p.current * FUSE_MIN, cur = fused ?? temp
  mix.current = fused ? mixed(t, fused) : 0
  useEffect(() => () => resetLive(), [])
  useEffect(() => { live.glow = part > 0 && part <= PARTS.length ? PARTS[part - 1].key : '' }, [part])
  useEffect(() => { if (part >= PARTS.length) T.check(id => id === 'parts') }, [part])   // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => { spread.stop(); fuse.stop(); setView('trough'); setTemp('warm'); setFused(null); setPart(0); live.glow = ''; T.reset() }
  const startFuse = () => { setFused(temp); setView('fuse'); setTimeout(() => fuse.start(), 30) }

  const task = T.current, busy = spread.busy || fuse.busy
  const { hint, next }: { hint: string; next: 'spread' | 'fuse' | 'temp' | 'parts' | null } = (() => {
    if (!task) return { hint: '磷脂双分子层是膜的基本支架，膜是流动的。', next: null }
    if (spread.busy) return { hint: '脂质在水面上铺开，挡杆慢慢往外推…', next: null }
    if (fuse.busy) return { hint: `融合后 ${Math.round(t)} min…`, next: null }
    if (task.id === 'spread') return { hint: '水槽里是清水。把红细胞的脂质滴上去，铺成单分子层', next: 'spread' }
    if (task.id === 'warm') return temp !== 'warm' ? { hint: '先把温度选成 37 ℃', next: 'temp' } : { hint: '一个细胞的膜带红色荧光（人），一个带绿色荧光（鼠）。让它们在 37 ℃ 下融合', next: 'fuse' }
    if (task.id === 'cold') return temp !== 'cold' ? { hint: '换成低温，再做一次', next: 'temp' } : { hint: '低温下让它们融合，同样等 40 min', next: 'fuse' }
    return part === 0 ? { hint: '钻进一片放大的细胞膜。认一认它是由什么搭成的', next: 'parts' } : { hint: `这是${PARTS[part - 1].name}。认下一种`, next: 'parts' }
  })()

  const film = spread.busy ? spread.p.current : T.done.spread ? 1 : 0
  const ratioNow = film * LIPID_RATIO
  const P = (x: number, y: number, z = 0): V3 => [MEM[0] + x, MEM[1] + y, MEM[2] + z]
  const PART_AT: Record<string, V3> = { lipid: P(-14.3, LIP.y + 0.3, -2.4), peri: P(PROT.peri.x, 2.2), part: P(PROT.part.x, 1.7), trans: P(PROT.trans.x + 0.4, 2.6), glyco: P(PROT.trans.x - 1.6, 2.9, -1) }
  const tx = (k: number) => (O[0] + (-TROUGH.w / 2 + 0.012 + (TROUGH.w - 0.024) * REF_LEN * k) * M)
  const labels: Label[] = view === 'trough' ? [
    { id: 'r1', at: [tx(0.5), O[1] + 0.05 * M, O[2] + TROUGH.d / 2 * M], ax: 0.5, className: 'scene-tag translate-y-2', children: <><small>一格</small>红细胞的表面积</> },
    ...(film > 0 ? [{ id: 'f', at: [tx(film), O[1] + 0.06 * M, O[2] - TROUGH.d / 2 * M] as V3, ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>单分子层</small>{ratioNow.toFixed(1)} 倍</> }] : []),
    { id: 'tr', at: [O[0] + TROUGH.w / 2 * M, O[1] + 0.05 * M, O[2]], ax: 0, name: true, className: 'scene-name translate-x-3', children: '铺展水槽' },
  ] : view === 'fuse' ? [
    { id: 't', at: [FUSE[0], FUSE[1] - 4.4, FUSE[2]], ax: 0.5, className: 'scene-tag key', children: fused ? <><small>{TEMP[fused]} · 融合后</small>{Math.round(t)} min<small className="ml-3">混匀</small>{fused === 'cold' ? '混得很慢' : `${Math.round(mixed(t) * 100)}%`}</> : '融合前' },
    { id: 'h', at: [FUSE[0] - 3.9, FUSE[1] + 2.4, FUSE[2]], ax: 1, className: 'scene-name -translate-x-2', children: '人细胞的一半（红色荧光）' },
    { id: 'm', at: [FUSE[0] + 3.9, FUSE[1] + 2.4, FUSE[2]], ax: 0, className: 'scene-name translate-x-2', children: '鼠细胞的一半（绿色荧光）' },
  ] : PARTS.map((p, i) => ({ id: p.key, at: PART_AT[p.key], ax: 0.5, className: `${part === i + 1 ? 'scene-tag key' : 'scene-tag'} -translate-y-full transition-opacity`, style: { opacity: part > i ? 1 : 0 }, children: p.name }))
  return (
    <LabShell title={TITLE} lessons={LESSONS} current="4" narration={voiced(NARRATION['4'], VOICE)} onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel="两个经典实验"
      stage={<Place at={view === 'trough' ? 'trough' : view === 'fuse' ? 'fuse' : 'memL'} labels={labels}>
        <group position={O}><TroughRig film={film} ratio={LIPID_RATIO} /></group>
        <group position={FUSE}><FuseDots mix={mix} /></group>
      </Place>}
      lesson={<LessonBlock no="4" title="膜是什么搭成的" concept="磷脂双分子层是膜的基本支架，膜是流动的" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>把红细胞膜里的脂质提取出来，在空气和水的界面上铺成单分子层，面积恰为红细胞表面积的 2 倍：细胞膜中的脂质分子排列为<b className="text-white">连续的两层</b>。</p>
          <p className="mt-2"><b className="text-white">流动镶嵌模型</b>：磷脂双分子层是膜的基本支架；蛋白质分子有的镶在表面，有的部分或全部嵌入，有的贯穿整个磷脂双分子层；细胞膜外表面有<b className="text-white">糖被</b>。</p>
          <p className="mt-2">用荧光标记的人、鼠细胞融合后，两种颜色的荧光最后均匀分布：构成膜的磷脂分子可以侧向自由移动，大多数蛋白质也能运动，所以膜具有<b className="text-white">流动性</b>。</p>
        </>} />}
      finale={T.finale && <Finale kicker="两个实验做完，膜也认过了" title="磷脂双分子层是膜的基本支架，蛋白质镶、嵌、贯穿在里面" text="磷脂和大多数蛋白质都能运动，所以膜具有流动性：37 ℃ 下 40 min 两种荧光均匀分布，低温下混得很慢。" notes="混匀程度来自简化的模型，37 ℃ 的 40 min 取自教材；放大的膜上分子的大小和数量是示意。" />}
      panel={
        <Glass className="px-4 py-4">
          <H>脂质铺展</H>
          <div className="grid grid-cols-2 gap-2">
            <ParamTile symbol="单分子层面积" value={T.done.spread || film > 0 ? `${ratioNow.toFixed(1)} 倍` : '—'} unit="是红细胞表面积的" />
            <ParamTile symbol="说明" value={T.done.spread ? '两层' : '—'} unit="膜里的脂质排成" />
          </div>
          <H>人鼠细胞融合</H>
          <div className="grid grid-cols-2 gap-2">
            <ParamTile symbol="融合后" value={fused ? `${Math.round(t)} min` : '—'} unit={TEMP[cur]} />
            <ParamTile symbol="混匀程度" value={!fused ? '—' : fused === 'cold' ? '很慢' : `${Math.round(mixed(t) * 100)}%`} unit={fused === 'cold' ? '低温' : '模型值'} />
          </div>
          <H>膜的成分</H>
          <div className="flex flex-col gap-1.5">{PARTS.map((p, i) => <Row key={p.key} name={p.name.replace('的蛋白质', '')} text={part > i ? p.note : '—'} on={part === i + 1} seen={part > i} />)}</div>
        </Glass>
      }
      actions={<>
        <LabButton primary pulse={next === 'spread'} disabled={busy || T.done.spread} onClick={() => { setView('trough'); spread.start() }}>铺成单分子层</LabButton>
        <LabButton pulse={next === 'fuse'} disabled={busy} onClick={startFuse}>开始融合</LabButton>
        <LabButton pulse={next === 'parts'} disabled={busy} onClick={() => { setView('memL'); setPart(p => p >= PARTS.length ? 1 : p + 1) }}>认一认膜</LabButton>
      </>}
      extras={
        <Control label="温度">
          <Segmented label="温度" pulse={next === 'temp'} want={next === 'temp' ? (task?.id === 'cold' ? 'cold' : 'warm') : null} value={temp} disabled={busy} onChange={v => { setTemp(v as Temp); setFused(null); fuse.stop(); setView('fuse') }} options={[{ value: 'warm', label: '37 ℃' }, { value: 'cold', label: '低温' }]} />
        </Control>
      }
    />
  )
}
