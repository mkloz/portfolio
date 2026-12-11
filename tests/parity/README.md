# Cinematic visual parity

`npm run test:parity` compares the unchanged prototype with the app. `npm run test:parity:prototype` runs the same raw comparisons between two independent prototype browser contexts. `npm run test:e2e` checks native mobile Classic home and project navigation.

## Run locally

Use the Playwright Chromium installation that matches the locked version. Set `PLAYWRIGHT_BROWSERS_PATH` to an existing matching browser cache or install Chromium with `npx playwright install chromium`. From an isolated worktree, point `CINEMATIC_PROTOTYPE_DIR` at the original `redesign/prototypes/01-process` directory. A checkout containing that relative directory requires no override. The following PowerShell commands run the three modes.

```powershell
$env:CINEMATIC_PROTOTYPE_DIR = 'C:/Users/micha/Documents/Projects/Current/Portfolio/redesign/prototypes/01-process'
$env:PLAYWRIGHT_BROWSERS_PATH = 'C:/Users/micha/Documents/Projects/Current/Portfolio/temp/prototype-preflight/browsers'
node tests/parity/prepare-prototype-fonts.mjs
npm run test:parity:prototype
npm run test:e2e
npm run test:parity
```

The font preparation step downloads the approved reference's Google Fonts CSS and WOFF2 files into ignored `temp/` for prototype self-comparison. Run it once before the prototype command. App mode uses the tracked manifest below and fails explicitly if the port has yet to register its adapter or ship matching fonts.

Playwright launches loopback servers on separate origins, port 43233 for the SHA256-checked prototype and 43232 for the Vite app. The reference server serves only the approved `index.html` and images under its `img/` directory. Both comparison contexts block any external request except the intercepted reference font requests. The Findafew URLs are `/index.html#/work/findafew` on the reference and `/projects/findafew` in the app.

## Evidence and acceptance

The default run compares the full viewport at 1440 × 900 and 1920 × 1080, DPR 1. The raw gate allows at most 0.5% pixel differences with pixelmatch color threshold 0.1 and anti-aliased pixels included. The app switch is visible in raw captures. The two PNGs, unmasked diff, exact checkpoints, coordinates, seed, browser version, font hashes and decode evidence are written under `temp/cinematic/parity/{prototype,app}/required/<viewport>/`. Failed Playwright tests also retain traces when available.

Scenes use the checked-in requirements and diagnostic timings in `checkpoints.json`. Home samples logical `K` starts, middles and scalar beats in outer renderer time, including the warp. The retired caption range beginning at 99 remains recorded and is unreachable with `T_END=16`. Reel captures include the settled row, actual keyboard focus, real pointer movement over its title, image, view action, live action and source action, plus the actual menu for public repositories and the private label and band for Findafew. The project samples exact scroll screens, four logo pointers, both feature-cell pointers and 1.35 screens during the number roll.

Set `CINEMATIC_PARITY_EXTENDED=1` to additionally capture all 259 planned home times and 74 project screen positions. Output goes into a separate `extended` directory. The manifest retains the loader and interaction trace inventory for subsequent native browser coverage.

Playwright pauses its JS clock before navigation and installs the same seed in each document. Explicit ticks settle interactive states using the real JS renderer. Four logo and two feature-cell shots each use a fresh direct project visit, and each reel row starts on a fresh home document. The screenshot step moves finite CSS animations to their specified settled phase and synchronizes any repeating CSS phase to the frozen JS clock. The home, project and number-roll samples preserve their exact JS progress.

Independent switch diagnostics at 1024 × 600, 1440 × 900 and 1920 × 1080 verify the exact accessible name “Classic version”, native Tab reachability, visible focus and the pointer hit region. They select the initially visible control when the same test ID is present in another navigation surface. The diagnostics record the control's pixel impact with its layout reserved under `temp/cinematic/parity/app/switch/`. The 0.5% comparison always uses the raw full frame.

## App adapter and markup

Vite starts with `VITE_CINEMATIC_TEST=1` for the app parity run. Register `window.__cinematicTest` only in the opted-in dev build after the real renderer refs commit. Remove the adapter upon unmount. See `app-adapter.ts` for the callable interface.

Static Playwright visits land in the settled scene with loader entry already complete, as in the reference's WebDriver path. In the same opted-in dev build, the harness provides `window.__cinematicGrainRandom` as a dedicated source for grain so ordinary JavaScript library calls do not change its sequence. Call it only when the real grain effect draws.

- `home.render(T)` seeks the exact outer home time and holds the native scroll mapping while the real hover, focus, cursor and clock-driven motion remain active. `home.release()` restores native scroll ownership and `home.goRow(index)` can drive the real row navigation.
- `project.draw(screens, now)` seeks the exact project scroll progress, positions the real scroll container and paints using its current pointer state. `project.toClient(x,y)` maps 1440 × 900 stage coordinates to a client coordinate pair.
- `getState()` exposes `ready`, `projectReady`, `mediaReady`, and zero-based `activeRow` and `hoveredBand` (-1 outside the focused row or hovered band, respectively). Report the real pointer hit for `hoveredBand`. `mediaReady` confirms the real route's required underway assets including canvas and CSS inputs have decoded. Return other read-only diagnostics for row, clock, loader/overlay/flight phase, coordinates and scheduler activity.
- Give each reel row `cinematic-reel-row-{index}` as its test ID. The title is a heading or has test ID `cinematic-reel-title`. Use accessible labels containing “View project” and “live site” on links and “source code” on the button. Use test IDs `cinematic-reel-image-{index}` for image targets (the live panel at index 0) and `cinematic-reel-band` for the band geometry. Put `cinematic-switch` on the visible and labelled experience control.

## Shared app font manifest

Package 3 supplies `src/assets/cinematic/fonts/parity-fonts.json`, a fixture-only sidecar that stays off the production import graph. Its fields are:

- `cssUrl` contains the exact Google Fonts stylesheet URL in `font-source.mjs`.
- `cssFile` points to the CSS replay file relative to the manifest directory. Preserve the approved reference family names, weight/style, optical sizing behavior and Unicode ranges for each included face. Use the original `https://fonts.gstatic.com/…/*.woff2` URLs in that stylesheet.
- `binaries` maps each WOFF2 URL present in the replay stylesheet to the path of the app's actual self-hosted WOFF2 bytes, relative to the manifest directory. Include the faces and subsets used by the captured content.
- `appFamilies` maps each reference CSS family name to the corresponding app CSS family name, including any namespace. Required keys are `Anton`, `Archivo Black`, `DM Sans`, `JetBrains Mono` and `Newsreader`.

The fixture routes reference CSS and WOFF2 requests from these files, verifies matched canvas font metrics and checks that the app actually transfers the corresponding bytes from its own origin. Reference images are decoded with their original dimensions intact. App readiness checks cover captured DOM, CSS and canvas media, and all observed image and font errors fail the run.
