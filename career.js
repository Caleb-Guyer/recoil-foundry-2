import { fresh, mods, guns, regular, allBosses as bosses } from './catalog.js'
import { clearCount, loopRank } from './difficulty.js'
import { visitedSidings } from './sidings.js'

// Career backups contain only achievements and counters, never live world state.
const format = 'rf2-career-v1'
export const exportCareer = (prof) =>
  JSON.stringify({ format, profile: { ...prof, difficultyClears: clearCount(prof) } }, null, 2)
const sane = (n) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER
export function mergeCareer(prof, data) {
  if (data.length > 262144) throw Error('Oversize file')
  const input = JSON.parse(data)
  if (
    input?.format !== format ||
    !Array.isArray(input.profile?.parts) ||
    typeof input.profile.mastery !== 'object' ||
    Array.isArray(input.profile.mastery) ||
    !input.profile.mastery
  )
    throw Error('Invalid file')
  const source = input.profile,
    next = { ...prof }
  // A legacy win counts once. Combining careers cannot skip a difficulty.
  next.difficultyClears = Math.max(clearCount(prof), clearCount(source))
  next.loopRank = Math.max(loopRank(prof), loopRank(source))
  for (let [k, v] of Object.entries(fresh())) {
    if (k === 'difficultyClears' || k === 'loopRank' || typeof v !== 'number' || !sane(source[k])) continue
    if (k === 'bestTime' || k === 'expressTime') {
      if (source[k] > 0) next[k] = Math.min(next[k] || Infinity, source[k])
    } else next[k] = Math.max(next[k], Math.floor(source[k]))
  }
  next.defeated = { ...prof.defeated }
  next.sidings = { ...visitedSidings(prof), ...visitedSidings(source) }
  for (const k of [...Object.keys(regular), ...bosses, 'ripper', 'ringer', 'midas']) {
    const n = source.defeated?.[k]
    if (Number.isSafeInteger(n) && n >= 1) next.defeated[k] = Math.max(next.defeated[k] || 0, n)
  }
  next.mastery = { ...prof.mastery }
  for (const id of Object.keys(guns))
    if (sane(source.mastery[id]))
      next.mastery[id] = Math.max(next.mastery[id] || 0, Math.floor(source.mastery[id]))
  next.parts = [
    ...new Set([
      ...prof.parts,
      ...source.parts.filter((k) => typeof k === 'string' && Object.hasOwnProperty.call(mods, k)),
    ]),
  ]
  return next
}
export function backup(a, key, save) {
  const notice = (message) => {
    a.notice = message
    a.until = a.t + 4
  }
  try {
    if (key === 'KeyO') {
      const link = document.createElement('a')
      const url = URL.createObjectURL(
        new Blob([exportCareer(a.prof)], { type: 'application/json' }),
      )
      link.href = url
      link.download = 'Recoil Foundry 2 - Career.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      notice('CAREER EXPORT REQUESTED')
    } else {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json,application/json'
      input.onchange = async () => {
        const f = input.files?.[0]
        if (!f) return
        try {
          if (f.size > 262144) throw Error()
          const text = await f.text()
          // The player can leave Career, start practice or finish another
          // import before this read resolves. Never replace a ride's profile.
          if (a.screen !== 'records' || a.g) return
          a.prof = mergeCareer(a.prof, text)
          save(a)
          notice(a.offline ? 'CAREER LOADED FOR THIS SESSION' : 'CAREER MERGED   BEST RECORDS KEPT')
        } catch {
          notice('INVALID CAREER FILE')
        }
      }
      input.click()
    }
  } catch {
    notice('FILE ACCESS UNAVAILABLE')
  }
}
