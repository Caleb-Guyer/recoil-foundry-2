# Recoil Foundry 2

**[Play in your browser](https://caleb-guyer.github.io/recoil-foundry-2/)** · [Full game guide](GUIDE.md) · [Play the original](https://caleb-guyer.github.io/recoil-foundry/)

A solo and local co-op action roguelite aboard a runaway train. Fire down to launch yourself, kick wrecks through a crowd, and stack weapons, mutations and freight as you pick your route.

**Public beta v0.98.2** · [Playtest page and controls](https://caleb-guyer.github.io/recoil-foundry-2/beta/) · [Give feedback](https://forms.gle/e1kuRxt36xFg5Hwd7)

**Try this on the first car.** Fire down with Service, then jump. Your shot skips along the deck as you take off. Fire down over a red tank for a second launch. Later on, kick a wreck into a track saw to send the blade through a crowd.

**[Daily Express](GUIDE.md#daily-express)** · Press Q or Y on the title screen for a ten-leg solo or co-op challenge. Everyone gets the same starting kit for the day. Open **Details** on the results screen to see each pilot’s build and best combinations.

**Shared aim** · Down while your partner is on their last heart? Hold Fire and line up a shot. Your partner can hold **R** (P1), **I** (P2) or **LB** to fire through your sight, even while already shooting. Release the shared trigger to switch back. Tap Kick to point out a route or hold it to guide your partner. The usual rescue returns when your partner can spare a heart.

Your first few minutes matter, even if you stopped at the menu. What made you hesitate? What did you try next?

**Played together?** On the results screen, choose **Feedback** with Q or Y on either controller. Scan the same QR code on both phones, or take turns with the P1 and P2 links. Your optional pair code matches the two replies. You can start another ride while the code is showing. [Get a separate feedback card](https://caleb-guyer.github.io/recoil-foundry-2/beta/pair.html)

Choose **Feedback** on the title, pause or results screen, or use Tab and Enter. The survey opens in a new tab. The game sends no save data or gameplay statistics. The form does not collect email addresses and individual responses stay private.

**Save and controller update** · Save + quit retries an unsaved checkpoint before leaving the ride. If it stays paused, check browser storage and try again. If another tab has changed your save, reload the older tab to see the latest progress. A disconnected controller pauses combat or the pending reward and keeps the other pilot on their own pad. Reconnect, release the buttons and center the sticks before resuming. [More about saves](GUIDE.md#progress-and-saves)

**Main Line** · The first three rivals now build up to their combined attacks over several rounds. Normal gives you a chance to learn the follow-ups before trying Hard on a single attempt. [Read the rival patterns](GUIDE.md#reading-the-follow-ups).

**[Quick stops](GUIDE.md#quick-stops)** are on by default. Fly past every specimen and locker and you can still build combos from ordinary rewards. Express looks for a second way to fight as soon as you evolve your gun. It remembers your last three Express openings so you can keep your favorite loadout and get a fresh start. Shop picks, pins, weapon evolutions and secret routes stay in your hands. Switch **Options → Stops** to **Full** to pick every ticket.

**Weapon evolutions** arrive after leg 3. Each pilot gets three ways to rebuild their gun. Preview all three in motion, then keep one for the ride and every loop. Pause and press **Q** to check which mutations and freight power it up. [See all 24 paths and their combos](GUIDE.md#weapon-evolutions).

**Buzz Brothers** · Fly high in late Hard or Overtime co-op and the second saw can come off its rack. Take the middle or stomp the low hub to jam both rails. [See the Twins test results](TWINS.md) · [Weapon evolution tests](BALANCE.md)

## First ride

Press any key, click the game or press a controller button to open the menu. Choose **Ride solo** or **Local co-op**, then press **Enter** on Easy. Use the arrow keys or click the choices directly. The top-left arrow goes back. At a reward stop, click the pause icon or press **Esc** to take a break without spending your pick.

On a fresh save, press **X** on Easy to choose your own weapon and core. You can move or fire as soon as you depart to skip the launch animation.

Open **[Skins](GUIDE.md#skins)**, choose **P1** or **P2** and pick one of three outfit slots. Click a category like **Helmet** or **Patch** to see every option and how to unlock it. Use the arrows to browse or hold **Shift** and press **Left** or **Right** on a category to cycle through items you own.

Start a loop or beat Overtime to earn an animated **Mythic** set. Equip it under **Design** or mix **Gun skin**, **Muzzle** and **Kick trail** with any outfit. Choose **Title pilot** and **Scenery** for the opening shot. Press **B** to preview it, then click **Save** in the shop or press **Space**.

Each of the 14 regions has its own music. Listen for the extra instruments as a fight heats up, or watch the forge hammer in the Kilns strike in time.

Each boss has its own entrance, phase changes and final animation. The music builds as you wear the boss down. Choose **Boss practice** on the main menu or press **X** to rehearse a fight. Either pilot can skip an entrance by moving, firing or pressing **Enter**.

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Fire | F | K |
| Fire down | S + F | ↓ + K |
| Kick | E | L |

Progress saves in the browser on this site. Local files and other devices use separate saves.

## Build and test

Use Node.js 24.4 or newer. Run `npm install`, then `npm run build` to create the standalone **Recoil Foundry 2.html**. Run `npm test` for the automated tests. The [guide](GUIDE.md) includes controls, progression, balancing tools and performance checks.

Run `npm run test:hud` to compare the battle renderer's small text against the pixel font in headless Chrome. Set `CHROME` to use another Chromium executable.

Run `node tests/service-chrome.mjs ../work/service --routes` for a full-speed, passive Chrome replay with no upgrades. It checks movement and shot timing, then plays four opening levels solo, with two Service pistols, and with Service and Buckshot. Omit `--routes` for just the first seed. Add `--video` to save a silent recording of the game canvas alongside the measurements and stills. The replay uses temporary storage and in-memory controls.

Run `node tests/service-chrome.mjs ../work/solo --arsenal` and `node tests/service-chrome.mjs ../work/duo --arsenal --duo` to play the same Normal opening with all eight base weapons. Each gun gets a solo ride and one ride in each co-op seat. Add `--clips` to record five seconds of each loadout. The report counts hits by trigger pull, so five pellets from one shell count once.

Run `npm run test:storage` for a passive headless Chrome check with an isolated origin. It fills the temporary profile's storage, retries a co-op save, reloads, simulates a controller disconnect and opens a second tab to test conflicting saves. The page uses in-memory controls.

## Publish an update

Run `npm run build -- docs/index.html` from the repository root and commit the updated file along with the source changes. GitHub Pages serves the `docs` folder on `main`. The compiled game is self-contained.

[MIT license](LICENSE)
