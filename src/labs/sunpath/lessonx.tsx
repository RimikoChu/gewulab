// 昼夜长短和正午太阳高度 · 拓展：三个小实验共用一页。
// 窗顶上的遮阳板（后楼一层剖开的客厅）；把小区搬到悉尼（地球仪上的小旗）；午夜的太阳（立杆上空的天球，换成漠河和北纬 69°）。
import { useState } from 'react'
import * as THREE from 'three'
import { Control, Glass, LabButton, LabShell, LessonBlock, ParamTile, Segmented, type Task } from '@/components/lab/lab-shell'
import { LabStage, useTasks, type Label } from '@/lab-kit'
import { voiced } from '@/lab-kit/narration'
import { globePoint, noonLon } from './globe'
import { useDays, useTween, wrapN } from './hooks'
import { LESSONS, goLesson } from './lessons'
import { SunLight } from './light'
import { Line } from './marks'
import { NARRATION } from './narration'
import { Big, Fin, H2, Rows, textTag, valTag } from './parts'
import { FRONT_H, TERM, altitudeAt, clock, dateText, dayLength, declination, dms, hm, midnightAltitude, noonAltitude, noonVector, overhangShade, spacingAt, sunVector } from './physics'
import { C, DOME, Horizon, SunArc, SunBall, sunAt } from './sky'
import { BLD, ROOM } from './town'
import { VOICE } from './voice'
import { GAP0, NEAR, SPOT, rearAt, type Want } from './world'

type Sub = 'win' | 'syd' | 'mid'
const SUB_NAME: Record<Sub, string> = { win: '遮阳板', syd: '搬到悉尼', mid: '午夜的太阳' }
const SUMMER = declination(TERM.summer), WINTER = declination(TERM.winter)
const SYD = { lat: -34, lon: 151.2 }
const TASKS: Task[] = [
  { id: 'win', text: '给南窗装一块伸出 0.6 m 的遮阳板，夏至、冬至正午各看一次屋里的阳光', note: `夏至板影遮住 ${overhangShade(ROOM.over, noonAltitude(31, SUMMER)).toFixed(2)} m，整扇窗都在影子里；冬至只遮窗顶 ${overhangShade(ROOM.over, noonAltitude(31, WINTER)).toFixed(2)} m` },
  { id: 'syd', text: '把小区搬到悉尼（34°S），看 12 月 22 日和 6 月 22 日的正午', note: `正午太阳都在正北：12 月 ${dms(noonAltitude(-34, WINTER))}，6 月 ${dms(noonAltitude(-34, SUMMER))}；楼间距按 6 月算，要 ${spacingAt(FRONT_H, noonAltitude(-34, SUMMER)).toFixed(1)} m` },
  { id: 'mid', text: '夏至这天，在漠河和北纬 69° 让太阳走到午夜', note: `漠河午夜太阳在地平线下 ${dms(-altitudeAt(53, SUMMER, 0))}；北纬 69° 太阳还在正北 ${dms(altitudeAt(69, SUMMER, 0))} 高处` },
]
const BTN: Record<Sub, [string, string]> = { win: ['夏至正午', '冬至正午'], syd: ['看 12 月 22 日', '看 6 月 22 日'], mid: ['漠河：走到午夜', '北纬 69°：走到午夜'] }

export default function LessonX() {
  const [sub, setSub] = useState<Sub>('win')
  const [win, setWin] = useState<('s' | 'w')[]>([])
  const [wday, setWday] = useState<'s' | 'w'>('s')
  const [syd, setSyd] = useState<('d' | 'j')[]>([])
  const [mid, setMid] = useState<(53 | 69)[]>([])
  const [mlat, setMlat] = useState<53 | 69>(53)
  const D = useDays(TERM.winter, 90)                       // 悉尼：日期
  const Hr = useTween(12, 3.2)                              // 午夜的太阳：现在几点（可以超过 24）
  const W = useTween(0, 1.6)                                // 遮阳板：换季时阳光的高度慢慢变（0 夏至，1 冬至）
  const T = useTasks('gewu:sunpath:x', TASKS)
  const busy = D.moving || Hr.moving || W.moving
  const doneOf = (w: typeof win, s: typeof syd, m: typeof mid) => T.check(id => (id === 'win' && w.length === 2) || (id === 'syd' && s.length === 2) || (id === 'mid' && m.length === 2))
  const act = (k: 0 | 1) => {
    if (busy) return
    if (sub === 'win') { const d: 's' | 'w' = k ? 'w' : 's'; setWday(d); W.to(k, () => { const w = win.includes(d) ? win : [...win, d]; setWin(w); doneOf(w, syd, mid) }) }
    else if (sub === 'syd') { const to = k ? TERM.summer : TERM.winter, d: 'd' | 'j' = k ? 'j' : 'd'; D.goTo(D.N + ((((to - D.N) % 365) + 365) % 365), () => { const s = syd.includes(d) ? syd : [...syd, d]; setSyd(s); doneOf(win, s, mid) }) }
    else { const l: 53 | 69 = k ? 69 : 53; setMlat(l); Hr.set(12); Hr.to(24, () => { const m = mid.includes(l) ? mid : [...mid, l]; setMid(m); doneOf(win, syd, m) }) }
  }
  const pickSub = (s: Sub) => { if (busy) return; setSub(s) }
  const resetAll = () => { setSub('win'); setWin([]); setWday('s'); setSyd([]); setMid([]); setMlat(53); D.set(TERM.winter); Hr.set(12); W.set(0); T.reset() }

  const task = T.current
  const { hint, next, want }: { hint: string; next: 'sub' | 'a' | 'b' | null; want?: Sub } = (() => {
    if (!task) return { hint: '都做完了。三个小实验可以换着再看。', next: null }
    if (busy) return { hint: sub === 'mid' ? '太阳从正午一直走到午夜…' : sub === 'syd' ? '日期一天天走…' : '换一个季节的正午，阳光的角度慢慢变…', next: null }
    if (sub !== task.id) return { hint: `换到下一个小实验：${SUB_NAME[task.id as Sub]}`, next: 'sub', want: task.id as Sub }
    if (task.id === 'win') return !win.includes('s') ? { hint: '这扇南窗上有一块伸出 0.6 m 的遮阳板。先看夏至正午', next: 'a' } : { hint: '夏至的阳光被板挡在窗外。再看冬至正午', next: 'b' }
    if (task.id === 'syd') return !syd.includes('d') ? { hint: '小旗插在悉尼。先看 12 月 22 日的正午', next: 'a' } : { hint: '12 月是悉尼的夏天。再看 6 月 22 日', next: 'b' }
    return !mid.includes(53) ? { hint: '夏至这天，先在漠河让太阳走到午夜', next: 'a' } : { hint: '漠河的午夜太阳落下去了。换到北纬 69° 再走一次', next: 'b' }
  })()

  // ---------- 三个小实验各自的场景 ----------
  let stage: React.ReactNode, labels: Label[] = [], panel: React.ReactNode
  if (sub === 'win') {
    const dec = SUMMER + (WINTER - SUMMER) * W.v, H = noonAltitude(31, dec), sh = overhangShade(ROOM.over, H)
    const r = rearAt(GAP0), wx = r[0] + BLD.len / 2 - ROOM.w / 2, zs = r[2] + BLD.dep / 2, top = ROOM.sill + ROOM.win
    const edge: [number, number, number] = [wx + 1.9, top, zs + ROOM.over], hitY = Math.max(0, top - sh)
    const sun = new THREE.Vector3(0, Math.sin(H * Math.PI / 180), Math.cos(H * Math.PI / 180))
    const tt = (top - hitY) / sun.y, hit: [number, number, number] = [edge[0], hitY, edge[2] - sun.z * tt]
    const settled = !W.moving && win.includes(wday)
    labels = [
      valTag('o', [edge[0], top + 0.35, edge[2] - 0.4], '遮阳板', '伸出 0.6 m', false, true, 0),
      valTag('s', [wx + 2.1, Math.max(ROOM.sill, top - Math.min(sh, ROOM.win)) + 0.1, zs + 0.3], '板影遮住', `${sh.toFixed(2)} m`, true, settled, 0),
      valTag('h', [wx + 1.9 + sun.x * 3, top + sun.y * 2.4, zs + ROOM.over + sun.z * 2.4], '正午太阳高度', dms(H), false, settled, 0.5),
      textTag('win', [wx, ROOM.sill - 0.25, zs + 0.2], '南窗 · 高 1.5 m'),
    ]
    stage = <LabStage<Want> labels={labels} target={SPOT.room(GAP0).target} span={SPOT.room(GAP0).span} view={SPOT.room(GAP0).view} sun={0} env={0.4} {...NEAR} world={{ gap: GAP0 }}>
      <SunLight dir={noonVector(31, dec)} at={[wx, 1.5, zs - 2]} size={9} far={160} />
      {settled && <Line from={[edge[0] + sun.x * 3, edge[1] + sun.y * 3, edge[2] + sun.z * 3]} to={hit} color="#ffd24a" r={0.012} />}
    </LabStage>
    panel = <>
      <Big label={`上海 · ${wday === 's' ? '夏至' : '冬至'}正午 · 板影遮住`} value={sh.toFixed(2)} unit="m" sub={`0.6 × tan ${dms(H)} = ${sh.toFixed(2)} m`} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <ParamTile symbol="H" value={dms(H)} unit="正午太阳高度" />
        <ParamTile symbol="照进来" value={`${Math.max(0, ROOM.win - sh).toFixed(2)} m`} unit="窗下部进阳光的高度" />
      </div>
    </>
  } else if (sub === 'syd') {
    const N = wrapN(D.N), dec = declination(N), H = noonAltitude(SYD.lat, dec)
    const settled = !D.moving && (Math.abs(N - TERM.winter) < 0.5 || Math.abs(N - TERM.summer) < 0.5)
    const spin = noonLon(N) - SYD.lon
    labels = [valTag('f', globePoint(N, SYD.lat - 9, SYD.lon + spin + 25, 1.25), `悉尼 · ${dateText(N)}`, settled ? `正午太阳在正北 ${dms(H)}` : '…', true, true, 0)]
    stage = <LabStage<Want> labels={labels} target={SPOT.globeSouth.target} span={SPOT.globeSouth.span} view={SPOT.globeSouth.view} {...NEAR} world={{ globe: { N, beam: true, sub: true, spin, flag: SYD } }}>{null}</LabStage>
    panel = <>
      <Big label={`悉尼（取 34°S）· ${dateText(N)} · 正午太阳高度`} value={dms(H)} sub="太阳在正北" />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <ParamTile symbol="昼长" value={hm(dayLength(SYD.lat, dec))} unit="这一天" />
        <ParamTile symbol="楼间距" value={`${spacingAt(FRONT_H, noonAltitude(SYD.lat, declination(TERM.summer))).toFixed(1)} m`} unit="54 m 高的楼，按 6 月 22 日算" />
      </div>
      <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">南半球的房子朝北开窗。悉尼的冬天在 6 月，那时正午太阳最低，楼间距按 6 月 22 日的正午太阳高度来定。</p>
    </>
  } else {
    const lat = mlat, dec = SUMMER, h = Hr.v, alt = altitudeAt(lat, dec, h), up = alt > 0
    const sp = sunAt(lat, dec, h), polar = dayLength(lat, dec) >= 24
    const cam = { target: new THREE.Vector3(C[0], 3.6, C[2] - 1), span: [20, 8.5] as [number, number], view: [Math.PI / 2 - 0.25, 0.07] as [number, number] }
    labels = [
      textTag('N', [C[0], 0.6, C[2] - DOME - 1.2], '北'), textTag('E', [C[0] + DOME + 1.2, 0.6, C[2]], '东'), textTag('W', [C[0] - DOME - 1.2, 0.6, C[2]], '西'),
      valTag('now', [sp[0], Math.max(0.8, sp[1]) + 3.4, sp[2]], `${lat}°N · 夏至 ${clock(h % 24)}`, `太阳高度 ${dms(alt)}`, true, true, 0.5),
    ]
    stage = <LabStage<Want> labels={labels} target={cam.target} span={cam.span} view={cam.view} sun={0} env={0.32} fog={[160, 1000]} world={{}}>
      <SunLight dir={sunVector(lat, dec, up ? h : 12)} at={[C[0], 0, C[2]]} size={14} far={200} intensity={up ? 5.2 : 0} />
      <Horizon />
      <SunArc lat={lat} dec={dec} from={polar ? 0 : 12 - dayLength(lat, dec) / 2} to={polar ? 24 : 12 + dayLength(lat, dec) / 2} color="#ffd24a" w={0.07} />
      {!polar && <SunArc lat={lat} dec={dec} from={12 + dayLength(lat, dec) / 2} to={36 - dayLength(lat, dec) / 2} color="#7d93b8" w={0.04} opacity={0.5} ticks={false} />}
      {up ? <SunBall at={sp} r={0.75} /> : <mesh position={sp}><sphereGeometry args={[0.4, 24, 16]} /><meshBasicMaterial color="#c9d6ea" transparent opacity={0.55} toneMapped={false} /></mesh>}
    </LabStage>
    panel = <>
      <Big label={`夏至 · 北纬 ${lat}° · ${Math.abs(h - 24) < 0.01 ? '午夜 0 时' : '地方时'}`} value={dms(alt)} unit="" sub={alt < 0 ? '太阳在地平线下' : '太阳在地平线上'} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <ParamTile symbol="昼长" value={polar ? '24 小时' : hm(dayLength(lat, dec))} unit={polar ? '极昼' : '这一天'} />
        <ParamTile symbol="午夜高度" value={dms(midnightAltitude(lat, SUMMER))} unit={`${lat}° + 23°26′ − 90°`} />
      </div>
    </>
  }
  const rows: [string, string][] = []
  if (win.includes('s')) rows.push(['遮阳板 · 夏至', `遮住 ${overhangShade(ROOM.over, noonAltitude(31, SUMMER)).toFixed(2)} m`])
  if (win.includes('w')) rows.push(['遮阳板 · 冬至', `遮住 ${overhangShade(ROOM.over, noonAltitude(31, WINTER)).toFixed(2)} m`])
  if (syd.includes('d')) rows.push(['悉尼 · 12 月 22 日', `正北 ${dms(noonAltitude(-34, WINTER))}`])
  if (syd.includes('j')) rows.push(['悉尼 · 6 月 22 日', `正北 ${dms(noonAltitude(-34, SUMMER))}`])
  for (const l of mid) rows.push([`${l}°N · 夏至午夜`, dms(altitudeAt(l, SUMMER, 0))])
  return (
    <LabShell narration={voiced(NARRATION['x'], VOICE)} title="昼夜长短和正午太阳高度" lessons={LESSONS} current="x" onLesson={goLesson} banner={T.banner} onReset={resetAll} hint={hint} actionsLabel={SUB_NAME[sub]}
      stage={stage}
      lesson={<LessonBlock no="拓展" title="窗、南半球和午夜" concept="同一个正午太阳高度，到处都用得上" tasks={TASKS} done={T.done} current={task?.id}
        theory={<>
          <p>遮阳板：夏天正午太阳高，伸出不多的一块板就能把整扇窗挡在影子里；冬天太阳低，板只挡掉窗顶一小条，阳光照进屋里很深。</p>
          <p className="mt-2">南半球：直射点在北半球时（6 月），南半球是冬天，正午太阳在正北、最低；所以悉尼的房子朝北，楼间距按 6 月 22 日算。</p>
          <p className="mt-2">极昼：夏至这天北极圈以内太阳整天不落，午夜也在正北方的地平线上。漠河虽然靠北，在北极圈以南，夏至午夜太阳仍在地平线下。</p>
        </>} />}
      finale={T.finale && <Fin kicker="三个小实验都做完了" big="正午太阳高度一变，窗、楼和午夜的天空都跟着变" small="遮阳板夏天挡光、冬天让光；南半球按 6 月定楼间距；北极圈以内夏至午夜太阳也不落。" />}
      panel={<Glass className="px-4 py-4">{panel}{rows.length > 0 && <><H2>记下的结果</H2><Rows head={['小实验', '读数']} rows={rows} /></>}</Glass>}
      actions={<>
        <LabButton primary pulse={next === 'a'} onClick={() => act(0)} disabled={busy}>{BTN[sub][0]}</LabButton>
        <LabButton pulse={next === 'b'} onClick={() => act(1)} disabled={busy}>{BTN[sub][1]}</LabButton>
      </>}
      extras={
        <Control label="小实验">
          <Segmented label="小实验" pulse={next === 'sub'} want={want ?? null} value={sub} disabled={busy} onChange={v => pickSub(v as Sub)} options={(Object.keys(SUB_NAME) as Sub[]).map(s => ({ value: s, label: SUB_NAME[s] }))} />
        </Control>
      }
    />
  )
}
