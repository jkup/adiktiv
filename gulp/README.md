# Gulp! Frenzy

An underwater trick-shot game with a rewind button. Play by opening [index.html](index.html) or serve the repository with `python3 -m http.server 8187`. Any static web host works. No build, packages, downloaded artwork, fonts, audio files, accounts or backend.

## The first shot

Aim straight up through the three pink jellies. You grow into a puffer before reaching the crowned puffer. Now you can eat it. Bend the same shot toward the second crown for a one-shot clear.

- Aim anywhere on the board and release to swim. Eat your size or smaller. Locked fish bounce you away until you grow. Every three bites you grow a tier.
- Every bite in one shot raises the multiplier. Crowned fish pay extra. Each unused shot earns 250 points when you clear the reef.
- **Time bend** works once per reef. Freeze during a shot or rewind the most recent shot, even after a final miss. Scrub back to the split you want. The green dots show the part you keep, pink dots show the part you give up. Aim and release to branch with extra range. Cancel returns to the original path.
- Avoid red spikes. Purple portals preserve your direction. The dotted guide follows the actual simulation, including growth, banks and portals.
- Pick a power between reefs. Reach whale for a bonus and one full reef at maximum size before starting the food chain again.

On the second practice reef, shoot straight up. After passing the first crown, rewind to the gold mark and turn right through the school. Clearing this reef unlocks varied openings for new free dives. Retry keeps the same layout. To revisit the lessons, open the menu and choose Restart, then Replay the two lessons.

**Free dive** continues until you run out of shots. **Daily reef** is a five-reef score challenge with a shared UTC date seed and unlimited retries. Your growth and power choices can change later layouts. The menu switches modes and opens the dive log, where you can equip earned swim trails. Runs and records stay in browser storage. Copy challenge in the menu copies your score and a playable link. Shared free dives have separate saves. Daily links retain their original date. Copying a result never posts it.

Keyboard controls are left/right to aim, Shift for finer movement, Space to launch or freeze, R to rewind or cancel, and P to pause. Use the arrow keys on the rewind slider for precise timing.

The original [Gulp Classic](classic.html) is still playable from the menu. Merge matching creatures, charge the whirlpool and keep the pile below the line.

## Implementation

- `hunt.js` runs the fixed-step shot simulation, aiming preview, seeded reef generator and layout solver.
- `rewind.js` stores lightweight frames and reconstructs the timeline from a single launch on reload.
- `frenzy.js` handles controls, rendering, progression and saves.
- `art.js` draws the reef and creatures. `effects.js` synthesizes audio and draws animated effects.
- `engine.js` and `game.js` power Classic.

Run the dependency-free tests with Node.

```sh
node hunt.test.js && node rewind.test.js && node engine.test.js
```
