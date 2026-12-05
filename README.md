# Adiktiv Arcade

Seven browser games with original art. Each runs on desktop and mobile web with no build step, third-party assets, runtime packages or backend.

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

With Node 22 and Wrangler installed, run `wrangler deploy` to test and publish the arcade at [adiktiv.jonkuperman.com](https://adiktiv.jonkuperman.com/). For other static hosts, run `node build.js` and publish `dist/` with directory indexes enabled. Links are relative, so the arcade can live under a subpath. Each game folder contains its own runtime assets. The two Gulp games share one folder. The old Classic URL redirects to its new home. Scores and saves stay in the browser on the same origin.

## Test

Run `node check.js` from the root to check the catalog, local assets, return links and all game simulations. Use Node 22 or newer. See the [Gulp notes](gulp/README.md) for the original mechanics.

## Social previews

The arcade and each game have their own 1200 × 630 poster. Challenge links use the corresponding game's artwork. Open Graph and X metadata are in the initial HTML so crawlers can read them without running game code.

To redraw the posters, start the local server above and open [the poster studio](http://127.0.0.1:8187/tools/cards.html). Click a poster to download it and replace the matching PNG in `social/`. Check the typography before committing because it uses system fonts. The studio stays out of the deployment. Run `node check.js` to validate the metadata, dimensions and file sizes.
