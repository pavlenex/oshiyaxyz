# Oshiya

![Oshiya at Shibuya](public/share.jpg)

Production domain [oshiya.xyz](https://oshiya.xyz/) · [Release and domain setup](LAUNCH.md) · [Release review](REVIEW.md)

A single-player, third-person 3D game about getting the last commuters onto a packed Tokyo train. You have five stops to clear. Everyone has to be inside at once, and you must lock the doors yourself. The riders already inside the car squeeze back as you push new people through the doors. Only the waiting passengers count toward your goal. If one tumbles back across the threshold, the counter drops.

## Play

Open `offline/Oshiya.html` in a WebGL 2 browser after building. The offline version includes the code, artwork and fonts. The separate `dist/` directory is the website for GitHub Pages.

Choose **Play now** or press Enter. The clock starts on the first movement, shove or grab. The fictional Oshiya Line visits five Tokyo stations.

After each successful lock, **Continue** resumes at the next stop with a full clock. Clearing Tokyo starts a new shift at Shibuya. Pause and choose **New shift** to go back to Shibuya early. Best times measure the interval from your first action to the door lock. Times, progress, sound and motion settings stay in this browser when local storage is available. If storage is blocked, they last for this page session.

| Action | Keyboard | Alternate control |
| --- | --- | --- |
| Move | WASD | Arrow keys or touch stick |
| Shove nearby passengers | Space | Left mouse button or Shove |
| Grab and drag | Hold E | Hold right mouse button or Grab |
| Sprint | Shift while moving | Push the touch stick to its edge |
| Close the doors | Hold F at the marked doorway | Hold the door button |
| Clear a jam | Tap Space | Tap Shove or press the red door button again |
| Pause or resume | Esc or P | Pause button |
| Restart the current stop | Hold R for 0.6 seconds | Pause and choose Restart stop |
| Mute or unmute | M | Speaker button or sound setting on Pause |
| Reduce screen shake and confetti | Pause and toggle motion | Defaults to the system preference |

Hold Shove for repeated pushes. Get behind a passenger and steer toward the centre of the doorway. For a stronger, more accurate throw, hold Grab, steer toward the doors, then press Shove. If you stand still, you throw in the direction you face. Release Grab to reach for another rider.

### Surviving the rush

- **Passing commuters.** Commuters cross in pairs at the first two stops. Trios join the rush at Ikebukuro and cross more often by Tokyo. Yellow chevrons mark passersby, who never count toward boarding. The runner in the red lane can knock you down. Dodge or shove them. The other runners can nudge you and even knock passengers toward the train.
- **Dropped phones.** A passenger may chase a ringing phone, crouch to grab it or watch someone kick it away. You can still shove or throw them onto the train mid-chase. Only the people count.
- **Crowd surges.** Riders can spill back into the queue as the car fills. Step aside and push them back in. From Ikebukuro onward, two people can fly out at once.
- **Sliding doors.** Once the counter is full, get inside the yellow brackets on the platform. Hold Close for about 0.9 seconds. Releasing early lets the panels spring back. Waiting too long risks another spill.
- **Door jams.** Starting at Shinjuku, a passenger wedges the doors halfway closed. Tap Shove once, then finish closing. The jam holds the panels in place while you switch controls. Holding Shove from the start will not clear it.
- **Departure.** At zero the driver takes over and the train leaves. Even a full train misses the goal if the doors are unlocked. Retry the same stop or return to the title screen.

| Stop | Passengers | Seconds |
| --- | ---: | ---: |
| Shibuya | 5 | 22 |
| Shinjuku | 6 | 21 |
| Ikebukuro | 7 | 20 |
| Ueno | 8 | 19 |
| Tokyo | 9 | 18 |

## Development

Use Node.js 24 with npm. The Chrome check also needs Google Chrome installed. From this directory, install the locked dependencies and run the local development server.

```sh
npm ci
npm run dev
```

Open [the local game](http://127.0.0.1:5173/). Refresh after editing the source. Set `PORT` to change the server port.

- `npm test` runs the deterministic physics, input, scoring and progression tests in Node.
- `npm run build` creates the static site in `dist/` and a standalone copy in `offline/Oshiya.html`. Both directories are generated and ignored by Git.
- `npm run test:browser` exercises the built site in headless Chrome. It serves the output under `/oshiyaxyz/` to catch broken paths on a project URL.
- `npm run test:controls` exercises the standalone HTML in Chrome, including mouse throws, result screens, graphics recovery and saved preferences.
- `npm run verify` runs all four steps in order. GitHub Actions runs it on branch pushes and pull requests into `main`. Only a passing push or manual run on `main` can publish.
- `node scripts/balance.mjs` optionally compares stationary, aimed and chase inputs over 390 simulated stops. See [the review](REVIEW.md) for interpretation.
- `src/shell.html` contains the title, instructions, SEO metadata and structured data. `public/` has the cover rendered with the game models, social preview, icon and crawler files.

## How it works

- `src/physics.js` solves articulated bodies at 60 Hz. Each character has 13 mass points, a set of distance constraints, sphere contacts and spring-damper pose targets. Impacts temporarily weaken those targets so the character can tumble before regaining balance.
- `src/game.js` handles controls, grabs, shoves, boarding, crowd surges, door timing and the five-stop sequence. The tests use the same game loop as the browser.
- `src/traffic.js` controls the passing commuters. `src/phone.js` handles dropped phones, kicks and retrieval. `src/cabin.js` models the rows of riders inside the train and their response to incoming passengers.
- `src/world.js`, `src/art.js`, `src/people.js`, `src/lane.js` and `src/station.js` create the camera, lighting, instanced character models, platform and moving doors. Scenery and textures are generated in code.
- `src/main.js` handles the interface, inputs and fixed-step loop. `src/pose.js` interpolates rendered poses between ticks. `src/save.js` validates local progress and settings. `src/audio.js` synthesizes chimes and impacts with Web Audio.

The build embeds the license notices for Three.js, Anton and DM Sans. Japanese characters use the available system fonts.
