# Buzz Brothers · v0.69.0

On Hard and Overtime, later co-op fights can now send both saws across the car at once. The upper rail responds to where the crew has been flying. Both paths lock when the arrows appear. The opening exchange, earlier stops, Easy, Normal and solo use the previous patterns.

## How to beat the crossing

- Watch the red arrows above you. Let go of fire and press down to drop through the high platform. The gap between the two rails stays open.
- Land on the mint hub of the low saw to halt both wheels and cancel the return. Either pilot can do it, including on the same frame their partner would get hit. If one brother is already down, his rack releases a spare cutter.
- When both bumpers light up, the dotted lines show where the teeth will fly. You get a second to move before launch. The lines stay put even if you switch sides.

The two blades share a single hit per pilot per crossing. All teeth in a return share another. Dashes, armor and invulnerability work as before. The fight keeps its original health, damage per hit, number of rounds and weapon damage credit. Flight affects the pattern, with no checks for player skill, damage taken or inventory.

## Hard co-op rematch

The v0.68.0 fight aimed high mainly at pilots standing on ledges. Recoil could keep a pilot above the moving saws. In the new fight the rack can release its blade when either pilot is high or has spent much of the preceding movement in the air. The upper saw follows the opposite direction. A split return trades the extra fan shots for a second launch point.

The same 576 ordered pairs of evolutions played the same three seeds at leg 18 in each version. Each seat had all six mutations at rank two. The crew had three stacks of each P1 gun family freight bonus plus Split, Echo, Clock, Pierce, Big and Burst. These are the stacked builds from the [original balance test](BALANCE.md), which leave room for other upgrades in a real run.

| Measure | v0.68.0 | v0.69.0 |
| --- | ---: | ---: |
| Clears | 1,679/1,728 (97.2%) | 1,021/1,728 (59.1%) |
| Defeats | 49 | 707 |
| Timeouts at 110 seconds | 0 | 0 |
| Mean combat time across all outcomes | 50.91 s | 51.89 s |
| Mean damage taken per crew | 10.93 | 15.76 |
| Mean pilot downs per crew | 0.79 | 1.33 |

The three seeds produced 338, 323 and 360 clears out of 576. The 576 extra base-gun controls are excluded. Across all partners and seeds, each path had 72 attempts in each seat. P1 determined the freight, so the two seat columns test different gear combinations.

| Evolution | Clears as P1 | Clears as P2 |
| --- | ---: | ---: |
| Quickdraw | 41/72 | 39/72 |
| Redshift | 49/72 | 48/72 |
| Relay | 40/72 | 52/72 |
| Supernova | 44/72 | 50/72 |
| Dragon's Breath | 42/72 | 47/72 |
| Aftershock | 39/72 | 50/72 |
| Corner Pocket | 46/72 | 38/72 |
| Storm Loom | 46/72 | 35/72 |
| Rail Rain | 44/72 | 34/72 |
| Tetherwheel | 46/72 | 36/72 |
| Hitchhiker | 45/72 | 42/72 |
| Scissor Lift | 55/72 | 50/72 |
| Hornet Halo | 37/72 | 43/72 |
| Ripcord | 29/72 | 35/72 |
| Air Raid | 33/72 | 46/72 |
| Sun Skipper | 41/72 | 38/72 |
| Glasshouse | 44/72 | 48/72 |
| Demolition | 43/72 | 45/72 |
| Chainbreaker | 43/72 | 47/72 |
| Stampede | 53/72 | 51/72 |
| Sky Forge | 45/72 | 48/72 |
| Pincer | 34/72 | 34/72 |
| Silver Dollar | 37/72 | 35/72 |
| Hot Streak | 45/72 | 30/72 |

## Additional checks

A separate set of 96 seeds rotated weapons and partners. The faster controllers react to the same visible cues at 55% of the standard delay. The game runs at full speed in both cases. The first 24 seeds were also used during tuning.

| Stacked co-op | v0.68.0 | v0.69.0 |
| --- | ---: | ---: |
| Hard · standard | 94/96 | 53/96 |
| Hard · fast | 96/96 | 69/96 |
| Overtime · standard | 96/96 | 64/96 |
| Overtime · fast | 94/96 | 67/96 |

Another 1,204 attempts used 75 campaign snapshots with the gear and health carried into the fight. The snapshots predate evolutions, so each pilot received a fixed evolution. All 602 Easy and Normal attempts matched the old outcomes, damage, downs, remaining HP and frame counts exactly. So did solo attempts and early stops on higher difficulties. These trials start at the fight and make no retries.

| Campaign co-op seats | Hard before → after | Overtime before → after |
| --- | ---: | ---: |
| Rookie / rookie | 16 → 15 of 38 | 17 → 15 of 38 |
| Standard / standard | 22 → 20 of 38 | 21 → 22 of 38 |
| Fast / fast | 22 → 22 of 38 | 19 → 17 of 38 |
| Fast / rookie | 19 → 22 of 38 | 25 → 23 of 38 |
| Rookie / fast | 16 → 16 of 38 | 16 → 18 of 38 |

The numbers describe scripted pilots. Shared seeds and small samples make individual pair rankings uncertain. In particular the two mixed-seat results vary with seat order. Human reaction, communication and enjoyment still need human playtesting.

## Reproduce

Run from the repository root with Node. The in-memory benchmarks leave saves and desktop input alone.

```sh
node tests/path-bench.mjs --suite twins --n 3 --offset 36 --out twins.json
node tests/twins-bench.mjs --sets 4 --out arrivals.json
node --test tests/tandem.test.mjs
```

For the earlier version, run the first two commands with `--source` pointing to a checkout of `18b96f1` relative to the tests directory. Use different output filenames. Filter the first file to rows whose `id` differs from `base`.
