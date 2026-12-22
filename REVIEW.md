# Oshiya release review

I checked the production repository `oshiyaxyz` at commit `b3bebca` and compared it with the revised build. Several findings appear to come from an earlier revision. The production copy started with 19 tests, a working title screen and manual door locking.

## What held up

| Finding | Evidence and resolution |
| --- | --- |
| Mouse grabs and throws | Reproduced both button orders in Chrome. A second button could be missed, and releasing both could leave an action active. Each button now has independent mouse down and up handling, including releases outside the canvas. The browser check boards a rider with a right-hold and left-click and tests release order. See [MDN on mouse button events](https://developer.mozilla.org/en-US/docs/Web/API/Element/mousedown_event). |
| Space skipped results | Reproduced a held Space continuing through the shared results panel. Gameplay repeats and the matching release are consumed. A fresh press works immediately, so no arbitrary delay is needed. |
| Restart and Command | R was an instant reset and cleared held movement. Restart now takes a 0.6-second hold. It keeps movement and clears action buttons. A Command shortcut clears the input state defensively. I tested the reset path in Chrome. I did not reproduce a native macOS missed key release. |
| Excessive aim assist | Throws previously used the door direction regardless of facing. Movement now sets aim, with facing as the fallback. Aim assist still helps when pointing toward the opening. Idle misses lose the forward kick and stationary repeats have shorter reach. There is no mandatory grab delay. |
| Long arms | I measured excess stretch during grabs, though I did not reproduce a threefold extension in the stationary sample. A final reach correction allows some grip slip under tension and reapplies collision bounds. A regression test covers rapid changes of direction while dragging. |
| Graphics interruption | The earlier build already paused an active stop on context loss. It still allowed resume before recovery. The game now stops simulation and rendering during loss, blocks input, shows a recovery dialog and discards elapsed wall time. Chrome's WebGL loss and restoration extension exercised the full path. |
| Sound and motion | The speaker was disabled under the pause panel. Pause now has sound and motion controls. System reduced motion supplies the initial preference. Audio startup tolerates failure and retries a suspended or interrupted context on interaction. See [MDN on audio states](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/state). |
| Progress and replay | Locking the doors saves the next stop and best elapsed time. The title offers Continue after a partial shift. Pause offers New shift. Sound and motion persist. Saves are local, validated and optional. A blocked storage API falls back to memory. [Storage behavior for local files](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) varies by browser. |
| Phone layout | HUD text could shrink too far and icon sizes varied. Station and score labels now have a 10 CSS pixel minimum before scaling. Pause and sound have 44 × 44 minimum hit targets. Checks include 320 × 568, 390 × 844, 568 × 320 and 844 × 390. |
| High refresh rates | Rendering now interpolates articulated bodies, passing commuters, held and loose phones and the camera target. The solver runs at 60 Hz. A unit test checks the intermediate pose and ensures rendering leaves physics untouched. |
| Security policy | The build now emits a restrictive [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP) for both builds. It hashes inline code and styles where needed, restricts site assets to the same origin and disables network connections from scripts. Browser tests capture policy violations. |
| Line branding | The train did show JY and Yamanote Line. It now shows OS and Oshiya Line (押し屋線). The five real Tokyo station names remain part of the setting. This is a creative choice, without a conclusion about trademark clearance. |

## Claims that did not match the production copy

| Claim | What the repository showed |
| --- | --- |
| No WebGL gives a blank page | The title loads before the renderer. The existing failure handler keeps the title and guide usable and displays a WebGL message. A new Chrome check simulates unavailable WebGL with blocked storage and checks that the clock stays hidden. |
| Button mashing wins | It could fill the train surprisingly often. Reaching the doorway and holding Close are separate win requirements. Shinjuku onward also requires clearing a jam. Neither build awarded a win to the stationary input sequence. |
| Every frame uploads the entire instance buffer | `Batch.end()` in `src/art.js` already restricts matrix and colour updates to the occupied prefix. In a Tokyo sample with 25 cabin riders and 10 active bodies, the original and revised versions each marked 111,948 of 2,006,400 allocated bytes for updates. This measures the requested ranges, without measuring actual driver transfers or initial allocation. |
| Full-speed rendering while paused | The existing frame scheduler stops on pause, win and loss. A resize or resume can request a frame. |
| Resolution never recovers | `World.render()` already raises resolution when 60 frames take less than 1.22 seconds and lowers it when they take over two seconds. These thresholds still need physical-device profiling. |
| Missing start screen, throw instructions, icon or social metadata | The title, one-sentence introduction, touch throw instructions, icon, Open Graph, Twitter card and structured data already existed. How to play now explicitly says to aim toward the doors. |
| No browser tests or CI | The existing workflow ran physics and Pages browser checks on main and pull requests. It now checks every branch push and also exercises the standalone game. Publishing remains limited to successful main runs outside pull requests. |

## Gameplay comparison

Run `node scripts/balance.mjs` to repeat 390 stop attempts. Each strategy supplies ordinary game inputs. These results apply only to the scripted controls. Human win rates may differ.

| Input strategy | Original | Aimed throws | Aimed throws with lighter traffic |
| --- | ---: | ---: | ---: |
| Stationary, filled the car at least once | 84 / 150 | 36 / 150 | 27 / 150 |
| Stationary, won the stop | 0 / 150 | 0 / 150 | 0 / 150 |
| Turned toward the train, locked the doors | 119 / 120 | 118 / 120 | 119 / 120 |
| Chased the nearest rider while holding Shove, locked the doors | 115 / 120 | 2 / 120 | 1 / 120 |

With the lighter traffic schedule, five full stops spawned 72 passersby instead of 97. Shibuya and Shinjuku each had 12, Ikebukuro and Ueno each had 15, and Tokyo had 18. Each stop had three knockdown warnings, down from four. Packing the car early can stop crossings sooner.

The stationary controller steps forward for 0.2 seconds, holds Shove and cycles Grab every 0.25 seconds. It never uses Close. Stationary fills fell at four stops. Shibuya went from 16 to 17 in 30 attempts. Stationary shoves can still catch riders who walk into reach.

Both steering controllers seek the doorway and try to lock the train once it fills. Each runs with eight starting waits and three reaction intervals from 0.2 to 0.4 seconds. The chase controller keeps pointing at a passenger even when that means throwing them away from the train. Its old success depended on the game reversing those throws automatically. The change makes that play style much less effective. The game now gives a short aiming cue the first time a backwards hit sends a rider away during normal play. Turn toward the doors before pressing Shove.

All five time limits remain at 22, 21, 20, 19 and 18 seconds. The early stops leave time to learn the controls. I kept instant throws, existing passenger counts, surge schedules and jam rules. A random seed, shorter stops and an endless mode are optional design changes. The repeatable schedules help with practice and comparison. Crossing lanes respond to player position and surges can also trigger at boarding thresholds.

## Verification and release limits

- The original release review ran `npm run verify` on Node 24 and Chrome. It checked the Pages project path and standalone controls. The tested axe rules reported no violations on the title, guide or pause panel. This only covers the tested HTML interface. The traffic update passed 27 Node tests, including a new test for the spacing of knockdown warnings and commuter counts at all five stops.
- In an additional playthrough I completed Shibuya by keyboard, cleared a jam in Shinjuku with emulated touch, reloaded to Ikebukuro and started a new shift. I checked the timeout and retry sequence. Chrome used software WebGL. I did not verify physical Android or iPhone performance, audio interruptions on iOS, hardware 120/144 Hz displays, Safari or Firefox. I did not independently repeat the other review's 400 random games.
- The production JavaScript is about 148 KiB gzipped. The estimated initial transfer is 482 KiB including HTML, JavaScript, the icon, cover and fonts, with text assets gzipped. This is a local estimate.
- `npm audit` reported zero known dependency vulnerabilities and `actionlint` passed. Those checks do not certify every aspect of security. The game uses local saves and has no shared leaderboard. A player can alter a local clock or local best time. Keep these records private to the browser. A future competitive service would require independent validation.
- Third-party notices remain embedded. No project-wide license grant was chosen on the owner's behalf. The line sign change is a branding decision. Commercial rights and licensing remain owner decisions.
- All commits are local. GitHub Actions, public DNS, TLS and search indexing require live setup. No site or API was deployed.
