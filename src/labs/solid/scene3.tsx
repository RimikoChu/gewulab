// 立体几何 · 第 3 课的三维场景：切割台。八个顶点贴着字母；标点后青色平面穿过三点，交线一条接一条亮起；切开、搬开后断面是琥珀色的多边形，边上标长度。
import type { Label } from '@/lab-kit'
import At from './at'
import { CutterSet, m2l, split, type CutState } from './station3'
import { add, fx, len, mul, sub, VERTS, VNAME, type V3 } from './physics'
import { DESK, toW } from './spots'

export default function Scene3({ st, wide, name }: { st: CutState; wide: boolean; name?: string }) {
  const w = (p: V3) => toW(DESK.three, m2l(p))
  const c: V3 = st.sec.length ? mul(st.sec.reduce((a, b) => add(a, b), [0, 0, 0] as V3), 1 / st.sec.length) : [2, 2, 2]
  const labels: Label[] = Object.entries(VERTS).map(([k, p]) => {
    const o = add(p, mul(sub(p, [2, 2, 2]), 0.09))
    return { id: k, at: w(o), ax: 0.5, className: 'scene-name -translate-y-1/2 !text-[14px] font-semibold', style: { opacity: st.lift > 0.5 ? 0.5 : 1 }, children: VNAME[k] }
  })
  labels.push({ id: 'nm', at: toW(DESK.three, [5.6, 2.2, -4.0]), ax: 0.5, name: true, className: 'scene-name -translate-y-1/2', children: '调温箱' })
  const sp = st.pl && st.lift > 0.99 ? split(st.pl, st.sec) : null
  if (sp) {
    const mc = sp.at(c, 1)
    st.sec.forEach((p, i) => {
      const q = st.sec[(i + 1) % st.sec.length], a = sp.at(p, 1), b = sp.at(q, 1), m = mul(add(a, b), 0.5), out = sub(m, mc), o = add(m, mul(out, 0.45 / (len(out) || 1)))
      labels.push({ id: `e${i}`, at: w(o), ax: 0.5, className: 'scene-tag -translate-y-1/2 !text-[14px] !px-1.5', children: fx(len(sub(q, p))) })
    })
    labels.push({ id: 'nm2', at: w(add(mc, [0, 0, 0.1])), ax: 0.5, className: 'scene-tag key -translate-y-1/2', children: name })
  }
  return (
    <At at={wide ? 'cutWide' : 'cut'} labels={labels} want={{ live: '3' }}>
      <CutterSet s={st} />
    </At>
  )
}
