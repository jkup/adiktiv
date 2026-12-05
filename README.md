# Adiktiv Arcade

Seven browser games with original art. Each runs on desktop and mobile web with no build step, third-party assets, runtime packages or accounts. A small Cloudflare Worker preserves challenge links in social previews. Gameplay runs entirely in the browser.

| Game | First move |
| --- | --- |
| [Echo Room](echo/index.html) | Collect a crystal. Five seconds later, dodge the ghost replaying your path. |
| [Vault Zero](vault/index.html) | Pick a die. Its face becomes an alarm. Bank or risk another roll. |
| [Slipstream](orbit/index.html) | Hold to orbit, release on green, then hold again to catch the next planet. |
| [Fusebox](fuse/index.html) | Tap a light. Power follows the arrows. Light every bulb within the tap limit. |
| [Ink Bounce](bounce/index.html) | Angle a spring through a hoop. Three center hits launch a rocket. |
| [Gulp! Frenzy](gulp/index.html) | Launch through the jellies, then rewind and turn mid-shot. |
| [Gulp! Classic](gulp/classic.html) | Drop matching fish together to grow a whale. |

## Run and deploy

Serve the repository root with `python3 -m http.server 8187 --bind 127.0.0.1` and open [the arcade](http://127.0.0.1:8187/).

With Node 22, run `npx wrangler@4 deploy` (tested with Wrangler 4.43.0, which supports selective Worker routing) to test and publish the arcade at [adiktiv.jonkuperman.com](https://adiktiv.jonkuperman.com/). For other static hosts, run `node build.js` and publish `dist/` with directory indexes enabled. Links are relative, so the arcade can live under a subpath. All games use the shared recent.js shortcut. The two Gulp games share one folder. The old Classic URL redirects to its new home. Scores and saves stay in the browser on the same origin.

## Playing with friends

Echo Room, Gulp Frenzy and Vault Zero offer daily challenges that reset at midnight UTC. Share a result to send the same starting challenge and a score to beat. Slipstream and Ink Bounce also support score challenges. Classic compares scores across independently randomized tanks. A shared Fusebox board opens separately from campaign progress.

Last played reopens the most recent game and its challenge options. Vault Zero, Fusebox and the Gulp games keep progress locally. The action games start a new attempt. Clearing browser storage clears local progress.

## Test

Run `node check.js` from the root to check the catalog, local assets, return links and all game simulations. Use Node 22 or newer. See the [Gulp notes](gulp/README.md) for the original mechanics.

## Social previews

The arcade and each game have their own 1200 × 630 poster. Challenge links use the corresponding game's artwork. Open Graph and X metadata are in the initial HTML so crawlers can read them without running game code. On Cloudflare, worker.mjs keeps supported challenge parameters in canonical and Open Graph URLs. Static hosting still supports direct challenge links, but its metadata points to each base game.

To redraw the posters, start the local server above and open [the poster studio](http://127.0.0.1:8187/tools/cards.html). Click a poster to download it and replace the matching PNG in `social/`. Check the typography before committing because it uses system fonts. The studio stays out of the deployment. Run `node check.js` to validate the metadata, dimensions and file sizes.
