// 统计和概率分布 · 第 5 课的三维场景：全检线。2000 件落进 14 只高料槽堆成一口钟，罩板上亮出密度曲线和 3σ 的三个范围。
import type { Label } from '@/lab-kit'
import At from './at'
import { DENS_K, SB, SorterSet, sx, X0, type SorterState } from './sorter'
import { fmt, HIGH, LOTS, LOW, normPdf, type LotKey } from './physics'

export default function Scene5({ s, k, done, counts, between }: { s: SorterState; k: LotKey; done: boolean; counts: number[] | null; between: { n: number } | null }) {
  const L = LOTS[k], z = SB.z + 0.09, labels: Label[] = []
  labels.push(
    { id: 'lo', at: [sx(LOW), SB.base + SB.h + 0.08, z], ax: 0.5, className: 'scene-tag -translate-y-full !text-[14px]', style: { color: '#d0302a' }, children: '9.940' },
    { id: 'hi', at: [sx(HIGH), SB.base + SB.h + 0.08, z], ax: 0.5, className: 'scene-tag -translate-y-full !text-[14px]', style: { color: '#d0302a' }, children: '10.060' },
  )
  if (s.curve) labels.push({ id: 'mu', at: [sx(L.mu), SB.base + Math.min(SB.h - 0.02, normPdf(L.mu, L.mu, L.s) * DENS_K) + 0.06, z], ax: 0.5, className: 'scene-tag key -translate-y-full', children: <><small>μ</small>{fmt(L.mu, 3)}</> })
  if (counts && s.curve) counts.forEach((n, i) => labels.push({ id: `c${i}`, at: [sx(L.mu + (i + 1) * L.s), SB.base + 0.25 + i * 0.32, z], ax: 0, className: 'scene-tag -translate-y-1/2 !text-[14px]', children: <><small>±{i ? i + 1 : ''}σ</small>{n} 件</> }))
  if (between && s.ab) labels.push({ id: 'ab', at: [sx((s.ab[0] + s.ab[1]) / 2), SB.base + SB.h - 0.15, z], ax: 0.5, className: 'scene-tag -translate-y-1/2', children: <><small>两线之间</small>{between.n} 件</> })
  labels.push({ id: 'nB', at: [X0 - 1.15, 1.35, SB.z], ax: 0.5, name: true, className: 'scene-name', children: '振动盘' })
  labels.push({ id: 'nH', at: [X0 - 0.42, SB.base + SB.h + 0.45, SB.z], ax: 0.5, name: true, className: 'scene-name', children: '测径头' })
  return <At at="sorter" labels={labels} live="5"><SorterSet s={s} /></At>
}
