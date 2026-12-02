// 统计和概率分布 · 第 2 课的三维场景：测量工位。零件逐件落进料槽，槽前升起直方图的矩形，紫色竖线标出中位数。
import type { Label } from '@/lab-kit'
import At from './at'
import { BIN_H, BIN_Y, BIN_Z, BX0, GaugeSet, RECT_K, binX, type GaugeState } from './gauge'
import { HIST_START, WIDTHS, fmt, histogram } from './physics'

export default function Scene2({ s, counts, wide, left }: { s: GaugeState; counts: boolean; wide: boolean; left: number | null }) {
  const W = WIDTHS[s.width], h = s.hist, labels: Label[] = []
  const many = W.n > 7   // 0.010 mm 的槽太窄，不逐槽标数
  if (counts && !many) {
    const c = s.ds.length ? countOf(s) : []
    c.forEach((n, g) => {
      const top = h && s.rect > 0.99 ? BIN_Y + h.dens[g] * RECT_K : BIN_Y + 0.025 * Math.ceil(n / Math.round(W.w * 2.5 / 0.025))
      labels.push({ id: `c${g}`, at: [binX(HIST_START + (g + 0.5) * W.w), top + 0.012, BIN_Z + 0.06], ax: 0.5, className: 'scene-tag -translate-y-full !px-1 !text-[14px]', children: h && s.rect > 0.99 ? fmt(h.freq[g], 2) : String(n) })
    })
  }
  if (h && s.pick !== null && s.rect > 0.99) {
    const g = s.pick
    labels.push({ id: 'pick', at: [binX(HIST_START + (g + 0.5) * W.w), BIN_Y + h.dens[g] * RECT_K / 2, BIN_Z + 0.07], ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: <>宽 {W.w.toFixed(3)} × 高 {fmt(h.dens[g], 1)} = 面积 {fmt(h.freq[g], 2)}</> })
  }
  if (s.med !== null) labels.push({ id: 'med', at: [binX(s.med), BIN_Y + BIN_H + 0.045, BIN_Z + 0.064], ax: 0.5, className: 'scene-tag -translate-y-full !text-[15px]', style: { color: '#7a35c8' }, children: <><small>{left !== null ? `左边面积 ${fmt(left, 3)}` : '中位数'}</small>{fmt(s.med, 4)}</> })
  if (s.p75 !== null) labels.push({ id: 'p75', at: [binX(s.p75) + 0.008, BIN_Y + BIN_H - 0.14, BIN_Z + 0.064], className: 'scene-tag -translate-y-1/2 !text-[14px]', style: { color: '#7a35c8' }, children: <><small>第 75 百分位数</small>{fmt(s.p75, 4)}</> })
  labels.push(
    { id: 'nG', at: [BX0 - 0.3, BIN_Y + 0.66, BIN_Z], ax: 0.5, name: true, className: 'scene-name', children: '激光测径仪' },
    { id: 'nC', at: [BX0 + 0.05, BIN_Y + 0.6, BIN_Z], ax: 0.5, name: true, className: 'scene-name', children: '振动料道' },
  )
  return <At at={wide ? 'gaugeWide' : 'gauge'} labels={labels} live="2"><GaugeSet s={s} /></At>
}

/** 已经落下来的零件，各槽几件 */
function countOf(s: GaugeState) {
  const W = WIDTHS[s.width], done = Math.max(0, Math.floor((s.tau - s.dur) / s.gap) + 1)
  return histogram(s.ds.slice(0, done), HIST_START, W.w, W.n).count
}
