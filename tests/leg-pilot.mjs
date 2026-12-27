import { react as actPilot } from './act-pilot.mjs'
import assert from 'node:assert/strict'
import { control } from './campaign.mjs'
import { react as cover } from './cover.mjs'
import { react as crewController } from './crew.mjs'
import { react as watch, grounded } from './press.mjs'
import { react as adept } from './adept.mjs'
import { react as low } from './low.mjs'
import { react as chime } from './chime.mjs'
import { react as deck } from './deck.mjs'
import { react as runner } from './runner.mjs'
import { react as turn } from './return.mjs'
import { react as hybrid } from './hybrid.mjs'
import { react as exchange } from './dodge.mjs'
import { react as learn } from './learn.mjs'
import { react as delayedExchange } from './human.mjs'

const sum = (r, get) => r.reduce((s, x) => s + get(x), 0)
const hp = (g) => sum(g.players, (p) => p.hp)
const round = (n) => Number(n.toFixed(2))

export function createLegPilot(o) {
  const cap = Number(o.limit) * 60
  assert.ok(Number.isInteger(cap) && cap > 0)
  function orders(g, p, frame, cue) {
    const u = control(g, p, 'tech', frame)
    if (g.show?.act) return (o.delayed || o.pilot==='human' ? delayedExchange : actPilot)(g,p,frame,u)
    // A prior rival's held input should not survive a death or a new
    // encounter. Retain an explicit switch for replaying older reports.
    const name = p.id === 1 && o.partner ? o.partner : o.pilot
    if (!g.show || !p.hp) {
      if (!o['legacy-holds'] && (name === 'human' || o.delayed)) delayedExchange(g, p, frame, u)
      if (name === 'learn') learn(g, p, frame, u)
    } else if (name) {
      const pilot = { watch, grounded, adept, chime, low, deck, runner, turn, learn, human: delayedExchange }[name]
      assert.ok(pilot, 'Unknown exchange pilot ' + name)
      return pilot(g, p, frame, u)
    }
    if (g.show && p.hp && o.hybrid) return hybrid(g, p, frame, u)
    if (g.show && p.hp && (o.cover || o.crew))
      return (o.crew ? crewController : cover)(g, p, frame, u)
    if (g.show && p.hp && (o.exchange || o.delayed))
      return (o.delayed ? delayedExchange : exchange)(g, p, frame, u)
    if (!o.teamwork || g.level !== g.totalLegs || !p.hp) return u
    const s = g.finale
    if (s?.phase === 3 && g.job === 'boss' && s.gaps?.length) {
      const gap = s.gaps[p.id] || s.gaps[0]
      // The crew reads the new mark for ten frames before changing course.
      const dx = gap.x - p.x - p.vx * (p.ground ? 0.055 : 0.13)
      return {
        ...u,
        move: s.t - cue >= 10 / 60 && Math.abs(dx) > 9 ? Math.sign(dx) : 0,
        kick: false,
        jump: false,
        fire: false,
        drop: false,
        down: false,
        special: false,
        hold: false,
      }
    }
    if (g.players.length !== 2) return u
    const other = g.players[1 - p.id]
    if (!other.hp && (!g.rescues || p.hp > 1)) {
      // Get down to deck height and stay with the fallen pilot for a rescue.
      const dx = other.x - p.x - p.vx * 0.13
      return {
        ...u,
        move: Math.abs(dx) < 9 ? 0 : Math.sign(dx),
        kick: false,
        jump: false,
        hold: false,
        drop: !!p.stand,
        down: false,
        angle: null,
        fire: false,
      }
    }
    if (!other.hp) return u
    if (g.brake) {
      if (g.brake.twin) {
        const distance = (p, b) => Math.hypot(p.x - b.x, p.y - b.y)
        const [a, b] = g.players,
          primary = g.brake,
          otherBrake = primary.twin
        const first =
          distance(a, primary) + distance(b, otherBrake) <=
          distance(a, otherBrake) + distance(b, primary)
            ? 0
            : 1
        return p.id === first ? u : control({ ...g, brake: otherBrake }, p, 'tech', frame)
      }
      // Only the nearest pilot chases the brake. The other leaves a clear approach.
      const d = (q) => Math.hypot(g.brake.x - q.x, g.brake.y - q.y)
      if (d(p) < d(other) || (d(p) === d(other) && p.id === 0)) return u
      const x = g.brake.x < 256 ? 418 : 94
      return {
        ...u,
        move: Math.abs(p.x - x) < 15 ? 0 : Math.sign(x - p.x),
        kick: false,
        down: false,
        angle: null,
        jump: p.ground && frame % 93 === 0,
        fire: false,
      }
    }
    if (Math.abs(other.x - p.x) < 96) {
      u.move = p.x === other.x ? (p.id ? 1 : -1) : Math.sign(p.x - other.x)
    }
    return u
  }

  // Use only the telegraph currently on screen. Do not predict the next pattern
  // or consult the hit register. Give pilots ten frames to read a new warning.
  function readTells(g, e, p, u) {
    if (!p.hp) return u
    const steer = (x) => {
      const dx = x - p.x - p.vx * (p.ground ? 0.05 : 0.13)
      return Math.abs(dx) > 8 ? Math.sign(dx) : 0
    }
    const deck = () => ({
      ...u,
      jump: false,
      hold: false,
      drop: !!p.stand || p.y < 35 || (!!g.m.dive && p.y < 195),
      fire: false,
      kick: false,
      special: false,
      down: false,
      angle: null,
    })
    const other = g.players[1 - p.id]
    if (e.heart) {
      // Divide by current position. When one side breaks, both can help with the other.
      if (other && !other.hp && (!g.rescues || p.hp > 1)) return u
      const side = g.job === 'ghost'
      const axis = side ? 'x' : 'y'
      const nearFirst = other?.hp
        ? p[axis] === other[axis]
          ? !p.id
          : p[axis] < other[axis]
        : p[axis] < e[axis]
      const h = e.heart
      const [firstHP, secondHP] = h.hp
      const first = firstHP > 0 && (secondHP <= 0 || nearFirst)
      const dodge = h.age >= 10 && (h.age < h.lead || h.live)
      const vent = o.adapt && dodge && (h.twin || h.vent === (first ? 0 : 1))
      const nearest = (spots) => spots.sort((a, b) => Math.abs(a - p.x) - Math.abs(b - p.x))[0]
      if (o.react && h.cut && h.cut.age >= 10 && h.cut.age < h.cut.lead + 7) {
        const { x, y, y2, night, age, lead } = h.cut
        const t = p.x + p.vx * (p.ground ? 0.06 : 0.12)
        const goal =
          night && Math.abs(t - x) < 63 ? ((t < x && x > 75) || x > 437 ? x - 75 : x + 75) : p.x
        const jump = age > lead - 31 && (y > 195 || y2 > 195)
        return {
          ...deck(),
          move: steer(goal),
          hold: jump,
          jump: jump && p.ground,
          drop: !jump && !!p.stand,
          fire: !jump && (!side || Math.abs(p.x - 256) >= 90),
        }
      }
      if (side) {
        const melee = p.gun === 'maul'
        const sign = first ? -1 : 1
        // Compare three obvious firing spots on the current wing to the visible
        // mirror lines. Jump if the marked lines cover the available floor.
        const safe = (x) =>
          h.targets.every((t) => Math.abs((x - 256) * Math.sin(t) - 94 * Math.cos(t)) > 40)
        if (o.react && dodge && (h.flare || vent)) {
          // Leave room to brake before the red wing. Check open floor or
          // the height of a held jump, depending on which edge is glowing.
          const jump = h.flare && !h.ceiling
          const rise = jump && h.age > h.lead - 31
          const offset = jump ? 21 : 94
          const goals = (vent ? [18, 46, 72] : [109, 143, 179, 214]).map((d) => 256 + sign * d)
          const clear = (x) =>
            h.targets.every((t) => Math.abs((x - 256) * Math.sin(t) - offset * Math.cos(t)) > 34)
          return {
            ...deck(),
            move: steer(nearest(goals.filter(clear)) ?? goals.at(-1)),
            jump: rise && p.ground,
            hold: rise,
            drop: !rise && !!p.stand,
          }
        }
        if (o.adapt && h.flare && dodge) {
          const rise = h.age > h.lead - 34
          return {
            ...deck(),
            move: steer(256 + sign * (vent ? 71 : 145)),
            jump: rise && p.ground,
            hold: rise,
            drop: false,
          }
        }
        if (vent) {
          const goals = [34, 62, 77].map((d) => 256 + sign * d)
          return { ...deck(), move: steer(nearest(goals.filter(safe)) ?? goals[2]) }
        }
        const normal = 256 + sign * (melee ? 104 : 143)
        const cover =
          dodge && !melee ? nearest([111, 166, 222].map((d) => 256 + sign * d).filter(safe)) : normal
        const jump = melee || (cover == null && h.age > h.lead * 0.42)
        return {
          ...deck(),
          move: steer(cover ?? normal),
          jump: jump && p.ground,
          hold: jump,
          drop: !jump && !!p.stand,
          fire: (first ? p.x <= 166 : p.x >= 346) && (!jump || melee),
        }
      }
      // Find the next opening between the saw columns. Stay in the assigned
      // high or low lane and let auto-aim handle the shots.
      const safe = (x) => x > 10 && x < 502 && h.targets.every((t) => Math.abs(t - x) > 48)
      const aim = 256 + (first ? -32 : 32)
      const gap = dodge ? nearest(h.targets.flatMap((t) => [t - 60, t + 60]).filter(safe)) : aim
      const move = steer(gap ?? aim)
      if (vent) {
        const rise = p.ground && p.y > 180 && h.age > h.lead - 36
        return { ...deck(), move, jump: rise, hold: true, drop: !!p.stand && p.y < 112 }
      }
      if (!first) return { ...deck(), move, fire: p.y >= 185 }
      return { ...deck(), move, hold: true, jump: p.ground, drop: false, fire: true, down: p.y > 100 }
    }
    const prism = e.prism
    if (prism && !prism.done) {
      if (prism.frame <= 10) return u
      // Stay on deck for each bell. Hold our ground until we read the new row.
      const resting = prism.age <= 10 || prism.progress === 1
      const fire = p.ground && !p.stand && !e.loaded && (resting || prism.progress < 0.73)
      if (resting) return { ...deck(), move: 0, fire }
      // Take the nearest pair of distinct diamonds without crossing each other.
      const left = other?.hp && (p.x === other.x ? p.id === 0 : p.x < other.x)
      const row =
        prism.air || (o.react && prism.mixed) ? prism.gems : prism.gems.filter((m) => m.y > 175)
      let target,
        best = Infinity
      for (const m of row) {
        for (const n of row) {
          if (other?.hp && (left ? m.x >= n.x : m.x <= n.x)) continue
          const cost = (m.x - p.x) ** 2 + (other?.hp ? (n.x - other.x) ** 2 : 0)
          if (cost < best) {
            best = cost
            target = m
          }
        }
      }
      if (!target) return u
      let goal = target.x
      if (o.react && prism.age < prism.flash) {
        // If the old diamond lights up, skirt the red circle on the way in.
        const echo = prism.echoes?.find(
          (m) => Math.abs(goal - m.x) < prism.radius && Math.abs(p.y - m.y) < prism.radius,
        )
        if (echo) {
          const direction = Math.sign(goal - echo.x) || (p.x > 256 ? -1 : 1)
          const edge = echo.x + direction * (prism.radius + 12)
          goal = edge > 10 && edge < 502 ? edge : echo.x - direction * (prism.radius + 12)
        }
      }
      if (o.react && target.y < 175) {
        // Read each diamond's height independently. A Rail shot at takeoff
        // overshoots the high row, so feather recoil near the top of the jump.
        const remaining = (prism.strike ?? prism.age / prism.progress) - prism.age
        const high = target.y < 120
        const rise = remaining < (high ? 40 : 36)
        const thrust =
          high && remaining < (p.gun === 'scatter' ? 16 : 23) && p.y > target.y + 19 && p.vy > -130
        return {
          ...deck(),
          move: steer(goal),
          jump: rise && p.ground,
          hold: rise,
          drop: !rise && !!p.stand,
          down: thrust,
          fire: thrust,
        }
      }
      // For the airborne rows, run into place and hold a stock jump to its apex.
      if (prism.air && !o.react) {
        if (o.adapt && prism.high) {
          const rise = prism.progress > 0.33
          const thrust = rise && p.y > 122 && (p.ground || p.vy > -112)
          return {
            ...deck(),
            move: steer(target.x),
            jump: rise && p.ground,
            hold: rise,
            drop: false,
            down: thrust,
            fire: thrust,
          }
        }
        const rise = prism.progress > 0.4
        return { ...deck(), move: steer(target.x), jump: rise && p.ground, hold: rise, drop: false }
      }
      return { ...deck(), move: steer(goal), fire }
    }
    const wave = e.duel.wave
    if (!wave || wave.done) return u
    let input = u
    if (wave.pass >= 0 && wave.t - wave.cue >= 10 / 60) {
      const passed = wave.running && (e.x - p.x) * wave.dir > 74
      if (!passed && (!wave.low || wave.progress > 0.42)) {
        input = deck()
        if (wave.low) {
          // A held jump alone cannot clear the plow. Add downward recoil
          // and another shot if the pilot starts falling before it passes.
          input.drop = false
          input.hold = true
          input.jump = p.ground
          input.down = input.fire = p.y > wave.edge - 27 && (p.ground || p.vy > -115)
          if (o.react && other?.hp && g.totalLegs === 24 && !wave.running && p.ground)
            input.down = input.fire = false
        }
      }
    }
    if (wave.vents && wave.ventTime > -0.63) {
      if (o.react && wave.pressure) {
        // A red floor calls for a short hop, a red ceiling for a late shot.
        const rise = wave.ventDown || wave.ventTime > -0.38
        const thrust = wave.ventDown && p.y > 143 && !p.ground && p.vy > -108
        input = {
          ...deck(),
          move: input.move,
          jump: p.ground && rise,
          hold: rise && (wave.ventDown || p.y > 185),
          fire: thrust,
          down: thrust,
          drop: !rise && !!p.stand,
        }
      }
      // Keep the vertical dodge. Sidestep the nearest stripe without drifting
      // straight back into the jet on the way to a handle.
      const x = p.x + p.vx * 0.13
      const clear = (t) => wave.vents.every((v) => Math.abs(v.x - t) > 36)
      if (!clear(x) || !clear(x + 29 * input.move)) {
        if (o.react && wave.cross) {
          // Check the space between paired jets as well as the outer edges.
          const xs = [0, ...wave.vents.map((v) => v.x).sort((a, b) => a - b), 512]
          const gaps = []
          for (let j = 1; j < xs.length; j++) {
            const lo = xs[j - 1] + (j === 1 ? 12 : 36)
            const hi = xs[j] - (j === xs.length - 1 ? 12 : 36)
            if (hi >= lo) gaps.push(Math.max(lo, Math.min(hi, x)))
          }
          gaps.sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
          if (gaps.length) return { ...input, move: steer(gaps[0]) }
        }
        const openings = wave.vents
          .flatMap((v) => [v.x - 56, v.x + 56])
          .filter((t) => t > 10 && t < 502 && clear(t))
          .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
        if (openings.length) input = { ...input, move: steer(openings[0]) }
      }
    }
    return input
  }

  function intercept(g, e, p, u, greenSince) {
    if (!p.hp || !e.loaded || g.totalLegs !== 24) return u
    const h = e.backfire
    // A late kick can spend the last spring or put the boss on cooldown.
    if (!h) return { ...u, kick: false }
    if (h.sealed && h.age >= 10) {
      // A red lamp means no kick. Run just beyond the nearest marked band
      // or circle. Jump over low stripes and drop below high ones.
      const x = p.x + p.vx * (p.ground ? 0.05 : 0.13)
      if (o.react && h.eye) {
        // Prefer the mint center if a stock jump can reach it.
        const eye = h.marks
          .filter((m) => m.y > 125 && Math.abs(m.x - x) < 110)
          .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]
        if (eye) {
          const rise = eye.y < 195 && h.age > h.lead - 31
          return {
            ...u,
            move: Math.abs(x - eye.x) > 8 ? Math.sign(eye.x - x) : 0,
            jump: rise && p.ground,
            hold: rise,
            drop: !rise && !!p.stand,
            kick: false,
            fire: false,
            special: false,
            down: false,
            angle: null,
          }
        }
      }
      const radius = h.kind === 'nova' ? (o.react ? (h.radius ?? 105) + 30 : 135) : 74
      // For the bank shot aim for the opening at the intended height.
      const lift = o.react && h.extra > 184
      const marks =
        o.react && h.slope
          ? h.marks.map((m) => ({
              x: m.x + h.slope * ((m.y > 184 || lift ? 160 : 234) - m.y),
            }))
          : h.marks
      const spots = marks
        .flatMap((m) => [m.x - radius, m.x + radius])
        .filter((t) => t > 10 && t < 502 && marks.every((m) => Math.abs(m.x - t) > radius - 15))
        .sort((a, b) => Math.abs(a - x) - Math.abs(b - x))
      const gap = spots[0] ?? (p.x > 256 ? 34 : 478)
      const rise = lift || h.kind === 'nova' || h.marks.some((m) => m.y > 184)
      return {
        ...u,
        move: Math.abs(x - gap) > 9 ? Math.sign(gap - x) : 0,
        jump: rise && p.ground,
        hold: rise,
        drop: !rise && !!p.stand,
        kick: false,
        fire: false,
        special: false,
        down: false,
        angle: null,
      }
    }
    if (o.split && h.split && h.age >= 10 && g.players.every((q) => q.hp)) {
      const mate = g.players[1 - p.id]
      if (o.react && h.highLow) {
        // The higher pilot leads with a jump. Add a shot if running late.
        const rise = p.y === mate.y ? !p.id : p.y < mate.y
        const lift = rise && p.y > 162 && h.lead - h.age < 32 && p.vy > -125
        return {
          ...u,
          move: Math.abs(e.x - p.x) > 60 ? Math.sign(e.x - p.x) : 0,
          jump: rise && p.ground,
          hold: rise,
          drop: !rise && !!p.stand,
          kick: false,
          fire: lift,
          special: false,
          down: lift,
          angle: null,
        }
      }
      const left = p.x === mate.x ? !p.id : p.x < mate.x
      return {
        ...u,
        move: left ? -1 : 1,
        drop: !!p.stand,
        jump: false,
        hold: false,
        kick: false,
        fire: false,
        special: false,
        down: false,
        angle: null,
      }
    }
    const dx = e.x - p.x,
      dy = e.y - p.y
    const distance = (q) => Math.hypot(e.x - q.x, e.y - q.y)
    const range = (g.m.hook ? 320 : 160) + e.r
    const ready = (q) => q.hp && q.springs && !q.dashCD && !q.kickHeld && distance(q) <= range
    // The closer pilot takes the first counter. Trade off on the second
    // green beat so the pair closes out the volley.
    const chosen =
      h.open &&
      h.tick - greenSince >= 8 &&
      g.players
        .filter(ready)
        .sort((a, b) =>
          h.first == null
            ? distance(a) - distance(b)
            : Number(a.id === h.first) - Number(b.id === h.first),
        )[0]
    return {
      ...u,
      move: Math.abs(dx) > 54 ? Math.sign(dx) : 0,
      drop: !!p.stand && dy > 60,
      jump: p.ground && dy < -90,
      hold: dy < -50,
      fire: false,
      special: false,
      down: false,
      angle: Math.atan2(dy, dx),
      kick: chosen === p,
    }
  }

  function command(g, p, frame, cue, opponent, active, aiming, greenSince) {
    let u = orders(g, p, frame + (o.offsetFrames || 0), cue)
    if (o['read-tells'] && (active || aiming)) u = readTells(g, opponent, p, u)
    return o.counter && opponent?.duel ? intercept(g, opponent, p, u, greenSince) : u
  }

  function play(engine, g) {
    const crew = g.players.length,
      startHP = hp(g),
      parts = Object.keys(g.m).length,
      final = g.level === g.totalLegs && ['boss', 'ghost'].includes(g.job)
    const tactics = {}
    let seen = g.scout?.sequence
    let frames = 0,
      downs = 0,
      ups = 0,
      peak = 0,
      firstHit = 0,
      finish = 0,
      firstAttack = 0,
      barriers = 0
    const health = g.players.map((p) => p.hp)
    // A boss can hit zero while an attack is still resolving. Capture the
    // wreck and the start of the escape separately, using end-of-tick HP.
    const checkpoint = () => ({
      time: round(g.clock),
      hp: hp(g),
      hits: g.hitsTaken,
      harm: g.damageTaken ?? g.hitsTaken,
      heals: hp(g) - startHP + (g.damageTaken ?? g.hitsTaken),
      downs,
      ups,
    })
    let heart = null,
      wreck = null,
      escape = null
    const phases = []
    const entry = final && checkpoint()
    const opponent = final && g.foes.find((e) => e.kind === g.job)
    let lastRiposte, lastMarks, greenSince
    const backfire = { count: 0, canceled: 0, kicks: 0, harm: 0, red: 0, redHarm: 0 }
    const signature = { time: 0, hits: 0, harm: 0, downs: 0, ups: 0 }
    let cue = 0,
      lastGap,
      escapeHits = 0,
      escapeHarm = 0,
      exits = 0,
      missedExits = 0
    while (g.mode === 'play' && frames < cap) {
      const s = g.finale
      if (s?.phase === 3 && s.gaps !== lastGap) {
        lastGap = s.gaps
        cue = s.t
      }
      const hits = g.hitsTaken,
        harm = g.damageTaken ?? hits
      const active = opponent?.duel && !opponent.duel.wave?.done && !opponent.prism?.done
      const time = g.clock
      const riposte = opponent?.backfire
      const wasCanceled = riposte?.cancelled
      const red = riposte?.sealed
      if (red && lastMarks !== riposte.marks) backfire.red++
      lastMarks = riposte?.marks
      if (riposte && riposte !== lastRiposte) backfire.count++
      lastRiposte = riposte
      if (riposte?.open) greenSince ??= riposte.tick
      else greenSince = null
      const aiming = opponent?.heart && !wreck && heart && time - heart.time >= 10 / 60
      const waiting = s?.phase === 3 && g.job === 'boss' && s.gaps?.length && !s.hit
      engine.step(
        g,
        g.players.map((p) => command(g, p, frames, cue, opponent, active, aiming, greenSince)),
      )
      if (!final && g.scout?.sequence !== seen && g.scout?.signals) {
        seen = g.scout.sequence
        for (const mark of g.scout.signals) {
          const table = (tactics[mark.kind] ??= {})
          table[mark.cue] = (table[mark.cue] || 0) + 1
        }
      }
      if (riposte) {
        if (!wasCanceled && riposte.cancelled) backfire.kicks++
        if (
          opponent.backfire !== riposte &&
          (riposte.broken || (riposte.first != null && g.players.filter((p) => p.hp).length === 1))
        )
          backfire.canceled++
        backfire.harm += (g.damageTaken ?? g.hitsTaken) - harm
        if (red) backfire.redHarm += (g.damageTaken ?? g.hitsTaken) - harm
      }
      if (active) {
        signature.time += g.clock - time
        signature.hits += g.hitsTaken - hits
        signature.harm += (g.damageTaken ?? g.hitsTaken) - harm
        for (const p of g.players) {
          if (!p.hp && health[p.id]) signature.downs++
          if (p.hp && !health[p.id]) signature.ups++
        }
      }
      if (g.finale?.phase === 3) {
        escapeHits += g.hitsTaken - hits
        escapeHarm += (g.damageTaken ?? g.hitsTaken) - harm
        if (waiting && s.hit) {
          const paired = s.duo && !s.shared && health.every((v) => v > 0)
          for (const p of g.players)
            if (health[p.id]) {
              exits++
              if (
                !s.gaps.some((gap, i) => (!paired || p.id === i) && Math.abs(p.x - gap.x) <= gap.half)
              )
                missedExits++
            }
        }
      }
      frames++
      g.sounds.length = 0
      for (const p of g.players) {
        if (!p.hp && health[p.id] > 0) downs++
        if (p.hp && !health[p.id]) ups++
        health[p.id] = p.hp
      }
      if (final) {
        if (!heart && opponent?.heart) heart = checkpoint()
        if (!wreck && g.wreckAt != null) wreck = checkpoint()
        if (!escape && g.finale?.phase === 3) escape = checkpoint()
        const phase = g.finale?.phase ?? 0
        if (g.finale && phases[phase] == null) phases[phase] = phase === 0 ? entry : checkpoint()
      }
      if (!firstHit && g.hitsTaken) firstHit = g.clock
      if (!finish && g.finish) finish = g.clock
      if (!firstAttack && g.foes.some((e) => e.boss && e.mode !== 'idle' && e.mode !== 'sleep'))
        firstAttack = g.clock
      peak = Math.max(peak, g.enemy.length)
      if (g.brake || g.foes.some((e) => e.shroud)) barriers++
    }
    assert.ok(Number.isFinite(g.clock + hp(g) + g.hitsTaken))
    const max = sum(g.players, (p) => p.max)
    function breakdown() {
      const last = checkpoint()
      const beforeWreck = wreck ?? last
      const beforeEscape = escape ?? last
      const deathPhase = g.mode === 'dead' ? (g.finale?.phase ?? 0) : null
      const fatal =
        deathPhase == null
          ? null
          : escape
            ? 'escape'
            : wreck
              ? 'delay'
              : heart
                ? 'heart'
                : 'p' + (deathPhase + 1)
      const segments = {}
      function add(name, from, to) {
        segments[name] = {
          time: round(to.time - from.time),
          hp: to.hp,
          hits: to.hits - from.hits,
          harm: to.harm - from.harm,
          heals: to.heals - from.heals,
          downs: to.downs - from.downs,
          ups: to.ups - from.ups,
        }
      }
      // The split heart is a distinct part of the third phase.
      const end = heart || beforeWreck
      for (let i = 0; i < 3; i++) {
        const from = phases[i]
        if (!from || from.time > end.time) break
        const next = phases[i + 1]
        add('p' + (i + 1), from, next && next.time < end.time ? next : end)
      }
      if (heart) add('heart', heart, beforeWreck)
      if (wreck) add('delay', wreck, beforeEscape)
      if (escape) add('escape', escape, { ...last, time: round(finish || g.clock) })
      return { wreck, escape, beforeWreck, beforeEscape, phases, deathPhase, fatal, segments }
    }
    return {
      seed: g.seed,
      crew,
      gun: g.players.map((p) => p.gun).join('/'),
      job: g.job,
      level: g.level,
      parts,
      boss: engine.bosses.includes(g.job),
      outcome: g.mode,
      startHP,
      max,
      endHP: hp(g),
      hits: g.hitsTaken,
      harm: g.damageTaken ?? g.hitsTaken,
      escapeHits,
      escapeHarm,
      exits,
      missedExits,
      // Net HP gained in combat, including saves and revives. Entry repairs are already in startHP.
      heals: hp(g) - startHP + (g.damageTaken ?? g.hitsTaken),
      downs,
      ups,
      peak,
      time: round(g.clock),
      combat: round(finish || g.clock),
      frames,
      ...(Object.keys(tactics).length && { tactics }),
      barrierFrames: barriers,
      firstAttack: round(firstAttack),
      firstHit: round(firstHit),
      ...(final && phases.length && breakdown()),
      ...(signature.time && { signature: { ...signature, time: round(signature.time) } }),
      ...(final && o['read-tells'] && { readTells: true }),
      ...(backfire.count && { backfire }),
      ...(final && o.counter && { counter: true }),
      ...(final && o.split && { split: true }),
      ...(final && o.adapt && { adapt: true }),
      ...(final && o.react && { react: true }),
    }
  }
  play.command = command
  return play
}
