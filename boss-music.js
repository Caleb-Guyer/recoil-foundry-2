// Each boss has a one-measure entrance and two four-measure phrases.
// Rows start with the bass root and then (position, MIDI key, duration)
// for the lead. The subdivisions are sixteenths or triplet eighths.
// The kit and the offbeat parts have their own pattern for each machine.
const charts = {
  // The airship. A three-beat parade rising over marching snares.
  baron: {
    bpm: 132,
    steps: 12,
    kick: [0, 3, 8],
    snare: [4, 8, 11],
    chop: [2, 6, 10],
    lines: [
      [31, 0, 55, 2, 2, 62, 2, 4, 67, 2, 6, 71, 1, 7, 74, 5],
      [31, 0, 71, 3, 3, 69, 1, 4, 67, 2, 8, 62, 4],
      [28, 0, 64, 2, 4, 67, 3, 7, 71, 1, 8, 76, 4],
      [36, 0, 72, 2, 3, 71, 1, 4, 67, 3, 8, 64, 3],
      [38, 0, 66, 2, 2, 69, 2, 4, 74, 2, 7, 76, 1, 8, 78, 4],
      [35, 0, 78, 2, 2, 74, 2, 4, 71, 4, 9, 69, 2],
      [36, 0, 67, 1, 1, 69, 1, 2, 71, 2, 4, 72, 6],
      [33, 0, 72, 2, 3, 69, 1, 4, 64, 2, 6, 69, 2, 8, 76, 3],
      [38, 0, 74, 5, 6, 69, 1, 7, 66, 1, 8, 62, 3],
    ],
  },
  // Crooked two-beat exchanges between the two sides of the cab.
  twins: {
    bpm: 177,
    steps: 16,
    kick: [0, 2, 5, 8, 10, 13],
    snare: [4, 12],
    chop: [1, 3, 7, 9, 11, 15],
    lines: [
      [30, 0, 66, 1, 1, 67, 1, 2, 66, 2, 5, 61, 3, 8, 73, 1, 9, 72, 1, 10, 73, 2, 13, 78, 3],
      [30, 0, 66, 2, 3, 61, 1, 5, 64, 2, 8, 73, 2, 11, 76, 1, 13, 72, 2],
      [33, 0, 69, 1, 1, 68, 1, 2, 69, 3, 8, 76, 1, 9, 78, 1, 10, 76, 3, 14, 73, 1],
      [35, 0, 66, 2, 3, 62, 1, 5, 59, 2, 8, 71, 2, 11, 74, 1, 13, 78, 2],
      [37, 0, 68, 3, 4, 65, 3, 8, 73, 3, 12, 72, 1, 13, 73, 1, 14, 77, 2],
      [38, 0, 78, 3, 4, 74, 3, 8, 62, 2, 10, 61, 2, 12, 62, 3],
      [33, 0, 76, 3, 4, 73, 3, 8, 61, 2, 10, 59, 2, 12, 61, 3],
      [35, 0, 74, 2, 2, 73, 2, 4, 71, 2, 8, 59, 1, 9, 62, 1, 10, 66, 3],
      [37, 0, 73, 1, 1, 72, 1, 2, 73, 2, 5, 68, 2, 8, 65, 2, 10, 68, 2, 12, 61, 4],
    ],
  },
  // A long high draw over a loping triplet bass.
  marshal: {
    bpm: 150,
    steps: 12,
    triplet: true,
    kick: [0, 5, 6, 11],
    snare: [3, 9],
    chop: [2, 5, 8, 11],
    lines: [
      [33, 0, 76, 5, 5, 75, 1, 6, 72, 2, 8, 69, 1, 9, 64, 3],
      [33, 0, 57, 2, 2, 60, 1, 3, 64, 4, 8, 62, 1, 9, 60, 2],
      [33, 0, 69, 5, 5, 67, 1, 6, 64, 2, 9, 60, 2, 11, 61, 1],
      [38, 0, 62, 2, 2, 65, 1, 3, 69, 4, 8, 72, 1, 9, 69, 2],
      [28, 0, 68, 4, 5, 64, 1, 6, 59, 2, 8, 62, 1, 9, 64, 3],
      [29, 0, 65, 5, 5, 67, 1, 6, 69, 2, 8, 72, 1, 9, 77, 3],
      [36, 0, 76, 4, 5, 72, 1, 6, 67, 4],
      [35, 0, 65, 2, 2, 62, 1, 3, 59, 2, 5, 62, 1, 6, 65, 3, 9, 71, 2],
      [28, 0, 68, 4, 5, 67, 1, 6, 64, 2, 9, 56, 3],
    ],
  },
  // A diving bell under two groups of six. High reflections ring after each drop.
  kraken: {
    bpm: 134,
    steps: 12,
    triplet: true,
    kick: [0, 4, 8, 10],
    snare: [6],
    chop: [3, 5, 9],
    lines: [
      [26, 0, 74, 2, 2, 69, 2, 4, 65, 2, 6, 62, 6],
      [26, 0, 62, 5, 6, 65, 2, 8, 64, 1, 9, 62, 3],
      [34, 0, 58, 5, 5, 62, 1, 6, 65, 3, 10, 70, 2],
      [31, 0, 67, 6, 6, 70, 2, 8, 69, 1, 9, 65, 3],
      [33, 0, 64, 3, 4, 61, 2, 6, 57, 5],
      [27, 0, 63, 2, 3, 67, 2, 6, 70, 4, 10, 75, 2],
      [26, 0, 74, 5, 6, 69, 2, 8, 65, 1, 9, 62, 3],
      [36, 0, 60, 2, 2, 64, 2, 4, 67, 2, 6, 72, 3, 9, 70, 3],
      [33, 0, 69, 3, 3, 64, 3, 6, 61, 5],
    ],
  },
  // The swarm circles in seven, with a rapid neighbour above each long pitch.
  queen: {
    bpm: 154,
    steps: 14,
    kick: [0, 3, 6, 10, 12],
    snare: [4, 10],
    chop: [1, 5, 7, 9, 13],
    lines: [
      [35, 0, 71, 1, 1, 72, 1, 2, 71, 1, 3, 66, 1, 4, 71, 1, 5, 74, 1, 6, 78, 4, 10, 74, 4],
      [35, 0, 71, 2, 2, 66, 1, 3, 67, 1, 4, 66, 2, 6, 74, 3, 10, 71, 3],
      [31, 0, 67, 2, 2, 62, 1, 3, 64, 1, 4, 62, 2, 6, 71, 3, 10, 74, 3],
      [28, 0, 76, 3, 3, 74, 1, 4, 71, 2, 6, 67, 3, 10, 64, 3],
      [30, 0, 66, 4, 4, 70, 2, 6, 73, 2, 8, 76, 2, 10, 78, 4],
      [38, 0, 74, 1, 1, 76, 1, 2, 74, 1, 3, 73, 1, 4, 69, 2, 6, 66, 5],
      [33, 0, 73, 1, 1, 74, 1, 2, 73, 1, 3, 71, 1, 4, 69, 2, 6, 64, 5],
      [28, 0, 64, 2, 2, 67, 2, 4, 71, 2, 6, 76, 2, 8, 74, 2, 10, 71, 3],
      [30, 0, 70, 3, 3, 71, 1, 4, 70, 2, 6, 66, 2, 8, 61, 2, 10, 66, 4],
    ],
  },
  // Five beats. The last two replay fragments of the first three.
  oracle: {
    bpm: 172,
    steps: 20,
    kick: [0, 6, 10, 12, 18],
    snare: [4, 16],
    chop: [3, 7, 11, 15, 19],
    lines: [
      [36, 0, 72, 4, 3, 79, 4, 6, 78, 4, 9, 71, 4, 12, 72, 3, 15, 79, 3, 18, 78, 2],
      [36, 0, 72, 3, 3, 76, 3, 6, 79, 3, 9, 78, 3, 12, 72, 3, 15, 76, 4],
      [35, 0, 71, 3, 3, 74, 3, 6, 78, 3, 9, 76, 3, 12, 71, 3, 15, 74, 4],
      [33, 0, 69, 5, 6, 72, 5, 12, 76, 2, 14, 74, 2, 16, 72, 4],
      [28, 0, 71, 6, 6, 67, 5, 12, 64, 2, 14, 67, 2, 16, 71, 4],
      [31, 0, 74, 2, 2, 79, 2, 4, 78, 2, 6, 74, 4, 12, 74, 2, 14, 79, 2, 16, 78, 4],
      [30, 0, 73, 2, 2, 78, 2, 4, 76, 2, 6, 73, 4, 12, 73, 2, 14, 78, 2, 16, 76, 4],
      [29, 0, 72, 5, 6, 69, 5, 12, 65, 3, 15, 69, 4],
      [31, 0, 67, 3, 3, 71, 3, 6, 74, 6, 12, 71, 3, 15, 67, 3, 18, 71, 2],
    ],
  },
  // A heavy drill in half-time with a chromatic ratchet.
  digger: {
    bpm: 167,
    steps: 16,
    kick: [0, 1, 6, 7, 10, 11, 14],
    snare: [8],
    chop: [0, 2, 4, 7, 10, 12, 14],
    lines: [
      [28, 0, 52, 4, 4, 53, 2, 6, 54, 2, 8, 55, 1, 9, 56, 1, 10, 57, 1, 11, 58, 1, 12, 59, 4],
      [28, 0, 52, 3, 4, 59, 2, 6, 58, 2, 8, 55, 2, 11, 52, 4],
      [29, 0, 53, 3, 4, 60, 2, 6, 59, 2, 8, 57, 2, 11, 53, 4],
      [28, 0, 52, 3, 4, 55, 2, 6, 59, 2, 8, 64, 2, 11, 62, 4],
      [34, 0, 58, 3, 4, 60, 2, 6, 61, 2, 8, 64, 2, 10, 61, 2, 12, 58, 4],
      [33, 0, 57, 6, 6, 64, 2, 8, 63, 2, 10, 60, 2, 12, 57, 3],
      [31, 0, 55, 6, 6, 62, 2, 8, 61, 2, 10, 58, 2, 12, 55, 3],
      [29, 0, 53, 3, 4, 60, 3, 8, 65, 6],
      [35, 0, 59, 3, 4, 63, 3, 8, 66, 2, 10, 65, 2, 12, 64, 2, 14, 63, 2],
    ],
  },
  // The locomotive bellows low E, then sets off in double time.
  boss: {
    bpm: 128,
    steps: 16,
    kick: [0, 2, 3, 6, 8, 10, 11, 14],
    snare: [4, 12],
    chop: [0, 3, 5, 7, 8, 11, 13, 15],
    lines: [
      [28, 0, 52, 5, 5, 59, 2, 7, 64, 5, 12, 67, 2, 14, 71, 2],
      [28, 0, 76, 3, 3, 71, 2, 5, 67, 2, 8, 64, 5, 14, 66, 2],
      [31, 0, 67, 3, 3, 71, 2, 5, 74, 2, 8, 79, 4, 12, 78, 2, 14, 74, 2],
      [34, 0, 70, 3, 3, 65, 2, 5, 62, 2, 8, 58, 5, 14, 62, 2],
      [33, 0, 64, 4, 4, 69, 4, 8, 72, 2, 10, 71, 2, 12, 69, 4],
      [36, 0, 72, 3, 3, 71, 2, 5, 67, 2, 7, 64, 3, 10, 67, 2, 12, 72, 4],
      [38, 0, 74, 3, 3, 72, 2, 5, 69, 2, 7, 66, 3, 10, 69, 2, 12, 74, 4],
      [29, 0, 77, 6, 6, 76, 2, 8, 72, 3, 12, 69, 4],
      [35, 0, 71, 3, 3, 66, 2, 5, 63, 2, 8, 59, 2, 10, 63, 2, 12, 66, 2, 14, 71, 2],
    ],
  },
  // A new answer to the music box at the junction. Break into the high
  // register on the turn, ahead of the separate midnight escape.
  ghost: {
    bpm: 129,
    steps: 12,
    triplet: true,
    kick: [0, 2, 5, 6, 8],
    snare: [3, 9],
    chop: [1, 4, 6, 8, 10],
    lines: [
      [38, 0, 69, 4, 4, 72, 2, 6, 74, 4, 10, 81, 2],
      [38, 0, 77, 3, 3, 76, 2, 5, 74, 1, 6, 69, 4, 10, 72, 2],
      [34, 0, 74, 4, 4, 70, 2, 6, 65, 4, 10, 69, 2],
      [31, 0, 70, 2, 2, 74, 1, 3, 79, 3, 6, 77, 2, 8, 74, 1, 9, 70, 3],
      [33, 0, 69, 4, 4, 64, 2, 6, 61, 3, 9, 64, 3],
      [38, 0, 74, 2, 2, 76, 1, 3, 77, 2, 5, 79, 1, 6, 81, 5],
      [36, 0, 79, 2, 2, 76, 1, 3, 72, 3, 6, 67, 5],
      [34, 0, 70, 4, 4, 74, 2, 6, 77, 4, 10, 76, 2],
      [33, 0, 73, 2, 2, 76, 1, 3, 81, 3, 6, 76, 2, 8, 73, 1, 9, 69, 3],
    ],
  },
  // The hawk stalls high, then drops through two octaves.
  kestrel: {
    bpm: 173,
    steps: 16,
    kick: [0, 3, 6, 10, 13],
    snare: [6, 14],
    chop: [2, 5, 8, 11, 14],
    lines: [
      [33, 0, 81, 6, 6, 79, 1, 7, 76, 1, 8, 72, 1, 9, 69, 1, 10, 64, 1, 11, 60, 1, 12, 57, 4],
      [33, 0, 76, 3, 3, 72, 3, 6, 69, 6, 12, 67, 2, 14, 64, 2],
      [31, 0, 74, 3, 3, 71, 3, 6, 67, 3, 9, 62, 3, 12, 59, 3],
      [29, 0, 57, 2, 2, 60, 1, 3, 65, 2, 5, 69, 1, 6, 72, 3, 9, 77, 7],
      [28, 0, 76, 4, 6, 71, 4, 12, 68, 2, 14, 64, 2],
      [36, 0, 79, 6, 6, 76, 1, 7, 72, 1, 8, 67, 4, 12, 64, 3],
      [38, 0, 81, 6, 6, 77, 1, 7, 74, 1, 8, 69, 4, 12, 65, 3],
      [29, 0, 65, 3, 3, 69, 3, 6, 72, 2, 8, 77, 2, 10, 79, 2, 12, 81, 4],
      [28, 0, 80, 4, 6, 76, 4, 12, 71, 2, 14, 68, 2],
    ],
  },
  // The foundry hammer lands in staggered pairs.
  kiln: {
    bpm: 138,
    steps: 16,
    kick: [0, 3, 7, 8, 11, 15],
    snare: [4, 12],
    chop: [0, 3, 6, 8, 11, 14],
    lines: [
      [29, 0, 53, 3, 3, 53, 5, 8, 60, 3, 11, 61, 5],
      [29, 0, 53, 3, 3, 60, 5, 8, 61, 3, 11, 60, 3, 14, 56, 2],
      [32, 0, 56, 3, 3, 63, 5, 8, 68, 2, 11, 67, 2, 14, 63, 2],
      [37, 0, 61, 3, 3, 56, 5, 8, 53, 3, 11, 56, 5],
      [36, 0, 55, 4, 4, 60, 2, 6, 61, 2, 8, 64, 4, 12, 67, 4],
      [34, 0, 70, 3, 3, 65, 5, 8, 61, 3, 11, 58, 5],
      [32, 0, 68, 3, 3, 63, 5, 8, 60, 3, 11, 56, 5],
      [30, 0, 66, 4, 4, 61, 4, 8, 58, 3, 11, 54, 3],
      [36, 0, 60, 2, 2, 64, 1, 3, 67, 4, 8, 61, 3, 11, 60, 3, 14, 55, 2],
    ],
  },
  // Four dry ticket punches split a measure into five, three, five and three.
  conductor: {
    bpm: 170,
    steps: 16,
    kick: [0, 5, 8, 13],
    snare: [4, 7, 12, 15],
    chop: [2, 5, 6, 10, 13, 14],
    lines: [
      [35, 0, 59, 4, 5, 66, 2, 8, 71, 4, 13, 75, 2],
      [35, 0, 71, 3, 3, 66, 2, 5, 63, 2, 8, 59, 3, 11, 63, 2, 13, 66, 2],
      [36, 0, 72, 3, 3, 67, 2, 5, 64, 2, 8, 60, 3, 11, 64, 2, 13, 67, 2],
      [35, 0, 71, 4, 5, 73, 2, 8, 75, 4, 13, 78, 2],
      [30, 0, 73, 2, 2, 70, 1, 3, 66, 2, 5, 61, 3, 8, 58, 5, 13, 61, 3],
      [28, 0, 64, 2, 2, 67, 1, 3, 71, 2, 5, 76, 3, 8, 79, 5, 13, 76, 3],
      [33, 0, 76, 2, 2, 73, 1, 3, 69, 2, 5, 64, 3, 8, 61, 5, 13, 64, 3],
      [38, 0, 66, 4, 5, 69, 2, 8, 74, 4, 13, 78, 2],
      [30, 0, 78, 4, 5, 73, 2, 8, 70, 3, 11, 66, 2, 13, 61, 3],
    ],
  },
  // Seven eighths. Two needles cross in contrary motion.
  loom: {
    bpm: 143,
    steps: 14,
    kick: [0, 4, 8, 11],
    snare: [2, 6, 12],
    chop: [1, 3, 5, 7, 9, 11, 13],
    lines: [
      [37, 0, 61, 2, 2, 76, 2, 4, 64, 2, 6, 73, 2, 8, 68, 2, 10, 69, 1, 11, 68, 3],
      [37, 0, 61, 2, 2, 76, 2, 4, 64, 2, 6, 73, 2, 8, 68, 4],
      [33, 0, 57, 2, 2, 73, 2, 4, 61, 2, 6, 69, 2, 8, 64, 3, 11, 68, 3],
      [30, 0, 66, 2, 2, 78, 2, 4, 69, 2, 6, 73, 2, 8, 71, 4],
      [32, 0, 68, 3, 3, 63, 1, 4, 60, 3, 7, 63, 1, 8, 68, 3, 11, 72, 3],
      [28, 0, 76, 3, 3, 64, 1, 4, 71, 3, 7, 67, 1, 8, 64, 5],
      [35, 0, 75, 3, 3, 63, 1, 4, 71, 3, 7, 66, 1, 8, 63, 5],
      [33, 0, 61, 2, 2, 76, 2, 4, 64, 2, 6, 73, 2, 8, 69, 5],
      [32, 0, 68, 2, 2, 63, 2, 4, 68, 2, 6, 72, 2, 8, 75, 3, 11, 72, 2],
    ],
  },
  // Three bell ropes ring across a slower triple meter.
  bells: {
    bpm: 120,
    steps: 12,
    kick: [0, 3, 6],
    snare: [4, 10],
    chop: [2, 5, 8, 11],
    lines: [
      [27, 0, 63, 8, 4, 70, 7, 8, 78, 4],
      [27, 0, 75, 5, 4, 70, 5, 8, 66, 4],
      [35, 0, 71, 5, 4, 66, 5, 8, 63, 4],
      [30, 0, 66, 3, 3, 70, 3, 6, 73, 3, 9, 78, 3],
      [34, 0, 77, 4, 5, 74, 2, 8, 70, 4],
      [32, 0, 68, 6, 6, 71, 3, 9, 75, 3],
      [27, 0, 78, 6, 6, 75, 3, 9, 70, 3],
      [35, 0, 71, 3, 3, 75, 3, 6, 78, 3, 9, 83, 3],
      [34, 0, 82, 4, 4, 77, 4, 8, 74, 4],
    ],
  },
  // Slapped octaves and sparkling upbeats at the mint.
  mint: {
    bpm: 153,
    steps: 16,
    kick: [0, 3, 6, 9, 14],
    snare: [4, 12],
    chop: [1, 4, 7, 10, 12, 15],
    lines: [
      [36, 0, 60, 1, 1, 67, 1, 2, 72, 1, 3, 76, 1, 4, 79, 3, 7, 77, 1, 9, 76, 2, 12, 72, 3],
      [36, 0, 67, 2, 3, 72, 2, 6, 76, 1, 7, 75, 1, 9, 72, 2, 12, 67, 1, 14, 72, 2],
      [34, 0, 65, 2, 3, 70, 2, 6, 74, 1, 7, 72, 1, 9, 70, 2, 12, 65, 1, 14, 67, 2],
      [29, 0, 69, 3, 3, 72, 2, 6, 77, 2, 9, 76, 1, 10, 75, 1, 11, 72, 4],
      [36, 0, 70, 1, 1, 72, 2, 4, 67, 2, 7, 64, 2, 10, 60, 2, 14, 64, 1],
      [33, 0, 69, 2, 3, 72, 2, 6, 76, 2, 9, 79, 4, 14, 76, 2],
      [38, 0, 74, 1, 1, 76, 1, 2, 77, 2, 5, 74, 2, 8, 69, 3, 12, 65, 3],
      [29, 0, 65, 2, 3, 69, 2, 6, 72, 2, 9, 76, 3, 12, 77, 3],
      [31, 0, 79, 2, 3, 74, 2, 6, 71, 2, 9, 67, 1, 10, 69, 1, 11, 71, 3],
    ],
  },
}

export const bossScores = Object.create(null)
export const bossTempi = Object.create(null)
for (const [id, chart] of Object.entries(charts)) {
  chart.id = id
  chart.mood = 'rival:' + id
  chart.tick = (chart.triplet ? 20 : 15) / chart.bpm
  bossScores[chart.mood] = chart
  bossTempi[chart.mood] = chart.bpm
}

export function bossMood(g) {
  const id = g.guardian ? (g.siding?.id ?? g.guardian.id) : g.job
  return charts[id]?.mood ?? null
}

export function bossIntroFrames(id) {
  const score = charts[id]
  return Math.round(60 * score.steps * score.tick)
}

const keys = {
  bass: 33,
  mute: 48,
  twang: 64,
  glass: 76,
  whistle: 64,
  horn: 64,
  reed: 64,
  pipe: 64,
  saws: 64,
  peal: 64,
  drive: 52,
}
const leads = {
  baron: 'horn',
  marshal: 'reed',
  queen: 'saws',
  boss: 'drive',
  kestrel: 'reed',
  conductor: 'horn',
}

// Countermelodies for each boss. Each pair is a subdivision
// and an interval above this measure's bass. Leave the lead room to answer
// on alternate strokes through the first half of the arrangement.
// prettier-ignore
const replies = {
  baron: ['horn', 0,19, 2,24, 4,31, 6,24, 8,19, 10,14, 11,19],
  twins: ['saws', 1,24, 3,31, 4,24, 6,19, 9,31, 11,24, 12,31, 14,36],
  marshal: ['twang', 0,24, 2,31, 5,36, 6,31, 8,26, 9,24, 11,19],
  kraken: ['pipe', 0,36, 2,31, 3,26, 5,24, 7,19, 9,24, 11,31],
  queen: ['reed', 0,31, 1,36, 2,43, 4,36, 6,31, 7,36, 8,43, 10,38, 12,36, 13,31],
  oracle: ['glass', 1,36, 3,43, 5,38, 7,31, 9,26, 11,26, 13,31, 15,38, 17,43, 19,36],
  digger: ['drive', 0,12, 2,19, 3,24, 5,19, 8,12, 9,19, 12,24, 13,25, 15,26],
  boss: ['horn', 0,24, 2,19, 3,24, 5,19, 7,14, 8,24, 10,31, 11,26, 13,24, 15,19],
  ghost: ['peal', 0,36, 2,31, 4,24, 5,31, 7,36, 8,38, 10,43, 11,38],
  kestrel: ['glass', 1,48, 3,43, 4,38, 6,36, 8,31, 10,26, 11,24, 13,31, 15,38],
  kiln: ['saws', 0,12, 1,12, 4,19, 5,19, 8,24, 9,24, 12,19, 13,19, 15,14],
  conductor: ['drive', 0,24, 2,19, 3,24, 5,31, 7,26, 8,24, 10,19, 11,24, 13,19, 15,26],
  loom: ['twang', 0,24, 1,36, 3,19, 5,31, 6,26, 7,38, 9,19, 11,31, 12,24, 13,36],
  bells: ['horn', 0,24, 2,19, 3,31, 5,24, 6,36, 8,19, 9,31, 11,24],
  mint: ['peal', 1,36, 2,43, 4,38, 6,36, 7,31, 9,36, 10,43, 12,48, 13,43, 15,38],
}

// The last notes follow each machine's motion, from the descending
// airship to the parting saws. Times are in hundredths of a second.
// Ironsides and the Lantern end in the key of their respective escapes.
// prettier-ignore
const endings = {
  baron: ['horn', 0,74, 11,71, 21,67, 34,62, 51,55],
  twins: ['saws', 0,66, 7,67, 16,61, 23,60, 35,54, 49,66],
  marshal: ['reed', 0,76, 17,75, 22,76, 34,69, 53,57],
  kraken: ['pipe', 0,65, 9,62, 24,57, 40,53, 52,50],
  queen: ['saws', 0,71, 6,72, 12,71, 18,66, 28,59, 41,47],
  oracle: ['glass', 0,79, 10,74, 20,72, 30,74, 40,79, 55,84],
  digger: ['drive', 0,59, 7,58, 14,57, 21,56, 30,53, 46,52],
  boss: ['drive', 0,64, 10,59, 20,52, 38,40],
  ghost: ['glass', 0,74, 15,81, 23,77, 35,86],
  kestrel: ['reed', 0,69, 9,76, 16,81, 27,76, 42,64, 51,57],
  kiln: ['drive', 0,53, 10,53, 21,60, 31,48, 52,41],
  conductor: ['horn', 0,59, 8,66, 18,71, 30,75, 38,71, 54,59],
  loom: ['twang', 0,73, 6,61, 14,68, 21,56, 29,61, 44,49],
  bells: ['peal', 0,75, 19,70, 42,63],
  mint: ['peal', 0,60, 6,67, 13,72, 21,76, 31,79, 46,84],
}
export function playEnding(band, id, now) {
  const notes = endings[id]
  const t = now + 0.045
  const low = charts[id].lines[0][0]
  band.voice('bass', band.band, t, 0.29, 2 ** ((low - 33) / 12), 0, 0.29)
  for (let j = 1; j < notes.length; j += 2) {
    const last = j === notes.length - 2
    const key = id === 'twins' && j % 4 === 3 ? 'twang' : notes[0]
    const pan = (j % 4 === 3 ? 1 : -1) * (id === 'twins' ? 0.54 : 0.22)
    // Overlap the strokes just enough to cover each sampler fade.
    const length = last ? 0.345 : (1.2 * (notes[j + 2] - notes[j])) / 100
    band.voice(
      key,
      band.band,
      t + notes[j] / 100,
      last ? 0.27 : 0.235,
      2 ** ((notes[j + 1] - keys[key]) / 12),
      pan,
      length,
    )
  }
}

// The overture is only played once. The fight reprises its own eight
// measures as a riff, with harmony, in a breakdown, then in a full-band return.
export function performBoss(band, score, step, at, progress = 0) {
  const { id, steps, tick, lines, kick, snare, chop } = score
  const i = step % steps
  const intro = step < steps
  const heat = intro ? 0 : progress
  const answering = heat >= 0.25,
    pressing = heat >= 0.5,
    sprint = heat >= 0.75
  const bar = Math.floor(step / steps) - 1
  const section = intro ? 0 : Math.floor(bar / 8) % 4
  const measure = intro ? 0 : (bar % 8) + 1
  const line = lines[measure],
    root = line[0]
  const breakTime = section === 2 && !pressing && measure <= (answering ? 2 : 4)
  const fill = (measure === 8 || (sprint && measure % 2 === 0)) && i >= steps - 4
  const beat = score.triplet ? 3 : 4
  const strong = i % beat === 0
  const side = i < steps / 2 ? -1 : 1
  const swing = id === 'mint' ? 0.017 : id === 'twins' || score.triplet ? 0 : 0.004
  const t = at + (i % 2 ? swing : 0)

  // The same mono bank, selective echo sends and short fades as the ride.
  const play = (key, volume, note = 0, pan = 0, span = 12) => {
    const pitch = 2 ** ((note - (keys[key] || 0)) / 12)
    // Trim overlapping percussion tails so rapid subdivisions don't use
    // up the sampler or mask a combat cue, even across a phase change.
    if (!intro && (key === 'kickDrum' || key === 'snare' || key === 'track'))
      span = Math.min(2, span)
    band.voice(key, key === 'twang' ? band.guitar : band.band, t, volume, pitch, pan, span * tick)
  }
  const heavy = id === 'kiln' || id === 'digger' || id === 'boss'
  const stamp = kick.includes(i)
  // Percussion catches the anchor, the crossing saws and the press wheel
  // on their impact frames. These are part of the opening bar only.
  if (intro) {
    if ((id === 'baron' && i === 5) || (id === 'twins' && i === 6)) play('track', 0.35, -3, 0.28)
    if (id === 'marshal' && i === Math.round(steps * 0.655)) play('snare', 0.32, 5, 0.3, 2)
    if (id === 'kiln' && i === Math.round(steps * 0.54)) play('slam', 0.24, -4, 0.23, 4)
    if (id === 'digger' && i === Math.round(steps * 0.706)) play('track', 0.33, -10, 0.22)
    if (id === 'conductor' && (i === 4 || i === 8)) play('track', 0.27, i === 4 ? -4 : 4, 0.21)
    if (id === 'mint' && i === 7) play('peal', 0.19, root + 48, 0.31, 4)
    if (id === 'loom' && i === 4) play('hat', 0.205, -7, -0.3)
  }
  if (!i && (intro || (measure === 1 && !breakTime))) {
    play('wash', intro ? 0.16 : 0.21, heavy ? -4 : 2, 0.26)
    if (intro && id === 'boss') play('whistle', 0.21, 52, -0.16, 11)
  }
  // Save the full kit for the landing. Let the first two strokes of
  // the entrance speak without crowding the lead or the impact sound.
  const sparse = breakTime || (intro && i < steps / 2)
  if (stamp && (!sparse || i === 0)) play('kickDrum', strong ? 0.38 : 0.3, heavy ? -2 : 0)
  else if (pressing && (strong || (sprint && chop.includes(i))))
    play('kickDrum', strong ? 0.3 : 0.23, heavy ? -2 : 1)
  if (fill && i !== steps - 3) {
    play('snare', i === steps - 2 ? 0.29 : 0.18, 3 * (i - steps) + 6, -0.12)
  } else if (snare.includes(i) && (!sparse || i >= steps / 2)) {
    play('snare', id === 'baron' && i === 11 ? 0.17 : 0.32, heavy ? -3 : 0, -0.12)
  }
  if (
    !sparse &&
    (sprint || i % 2 === 0 || (score.triplet && strong) || (section === 3 && i % 4 === 3))
  ) {
    const open = i === steps - 2 && measure % 2 === 0
    play('hat', open ? 0.17 : strong ? 0.125 : 0.092, strong ? 0 : 2, 0.3, open ? 2 : 0.58)
  }
  if (id === 'conductor' && stamp) play('track', 0.24, strong ? 4 : -3, side * 0.38)
  if (id === 'boss' && i % 4 < 2) play('track', 0.16, strong ? -3 : 1, side * 0.35)
  if (id === 'kiln' && (i % 8 === 0 || i % 8 === 3)) play('track', 0.25, -7, side * 0.3)
  if (id === 'marshal' && i % 6 === 2) play('track', 0.16, -2, side * 0.4)
  if (id === 'baron' && i === 10) play('snare', 0.14, -3, 0.2, 1)
  if (id === 'digger' && stamp) play('track', 0.17, i % 2 ? 3 : -5, -0.2)

  if (sparse ? i === 0 || i === Math.floor(steps / 2) : stamp || strong) {
    const pickup = measure && i >= steps - 2 && measure % 2 === 0
    const next = lines[(measure % 8) + 1][0]
    let jump = strong ? 0 : 7
    if (id === 'mint' && !strong) jump = i < 8 ? 12 : 10
    else if (id === 'marshal' || id === 'bells') jump = i % 6 ? 7 : 0
    else if (heavy) jump = strong || i % 2 ? 0 : 12
    play(
      'bass',
      strong ? 0.335 : 0.26,
      pickup ? next - 1 : root + jump,
      0,
      sparse ? 4.5 : strong ? 2.35 : 1.4,
    )
  }
  if (chop.includes(i) && !sparse) {
    const upper = id === 'loom' || id === 'mint' || id === 'queen'
    play('mute', heavy ? 0.23 : 0.183, root + (upper ? 24 : 12), -0.37, upper ? 0.88 : 1.6)
    if ((heavy && !pressing) || (!answering && section === 3))
      play('mute', 0.14, root + 19, 0.37, 1.63)
  }

  // The same transport continues across damage gates. Bring in alternate
  // notes first, then the complete answer, then its upper register.
  if (answering) {
    const reply = replies[id]
    for (let j = 1; j < reply.length; j += pressing ? 2 : 4) {
      if (reply[j] !== i) continue
      const octave = sprint && j % 4 === 3 && reply[j + 1] < 36 ? 12 : 0
      const pan = id === 'twins' ? -side * 0.48 : j % 4 === 3 ? 0.32 : -0.32
      play(
        reply[0],
        0.153 + 0.068 * heat,
        root + reply[j + 1] + octave,
        pan,
        pressing ? 1.04 : 1.55,
      )
      break
    }
  }

  for (let j = 1; j < line.length; j += 3) {
    if (line[j] !== i) continue
    const note = line[j + 1],
      span = line[j + 2]
    const loud = span >= 3
    if (breakTime && !loud) continue
    const vol = intro ? 0.312 : loud ? 0.275 : 0.245
    switch (id) {
      case 'twins':
        // First half calls from the left, second half answers on the right.
        play(side < 0 ? 'saws' : 'twang', vol, note, side * 0.53, span * 0.86)
        play('mute', 0.145, note - 12, side * 0.32, span * 0.72)
        break
      case 'oracle':
      case 'bells':
      case 'ghost':
      case 'kraken': {
        const bell = id === 'bells'
        const echo = id === 'oracle' && i >= 12
        const voice = bell ? 'peal' : id === 'kraken' ? 'pipe' : 'glass'
        play(voice, echo ? 0.19 : vol * 0.92, note, side * 0.29, span + (bell ? 4 : 1.5))
        // Pitched metal uses several partials, bowed glass a lower guitar.
        if (bell) play('glass', 0.12, note - 12, -side * 0.3, span + 3)
        else if (!echo) play(id === 'ghost' ? 'pipe' : 'twang', 0.19, note - 12, -side * 0.25, span)
        break
      }
      case 'loom':
        play(note >= 72 ? 'glass' : 'saws', vol, note, note >= 72 ? 0.45 : -0.45, span)
        break
      case 'kiln':
      case 'digger':
        play(id === 'kiln' ? 'drive' : 'twang', vol, note, 0.16, span)
        play('mute', 0.155, note - 12, -0.27, span * 0.85)
        break
      case 'mint':
        play('mute', vol, note - 12, -0.23, span * 0.91)
        play('glass', 0.19, note + 12, 0.3, span + 0.43)
        break
      default:
        play(leads[id] || 'twang', vol, note, 0.12, span * 0.97)
        if (id === 'queen') play('twang', 0.105, note + 12.12, -0.3, span)
        if (id === 'kestrel' && loud) play('glass', 0.137, note, -0.3, span + 1)
        if (id === 'baron' && loud) play('mute', 0.165, note - 12, -0.27, span)
        if (id === 'boss' && loud) play('twang', 0.128, note - 12, -0.32, span)
        if (id === 'conductor') play('glass', 0.111, note, -0.24, span * 0.74)
    }
    // Leave the first downbeat of the drilling riff to the crash and
    // twin guitar parts. The harmony joins on the next accent.
    if (id === 'digger' && measure === 1 && !i) continue
    if (section === 1 && loud && !pressing) play('mute', 0.15, root + 31, 0.31, span)
    if ((section === 3 || sprint) && (loud || strong)) {
      const octave = note >= 69 ? note - 12 : note + 12
      play('twang', 0.124, octave, -0.36, pressing ? Math.min(2, span) : span)
    }
  }
}
