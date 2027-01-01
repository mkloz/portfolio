# Decision log

Newest first. Each entry records what was decided, why, and what it replaces. Every session and subagent reads this before proposing changes. It lived in the untracked `redesign/` folder until 12 Dec 2026.

---

## 1 Jan 2027 (afternoon): The portrait goes off like a firework

Asked for: "I dont like the profile click animation. make it break into parts(skills) and drop down or explode into different sides like fireworks." Both are in it. It replaces the ring of skills round him, in which he himself stayed whole.

| Decision | Why | Source |
| --- | --- | --- |
| Pressed, he draws in for a moment and goes off: the photo is gone from the pointer outwards, and the words he is set in shoot away. 60 whole names are the rays, spread evenly round the pointer on two lengths; the others burn out at once. | "Break into parts (skills)", "explode into different sides like fireworks". The rays first set off from where each word stood, and were thick on one side and thin on the other. | User request, review |
| 12 skills open large, clear of each other, the columns and "Let's talk", and no ray is seen over those. Each press opens others. | 18 of them lay over the contacts. | Review |
| They drop one after another, bounce, and lie on each other at the bottom. Then each is pulled up again and breaks into the words of a few of his lines, from the shoulders to the hair; the photo comes back last. 3.3 s in all. | At first they left the page, it stood empty, and the words came up in a heap: "fix it" after a review. What fell is now what he is made of again. | User request, review |
| MK behind him goes dark for it, and lights up again once the photo covers it. The pointer's glass is gone for the first third of a second. | White words on white letters were lost; the glass kept his outline with nobody in it. | Review of the film |

## 1 Jan 2027 (later): Nothing waits for the graphics card in the middle of a scroll

Asked for: "optimise the page to the best of your abilities". Measured on the user's laptop (Iris Xe, 1920 by 945 at 125%), where each frame has 6.9 ms at 144 Hz. Most frames of the film take it 1 to 4 ms of script and 0.3 to 6 ms of drawing, so what was left were single frames in which the page waited. The look is the same.

| Decision | Why | Source |
| --- | --- | --- |
| The pictures' canvases are made at the size of the window, or what came over the letters so far, and never smaller again. | A canvas that changes size costs about 3 ms; it did so up to ten times as the row opens, and again all through the projects. | Measured |
| The pictures round the app go to the graphics card one in a frame, into room that is made under the loader; their smaller copies are made once, at the end. | The first of them took 13 ms, and all of them came at once, mid-scroll. | Measured |
| The room for the solid blocks is made while the paragraph before them stands still. The skills' shaders are the first thing done once the hero has played in. A program looks up its uniforms as soon as it is linked. | 5 ms, 8 ms, and a wait on the first drawing of each. | Measured |
| At the start everything is set before anything is read (`lay` in `home.tsx`). A part does not measure itself as it mounts, and the app's words are read while the page is idle. | The film was laid out five times over, now once: the longest task at the start went from 133 to 90 ms, and the time the page is held up from 200 to 105 ms (median of five, cloud machine). | Measured |
| Left alone: the dust, the grain and the sway at rest, and the length of the loader. | They are the look. At rest it is some 30 small frames a second, and after 45 s without a movement the drift stops. | Judgement |

## 1 Jan 2027: Fewer easter eggs, and a portrait that is blown off

Asked for: "I dont like that we have this many easter eggs on the main page"; from the proposal, "Remove break build, throw table, type mykhailo, cutting skills. Also the portrait breaking appart looks bad - rework it in the loop - review, fix, review...".

| Decision | Why | Source |
| --- | --- | --- |
| Gone, with all that only they needed: breaking a check of the build, throwing a table, typing the name (its glass and the cards that came round it too), cutting "Skills" (`word-cuts.ts`). 12 are left in the film. | Too many. | User request |
| A table still gives to the hand and swings back, but less and less the further it is drawn, and cannot be thrown. A press on any letter of "Skills" sends its full stop over the word. The checks show their commands and are not pressed. | What the glass goes round answers a press. | My design |
| The ribbons show the strum once, not three times. | While it plays, that section costs about half as much again a frame. | Measured |
| Pressed, the portrait no longer plays its scene backwards. A wave from the pointer blows the names of the skills off him, the photo stays whole under them, and some sixteen of the skills go round him on a leaning ring: small and dim over his head, large over his chest (`portrait-blast.ts`). Then the letters close over him from the outside in. | It went to specks, which were lost over the white "MK", and he was gone. | User request, my design |
| Single letters in the air, and then all 50 skills, were tried and dropped. | The first was clutter, the second a tag cloud. | Review of the film |
| The glass on an easter egg has a little warm light in it, one colour, and on all of them, found or not, the ribbons too (`.is-egg`, `--egg`). The red and the blue side are gone. | "Choose other colors… maybe just one… barely different from the normal one", "not across all of the eggs": a found one had lost it. | User request |
| The pointer's glass lets go of him while they fly. | It bent the words at his edge. | Review of the film |

## 30 Dec 2026 (evening): An easter egg is no link, and a match that is started is finished

Asked for: whether the bubble of an easter egg should look different "to show that it is not another link"; first in "rainbow", then "color layering colors. and it should be barery visible not this much overwealming". And on a screenshot of the matching: "fix this. rerun or match as. dont work".

| Decision | Why | Source |
| --- | --- | --- |
| On something still to be found the pointer's glass has a faint red side and a faint blue one, the colours the layering had (`.is-egg` in `cursor.css`, `glass-split` in `line-rim.ts`). Links stay clear, and so does an egg once it is found. | A link and an egg had the same glass. | User request |
| Round something as large as a letter of the name the two sides are a quarter as strong as round a word. | "Too noticeable and colourfull on big items." | User request |
| Only the edge of the glass has them. Nothing that is read comes apart. | The layering on text was "unreadable", and stays out. | Earlier user request |
| Nothing calls with a ring while the pointer is on it. | It has been noticed. | My review |
| A match the visitor starts plays to its end wherever the page stands, and what it found stays until they scroll back from there (`match-run.ts`). | A run was held to how far the scroll had the matching: in the first half of the section a press showed the controls for a second, and then all of it went. | User report |
| A press on the grid looks at where it lands, not at where the pointer was last seen to be. | After a run, with the mouse held still, the next press did nothing. | My review |
| The word for a press on a pair stands under the pointer. | It covered the score. | The user's screenshot |

## 30 Dec 2026: Easter eggs that are found

Asked for: "most of the easter eggs on the main page are hardly discoverable [...] as well as easter eggs counter list in the bottom. lets make those eggs more discoverable, and once one of them is discovered it goes in the bottom right corner to show that there is more in the list. also cross the discovered eggs in the list. [...] letters highlights like in the name or skills which do a basic jump on the click - improve it into something more advanced. also I think we can add more cool easter eggs."

| Decision | Reason | Source |
| --- | --- | --- |
| Whatever is still to be found and lies still in the window sends out a ring, and the next time two or three words beside it, four times a visit at most and one thing at a time (`secrets/beckon.ts`). It is the ring that the list leads to things with. | One sign for all of them: answered once, it is known anywhere. | User request, my design |
| What the film draws itself shows itself: the Z of the name hangs loose, a stroke goes through "Skills", a hand runs over the ribbons. | A thing that looks as if it could be touched needs no words. | My design |
| A find is captioned as before, and then flies into the bottom right corner and stays there as the count. The first one says how many are left. The count opens the list wherever the visitor is, over a page that steps back (`secrets/corner.tsx`). | "Once one of them is discovered it goes in the bottom right corner to show that there is more in the list." | User request |
| There is one list for both versions and all pages; the footers only count and open it. Found lines keep their clue and are crossed out, one after another as it opens. | "Cross the discovered eggs in the list." Two lists that say the same were one too many. | User request, my design |
| A pressed letter of the name comes off the wall, falls, turns over its corners, lies on the others, and can be thrown. After a while they go back up; as the film goes on the floor opens (`hero/loose-letters.ts`, `lib/cinematic/tumble.ts`). Typing still plays them as keys. | "Improve it into something more advanced." | User request, my design |
| The letters of "Skills" are cut where they are pressed or along a stroke, and close again; one stroke through all six takes the top off the word (`bridge/word-cuts.ts`). | The same press does something else here, as the visitor has seen the first. The cut is that of the portrait in the simple version. | User request, my design |
| New to find: the last name off the wall, "Skills" cut in half, the ribbons strummed, the portrait at the end taken to pieces, and HIRE typed anywhere, which answers "Good idea" and leads to the contacts. | "Add more cool easter eggs." Each is something one would try there anyway; the last says what the site is for. | User request, my design |
| Letters keep clear of the count in the corner, from the find on: they lie beside it, and nothing stands on the place kept for it (`Tumble.block`). | In the review film the Z lay under the count and read as a 7. | Review of the film |
| The letter that hangs goes with the name, and comes loose again whenever the visitor is back at it, until the last name has been off the wall. Rings wait three and a half seconds after a press or a key. | Scrolled past once, the sign was gone for good; and nobody should be called away from what they are doing. | Review of the film |
| What the letters fall by and are cut with loads after the film. | The film's own script stays within its budget. | Budget |

## 25 Dec 2026 (night): Never an empty frame

| Decision | Reason | Source |
| --- | --- | --- |
| The strips' pictures are printed in dots while the loader still shows, the middle ones first, and a piece of the work waits for an idle moment no longer than 40 ms. | Loaded early, they still were printed only a few seconds after the loader, in idle moments a film at 144 Hz hardly has: whoever scrolled quickly met frames covered by an empty canvas. | User report: screenshot |
| Until its dots are printed, a picture shows itself, and the dots come up over it. A canvas that is printed again for another size keeps what it shows until the new print is whole. | However slow the computer, there is something to see. | Follows from the above |
| Among the projects the dust goes by with the reel as it turns, and not with the scroll. | The scroll is put in the middle of a project in a single frame, unseen in the pictures; the dust, which followed the scroll, jumped by up to 200 pixels. | User report |
| Once the film has had the window it asks for, it stays down to 800 by 450. Zooming in is told apart by the size of a pixel and still leads to the simple version, and so does a window that was small from the start. | "Why cinematic mode switches to simple one on devtools open?" | User question, fix approved |
| In a window lower than 520 pixels the marks of the chapters stand on the foot of the menu, closer together. | At 400% on a 4K screen the first of them lay over "Simple view", and the names ran into the foot. | Audit, fix approved |
| `mkloz.com` leads to `www.mkloz.com`, and `security.txt` is published with the rest. | The site had two addresses; the file was left out of the build that is deployed, as its folder counts as hidden. | Audit, fix approved |

## 25 Dec 2026 (late evening): As many frames as the screen shows (branch `order`, not live)

Asked for: "dive deep into optimisation and optimise to the point of deminishing returns. I dont want it to lag", "Images on first load loads too late. prefeatch them if posible (images from section 3)", on the four boards of the simple version: "also fix and polish those", and on the stack: "make layer highlight on hover. also it should be clickable not just when animation at certain state progress".

Measured on the user's laptop (Iris Xe, screens of 130 and 144 Hz), as none of this can be seen on a machine that draws by software: there a read-back costs nothing and everything else too much.

| Decision | Reason | Source |
|---|---|---|
| A small canvas that is read back at once lives in main memory (`willReadFrequently`), as the glass's maps do (`glass/glass.ts`). | On the graphics card each read waits for all the card has to do: 10 to 29 ms, up to twenty times a second as the pointer crosses words. It was the longest hold-up of all. | Found by measuring |
| The picture in front of the name has a canvas of its own, and each of the two is no larger than what is on it (`pictures/picture-stage.ts`). It replaces one canvas copied to another in every frame. | The copy took longer than all the drawing: at 4K 80% of the frames came late, and none do now. | Found by measuring |
| The ribbons of the skills and the letters in the air are drawn with WebGL (`skills/ink-gl.ts`). The portrait's canvas holds only what has landed, and is as large as the portrait. | A browser works large curved shapes out on the processor and uploads them, in every frame: 25 to 45% of them came late there. | Found by measuring |
| In the space, what is solid is drawn first, the nearest first (`Pile`, `space-gl.ts`). | Three windows' worth of tables and shadows were drawn as the camera goes in, and then covered by the board over them. | Found by measuring |
| What the film would work out on the first frame of a section is done ahead in pieces of a few milliseconds (`cinematic/pieces.ts`), and waits while the visitor scrolls (`whenIdle`). Each shader draws once where nobody sees it. | In one piece it was a hitch of its own. | Found by measuring |
| How finely the space and the pictures are drawn follows the screen: a machine that cannot fill a 144 Hz screen gives up samples nobody misses, and pixels only when movement stutters (`cinematic/pace.ts`). | "Slow" was 21 ms, which on a quick screen is three frames. One long frame counts for little, as before. | My design |
| The strips' pictures are asked for as soon as the loader has its own, and printed once the first screen has played in; the build's come after them. Not with Save-Data. | They were asked for when the projects were on screen. A visitor who scrolls at once is there in three seconds. | User request |
| Under the pointer a board, what lies on it and its name light up, and the others step back; the pointer says "Play". It can be pressed from the moment the boards come apart until the camera is well inside; from there the film goes back to the layers first. A press while the page still rolls counts. | It answered within 340 px of the scroll, and only the name showed it. | User request |
| The four stills of the simple version's build are drawn anew: everything stands inside its board, with even margins, on one grey until it is pointed at; the 127 tables lie in rows; the pipeline ends in two places, as the note says. They fill their cells. | Tables, keys and icons hung over the edges, one board was white and three dark, and at their size on the page the details were lost. | User request |

## 25 Dec 2026 (evening): Every device, every browser, and what a visitor does not notice (branch `order`, not live)

Asked for: "polish it across every device, every browser support, accessability, seo and other things which user normaly will not even notice unless it relates to him", and meanwhile on screenshots: "also work on the API layer animation", "those bg blocks teleports", "move bottom ones sepparate to the bottom on the screen", "there should not be elements which wraps but on click do nothing", "bg images should be grayscale(at least some of them here). data has too much tables in the bg", "polish those images position and transition animation … too many of them on the hero … make my image expandable … I dont like the text near it", "not cleaner transition to projects but rather from loading".

| Decision | Reason | Source |
|---|---|---|
| The loader's row opens into the first screen. The six cards beside the photo are the six pictures of the hero from the start: each goes from its place in the row to its place round the name, the photo goes down to its own, and the name comes up meanwhile (`FloatingCards.open`, `use-loader-handoff.ts`). The page takes the cards over in one frame, so size, crop, colour and grain must match: the grain lies over the loader too. | All thirteen cards used to fold up behind the photo, the screen was empty for a second, and then other pictures came out of the middle. It takes two seconds less now. | User request |
| Six pictures round the name, one of each project, in a ring with an empty middle, and in the loader in the same order from left to right. | "I think there is too many of them on the hero." Without the far ones none has to fly past the eye. | User request |
| The photo opens large and goes back at a click, at Escape or at the wheel. There are no words beside it. | User request. | User message |
| Pictures that hang behind something are black and white, in the build and on the projects' pages. | Colour is for what is in front. | User request |
| Seven tables hang in the dark behind the ones that are read, at the edges. The other hundred come out of it on their way to the map. | "Data has too much tables in the bg." | User request |
| Requests fall through the API as rods: each lights its routes, wakes its module and ends in that module's tables (`process/traffic.ts`). | The layer showed numbers and nothing moved between the layers. | User request |
| The loose keys round the stack move with the scroll and with nothing else. | They were tied to the build's own time, which jumps when a layer is opened. | User report |
| Whatever the glass wraps answers a press, or the glass does not wrap it. A word sends a wave out, a table hops, a repository is pushed again, a pair of people is matched, a skill makes its list hop. | User request. | User message |
| The projects' pictures are never drawn with fewer pixels than an ordinary screen has (1.25 to a CSS pixel, as on most Windows laptops), one long frame does not count as a slow machine, and on a dense screen they are drawn once more for good when they lie still (`pictures/picture-stage.ts`). | "What is wrong with images quality." A few hitches while loading put them at the lowest step for the whole visit. | User report |
| `:hover` inside `:is()` inside `:has()` is not used, what fades to nothing is also hidden, and a click without a pointer type counts as the keyboard. | Safari does not follow the first and can leave a transparent layer drawn; Firefox gives such clicks a `detail` of 1. | Found in the browsers |
| Each page says of itself what it is, in its title, its data for search engines and its own 1200 by 630 picture for link previews, and holds its whole text for readers without scripts (`scripts/discovery/`). | The pictures were WebP, which LinkedIn does not show, and the text without scripts was a bare list. | Found in review |
| Only the document has the structured data; the script takes it away on the way to another page. | A crawler reads the document of each address. In the bundle it was read by nobody. | Found in review |
| A page that does not come loads the document again, once, and then asks. | After a release an open page asks for files that are gone. | Found in review |
| Words that are drawn letter by letter, names and code stay out of a browser's translation. | It broke them into pieces. | Found in review |

## 25 Dec 2026 (afternoon): The new order made ready to go live (branch `order`, not live)

Asked for: "next i want to work on the microinteractions, easter eggs and everything that needs to before the production release", and on screenshots: "fix this thin line unser the MK letters", "I dont like how those two are next to each other. remove name from there. also get in touch button does nothing", "the drop idea is great but after that it can be better", and on the glass taking the shape of large pictures: "maybe it should be slower."

| Decision | Reason | Source |
|---|---|---|
| The drop lands flat on something dark and sends out one wave (`bridge/wave.ts`). The wave uncovers the words and both strips from the middle outward, and everything it passes comes up, bobs and lies still. A droplet is thrown up behind it and comes down as the full stop of the sentence. It replaces the small pictures that flew out of the splash. | "The drop idea is great but after that it can be better." One cause and one direction read more calmly than fourteen pictures on fourteen paths, and nothing has to fly through the words. | User report, my design |
| The glass takes its time over something large: from a diagonal of 300 px to one of 900 px it slows to about a third of its pace, and does not go past the shape. Small things keep their speed and their bounce. | "Not sure how I feel about taking the shape of the huge and big items - maybe it should be slower." | User report |
| A page with Back has no name beside it. The name still leads home from pages without Back. | "I dont like how those two are next to each other." | User request |
| "Get in touch" leads to the contacts (`/#contact`) from every page and in both versions. "Let's talk" opens the mail program and also copies the address, and says so. | A `mailto:` link does nothing visible on a computer without a mail program. | User report |
| The footer's MK is on a layer of its own. | A line of old pixels could stay at the edge it is cut off by. Not reproduced here; the cause is my best reading of the picture. | User report |
| The side menu opens the build into its four layers, and pressing one plays it. The slider over the build's progress is gone. | The build is one move now, and there is no long way to scrub through. | My design |
| A find in the build plays the layer that it is in, and holds there until it has been tried. | Its place is no longer on the scroll's way. | My design |
| The letters of "Skills" come up to the pointer and go down when they are pressed, and their full stop, pressed, runs over them and back (`bridge/word-run.ts`). | The word stood there and did nothing. | My design |
| Only a key that scrolls pushes the reel. | "Projects" pressed with Enter from further down stopped at the fourth project, with the focus nowhere: the key was taken for a push by one row. | Found by a test |
| The visual check names its places by the score's beats, not by the film's old time. | The scenes are in another order. | Found in review |

## 25 Dec 2026: The build makes each move once (branch `order`, not live)

Asked for: "when it comes to the build section - I dont like that we repeat the same actions twice -zoom out, focus, zoom out, focus, zoom out, fade."

| Decision | Reason | Source |
|---|---|---|
| The app opens into its layers once, the camera goes in on the matching once, and does not come back out. | User direction. The second stack, the app being made and going live, and the layers sliding away are out of the scroll. | User message |
| The group of six becomes the word: its six columns close up into six bars, go to the places of the six letters of "Skills", and the letters are cut out of them. "Run again", as white as they are, draws in to a ball and jumps to the end as the full stop (`process/group-word.ts`). | The next section grows out of the last picture of this one, without a fade and without a cut. | My design |
| The app being made still plays when Interface is pressed. | It was stripped from the scroll, not from the site. | User message, 10:04 |

## 25 Dec 2026: No standstill between the skills and the footer

Asked for: "there is a small freeze when we switch from skills to footer(I think it is coused by the text of profile photo render".

| Decision | Reason | Source |
|---|---|---|
| No rule goes from `:has()` down to something else (`.menu:has(…) .label`) in anything that is always on the page. The menu sets a value of its own (`--named`), and its labels read it. | Four such rules in the side menu had the browser style the whole page again for every piece of text that changed anywhere on it: 1,900 boxes, among others for the first tick of the footer's clock, while the letters flew. | Measured |
| The footer is hidden with `content-visibility`, its layout is made ahead while the page is idle, and a shield over it takes the pointer until it has come to rest. | `visibility` and `pointer-events` are inherited, so each switch styled all of it again on the frame it came in. | Measured |
| The portrait's canvases and photo are made and drawn once ahead, a piece for each idle moment, and again when the photo or the face arrives or the window changes. | They were made once, or not at all if the photo was late, and were first really drawn on the frame the letters set off. | Found in review |
| The photo lies whole under what is left of the letters. | Two masks and a cutout did the same work for every frame. | My design |

## 25 Dec 2026: The whole code read again, for speed and for order

Asked for: "run an optimisation and codebase perfecting loop - to polish the code quality according to the best practices as well as optimise the animation and interactions as well as app in general". The look was to stay as it is, so every change was compared with the released site picture by picture, with the page's clock held.

| Decision | Reason | Source |
|---|---|---|
| The space behind the film smooths its edges and keeps depth only in the scenes with solid blocks. | It took half of every frame, and in the scenes with pictures up to nine tenths, for edges those scenes do not have. | Measured |
| The glass at rest is not drawn. Whatever its drawing depends on must be in `parts` in `cursor-glass.ts`, or it will not follow. | A pointer lying still made 420 changes to the page in 60 frames. Now it makes none. | Measured |
| On a project's page a frame first reads, then moves things, then lets the glass follow, then draws. | Reading after writing made the browser lay the page out several times a frame. | Measured |
| The rim along a line stays in the page, and the pointer's words are written into the text that is there. | A node added or removed restyles everything that a `:has()` rule can see. | Measured |
| Sections out of sight are written once and then left alone. A section whose children have their own `visibility: visible` hides them itself before it stops drawing. | A jump draws once and skips their way out, so they went on taking clicks and Tab. | Found in review |
| The canvases of the skills and of the matching have pixels only while they show. | An empty one as large as the window was one more layer over the whole film. | Found in review |
| What moves by itself in the build, the calls between the layers included, stops 45 s after the visitor does. | It kept a computer busy for nobody. | My design |
| The reel scrolls the page at the end of the frame, after all writes. | It forced a layout in the middle. | Found in review |
| Reduced motion is switched off once, in `style.css`. Other blocks change only what is not motion. | The same switch stood in many files, and one of them had been dropped by the minifier. | Found in review |
| The effects on the pictures of skills and tools are CSS, and the lens on a project's picture is a ring in the page. The WebGL library behind them is gone. | They used a canvas feature that Chrome has renamed, drew nothing, and hid the CSS that should have stood in for them. So the grid and the dots had disappeared without anybody noticing. | Found in review |
| Both versions keep the place on the page themselves (`common/route-scroll.tsx`), by the router's key for each step in the history. Back, Forward and reload return to the exact spot. | The browser restores it before the page is there. | Found in review |
| A page's own scripts are named in its HTML, and React starts once they are there. | On a slow phone the name can be read 0.3 s sooner on the home page and 0.7 s sooner on a project's. The intro begins 0.4 s later for it. | Measured |
| Each picture has one address, under `project-media`. UEvent's cover stays in `editorial`, as it is another crop. | The same pictures were published two or three times. | Found in review |
| Class names are joined, not merged, and four packages are gone with that and with the rest. | No call ever had two names to choose between. | Found in review |
| Tailwind reads `src/` only. | It found class names in the documentation and added 160 rules to the site. | Found in review |
| The film declares four faces, Latin only. A name with letters beyond Latin-1 would need the latin-ext files back. | Nothing in the film uses them. | Found in review |
| The address field of the app in the film stays as it looks. The bar behind its percentage is gone. | Nobody ever saw it: it was drawn under the field. | Found in review |
| The parity suite is retired, and the visual check holds the page's clock instead. It never takes a whole page in one picture. | Nothing answered the old suite any more. With the clock held, moving scenes can be compared exactly. A full-page picture wipes the canvases that redraw by the clock. | My design |
| Listeners, timers and observers that are not cleaned up are lint errors. | They were warnings, and `--quiet` hides those. | My design |
| `DESIGN.md` only points to the code and to this log. | It described a site from months ago. | My design |

## 24 Dec 2026 (nearly midnight): The portrait in letters, a CV on paper, thinner edges, Back

Asked for, on screenshots: the portrait in letters, "improve the look"; "polish the print version to look like cv and on single page"; on the frames and keys of a project's page, "like the frame but not the lift off effect(it is too big)"; on its facts, "maybe se should remove titles and leave only the labels"; "bubble too tight in the bottom"; "there is no "go back button" on the project page"; "sometimes I can see even the noncinematic loader during navigation on the cinematic page"; and "when person types the name - wrap typed letters into the bubble".

| Decision | Reason | Source |
|---|---|---|
| The portrait is set in running lines of the skills' names, and the letters carry the photo's own tones, over a faint copy of the photo (`portrait-letters.ts`, `portrait-art.ts`). A letter that lands takes its own piece of the finished picture. | One tone to a letter was too coarse for a face, and narrow letters in a square grid read as stripes. | User report, my tests |
| The glass on it is close to the figure, bends only at its rim, hardly tints it, and goes on below the window. | It bent the letters of half the face, and ended in a flat edge above the foot of the page. | User report |
| Printed, any page is a CV on one sheet of A4 or Letter, laid out as his résumé is: a centred head, then summary, skills, projects and education, each under a rule. A project has its name, what it is and its address in one line, two or three points and its technologies (`src/data/cv.ts`). The page's margin is 0 and the sheet has its own, so the browser prints no date or address. The file is named "Mykhailo Kloz CV". The list of finds says so. | It ran onto a second page and had the browser's lines round it. "Layout should be closer to this one", with the résumé attached. | User request |
| The points are the facts of the projects' own pages. The résumé's measurements (frames a second, load times, percentages) are not taken over, and neither is its job outside software. His degree is. | Nothing here can confirm the measurements. | Résumé, standing rules |
| Keys and boards stand 2 to 3 px off the page instead of 4 to 9, with a smaller shadow. The build's two buttons too. | "It is too big." | User request |
| In the animated version a project's facts are only the values: Full-stack, 2025, Completed, 28.7k lines of code. The names stay for screen readers. The simple version keeps its table. | They say what they are. | User request |
| Where a mark beside a word stands counts in the key of its outline, how far a word stands under the middle of its line is read from the face, and outlines are traced from a finer drawing. | The arrow beside the next project's name moves on hover, and the outline kept from before that lay 8 px too high. | Found with numbers |
| A project's page has Back at the left of its header. It goes back in the history, and from a page opened by its address to the projects. | There was only the browser's own. | User request |
| The simple version's loader never shows in the animated one: a page is fetched before the way to it opens, and until then it is black. The finds that are on other pages open like any other link, and Back from there comes back to the same place in the film. | They loaded the whole site again, with the simple version's intro. | User report |
| The simple version's intro plays once in a tab, not on every load. On a touch screen a Skills tab's picture is fetched when the tab is opened; with a mouse, which opens tabs in passing, they are still fetched as the panel comes near. | On a phone the intro stood between the visitor and the name each time, and five pictures came for one tab. | My suggestion, user request |
| The covers in the galleries say the project's own tagline in place of a paragraph. | "Comprehensive", "robust" and "state-of-the-art" were still drawn into them. | My suggestion, user request |
| The two links from the pipeline to the app's window are drawn under it and go on a little way behind (`ShipBehind`). | They ended on the window, as its edge stands at a slant and sways. | User report |
| From the projects to the paragraph: the last project's picture beads up into a drop with the picture still in it, and falls. Where it lands, the pictures of all the projects splash out of it, up and down into the two strips, clear at first and printed in dots as they arrive. The words come with the rings, the middle ones first. The white drop, the spinning plus and the strips' fade are gone, and the splash comes some 250 px sooner. | "Improve the animation between the projects and next section": for over 1,000 px there was a small white shape on an empty screen, and the strips came from nowhere. | User request, my design |
| The idle screen comes after 10 seconds, not 20. | User request | User request |
| Letters of the name typed one after another are in one drop, which flows on over each next one, across the space too, and lets go 4 s after the last (`typed-glass.ts`). K and then L is taken for the last name. | "Wrap typed letters into the bubble." | User request |

## 24 Dec 2026 (after that): Glass in the shape of the thing, the idle screen, the build in the side menu, links to every find

Asked for: "make my portrait wrap into buble as well. aslo slow down the wraping animation a bit and apply the same non rectengular wrap where it fits"; on the screen after 20 seconds without a mouse, "I dont like the colors and how it looks"; "fix the progressbar overlap with the navigation pannel(maybe make it part of it, but expandable)"; and "work on the hints so it was lituraly a direct link to the thing. with highlight if needed".

| Decision | Reason | Source |
|---|---|---|
| The glass can take any outline. The thing is drawn small, everything within some room of it is the glass, its inner corners are filled as a drop would fill them, and the line round that is traced (`glass/outline.ts`). Any two outlines have the same number of points, so one flows into the other. | A box round a portrait or a word in capitals is not its shape. | User request, my design |
| The footer's portrait has it round its silhouette. So do each letter of the hero's name, the parts of the build, a project's name, the next project's name with its arrow, and "Let's talk". Small links and buttons keep the pill. | At 16 px a traced outline looks like a ragged pill. | User request, my tests |
| The glass closes round a thing from where the pointer is, and more slowly than before. | "Slow down the wrapping animation a bit." | User request |
| The idle screen has no colours of its own. The page dims, and the two letters drift over it as clear glass that lights and bends the page inside them. In a corner, the easter egg of the old DVD logo, white rings go out from it. | The project colours were laid over a page they had nothing to do with. | User request, my design |
| The glass there is moved by hand in each frame. | Chrome drops a backdrop filter while the browser itself animates the element's or its parent's transform. | Found in a test page |
| The build's ruler is gone. Its five parts open out in the side menu under "The build" while the build is on, and close after it. The names can be pressed, the marks beside them dragged, and the percentage stands left of the names (`chapter-parts.tsx`). | It stood on the same edge as the side menu, and the percentage was cut off. | User request |
| Every line in the list of finds is a link to its thing, found or not. The links have addresses (`/#find-table`), so they open in a new tab or from outside too. The address is an ordinary one again once the page is there. | "Literally a direct link to the thing." Found lines went nowhere before. | User request |
| On arrival everything but the thing goes dark for 1.7 s. The words stand beside a line of text and under anything larger. | "With highlight if needed." The ring alone was easy to miss, and its words lay on the letters of the name. | User request, my design |
| What is still to find is white, and what was found is grey. | Both looked the same. | User screenshot |
| "Close" takes the keyboard's focus only when the list was opened with the keyboard, and its outline is thinner and round. | A thick square stood round it after a click. | User screenshot |

Not done: the glass on the portrait in the simple version, where the portrait is cut and not wrapped.

## 24 Dec 2026 (last thing at night): Glass on everything, a way to every find, better tables

Asked for: the liquid glass "extend it to wherever is posible"; the list of easter eggs should "show a direct path to finding them if needed"; the Manchester time "should work just as other manchester rain buttons"; micro-interactions and polish; and, on a screenshot of the map of tables, "those cards can be better looking, especialy on bg"; on the footer's email, "Fix "copied"".

| Decision | Reason | Source |
|---|---|---|
| The glass lies on things that are turned in space: it takes their four corners (`glass/quad.ts`), and its map, outline and rim are drawn from those. Keys, routes and tables of the stack, the reel's neighbouring pictures and a project's cover give it their shape. A key that the routes' board partly covers keeps the drop, as the glass would lie over the board. | Until now only what was flat had a shape, and the rest a drop. | User request, my design |
| It also goes round each letter of the hero's name, each word of the paragraph, its full stop, a project's name, the next project's name, and the tools as they run by. White letters have it round them, never over them. | Over white on black the bend squared the O. | My tests |
| The pointer goes into an open dialog and comes back out (`Cursor.stand`), so the gallery and the recordings have it too. Over a playing recording it goes away after 1.6 s at rest. | They were the only place with the system pointer. | User request |
| What of the glass would be over the left or the top edge of the window is cut off. | On a dense screen Chrome shows the page mirrored in a backdrop filter that begins outside the window. It did so before, too, on any picture scrolled half out. | Found in a test page |
| A clue is pressed and shows its thing: the film or the page goes there, a dot flies from the list to it and rings, with two or three words beside it (`secrets/lead.ts`; things carry `data-secret`). On another page the dot comes down from the top. Leaving the mouse alone counts down in its line, and the console's line says which key opens it. | "Direct path": before, some lines went somewhere and some did nothing. | User request, my design |
| The footer's clock is a `RainButton`. | It says Manchester, and the others that do make it rain. | User request |
| The small tables are the read ones made small: header, name, number of fields, a field and a type in each row, round corners, light on the upper edge. The names and numbers are the schema's own (`table-headers.ts`). In the dark the farthest is drawn first, they are less out of focus, lighter as they face the light, and near the pointer they turn to it and lighten. The simple version's data board is a new still of them. | They were grey rectangles with a bar, and blurred in the background. | User request, my design |
| "Copied" takes the place of the pointer's "Copy". In the page the word appears only for the keyboard, clear of any glass. | It stood under the glass and was dimmed with the rest of the list. | User report |

Not done: a glass on tables while they fly to the map (their places change every frame and nothing there can be pressed), and one round the footer portrait, which is larger than the glass takes.

## 24 Dec 2026 (late evening): The skills' word, and the simple version as it was

Asked for: "text is too technical and specific. also lets put huge "skills" text behind the skills section as bg. and also lets change the transition from previus section to skills"; then "as for the non cinematic version I like the previus design, but the "build" visuals of the current one".

| Decision | Reason | Source |
|---|---|---|
| The paragraph after the projects says that the screens are only the part one sees, and leads to the skills. It names no project, no tool and no number. | "Too technical and specific." | User request |
| Its full stop makes the transition. It jumps off the sentence, comes down where the next word begins, and is thrown on by each letter of "SKILLS" as that shoots up under it, to stand at the end as the word's own full stop (`skills-word.ts`). It replaces the white card that opened and shut. | "Change the transition." The full stop was already the thing on that screen that can be kicked. | User request, my design |
| The word stands in the middle, with capitals 320 high on a stage of 900. It was as wide as the window at first: "too big". It goes dark as the ribbons come over it, stays behind them, shifts a little with the pointer, and sinks through its floor as they fall. | "Huge skills text behind the skills section as bg." One word is the title and the background, so nothing is said twice. | User request, my design |
| The strips of pictures move apart, up and down, and the words of the paragraph go one after another from the full stop, instead of all fading. | They make room for the word. | My design |
| The simple version is again the one of 4ea2d83: rows between thin lines, a white block and a bar for the chosen one, square frames, dotted guides, the frame round the portrait, no dust. In "The build" the drawings stay the boards of the film, in the old frame. | "I like the previous design, but the build visuals of the current one." It replaces keys, boards and rounded corners there, and with them this evening's corners of the projects. | User request |
| A project's page is shared, so its two looks are told apart by `html[data-version='motion']`: `simple:` in the markup, and the ends of `material.css`, `gallery.css`, `recordings.css` and `project-opening.css`. The simple one has no opening picture and does not load it. | The animated version keeps its keys and boards. | My design |
| Kept from the newer version: pictures in their own colours, the texts, the things to find, how the rows and the portrait answer, and the skills' list without squares before each name. | Each was asked for by itself. | Earlier user requests |

## 24 Dec 2026 (late): Links that answer from the first touch, and corners

Four reports: the glass "not wrapped ... until the certain position", worst in the footer and the menus; "fix corners on non cinematic projects items"; "there should be separation between them" (the four stages of the build, simple version); and the list of finds lying over the footer's menu.

| Decision | Reason | Source |
|---|---|---|
| On a window wider than 16:10 the film's stage does not clip at all, and the window does. With `overflow: visible clip` Chrome paints what stands off to the sides and gives it no pointer, so "Simple view", the first letters of the footer's links and most of its menu could be neither pointed at nor pressed. | The cause of the report. It was live too. | User report |
| A link in a list (`data-links`, `data-reach`) answers as far out as its glass reaches: 18 px, or half the way to the next link (`--reach`). It is a pseudo-element in `cursor.css`, so hover, press, glass and letters all agree. | The glass was wider than the link and came only once the pointer was on the letters. | User report |
| The side menus of the film and of the project pages have the glass as well, round the name (`data-glass="word"`) and not the mark. The glass goes along while the name slides into place. | They were the only links without it. | User report, my design |
| The rows of a list count as neighbours for the glass even when they are not links. | It lay over the line above. | My review |
| In the simple version's row of projects each board reaches a corner's width under the next, so a round corner stands on a board and not on a gap. Only left corners are round; the row cuts the last board off, and its lower right corner is drawn to match. The colour of the open one follows both corners and thins out along them. | There were bright lines and dark notches where two corners met, and the colour stopped short of the corner. | User report |
| One thin line between the stages of the build: upright between columns, level between rows. | "There should be separation between them." | User request |
| The list of finds takes the place of "On this page", from the same line and in the same type, and the button that opens it stands under it at the end of the row. One line runs down the column: above it the list, below it the menu. | With everything found the list has 14 lines and ran into the menu. | User report, my design |

## 24 Dec 2026 (night): The words

Asked for: "work on the text across the pages, projects etc. in the same way (loop) ... make sure it doesn't sound like ai". Every line about a project was read against that project's code, rewritten, and read again on the page.

| Decision | Reason | Source |
|---|---|---|
| A line says what the thing does, with a number or a name from the code, and stops. It gives no opinion of itself (clear, reliable, thoughtful), and needs no dash, no "this, not that" and no third example for the rhythm. A line that would fit anybody's portfolio is cut. | "Doesn't sound like ai." He has "always valued actions over words". | User request, my design |
| One fact, one place on a page. The tagline says what the project is, the description what you do in it, "What it does" the features and "How I built it" the reasons. | UEvent said four times on one page where the ticket money goes. | My review |
| `project-summaries.ts` holds the tagline, the description and the line for lists. A project's page, both home pages, search results, paper and `llms.txt` all take them from there. The line in the film's reel had been a second copy. | Three versions of the same sentence had drifted apart. | My design |
| Claims that the code does not bear out are gone: Findafew's groups are scored on personality and interests, and distance and age only decide who can be in one (it has 28 modules, not 30); UEvent has no working reminder and only lists attendees; Chronos has no count for repeats, and holidays for 115 countries and not "any"; Citywheels has no themes; Express is a framework. | Read against the repositories. | My review |
| The paragraph after the projects names three things from UEvent, Usof and Findafew that no screenshot shows, in place of "the quiet satisfaction of making something complicated feel perfectly ordinary". | It could have been about anything. | User request, my design |
| He is a full-stack engineer everywhere: the first screen, the page's title, the link preview and what machines read, as on his CV. | "I am full stack engineer." There had been three titles. | User |
| British spelling, straight quotes, "to" in ranges, no comma before the last "and" of a list. | Each page had its own habits. | My design |
| Text that nothing showed is deleted (the timeline, the second descriptions, a page about this site), and so is a design brief that was left as a comment in the page's source. | It was public in the repository and the page, and partly wrong. | My review |

## 24 Dec 2026 (evening): Pictures in their own colours, and light that parts in motion

The user liked the version of the afternoon and asked for some colour, "similar to hero card motion colors", "for images and motion of them", without it being "overly colourful". A first try kept everything grey and let colour in only while a picture moved. The answer: "I meant the way it used to. I don't want everything to be gray-scale."

| Decision | Reason | Source |
|---|---|---|
| Colour belongs to pictures, and they have it at rest: the hero's floating cards, the loader's row, the neighbours on the reel's drum, the pictures that hang behind a page, the photographs beside skills and tools, diagrams, and the closed projects of the simple version. The page, the type, the controls and the ribbons stay black and white. | "I don't want everything to be gray-scale"; the palette was to stay. | User request |
| What is not looked at is dimmed, not drained: far cards of the hero have 65% of their colour and near ones 90%, the reel's neighbours 70%, a closed project 80% and half its light. | It keeps the page dark, and the picture in the middle the brightest. | My design |
| The hero's cards part into the colours of the spectrum when they move or are far off, as on 23 Dec (`cards-gl.ts`). The loader's cards do so a little as they slide out and fly, and the pictures behind a page as they go by with the scroll (`stir.ts`). | "Similar to hero card motion colors", "the way it used to". | User request |
| On the reel only the edges show a thread of red and blue while the drum turns: each colour is pushed 16% more or less than the next. Nothing parts that is text, nor in the pointer's glass. | Parting on what is read was "too distractive and unreadable"; the glass "should not have blue/red sides". | Earlier user requests |
| The strips after the reel are printed in dots of the pictures' own colours. | They were printed in one grey. | User request, my design |
| A picture of a project develops out of the dark in its colours, not in grey first. | On a quick scroll the whole wall was grey. | My review |
| Still black and white: the portraits, and Findafew's window while it is being built. It turns to colour when it goes live, which is what that scene is about. | The change to colour says that it is live. | My design |

## 24 Dec 2026 (later in the afternoon): The liquid glass as it was, without the colours

The user was told what had changed in the glass since the evening before, and answered: "I like how it was before". So the glass of 23 Dec is back in place of the drop, lens and pane of this morning. Its red and blue sides, which the user had asked to remove, are not.

| Decision | Reason | Source |
|---|---|---|
| One drop again, which takes the shape of what the pointer is on: a pill round a word, the whole of a picture, a table, a pair of the matching, a skill on its ribbon. It gets there quickly and a little past it, and lets go into a large drop when it crosses pictures fast. The lens over large type and the pane that spread from the touch are gone. | "I like how it was before." | User request |
| It bends as much as it did: 18 px at the rim of a picture, which shows what lies farther in. It bends round corners in one sweep; before, there was a crease in each. | As above, and one repair. | User request, my design |
| No colours, at rest or on the move. Both sides are a little lighter instead. | "Should not have blue/red sides." | Earlier user request |
| Round a link the glass keeps to its own half of the way to the next one, and bends only the room round the letters (`roomBeside` in `cursor.ts`). | It had covered two links at once and cut the letters. | Earlier user report |
| A key or a round button has the glass round its own corners, 8 px away at most, and not a pill. The tabs and the steps of a project have it too, now that they are keys. | The glass takes the shape of the thing. | My design |
| A floating picture of the hero keeps its glass in its own shader, bent as much as elsewhere, and the pointer has no drop there. What leans on a string (`data-glass=""`) gives no shape, only a larger drop. | Glass beside a thing that turns was a user report. | Earlier user report |
| The glass follows what moves under it by itself: the picture wall's depth, the scroll, and a skill list that opens under a resting pointer. | It was up to 2 px off. | My review |

## 24 Dec 2026 (afternoon): The same material and the same dark on every page

Asked for, after the build was redone and the main page had its space: "next do the same for the whole app".

| Decision | Reason | Source |
|---|---|---|
| The site is built of two things, and they are the ones of the film's build. A **key** is something to press: it stands on the page with an edge under it, dark while it waits, white while it is the chosen one, and goes down under the finger. A **board** holds something: a picture, a recording, a screen. Both are in `styles/material.css`, for both versions. | One material for the whole site. The rows with lines between them, the square white bars and the thin frames were three others. | User request, my design |
| Keys are the steps of how a project was built, the groups of tools and skills, the projects on a phone, the three projects of the 404 page, "Copy email", and the film's "Run again" and its person. Boards are a project's opening picture, its recordings, and the picture beside the tools and skills. Links and things to read stay as they are: not everything is a card. | What can be pressed looks it. | My design |
| The engine of the space moved to `components/space/`, and the pages of the animated version have it too: dust that goes by with the scroll and gives to the pointer, and things that hang beside a part of the page (`page-scene.ts`). A project has its own pictures in the empty column beside "What it does" and behind its opening picture, and loose keys beside how it was built. The 404 page has keys with an arrow on each, and each points another way. | "The content floating in the darkness." | User request, my design |
| A picture in the dark is never lighter than a dark screen would be, and nothing hangs behind words. For the projects whose pages are mostly white, `project-scene.ts` names the four that can still be told apart. | White screenshots shone through the text, and when held down they were blank grey sheets. | My review |
| The sheets of the picture wall lie at different depths and move past each other with the pointer (`data-depth`). | "Layers on hover move, images float like a sheet of paper." | User request |
| The simple version has dust too, in two depths, from two small drawings that the browser moves by itself. It falls by the clock and does not answer the scroll, and on a phone it moves in small steps, so that most frames have nothing to draw. It has no parallax and nothing that hangs. | The simple version has no motion of the scroll. | Earlier user rule |
| The build of the simple version shows the film's boards, dark and then lit, as eight stills of the film's own engine (`assets/build/`, about 140 KB, loaded when they are near). The line drawings with dashed links are gone. | "Layers look ugly", and phones only ever see this version. | User request, my design |
| The six projects of the simple version are six boards that lie on each other and throw a shadow on the next. | They were flat sheets with dotted lines between them. | My design |
| The dotted guides are gone everywhere. The lines between the sections stay. | Dots and dashes were everywhere; the section lines were asked to stay. | User report, earlier user rule |

## 24 Dec 2026 (noon): Solid boards, and a space behind every section

Asked for: "you have heavily overused the dashed lines in the build section. also layers look ugly", "our backgrounds across the main page look too empty. I really like the hero section with its elements for decorations but others are just the content floating in the darkness, but at the same time it should not be overwhelming", with eugenetkv.com as the example of the feeling: things that float in depth, layers that move with the pointer, sheets of paper, snow, and background words that are not huge. Not to be copied.

| Decision | Reason | Source |
|---|---|---|
| There is one dashed line in the whole build: a request on its way through the boards. Relations between tables, the interface before its content and the pipeline are plain. This replaces "what is dashed joins two parts, or is only planned yet" of this morning, and `dashes.ts` is gone. | "Heavily overused." One dashed line says something; forty are a texture. | User report |
| The stack is four solid boards with thick round edges that throw a shadow on the one under them. On them lie thin sheets of paper (the 127 tables), white keys (the 29 modules), studs (each of the 287 routes) and the screen itself. No posts, wires, frames, pins or glass hold them together. | "Layers look ugly." They were outlines of layers, and each had lines of its own. | User report, my design |
| It is drawn with WebGL (`components/space/`, `process/stack-scene.ts`), in one light, and not from two and a half thousand elements. A key falls into its place, comes up when it is asked for, and the others go dark. What is solid comes out of the dark and goes back into it; it is never see-through on the way. | Thickness, shadows and print on a tilted face are what makes a thing look real, and the page's own layers have none. | My design |
| The camera looks a little more from above, the boards stand farther apart, and the guided requests go to modules that can be seen. | The routes' board covered most of the names. | My review |
| Fine dust falls through the whole film at three depths. It goes by with the scroll, leans with the pointer and gives way to it. Six flakes fall in front of the page, in a grey that is seen on the dark and on the white. | "This snow gives the background a vibe without overwhelming it." | User request |
| Behind each section hangs something of its own, dim and out of focus, as the pictures do round the name: the other 115 tables, which then fly to their places on the map; loose keys round the stack; the pairs not yet looked at round the matching; Findafew's own pictures round its window, grey until the app is live. They sit at the sides, clear of the words. | "I really like the hero section with its elements for decorations." A section's own things, so that no two sections have the same. | User request, my design |
| Every test that passes becomes a speck in the dark round the pipeline: 3,116 at the end. | The number can be seen. | My design |
| "Six projects, 2023 to now" goes round the drum of projects, far behind it and under the middle picture, and turns with it. It used to stand in the corner. It is the only background text on the page, and no text lies over it. | Background text "which is not too huge", where the example has it, without the contrast problem of last night. | User request, my design |
| The drum is seen from the side the pointer is on, and the footer's letters shift behind the portrait. | "Layers on hover move." | User request |
| A step of the pipeline is a key like the modules': dark and low, then grey, then white and raised. A check goes down when it is pressed. The pipeline is taller, and stands in the middle of its room. | One material for the whole build. | My design |
| What moves by itself has a clock of its own (`pile.time`). It stops 45 seconds after the last movement of the visitor, with reduced motion, and in a hidden tab. Drift is drawn 30 times a second. A slow machine draws the space with fewer pixels. | It should cost nothing while nobody looks. | My design |
| Without WebGL 2 the simple version takes the film's place. | The build cannot be drawn in it. | My design |

## 24 Dec 2026 (later in the morning): Hovers, in clear glass

Asked for: "I want you to heavily work on the hover effect across the whole app. also since we removed the color layering effect the liquid glass drop should not have blue/red sides." With four screenshots of the hero's cards and a recording: the glass stood beside a card that drifts and turns, covered and cut small links, and had one red and one blue side.

| Decision | Reason | Source |
|---|---|---|
| Nothing on the site splits into colours any more: not the glass, not the hero's cards, not the reel's wave. The glass bends what is under it and is a little lighter at its edge all the way round. The hero's cards are soft along a line instead, as in a photograph. | "Should not have blue/red sides." It was the last of the colour layering. | User request |
| Pointing is looking. What is pointed at comes into focus and, if it is a picture, into its colours; what stands beside it steps back. The thing itself answers, in its own place, and nothing is laid beside or over it that has to catch up with it. | The glass had to follow things that move, and was always a little late. | My design |
| The glass has three forms. On its own it is a drop round the dot, and the dot never leaves it. Over large type and the dotted strips it is a lens. Over a flat picture it is a pane: exactly the picture's shape from the first frame, and spreading over it from where it was touched. No glass loses anything of what is under it: the bend comes back to nothing at the edge. | Clear liquid glass that takes the shape of the thing, as in the references. | User request, my design |
| A card of the hero has its glass in its own shader, so it turns and drifts with the card. | It cannot come apart from it. | User report |
| Over small words there is no glass, and the dot steps down and slides along under the word. The letters roll over from the one that was touched, outward, and a roll that has begun is always finished (`roll-hover.ts`). In a list of links the others go to 42% (`data-links`). In both versions. | The glass covered two links at once and cut the letters; a quick pointer left words half rolled. | User report |
| The drop also steps aside for text to read and for what answers by itself: tables, modules, checks, ribbons. The ruler and the grid of pairs draw a pointer of their own and get none (`data-glass="none"`). | Two answers to one pointer. | My design |
| The word for a click (View, Open, Play) opens out of the dot and closes into it. It hangs from the lens, and stands beside a small link. "Next", and "Open" on the steps of a project, are gone: the words are already there. | It used to pop up over what it named. | My design |
| Only filled buttons lean to the pointer. Links stay on their line. | A list of leaning words was restless. | My design |
| A check of the pipeline turns over in its own row to the command it runs; the other cards do the same with one line. The tips that floated over the row above are gone, and a passed check gets lighter under the pointer, not darker. | The tip covered its neighbour, and grey read as disabled. | My review |

## 24 Dec 2026 (morning): The build as a thing taken apart

| Decision | Reason | Source |
|---|---|---|
| One rule for the whole build: what is solid is a part of the app, and what is dashed joins two parts, or is only planned yet. Dashes run while something passes along them (`process/dashes.ts`). It holds for the relations between tables, the posts and requests of the stack, the interface before its words and pictures come, and the pipeline before its checks have passed. | "I liked how we used to use dashed lines." The solid posts had made the stack a glass tank. | User request, my design |
| Each layer of the stack has a material of its own: the tables are low dark tiles, the modules white blocks with their names, the API a sheet with a pin standing for each of its 287 routes, the interface a dashed plan. Three sheets of the same grey cards could not be told apart. | "How can we visually improve the layers." | User request, my design |
| A module that is asked for is lifted out of its sheet, its pins grow, and the others step back to grey. What the interface calls comes up to meet it. The dots that ran along the lines are gone: the dashes run instead. | The stack shows which part answers. | My design |
| In the pipeline a step is a dashed outline while it waits, grey while it runs, and a white block once it has passed. A check that is broken falls back to its outline. | The same rule, and the state can be read from across the room. | My design |

## 24 Dec 2026 (night): Names at the things, a reel with a click, things to take in the hand

| Decision | Reason | Source |
|---|---|---|
| Every part of the build has its name where the part is: DATA over the tables and then at its sheet, MODULES, API and INTERFACE at theirs, MATCHING over the grid, SHIP between the two repositories, FINDAFEW over the live window. There is no title in a corner and no count at the side: how much of the app is built stands in the app's own address bar until it has an address. | "Looks boring and maybe even annoying." | User report |
| The film has one Skills title, the one the box reveals. The ribbons have none. | "De facto duplicate of the one before." | User report |
| The reel's pictures are 560 by 330 on the stage, about a quarter smaller, and nothing stands behind them. | "Make the projects section images smaller." | User request |
| The reel is a dial with a click for each project (`detent.ts`): one notch of a wheel, one swipe or one key turns it by one, a long push by more, and it never stands between two. After a push the scroll is put in the middle of the project's part, so the next push always has the same way to go. A scroll bar is left alone, and so is a scroll on its way past the reel. | "Fix its scroll and snap." | User request |
| A project's page opens on the picture it came out of: the name as wide as its column, the picture beside it, and the clicked picture flies into its place while the rest goes black. This replaces the picture that filled the window and was drawn off like a blind. | The page used to open without the picture that had just filled the screen. | My review |
| Fewer marks: ticks for the sections in both versions, no brackets round the portrait, no square bullets or nodes, one weight of line. The film's section marks stand under the middle of the window. | They ran into the hero's menu on a maximised 1920 window. | My review |
| What looks as if it could be moved can be: a table is pulled out of the schema and its relations follow it, the stack of sheets turns, the reel is drawn and thrown by its pictures, the hero's cards as before. All of it goes through `lib/cinematic/grab.ts`, and swings back on the same springs (`pulled.ts`). A press that does not move is still a click. | "Fill the app with microinteractions, easter eggs, effects." | User request, my design |
| Pressed, a project's name does for a moment what the project does (`name-tricks.ts`): FIND A FEW comes apart into its groups, UEvent's stub tears off, Webster is edited and undone, Chronos turns its leaves, Usof is voted up and down, Citywheels drives round. In both versions, a different idea for each. | No pattern is used twice. | User request, my design |
| On a project page the picture turns to the pointer, in the animated version only. The marks beside the one pointed at in the section navigation come out part of the way. | Tactile, as the hero's cards are. | My design |
| Printed, any page is one sheet of paper: the name, the contacts, the six projects and the skills, black on white, from the same data as the site (`secrets/paper.tsx`). | A film prints as a black mess, and a portfolio does get printed. | My design |
| Three more things to find: a table thrown out of the data, a name pressed, the page printed. | As above. | My design |
| Removed as unused: the service class, the button primitive and the unstyled switch on links, the theme store, eight packages (Zustand, two Radix packages, class-variance-authority, usehooks-ts, PostCSS as a direct dependency, two Tailwind plugins), dead tokens and styles. The readme describes the site as it is. | "Polish the codebase." | User request |

## 24 Dec 2026: nothing splits that is read, the stack is one app again, an idea of its own for each section

Asked for: "color layering on move makes it too discructive and unreadable, secondly you are reuing the same patterns instead of coming up with the new ones ... (for example text as bg) also build animation is no longer feels like layers and connected system of the same app whose layer then goes into view from above and become a project and it has contrast issues with the text behind it. also I dont like that skills lines have different height across the path".

| Decision | Why |
| --- | --- |
| Colours come apart only on the hero's floating cards and in the glass pointer's rim. `HomeFrame.rush`, which bent and split the build, the skills, the bridge, the footer and the project pages with the scroll, is gone. The reel's picture still waves, less, with a thread of colour at its edges. | It made the page unreadable while it moved. |
| No huge words behind anything (`film-words.ts` is gone, from the reel too). | They were in every section, and in each there was something to read in front of them. |
| The stack is four see-through sheets of one app, joined: posts at the corners, a thread from each module up to its routes, a web down to its tables. `drawConnections` draws from the lowest sheet up, and each sheet dims what runs under it. | It has to read as one system, not as separate plates. |
| The interface comes down from above along the posts, being drawn as it comes, and its search, its first plan and its chat plug into the routes they call; calls run through all four sheets. | It belongs to the same app from the first moment it is seen. |
| Then the camera rises (`K.above`) until it looks straight down on the four sheets, one inside the other, and they close up (`K.flat`) into the app that is shipped, goes live and is the reel's first project. This part has 600 px more scroll; everything after it moved on by the same. | Asked for: the layer that comes into view from above becomes the project. |
| Going in on the matching, the API's sheet goes first and the modules round it last. The title and the count stand on dark while something passes under them (`.proc-shade`). | There used to be nothing on the screen for a moment, or two texts on one another. |
| Ribbons are one height, all of them and all the way. They are strings (`ribbon-string.ts`): the pointer catches one and draws it along, it slips off and rings, and a quick pointer or a closing list plucks it. | Asked for, and an answer to the pointer that no other section has. |

## 23 Dec 2026, late evening: floating pictures, liquid glass, a prism on movement, no shine

Asked for: the layered colours and the tactile pieces of two reference sites; "I dont like the shine, I want to get rid of it at all"; "liquid glass should take a shape of the object it is hovered over and can be used in more cases"; secrets that are easier to find. A larger colour concept was turned down ("you have gone too far. I liked only those ideas"), with four screenshots of what was meant and the rule that the font and the black and white palette stay.

| Decision | Why |
| --- | --- |
| The page stays black and white in its own fonts. Colour appears where a product is looked at, and where something moves: its light comes apart as in a prism, and is whole again at rest. | The user's rule, and it gives the colour a cause. |
| No shine anywhere: no light behind the name, no washes behind the build and the live window, no wave or glare on it, no glow on the drop, the cards or the strips, no light under the reel, no sheen on the loader's cards. | Asked for. |
| Nine project pictures float round the name (`hero/floating-cards.tsx`). Near ones are sharp, far and moving ones smear into the spectrum. They give to the pointer, can be thrown, and open their projects; spelling the name gathers them round it. | They fill the empty middle of the first screen with the work itself. |
| The pointer is a drop of clear glass (`cursor.ts`, `glass.ts`). It takes the shape of what it is over, a word, a button, a picture, a tilted card, and bends what is under it at the rim. Quick over pictures, it lets go and is drawn out along its way. Chromium bends the page; other browsers get the same shapes as a thin clear sheet. | It replaces the ring, the cloth that lifted pictures and the separate WebGL drop over the strips: one material, everywhere. |
| The strips pass as dots (`bridge/dots.ts`) and are clear only inside the glass. | From the reference. It keeps the paragraph between them the brightest thing. |
| The reel's pictures bend in a wave with the drum's speed and settle to the plain picture. (Until 24 Dec they also split into colours, with the project's name large behind them.) | From the reference. An SVG filter does it, and it is taken off at rest. |
| The clues say what to do, and the ones that are elsewhere go there. The count is in the film's side menu too. The letters of the name, the full stop and one check each give themselves away once until they have been tried. The idle screen comes after 20 seconds, not 45. | "Some of the easter eggs are too hard to discover." |

### The same evening, second pass: one style for the whole film

Asked for: "the build section doesnt seem to fit the style anymore. also a lot of hover effects are broken or not working. also hero and projects are now in the same style but not the rest of the sections".

| Decision | Why |
| --- | --- |
| The build is made of things: tables are solid cards that fly in and settle, the stack is glass, the matching is a grid of solid squares, the pipeline is cards, the app is a tilted window. The thing pointed at turns white. No frames, no grey outlines, no leaders. | It was a wireframe between a hero and a reel made of pictures. |
| The section's title stands top left and its number at the left middle, in the build as in the reel; Skills has the title too. The build's fine ruler shows only when it is pointed at. | The furniture stays where it is while the film changes. |
| A click on a ribbon, or a rest of 120 ms, unrolls its list. | It opens out of the thing pointed at. |
| The glass stands round words, in the room outside them, so they stay sharp; it lies over pictures only. The pointer's dot steps aside there. What a click does is said beside a word. Rows with a hover of their own have no glass. | It used to bend the letters it was pointing at. |
| Glass over a turned thing is drawn turned, in an upright box with a clip path. | Chromium bends the backdrop along the window's axes, whatever the element's rotation. |
| Text that changes as the film runs is written into the text node that is there (`content` in `frame-dom.ts`). | As a new node it restyled the whole page through its `:has()` rules, 21 ms a frame in Ship. |

## 23 Dec 2026, evening: things to find, and colour

Asked for: "pack app with microinteractions, easter eggs, hints, make it super interactive and attentive to details. But at the same time it should fit", and "a bit more colourful".

| Decision | Why |
| --- | --- |
| The site stays black and white. Colour belongs to the products and comes on when a visitor looks at one: the Findafew build turns to colour as it goes live, the reel's middle picture is in colour, each project's page is in its product's colours. Portraits, skills and the interface stay black and white. | One rule for where colour goes, so it means something. It replaces "colour only when pointed at". |
| The live Findafew window is built from the product's own screens: the rest of each photo, blurred, behind the words, its green (#36826d) with white text, its people. The photographs no longer carry their labels, so the drawn ones are the only ones. | "Fix colours": the card bodies were a brown and grey blur, the buttons a different teal, the people two-tone balls, and an amber light stood behind the window. |
| Each project has one colour of its own, taken from its screens (`project-accent.ts`), used in a few small places: selected text, the mark in the side navigation, the recording's progress. | Enough to know which project it is, without tinting the page. |
| Nine things to find (`secrets.ts`). The footer counts them and says how to find each of the rest; what cannot be done in the version or on the device in hand is not asked for. | Rewards for looking closer, with a way in for visitors who like to be told that there is something. |
| Hints are two or three words beside the resting pointer, shown at most four times and never after the visitor has done it. The portrait on the simple home shows its own trick once instead. | Nobody would guess these, and a hint that stays is over-explaining. |
| No single-letter shortcut turns the site to its negative; the © in the footer does. | Speech input types letters (WCAG 2.1.4). |
| A closed project on the simple home is a name on black. Its picture appears when it is pointed at. | Six slivers of screenshots at rest read as noise. |
| A page whose code is already here renders at once (`lazy-page.ts`). | React showed the loader for 300 ms in the middle of a project opening. |

## 23 Dec 2026: One project page for both versions, and a way in

| Decision | Reason | Source |
|---|---|---|
| Both versions share one project page: same layout, words and links. In the animated version it also gets the film's behaviour, from one lazily loaded layer (`src/components/motion/motion-layer.tsx` and `.css`) behind `html[data-version='motion']`. It is never on for reduced motion, touch screens or small windows. The old separate Findafew page and the code only it used are deleted. | "Preferably for it to be the same page but with version specific differences." | User request |
| Opening a project: the picture that was clicked grows to fill the window (0.62 s) while the page is put in place behind it, then is drawn up off the page like a blind (0.68 s) as the project's name travels to the page's heading. The reel, the picture strips after it, "Next project" and the 404 page's projects all open this way (`project-flight.ts`). The hero keeps its layout, with no picture left behind. | Links the film to the page. A permanent hero picture had been tried and dropped. | User request, my design |
| On the page, motion only: the film's pointer with a word for each click (View, Play, Open, Close, Next); headings step in letter by letter once; rows rise and section rules draw with the scroll; screenshots turn on a drum like the reel's and lift as cloth, in colour, under the pointer; the hero hangs back as it leaves; the rail of tools speeds up with the scroll; the side navigation looks like the film's chapters. A browser without scroll timelines shows the page at rest. | "Inspired by" each other: the page's content, the film's behaviour. | User request, my design |
| Coming back to the projects, both versions show the project last looked at. The way back to the film goes through black. | It always came back to the first project. | My review |
| A project page opened from a link takes focus at its heading, without an outline. Back, forward and a direct visit leave focus to the browser. | Only "Next project" did so. | My review |
| In the simple version a project panel opens when the mouse moves over it, not when it arrives under a mouse at rest. | Returning from a project opened whichever panel was under the pointer. | Bug |
| Skill filters and project links under the skills are at least 44 px tall on touch layouts. The reel's links name their project for screen readers. "See all projects" on the 404 page is a link. | Audit of every link and button in both versions. | User request |
| A reel picture left for another lies down by itself, from the lift and colour it had, and the canvas fades over the flat picture instead of replacing it in one frame. The pointer's ring looks again after a jump. | The recording of 22 Dec: colour and size snapped when the pointer moved between pictures. | User report |
| Every page but home opens with one header, in both versions and at every size: the name in Anton, which leads home, and the film's menu (Projects, GitHub, Get in touch), on the page's columns over one hairline. A phone shows the name, Projects and Get in touch. It leaves with the top of the page. The simple home has the same row, with the role in the name's place and the version switch at the end. The house button, its tooltip and the strip between two rules are gone. | The house icon hung outside the columns and the name read as a stray caption between two rules; then "non cinematic version still has this header which I don't like." | User report |
| Text that is not a link or a button does not answer the pointer: the bar, underline and nudge on the "What I chose" and "What I built" entries are gone, in both versions. | "Don't like this hover effect." | User report |
| On a window wider than 16:10 the film uses the whole width. What belongs at the edges stands at the window's own (the name, the menu, section titles, the counters, the reel's band and text, the footer's columns), and the build's panels are drawn up to a fifth larger. `--bleed` and `--grow` on the stage carry both (`stage.ts`); the sides stop moving out at 330 stage pixels, for the widest screens. | On a maximised 1920 window the 1440 stage left about 220 px empty on each side. | User report |
| The backend's stack is drawn about a quarter larger at any size and stands right of the middle, with its labels beside it; the matched group's grid opens to the size of the whole matrix. | "This animation section should take more space." | User request |
| The reel's heading stands in the top corner and its line in the bottom one. | Those corners were empty. | User request |
| The footer keeps closer together than the other scenes on a wide window: its columns move out by a little under half of the free width, "Elsewhere" is under "Reach me" again with "On this page" across from them, and the MK mark grows by up to a fifth between them. | With every column at the window's edge it was "a bit too spreaded." | User report |
| A 4K screen gets the animated version at any Windows scaling (at 300 to 400% it reports a window as small as 960 by 445, which counted as a small screen). Past 1920 pixels wide, the pages' type and columns grow with the window, so a 4K screen at 100% is filled as a 1920 one is. | "4K monitors should be able to have cinematic version as well." | User report |
| A single recording stands at the full width under a one-line heading, as a set of recordings does. | In two columns Webster's heading wrapped beside a smaller picture. | User report |
| The gallery's filters and the recordings' device switch mark the chosen one by brightness alone: white among darker greys. | The small square beside it was not liked. | User report |

## 19 Dec 2026 (evening): Buttons without outlines, one hover for both

| Decision | Reason | Source |
|---|---|---|
| The simple version keeps its separation lines. A pass that took most of them out was undone; only the outlines round buttons went, and the phone tab cells lost their dividers while the desktop tab lists kept their row lines. | "Most of it was valid." | User |
| No button has an outline: not the player's controls, the step toggles, the Explore the build pill, the GitHub cell, the lightbox's zoom, close and arrows. The big play mark is a filled white disc. The outline that boxed buttons and links under the pointer, and the corner brackets drawn round the nearest one, are gone; the side rail's labels still answer the pointer and a click still sends its ripple. Pictures keep their thin frames, which mark where a dark screenshot ends. | "I especially [mean] those buttons with borders." | User request |
| Both versions' links and buttons share the letter step: each letter rolls up out of its line and the copy below takes its place, one after another. The roll's styles now live beside the global stylesheet. Its letters are hidden from assistive technology and the whole copy over them is the text that is read, selected and copied, so a rolled label needs no separate name. The simple version's hover underline and nudge are gone. | "Text hover effect should be the same for both versions (text steps)." | User request |

## 19 Dec 2026 (late afternoon): A blade for the portrait, headings that stay, a row that opens, contacts in a grid

| Decision | Reason | Source |
|---|---|---|
| The simple version's particle portrait is cut, not pushed. A stroke faster than about 1.1 px per ms leaves a thin white blade that tapers as it fades, and cuts the portrait along its line just behind the blade. The two halves part (about 3.4% of the portrait's width each way, 10 to 22 px), turn slightly apart so the cut opens wider where the blade left, and are carried a little along the blade. The fresh edge flashes white, and a few dots fly from where the blade crosses the figure and fall. After about 0.6 s the halves knit back over 0.7 s. A stroke that stops short opens only as far as it went, closing over 90 px like a crack. A curving stroke becomes a chain of straight cuts. A slow hover does nothing. On a phone, a finger that moves off at once slices. Reduced motion keeps it still. | "Slice the image rather than push particles away, like Fruit Ninja." | User request |
| Pressing and holding brings back the old push: the particles part around the pointer and swirl, split into greys near it, with the dashed ring, following a drag; on release they spring home, and a short click pushes for 0.22 s. On a phone a finger that stays 0.16 s pushes. This replaces the gather. | "On click hold it should have the old effect." | User request |
| On a project page, "What it does" and "How I built it" stay in view beside their lists in the two-column layout, 112 px from the top, clear of the home button (39 to 83 px). On a phone they sit above their lists as before. | Asked for. | User request |
| In the phone layout's project list, tapping the open row (white, with the arrow turned to point on) opens the project, as the open panel does in the wide layout; its name says so. | Tapping it did nothing. | User report |
| On a phone the contact details sit in a hairline grid like the email row under them: the number and the city on one row, the four links as two by two cells with their arrows at the cells' edge. From the small tablet up they are the two lists they were. The arrows are no longer part of the links' names. | The single loose column ran to six spaced lines. | User request |

## 19 Dec 2026 (afternoon, selection): Selected text reads as one even block

| Decision | Reason | Source |
|---|---|---|
| Text split into pieces for an animation (the link and button labels' letter roll, the name in the hero, the project descriptions' word-by-word reveal) draws its pieces from an attribute, and holds its text once, in a whole copy laid over the pieces, unseen. A selection highlights that copy as one block per line, and copying gives the words as written. The copy of a description only highlights once all its words have come in; the name's only while its letters are at rest. | Each piece was highlighted on its own. With the film scaled to the window, the edges fell between pixels and left a seam at every word or letter. | User report |
| In the animated version the scenes do not select: the build's diagrams, matching panel and stage titles, the counters, the MK marks and the pictures. What does select is what a visitor reads: names, descriptions, years, links and contact details. | Their highlight boxes broke up the scenes. Screen readers already get their words in full from the summaries. | User report |
| The project titles and years dim by colour, not transparency. | A transparent year or title also dimmed its highlight. | User report |
| The test of the hero's Projects link waits for the menu to show before focusing it. | Since the page takes over at the last landing, the menu fades in just after the loader leaves, and an unseen link does not take focus. | Test |

## 19 Dec 2026 (afternoon, later): Smooth landings everywhere, one MK, a calm hover, buttons that hold

| Decision | Reason | Source |
|---|---|---|
| The page takes over when the last card is down (1.86 s into the flight), not when the middle one lands: its own picture and MK appear at that moment, the loader's MK and side cards go in the same frame, and the middle card dissolves over 0.2 s into the identical picture beneath. The black is gone by then (from 0.6 s, over 1.2 s). | Two MKs showed layered for a moment: the page's mark, which drifts with the pointer, was already showing under the loader's. | User report |
| A load in the middle of the page lands on what is there. In Selected work the cards land on the row in view, in its own grey picture and crop (the hidden row stacked behind it had been chosen before, with another project's colour picture). Where nothing on the page matches a card (the build stages, the skills, the footer's portrait in points) the cards gather towards it at a card's size and fade on the way. The flat box that used to sit over the build stages is gone. | "There is no smooth transition for other sections." | User report |
| Where the loader lands is measured again as it opens and as it flies, so it goes where the page is at that moment. | Measurements taken before the first paint were stale. | Bug |
| The project-picture hover is calm: the print lifts and comes up in colour as before, but the cloth only stirs (at most about 1.5% of the width, following a smoothed pointer speed, easing in and out); the next picture waits for the last to lie flat instead of the last one snapping flat. | The user's recording showed the picture lurching sideways out of its frame. | User report |
| Buttons never wrap: "Explore the build" is one line, with a 1 px outline that fills on hover and an arrow that turns; every call to action keeps its words on one line. | It broke onto two lines where its column was narrow. | User report |

## 19 Dec 2026 (afternoon): The reference loader's cloth, one to one; no box at the end; new preview and icons

| Decision | Reason | Source |
|---|---|---|
| The loader's pictures now deform as surya-aditya.com's do, read from its own shaders and timing: sliding out, a card bows sideways along its height (`sin(πy)`, 14% of its width at most, a hump over the reveal), its picture settling from 8% closer, from three quarters of its size and 65% of its width nearer the middle, opening from its centre, easeOutExpo over 1.3 s, 60 ms per step out; in flight, a card billows forward along its path like a sail (13% of its width in the middle, 28% towards the viewer for the light) with a ripple along its trailing half, the amount `sin²` of the flight, flat over the last fifth, less on a short hop; every card flies to the landing over 1.5 s (easeInOutExpo), the middle first, 60 ms per step out. Light from the upper left with a sheen; drawn flat (no perspective), 24 × 32 cells. | The user asked for the deformation captured and recreated one to one. The constants are the reference's; the row's size, spacing and pictures stay ours. | User request, with surya-aditya.com |
| The side cards were never drawn as cloth: their picture address (relative) was compared with the image's (absolute), so they always fell back to flat DOM cards. Fixed. | Found while filming the loader. | Bug |
| The loader no longer opens a window on four panels with rounded corner masks. The black fades while the cards are in the air (from 0.75 s into the flight, over 1.5 s); the landing spot stays black until the middle card is on it; the side cards go once the last one lands; the middle card and the MK mark then dissolve into the page's own picture and mark, which sit exactly under them. The page is no longer zoomed at the hand-off. | The user found the four-sided opening poor and asked for a whole-box reveal or a smooth hand-off into the page element; the smooth one is taken. | User request |
| The project-picture hover keeps its look on the new sheet: its billow is scaled up by 1.5 to match the old amount, and it alone keeps the gentle perspective. | The hover was approved as it was. | Keeps the approved hover |
| Link preview: `social-card.jpg` (1200 × 630): the name in Anton, "Software engineer / Manchester, UK", the MK mark, and the Manchester photo as a card, black with still grain; a new file name so platforms fetch it again. Icons: MK in Archivo Black, stretched as the loader's mark, white on black, at 64 (favicon), 180 (Apple), 192 and 512 (manifest, maskable); `logo.png` likewise. Manifest colours black. | The user asked for the preview and logo to match the site. | User request |

## 19 Dec 2026: Polish before shipping, and the Manchester photo

| Decision | Reason | Source |
|---|---|---|
| Motion version hero: the user's Manchester photo, on the MCR sign under the giant knitted hat (`redesign/references/hero-2026-12-19-mcr.jpg`), cropped 2000 × 1333 from its foot and scaled to 1344 × 896. The figure for the stage light is cut with the u2net human-segmentation model from the user's computer, refined with GrabCut and a guided filter, its edge colours carried out from inside so no wall light rides on it; 363 × 644 at (492, 252). The open card now crops the photo from the top (anchor 0.9, was 0.22), because he sits near its foot. | User request. The white trousers on the white platform needed a real model, not seeds by hand. | User request |
| Simple version's particle portrait: drawn from the motion version's footer photo (`me-cut.webp`), lifted on black, 600 × 480. | User request: the close portrait reads in dots; the Manchester photo, where he is small, would not. | User request |
| Names grow on one-column layouts (768 to 1023 px): the hero name 19vw, a project's title 15vw. From 1024 to 1279 px the open project takes two thirds of the accordion, so its picture and text are not squeezed. | Seen at 768 and 1024 px. | My review |
| One recording (Webster and others): the player takes the full width, with "Desktop recording 3:17" and the live link in a row under it, in place of a narrow side column. "Desktop Recording" is "Desktop recording". | Seen at 1024 px. | My review |
| The home's small labels follow the project page: DM Sans, sentence case, no numbers (the role line, "Full-Stack, 2026, 565k lines of code", "Seen in", "Reach me", "Elsewhere", the footer, the build stages, the 404 and message pages, the section dots' names). The tickers and the loader's counter keep the mono. | The user called numbered, mono-capital labels AI tells on the project page; the home should not keep them. | Follows the user's request |
| Tools on a project page sit in two columns from 1024 to 1279 px; the gallery is two columns on phones; less space between a project's tagline and its description on phones; the phone number and the footer no longer wrap. | Seen at 1024 and 360 px. | My review |
| Keyboard: the section dots come after the page in the tab order (they were first, before the hero), and the whole-card link in each project, there for the pointer, leaves the tab order; "Explore the build" is its keyboard way in. | One tab stop per destination, in reading order. | Accessibility check |

## 18 Dec 2026 (near midnight): Less explaining in the simple version

| Decision | Reason | Source |
|---|---|---|
| Section headings stand alone. Gone: "Six projects, 2023 to now", "Pick an area to see the tools I use and the projects where I used them.", "One product, every layer of it…", "Swipe through the stages", "Choose a screen size and watch the product being used.", "The main choices, trade-offs, and results from each stage of the build.", "Pick an area to see the tools I used there.", "Open any screen or diagram for a full-size view." "The build" keeps one line, "Findafew, from a table to a live app.", which says what it is about. | The user asked to stop over-explaining; the controls and content show what to do. | User request |
| The four build stages keep their headline and tools; the paragraph under each is gone, so the cards are shorter. The figures it held stay in the ticker below. | "Descriptions are not necessary everywhere." | User request |
| The particle portrait loses its "Press and hold" caption and running status ("Signal stable", "Displacing"); its button's name still tells screen readers what pressing does. The status no longer re-renders the component. | Same. | User request |
| The 404 says "This page doesn't exist." The message page loses "Message received", "Delivered" and its "Message sent / Manchester / UK" footer and says "I'll get back to you soon." | Same. | User request |
| Kept: each project's description and tagline, each feature's line in "What it does", and the build stages' choices and reasons. They are the content, not instructions. | — | My judgement |

## 18 Dec 2026 (late night): The project page without the template tells

| Decision | Reason | Source |
|---|---|---|
| "What the product needed to do." becomes "What it does": a plain list of each feature's name and what it does, with lines between them. The numbers 01 to 06, the icons, the card grid and the sticky heading are gone. | The user called the numbered, iconned card grid AI slop. The features are not a sequence, and the icons repeated the names. | User request |
| Other headings lose their full stops and their slogans: "See it in action." becomes "Screen recordings", "Look closer." becomes "Screens and diagrams", "Tools behind the project." becomes "Tools", "How I built it." becomes "How I built it". The section dots use the same names. | Clipped slogans that end in a full stop read as template copy. | User request |
| Removed: "Case study 01 / 06" (the row now names the site), the coloured full stop after the title, the coloured square before the links, "Coverage: 6 parts of the product", the Frame / Run time / View / Audio panel, the browser's three dots on the recording, "12 items", the step numbers on the build stages (their dates give the order), the coloured squares on lists, and the ticker that repeated the feature names just above them. | Indicators and decoration that tell the visitor nothing. | User request |
| Small labels on the project page and its gallery are in DM Sans and sentence case, not mono capitals ("Private" becomes "(private)", "Next project" and "Full-Stack, 2025", tools joined by commas). The tools ticker stays as it was. | Mono capitals on every label are another tell. | User request |

## 18 Dec 2026 (night): The earlier simple version back, in the motion version's style

This replaces the late-morning redesign of the simple version below. The user found it redesigned too heavily and stripped of motion: the earlier layout was fine and only needed the motion version's style, and only scroll-driven animation and parallax should go. The earlier pages and components come back from ca8cd7e, restyled; the late-morning palette, type and copy stay.

| Decision | Reason | Source |
|---|---|---|
| Layout of ca8cd7e restored: the hero split with the particle portrait, the project accordion, the four-card build section with its two tickers, the skill tabs with their pictures and canvas effects, the large contact block, and the earlier project page (features, demo, build stages, tools, gallery, next project) with its tickers and section dots. | "The previous design wasn't too bad but should have been adapted into our style." | User request |
| Style: dark only (black, #f2f2f2, greys, still grain); Anton in capitals for names, titles and section heads, DM Sans for text, JetBrains Mono for small labels; every former section colour is white; Findafew keeps its teal on its own row, stripe and page. Inverse off-white bands (tickers, demo block, next project) are now dark with hairlines; the frames around pictures are hairlines, not 2 px white. Display sizes go up, as Anton is narrower than the old grotesk. | The motion version's look; user chose dark only. | User choice |
| Copy: today's. The name hero ("Mykhailo Kloz", "Software engineer / Manchester, UK", GitHub and Get in touch), "Selected work / Six projects, 2023 to now", "The build" with Findafew's data, backend, interface and ship stages, "Skills", and "Let's talk" with Reach me and Elsewhere. | User choice. | User choice |
| Kept motion: the opening loader (now a centred "MK", a thin bar and a counter), magnetic buttons, pointer pulses (white), the hover reveal of each project, the picture magnifier, the canvas effects on the skill pictures, the tickers, the section dots, the accordion stripe that grows under the pointer, the next-project line that runs across on hover. Reduced motion still turns these off. | "You should not get rid of all of the motion." | User request |
| Removed: everything driven by scrolling (the project page's progress bar, the scroll streaks in the pointer canvas, the home button gliding with the scroll) and the pointer tilt of the project pictures; the "Viewed 01 / 06" counter, its bar and the "Thank you" screen; the slogans ("Questions first. Tools second.", "Made with care. Tested in code."), the "Step inside" block, the Instagram strip and the fake loading stages. | "Just stop using scroll based animations and parallax"; the rest are extras that don't fit. | User request; my judgement where the user said extras stay "if fit" |
| The particle portrait samples a new cut-out of the hero photo on black (`public/editorial/portrait-signal.webp`), preloaded on the home for the simple version. | The earlier screen-print was the old photo on paper. | Follows the new hero photo |
| The demo surface's name still carries "Preparing recording" and "Buffering recording" while they show. | axe: label-content-name-mismatch, fixed in the late-morning pass and re-applied to the restored file. | Accessibility check |

## 18 Dec 2026 (afternoon): Cloth in WebGL, a lifting hover, the hero's stage light

| Decision | Reason | Source |
|---|---|---|
| The loader's cards are drawn as cloth in WebGL 2 (`home/sheet-gl.ts`): each picture is a 28 × 28 sheet whose middle runs ahead of its edges along the way it moves, with a wave travelling down its trailing half, lit from the upper left so the folds read as a surface, with a slight perspective. The bend follows the card's speed (full at 2.5 of its own sizes a second) and eases back without swinging past flat, so the portrait lands flat on the hero card. A card is drawn in WebGL once its picture has uploaded and stays a plain DOM picture until then, or where WebGL 2 is missing; the context is released when the loader settles. The SVG displacement bow (`cloth.ts`) is gone. | The user asked for the loading screen's pictures to bend like cloth in motion, as on surya-aditya.com. Its loader draws each picture as a sheet bowed along its travel with a trailing ripple and normal lighting; the technique is rebuilt here, not its code. | User request, with surya-aditya.com |
| The reel's pictures, under a mouse, lift off their frame (4% inset) as the same cloth: full colour, a dome under the pointer, swinging the way the pointer moves, and lying back flat when it leaves (`reel/reel-hover.ts`). One WebGL context serves every row; its canvas moves into the picture pointed at and leaves the page when the picture settles. The 4.5% zoom on hover is gone. | The user found the project picture hover boring. | User request |
| Hero photo: the user's second photograph (`redesign/references/hero-2026-12-18b.png`), unretouched, in the same 1344 × 896 crop. | The user supplied it for the hero. | User request |
| The figure no longer drifts with the pointer or grows as the card opens. Instead, near the pointer the wall behind him falls into shadow (62% black between the photo and the figure cut from it) while he stays lit, as if a stage light found him, and comes back as the pointer leaves; it answers how near the pointer is (within 130 to 330 px of the card), not where it moves. The wall plate is gone; the figure is laid exactly over the photo. | The user asked to remove the moving layers and come up with something better; a change of light reads on a 96 px card where small movements do not. | User request |

## 18 Dec 2026 (late morning): The simple version in the motion version's style

The simple version, shown to phones, reduced motion and anyone who switches, keeps its pages and sections but takes the motion version's look and drops what no visitor needs. Same structure: hero, projects, skills and contact on the home; overview, features, demo, build stages, tools, gallery and next project on a project page. Entry stylesheet 19.8 KB to 13.6 KB gzipped; the old cream-and-colour files (Cabinet Grotesk, IBM Plex Mono, the system illustrations) are gone.

| Decision | Reason | Source |
|---|---|---|
| One dark palette, the motion version's: black, off-white #f2f2f2, greys, and its film grain held still. The light theme and its toggle are gone. Findafew keeps its teal (#14b8a6) on its own page and links; every other project is black and white. | The user asked for the simple version to look like the motion version, which is dark only. The five section colours (coral, yellow, blue, mint, violet) appear nowhere in it. | User request |
| Type: Anton in capitals for names and titles, DM Sans for text, from the motion version's own font files. The mono uppercase labels are gone. | Same faces as the motion version; the Anton file is preloaded for the simple version as Cabinet was. | User request |
| Hero: the name, "Software engineer / Manchester, UK", the motion version's three links, and the new black-and-white photo, in place of "Full-stack developer." and the particle portrait. | Same opening as the motion version. | User request |
| "One product. Every layer." and its four cards become "The build": Findafew's data, backend, interface and ship stages, in the words the motion version gives screen readers, with the order of the film (build before projects). | The cards were general claims; the stages are facts from the build, and the motion version opens on them. | User request |
| Projects: a still list in place of the coloured accordion. Each row has a picture (black and white until pointed at with a mouse; in colour on touch), the name, year, scope and lines of code, the description, five tools and the source link. | The motion version's reel, without its motion. | User request |
| Skills: every group shown at once, without tabs, illustrations or canvas effects. "Used in" is dropped, as every group named all six projects. | A still page has nothing to hide behind tabs. | User request |
| Contact: the motion version's footer: Let's talk, Reach me (email that copies, phone, Manchester), Elsewhere, On this page, © and the switch. | Same close as the motion version. | User request |
| Removed: the 2.8 s opening loader on phones; the coloured section dots; the scroll progress bar; the colour pulses and magnetic pointer; the three scrolling keyword tickers; numbered colour chips; "Code-rendered portrait / Static signal", "@mykhailo.kloz" and an Instagram icon; "Questions first. Tools second."; "Made with care. Tested in code."; the "Step inside" block repeating Findafew; "Case study 01 / 06", "Viewed 01 / 06" and its bar; the "Thank you" screen after all six projects, which sent visitors to the contact after 3.6 s; "Coverage: 6 parts of the product"; "Frame 16:9 / Run time / View / Audio"; "12 items"; the browser traffic lights on the demo. | Template filler and progress indicators nobody acts on. | User request |
| The demo surface's name now carries "Preparing recording" and "Buffering recording" while they show. | Without the loader in front, axe met the surface while it loaded, its visible words missing from its name (label-content-name-mismatch). | Accessibility check |

## 18 Dec 2026: No needless work, the footer portrait reversed, plain percentage

An audit of every React commit, DOM write and canvas call, phase by phase. After the page loads, React does no work at all through the film except where an interaction asks for it (a skill opening). At rest, no section draws or writes anything except the footer clock's text and the visible drifts (the skills' ribbons, the Findafew features). Every canvas call lands on a canvas that can be seen. Writes to things nobody can see fell from 4,783 to about 2,700 in one scroll; the rest are the writes that hide an element and writes to zero-size elements, which are needed.

| Decision | Reason | Source |
|---|---|---|
| The process HUD's percentage shows plain digits; it no longer rolls them. | The user asked to remove the counter animation. | User request |
| The skills list's names no longer carry an underline when open or focused; keyboard focus shows a 2 px outline instead. | Hovering a name opens it, so the underline ran through its rolling letters. The line below names the open skill. | User report with a screenshot |
| The footer portrait is letters once they land, then turns into the photo from the face outward as the page scrolls on (`toPhoto`, logical 16.42 to 16.82, with the footer's mark). Over the photo, the letters grow back from the pointer and follow it; away, the photo returns. The footer's toggle for keyboard and touch now brings the letters back ("Show the portrait in letters" / "Show the photo again"). A reload while the photo forms lands once it has; the loader's hold of the photo is gone, as the photo is now the portrait's resting state. | The user asked for the portrait to be made from type, turn into the image, and go back to type on hover. | User request |
| The footer clock writes its own text each second instead of being state. | As state, each tick re-rendered the footer, the version switch and twelve rolling labels. | Audit |
| `RollText` is memoised. | A skill opening re-rendered its band's twenty labels whose letters had not changed. | Audit |
| Once the skills' ribbons have broken, the drift asks for no frames, and the gathering letters redraw only when the scroll moves. | At rest during the gather, the canvas redrew 2,400 letters 30 times a second for a sub-pixel drift of ribbons nobody could see. | Audit |
| The build scene, once hidden in the reel, and reel rows out of sight keep what they last showed; the frame that brings them back writes the rest. The blurred copies' colour is written only while the copy shows. | Hidden rows and the hidden scene were still written every frame. | Audit |
| Findafew page: the logo's canvas is cleared once after it hands off, and faded streets are not drawn. | The logo canvas was cleared, and so re-uploaded, every frame the features drifted; faded streets were drawn at zero opacity. | Audit |
| New hero photo: a black-and-white photograph the user made with GPT image from Claude's prompt (`redesign/references/hero-2026-12-18.png`). His head is three-quarter and he looks right, towards "here's one product, built in front of you". It's lit from the right, his shadow falls on a grey wall, and he wears a black T-shirt. It is landscape (3:2, kept at 1344 x 896), so the small card shows the centre and the card opening into the build window reveals the wall and the shadow instead of enlarging the face. Graded for the black page: the face is lifted, the edges darkened and contrast added, since the original had the face and the wall at the same grey (`hero-2026-12-18-graded.png`). AVIF 66 (61 KB, against 107 KB before) and WebP 85. | The user wanted a better hero photo that doesn't repeat the footer's: that one faces the camera, smiling, in even light, on black. The old hero was a white halftone print that glared on the black page and enlarged to a soft 480 px in the opening. | User request |
| The hero card no longer tilts or catches a glare under the pointer. Instead the photo comes in two layers: the wall with the figure taken out and filled in (`hero-plate`), and the figure cut from it (GrabCut with a soft edge from the known colours, `hero-figure`, its last rows repeated 40 px below the frame). The figure drifts against the pointer, about 30 photo pixels while the card is small and 16 once it is open, and grows 4.5% from the frame's bottom as the card opens, while the wall and the shadow stay. At rest the layers give back the flat photo (they are built against it), and the drift starts only once the intro lands, so the loader's picture hands over unseen. The flat photo shows until both layers have decoded. The animated version's pictures grow from 461 KB to 533 KB of their 560 KB budget. | "Not sure if I like the photo effect on hover. Keep it static", then "or maybe layer portrait from the bg and work around it to give picture deepness". Shown both; the user chose to ship the layers. | User request |

## 17 Dec 2026 (late evening): The footer portrait and the build section's restyles

Measured in the cloud Chrome that draws on the CPU, against the build before these two changes. Through the build section, the style work that touched over 1,000 elements went from 120 ms to 25 ms over one scroll, and no restyle now touches more than about 600 elements (they had reached 1,900 to 2,600). In the reel, a 2,653-element restyle is gone. Through the portrait's gather, canvas drawing fell by about a third and the slowest frame from 21 to 13 ms. Against the live build, the draw loop's mean cost per frame is lower in every band of the film. Every screen checked matches the build before pixel for pixel, apart from the drifting ribbons and the letters in flight, which move with time.

| Decision | Reason | Source |
|---|---|---|
| While the footer portrait gathers, a letter that has landed is drawn once onto a canvas of its own (`GatherCache`), and the canvas is drawn whole each frame; only letters in flight are drawn one by one, in the order they set off. The canvas sits on whole device pixels, so landed letters stay as sharp as before. A turned letter costs two canvas calls instead of three, and a letter too faint to see is skipped. | All 2,428 letters were drawn one by one on every frame of the gather, the heaviest work left in the film. | Profile |
| The build scene is hidden with `content-visibility: hidden` instead of `inert`. The schema's tables take the pointer through a class (`is-live`) instead of the plane's `pointer-events`. The schema map sits in a box with its own `visibility`, hidden with `content-visibility`, and its styles are worked out while the page is idle. | `inert` and `pointer-events` are inherited, so switching them on a plane restyled all of its 1,900 to 2,600 elements (9 to 20 ms each in the cloud). Hiding with `content-visibility` costs under 1 ms, and switching a class reaches only the 12 tables. | Measurement |
| Left as it is: a restyle of about 600 elements as the build's planes swap at the hand-off into the interface. | Several smaller planes change at once there by design. | Judgement |

## 17 Dec 2026 (evening): A softer Skills title

| Decision | Reason | Source |
|---|---|---|
| The square from the drop grows into an off-white card (900 by 560 stage units, grey 232) in the middle of the dark screen, not a white screen. SKILLS sits on it at 170 units, and the card shuts like an old television, as the screen did. | The user found the white screen too bright and too sudden. Of three rendered options (a grey screen, a card, a screen that dims to black), the user chose the card. | User choice |
| SKILLS no longer steps in a letter at a time. It sits still in black on the black screen the whole time, so the card reveals it as it grows and crops it as it shuts. It darkens in while the square is narrower than a letter's stroke, and goes once the card is a line, before the ribbons come in behind it. | The user asked for the box to reveal a title that has always been there. | User request |
| The card's growth and hold take half as much scroll again (3 scroll units per unit of scene time instead of 2, from outer 12.9 to 13.36), so it builds up rather than snapping open. Everything after it moves on by 0.46 units, and the film is 32.16 units long. Scene times are unchanged, so the skip links and the loader's landings still land in the same places. | The user asked for it to be slower. | User choice |

## 17 Dec 2026: Removing lag from the animated version

Measured in a cloud Chrome that draws on the CPU, so the numbers compare builds rather than predict a laptop. Scrolling the film, the draw loop's mean cost per frame fell in every band (for example 4.1 to 2.8 ms through the matching and 4.4 to 1.9 ms through the reel) and the main-thread tasks over 16.7 ms fell from 296 to 188. At rest, the page's CPU use halved on the skills and on the Findafew features, and on the footer it now drops to idle once the photo's reveal ends.

| Decision | Reason | Source |
|---|---|---|
| Each frame reads the scroll position once, first, and the pointer looks again at what is under it at the start of the frame. Nothing in the frame reads from the page after it has written. | The pointer's step read `scrollY` and hit-tested after every section had written its styles, so the browser worked out styles and layout in the middle of each frame and again to draw it. In the profile it was the largest single cost. | Profile |
| `inert` is written only when it changes (`setInert`), as are the skill band's styles. | Setting `inert` to the value it already has still invalidates the element's style; the reel, process, ruler, matching and skills did it on every frame. | Profile |
| The pointer inverts what is under it (`mix-blend-mode: difference`) over the hero, and from the white drop to the skills' ribbons breaking; elsewhere it is plain white. | Blending makes the browser draw the whole page into an image of its own on every frame. Elsewhere the film is dark, so plain white looks the same; over the ribbons, which light up white under the pointer, the inversion stays. | Measurement; design kept where it shows |
| Slow drifts that nothing else moves (the skills' ribbons and their words, the Findafew features' cells) are drawn at 30 frames a second (`driftDemand`). The features report when a light, highlight or name size is still easing, and those frames stay at full rate. | The drift moves a fraction of a pixel a frame, so half the frames look the same and cost half as much. | Measurement |
| Once the portrait has landed, the skills canvas is drawn again only when the portrait's reveal changes. The reveal ends at 0.998 instead of creeping on for seconds. | Frames drawn for the pointer's ring redrew the whole canvas; a resting pointer over the photo kept it redrawing for about eight seconds of change too small to see. | Measurement |
| A Findafew feature name whose last letter is fully in is written as one run of text instead of one call per letter. | Hundreds of text calls a frame while the cells drift. | Profile |
| The matching's beam search keeps its best 2,048 extensions in a bounded heap instead of sorting about 100,000 and slicing. The result is the same (checked on 300 seeds); it runs in less than half the time and makes far less garbage. The first search, and the skills' letter atlas and portrait cache, are built while the page is idle after the hero plays in (`whenIdle`). | They were built on the frame that first needed them: a 15 to 60 ms stall on reaching the matching, and a collection pause later. | Profile |
| The reel's dimming and its two blurred copies have layers of their own (`will-change: opacity`). | Their opacity changes every frame as the reel turns, which painted the pictures and their blur again each time. | Measurement |
| The `pointer: fine` media query is made once, not on every pointer move. | Small, and free to fix. | Review |
| Fonts are no longer inlined into the stylesheet (`assetsInlineLimit`), and the site's policy lets the Cloudflare analytics beacon post (`connect-src https://cloudflareinsights.com`). | Both showed as policy errors in the live console after the 14 Dec deploy: `font-src 'self'` turned away inlined `data:` fonts, and `connect-src 'self'` blocked the beacon. | Live console |
| Left as they are: the grain, the invite pulse on the featured project's link, and the subtree style work when big process planes show or hide. | Each is either a fixed, small cost or happens once per crossing; changing them would change the look for little gain. | Judgement |
| Not yet measured on a real GPU. The built-in browser pane on the user's machine (Intel Iris Xe, 125% scaling) was hidden, which throttles its frames. | The cloud's numbers stand in until then. | Open |

## 14 Dec 2026 (late night): Fixes from the user's review of the cursor, the bridge and the Findafew page

| Decision | Reason | Source |
|---|---|---|
| The matching panel's and the ship cards' caption rules apply to their direct `span` children only. They had styled every `span` inside, which took over the rolling digits' windows and broke the panel. | User report with a screenshot. | User report |
| The ring goes round a link's text, not its box, unless the link draws its own shape (a fill, an edge or padding of 6 px or more). The footer's links are blocks as wide as their column, and the ring had wrapped the column. | User report with screenshots. | User report |
| The bridge's strip pictures are links to their projects, as the reel's are: a plain click on a Findafew picture opens its animated page, the others go to their project pages. They come back to colour under the pointer and show Open. They stay out of the keyboard order, since the reel has the same links in order and these only pass by. | User request: "make those images a links as well". | User request |
| The title that flies between the reel and the Findafew page takes the stage's scale into its type. It was sized at the page title's unscaled 234 px while both words are drawn in the scaled stage, so it flew too small and snapped on landing, both ways: 13% to 15% at 1920 by 1080, more on bigger screens. | User report: "fix text title transitioning". Measured before and after. | User report |
| The logo's "you" is a word like the others, in the same type and colour, at the start of the row nearest where the plates meet. The big amber word, its hole in the cloud, its own fall and its pointer glow are gone, with the code that only served them. | User request: "make 'you' on logo to be the same part as other text - no special treatment". | User request |
| In the features diagram the pointer's cell holds no word. The newest feature is lit in Findafew's teal (fill, edge and full-white name) until the next one arrives, and the light fades once all sixteen are in. | User request: remove "you" from the hover, and highlight the last added feature one by one. | User request |

## 14 Dec 2026 (night): Microinteractions, first layer: the cursor and clicks

| Decision | Reason | Source |
|---|---|---|
| The cursor answers what is under it. Over a link or a button small enough (at most 440 by 100 px), the ring goes round it, a rounded box with a little room, and the link leans toward the pointer (a fifth of the offset across, at most 7 px, and a third down, at most 5 px) and springs back when the pointer leaves. A bigger link only leans. Over something a click acts on, the ring fills white with the word for what the click does: View on a project picture that is not up, Open on the Findafew band, Copy on the email, then Copied. Anything else that answers to the pointer still grows the ring. While the page scrolls under a still pointer, the cursor looks again at what is under it. | User request: "packed with microinteractions"; chosen group: cursor and clicks. A word only appears where it says what the click does. | User request |
| A press squeezes the ring (less round a link, so it stays clear of the text) and swells the dot; a click sends a ring out from where it landed. Neither runs with motion reduced; the custom pointer stays off under forced colours and more contrast, as before. | Same request. | User request |
| Live counters roll digit by digit, each in its own window that fades at its edges: the build percentage, the test counts in the ship scene, and the matching pairs and group size. A digit that changes again within 140 ms steps instead of rolling, so at speed the fast digits flick and the slow ones roll, as on a real counter. Screen readers get the number as text. | Same request. | User request |
| The animated version's script budget rises from 77 KB to 90 KB (now 76.6 KB), for the microinteractions to come. The stylesheet is at 11.7 of its 12 KB. The film still keeps the fixed 1440 by 900 stage. | User choice. | User choice |

## 14 Dec 2026 (evening): The drop, the SKILLS title, the loader's row, underlines

| Decision | Reason | Source |
|---|---|---|
| The drop reads as liquid. The last picture rounds into a bead first, softens (blur) and glows as it turns white, hangs and forms a point, falls point up with a short streak behind it, lands flat with a ring, springs a little past into the square, and the plus splashes out inside two widening rings. The last project's text clears as the picture starts to gather, so the drop moves alone. | User review with a screenshot of the gathering picture: "polish the drop dot animation". | User review |
| SKILLS starts stepping in when the white square is half grown (`TITLE_AT = 0.5`), not once it covers the screen; black on black, the letters show where the white has reached. | User review: "transition 'skills' text earlier". | User review |
| The loader's twelve side cards each show a different picture, two per project, from the projects' 480-wide screens, each with its own crop point so a tall card shows a phone screen, a photo or a whole headline. They replace seven reel pictures repeated around the row. | User report with a screenshot: repeated pictures and cut-off text ("fix loader images"). | User report |
| No underline on hover alongside the letter roll: removed the hero menu's sliding line (which the switch also got), the bar under "Let's talk", the loading screen switch's underline, and the thicker line on the Findafew page's links. Keyboard focus keeps the site's outline; the Findafew links no longer turn it off. | User report with a screenshot of "View without motion": "some of the links have underline hover effect alongside text effect". | User report |

## 14 Dec 2026 (late afternoon): The loader's window, the drop into the bridge, unique strips

| Decision | Reason | Source |
|---|---|---|
| The WebGL dissolve is gone. The loader lands as it did before it: the middle card flies to the section's own element and the black opens around it as a window onto the page, on every section. The loader's cards keep their cloth bend and the switch still shows on the home only. | User review: the landing still showed black blocks on white at full scale, out of the design's look; "bring it back to old way where it transitions into the section elements". Replaces the dissolve rows of the two sections below. | User review |
| A reload in the middle of the bridge does not land there. Before the screen turns white it lands back on the last project (where the drop begins); from the white screen on it lands on the skills, where the page's Skills link goes. Every other saved place is kept. | Landing on the white screen opened the loader's black window over white, which is the broken look the user reported. | User report |
| The plus grows out of the projects: as the reel rolls away, the last project's picture gathers up into a white drop (`dropGather`, 11.25 to 11.58), falls to the middle, faster as it goes and drawn out along its way (`dropFall`, to 11.8), lands flat, springs back into a square and splashes out into the plus. No black gap between the reel and the plus. | User review: "between the plus and projects sections there is a black screen ... the plus [should] form from the last (projects sections) maybe as a drop effect ... it should not be disconnected." | User review |
| The bridge's strips show 26 different pictures, the best of each project's screens (6 of Findafew, 4 each of the others), every one shown once; every project appears in both strips. Each strip slides only as far as the screen's width leaves room, so it still spans the screen from side to side. The pictures load once the reel is on screen. | User review: "use best of the images from each project. do not reuse the same ones." Replaces the three-sets row of the section below. | User review |
| The SKILLS title on the white screen is 220 stage px, down from 540. | User review: "skills text seems to be too huge". | User review |

## 14 Dec 2026 (afternoon): The user's review of the letter rolls, the bridge and cloth

| Decision | Reason | Source |
|---|---|---|
| The big letter roll is gone. The section titles, the hero name, "Let's talk" and the Findafew title are back to their own rises from before it; the project names and "Selected work" are plain again. The one letter animation left is the step of the hover roll: on links and buttons on hover, and once, on the bridge's SKILLS title, which steps up a letter at a time (45 ms apart) when the screen turns white. | User review: the big roll was overused and distracting, the SKILLS title too lively, and on load titles vanished and rolled again instead of entering. User choice: "abandon type 1 in favour of type 2". Replaces the first row of the section below. | User review |
| The loader's dissolve flipped its vertical axis with the screen height in CSS pixels against the canvas's device pixels, so on a display scaled above 100% the window onto the page sat too low and the black covered part of it. It now flips in device pixels. | User report with a screenshot; reproduced at 125%. | User report |
| The bridge has two strips of the projects, as far from the top as from the bottom, the top one running the other way and in the other order. Each is three sets long and travels within 600 stage px past both sides, so it reaches the screen's edges throughout, letterboxed or not. | User review: "make the images symmetrical". | User review |
| Cloth comes off the reel's pictures and the bridge's strips and goes on the loader's cards: each card bends across and up and down with its own motion as the strip gathers and the middle card flies, through its own pair of filters. A card that is a window onto the page stays straight, since the page behind it does not bend. | User review: "remove physics effect from those images and add it to the loading screen animation images". Replaces the last row of the section below. | User review |

## 14 Dec 2026: Letter rolls, section landings, the bridge and cloth

| Decision | Reason | Source |
|---|---|---|
| The big letter roll, after accordion.net.au: each letter slides in tilted 12° through two copies of itself (text shadows a line and the clip's room apart), later letters from further out, so a line lands as a wave. It plays on the section titles (DATA, BACKEND, INTERFACE, SHIP, LIVE, both ways, in the direction of scroll), the hero name after the loader, each project's name as its row becomes current, "Selected work", "Let's talk", the bridge's title, and the Findafew page title on a direct load (opened from the reel, the title already flies in). The first project's name is left whole, as asked earlier. Rolls wait while the loader covers the page. | User request: "big one where letters slide multiple times with slight angle". Transform-only Web Animations, so they run on the compositor. | User request |
| The hover roll on every text link and button of the animated version: each letter steps up out of its line and the copy below takes its place, 16 ms apart. It replaces the underlines that hover used to draw (split letters cannot carry an underline; the skills list's chosen-skill underline is now a drawn line). The letters are hidden from assistive technology and each link or button carries its text as its name, so names and visible text match. | User request: "each letter is replaced with the one from below one by one". | User request |
| Each section's loader landing is now a window onto the section itself: on every section but the hero and the Findafew page, the middle card of the strip shows the live page through it, flies to the section's frame, and the black then dissolves outward from it. The black is drawn in WebGL (one full-screen shader) with a noise-roughened front, an ordered dither and a band of white specks behind the front; without WebGL the flat panels remain. The hero and the Findafew page keep their pictures and open with the same dissolve. | User choice ("land on its own content", Surya Aditya's noise and dither). The old landings showed an unrelated photo, an empty panel, and then the scene popped in. | User choice |
| The bridge from the projects to the skills, after the user's recording of accordion.net.au: a white plus spins in as the reel leaves, draws its arms in to a small square while the six projects pass beneath it, the square unwinds and grows into a white screen, SKILLS rolls in, and the screen shuts to a line and a point before the ribbons draw in. It adds 1.4 of scene time and 2,800 px of scroll; everything after it moved on by the same, and the skip links, footer links, reduced-motion keys and loader thresholds with it. The custom pointer inverts what is under it so it shows on white. | User request with a recording. | User request |
| Moving pictures bend like cloth: the reel's pictures and the bridge's film strip. An SVG displacement filter bows them (the middle leads, the edges lag) and a scale stretches them along the motion, both following the speed through a spring, so a picture that stops swings back past flat. The filter is only set while there is a bend. The first project's row is the live app window, not a picture, so it does not bend. | User request: "image move animations, when they stretch on motion like a cloth would". The DOM pictures keep their layers, hover and 3D drum; WebGL would have meant rebuilding the reel. | User request |

## 14 Dec 2026: Fixes from the user's review of the animated version

| Decision | Reason | Source |
|---|---|---|
| The data scene ends on the hover state over `User`. Between the last relation drawing in and the start of the pull-back, `User` is ringed, its related tables stay lit, the rest dim, its relations turn white and the tip reads "User, 36 columns". A pointer over another table takes over. | The user asked for the hover state to be the scene's last scroll-driven beat, so visitors who never hover still see it. `User` is the table in the user's screenshot. | User review |
| Modules stay hoverable through the backend scene. Two things stopped them: the guided tour (chat, plans, group proposals) switched hover off for its whole stretch, and before the API sheet came in, its invisible outline sat on the module sheet and took every hit. Now a pointer that moves over the stack takes over from the tour (one resting where the scroll left it does not), and the API sheet blocks hits only where it is drawn. | A visitor who only scrolls still sees the tour; one who points gets what they point at. | User review |
| The matching zoom: the camera lands on the card in the first 86% of the zoom, then the panel fades in over the still card, which by then has the panel's size, place, colour and corner radius. Once the zoom starts, the card's name is drawn above the stack: it keeps to the card's corner, grows only until it is readable (13 px) and stays on as the panel's heading. The card's glow goes before the card grows. | Before, the panel faded in over a card that was still turning, and the name faded out as the zoom began. | User review |
| Pipeline connections draw at most one full length every 0.6 s, and follow the scroll exactly when it is slower. Out of sight they take their place at once; reduced motion keeps them tied to the scroll. | Each connection had about 65 to 130 px of scroll, so one wheel step snapped it from nothing to done. | User review |
| On the reel, the first project's link reads "Open the full project" in an outlined pill that pulses twice when its row is fully shown; the other rows keep "View project". Reduced motion turns the pulse off. | Visitors could take the reel's run-through for the whole demo and move on. | User review |
| The switch reads "View without motion" in the animated version and "View with motion" in the simple one, replacing "Simple version" and "Animated version". | It says what clicking does. | User review |
| The switch is offered on the home only: each version's hero and footer, the simple contact section, and the loader when it plays for the home. Project pages, the not-found page and the contact confirmation no longer show it. | User request. The choice is remembered, so it still holds on every page. | User request |
| The app window's text no longer slides up as it appears; it still fades and wipes in from the left. | User request. | User request |
| Each pipeline connection shows no more than the fainter of the two cards it joins (a connection to the app window follows its card alone), and so does its drawing line and moving dot. | The whole network faded in with the diagram, so lines showed before the cards they lead to. | User review |
| The first project on the reel shows its name, dates, description and link whole from the moment the reel brings it in, with no fade-up and no word-by-word reveal. It still dims when another project takes over. The link's pulse starts once the row is the current one. | User request, so it is all there from the start. | User request |

## 13 Dec 2026: Phase 7 of the polish plan (platform upgrade)

| Decision | Reason | Source |
|---|---|---|
| Every pull request now compares its screens with the base branch's, built in the same CI run: the simple home and two project pages on a phone, the film at 11 scroll positions and the Findafew page at 6. `npm run test:visual -- <base build>` runs it locally. It uses Playwright's own snapshot comparison, so nothing new is installed. Each screen allows a share of changed pixels above its measured noise: 0.05% for the simple pages, 0.2% for the film's quiet screens, and 1 to 6% for the five that keep moving. | The upgrades that follow change the build tools and React itself; this catches a visual change that the tests and types would miss. It passed two equivalent builds and caught a 6 px heading shift and an inverted reel. | Polish plan |
| Vite 6 to 8.4 and `@vitejs/plugin-react` 4 to 6. Vite now builds with Rolldown and minifies with Oxc: the build takes half a second instead of 2.4, the entry script is 84 KB instead of 88 and the animated version's 70 KB instead of 73, gzipped. The config's imports gained their `.ts` extensions, which a later Vite will require, and `tsconfig.node.json` now type-checks the visual check too. | One upgrade at a time, as planned. Types, lint, 103 unit tests with coverage, 18 end-to-end tests and the visual check against the Vite 6 build all pass; the first load has the same requests and 7 KB less script. | Polish plan |
| Vitest 4 to 5.1, `@vitest/coverage-v8` with it, and jsdom 24 to 31. `@types/node` moves from 20 to 24, which Vitest 5 requires and which matches CI's Node 24. `npm audit` now finds nothing. | The two moderate Vitest advisories carried since Phase 2 are gone. The 103 unit tests and the coverage floors pass unchanged, and the production build is byte for byte the same. | Polish plan |
| React and React DOM 18.3 to 19.3, with their types. Six type fixes (`useRef` now takes a first value, and a `RefObject` no longer includes null unless it says so). The three `exhaustive-deps` suppressions are gone: the film, the project overlay and the Findafew page read what they deliberately take once through `useEffectEvent`, and list their refs. The reel's colour shots and the Findafew card tints now load at low priority through `fetchPriority`. | The plan's upgrade. Types, lint, 103 unit tests, 18 end-to-end tests and the visual check against the React 18 build pass, and frame cost stays within run-to-run noise. | Polish plan |
| React 19 costs every visitor about 22 KB more script: its runtime takes the entry script from 88 KB to 106 KB gzipped, and that budget rises to 117 KB with this reason. The desktop's first load is 981 KB, still under 1 MB. The phone's is 392 KB, against 386 KB after Phase 5, because React 19 now sets an image's `src` after `loading="lazy"`, so pictures below the fold really wait; React 18 set it first and fetched them at once. The other budgets come down to 10% above today: the animated script 77 KB, its stylesheet 12 KB. | Staying on React 18 would keep the 22 KB but leave the site on a release line that only gets fixes. Revert this one commit to choose that instead. | Polish plan |
| The visual check walks the simple pages before taking them, so their lazy pictures load as they would for a visitor. | With React 19's working lazy loading it caught a picture not yet loaded, a difference in the test, not the page. | Polish plan |
| Left for later: 17 components still use `forwardRef`, where React 19 passes `ref` as a plain prop, and two use `Context.Provider` and one `useContext`, where React 19 has `<Context>` and `use`. | All still work in React 19; moving them is a separate, mechanical change. | Polish plan |
| lucide-react 0.479 to 1.91. Lucide 1.0 dropped its brand icons, so the GitHub and Instagram outlines the simple site used are rebuilt with Lucide's own `createLucideIcon` from the 0.479 shapes, in `components/icons/lucide-brands.ts`, under Lucide's ISC licence. Lucide 1 has slightly redrawn nine icons the simple site uses (moon, wrench, the cloud and server cogs, credit card, building, refresh, mute, phone); they are kept as the library draws them now. | The plan's upgrade. Types, lint, 103 unit tests and 18 end-to-end tests pass; the visual check passes, and a pixel count found only those nine icons changed. | Polish plan |
| React Router (7.18.7, the latest 7.x), Wrangler (4.173.1) and Playwright (1.66.0) were already current. React Router 8 exists; the plan keeps 7.x. `npm audit` finds nothing. | Nothing to change. | Polish plan |

## 13 Dec 2026: Phase 6 of the polish plan (accessibility)

| Decision | Reason | Source |
|---|---|---|
| The custom pointer (the home's dot and ring, the Findafew page's dots) shows only with a fine pointer, no forced colours and no contrast preference; otherwise the system pointer stays. Browsers too old for those queries keep the system pointer and no custom one. | Windows contrast themes and macOS Increase contrast need a pointer they can see and recolour. Tested both ways in the end-to-end suite. | Polish plan |
| The screen-reader list of skills is built from the data the skills canvas draws (each skill and the projects whose technologies include it), word for word what the hand-written list said. A unit test keeps the build summary to what the section draws: its acts, core tables, counts, matching weights, pipeline gates and the reel's projects. | The two could drift. The test found one gap already: the summary left out the user interests join table, now added. | Polish plan |
| Screen readers meet the film's sections in its order: introduction, build, selected work, skills, contact. Two empty elements carry `aria-owns` for this: one before the stage takes the introduction, one after the build takes the rest. The markup keeps its stacking order. | The sections stack in the order their pictures need, so the build summary and an h2 came before the h1, and the skills came after the contact section. The build cannot be moved this way, as it uses `display: contents`, and Chrome leaves an owner's own children in place. Tested in the end-to-end suite through Chrome's accessibility tree. | Polish plan |
| At 200% zoom the desktop drops to the simple site, which scrolls once its own intro has finished, and zooming back out returns to the film, or to the Findafew page if it was open. | Tested from the film, the loader and the Findafew page; one end-to-end test covers it. | Polish plan |
| The tree walk (Chrome's accessibility tree, which NVDA reads) found nothing else to fix. Notes: off-screen sections are inert, so a reader meets the reel, skills and contact only on their scene or through the skip links; at the skills scene the skill buttons and the skills list both read out; headings styled in capitals read in capitals. The manual NVDA pass with Chrome is still to do, on Windows. | The rest reads as intended. | Polish plan |
| Open content question: the simple Findafew page says 533k lines (counted by the rule in `project-summaries.ts`), the animated page 565k. | Both come from `src/data`; which is right is the owner's call. | Polish plan |

## 13 Dec 2026: Phase 5 of the polish plan (performance)

| Decision | Reason | Source |
|---|---|---|
| The animated version's pictures are AVIF with a WebP fallback. The reel screenshots are 720 px wide, about twice the 342 px they are shown at on a 1440 px window (AVIF quality 65, WebP 85); the Findafew cards keep their size (AVIF 65, WebP 85); the hero portrait keeps its 480 px, since it is shown enlarged, at AVIF 80 and WebP 90; the Findafew loader picture gets an AVIF (65) with its WebP as fallback. The grain stays one WebP (90), because AVIF smears noise, and the footer cut-out is unchanged, because AVIF saves nothing on it. Encoded with Pillow 13, AVIF speed 4. The originals are removed and stay in the git history. | Desktop first load 1,587 KB to 965 KB, pictures 1,219 KB to 616 KB. At three times zoom the AVIF and the original cannot be told apart; the screens match within the usual noise. | Polish plan |
| The format is chosen once: while the animated code loads, the browser decodes a 1×1 AVIF, and every picture then gives the AVIF or the fallback. | Some pictures are drawn on canvas or set as a CSS background, where `<picture>` cannot choose; one decision covers all of them. | Polish plan |
| The picture files written to the user's machine carry a C2PA content-credentials manifest saying Claude provided them, about 5.8 KB each (about 85 KB of the first load). They are kept. | Removing provenance labels is the owner's call, not the tool's; the page meets the 1 MB goal with them. | Polish plan |
| The Cabinet 800 font and screen-print portrait preloads apply only where the simple site starts: the gate's own capability query, negated, or reduced motion. | The animated version downloaded 105 KB it never shows. A desktop visitor who chose the simple version loses only the head start. | Polish plan |
| Left as they are: Cabinet 400 still loads on desktop (20 KB), because the simple site's stylesheet sets it on `body`; the project summaries (about 1.5 KB gzipped) stay in the entry script for the shell, as the full records already load with their routes; the simple site's stylesheet is not split. | Each would cost the simple site a risky style change or phones an extra request for a small saving. | Polish plan |
| The loader already waits only for what its first screen shows (its landing picture, the portrait, the grain, the seven row pictures and the fonts). The footer cut-out now loads at low priority. Low priority for the reel's colour shots waits for React 19 (Phase 7), as React 18 does not know the `fetchPriority` prop. | Nothing the first screen needs is held up; the rest takes what bandwidth is left. | Polish plan |
| The reel and hero write their styles through the shared write cache (`home/frame-dom.ts`, moved from `process/`), so unchanged values are not written again, and the reel skips its rows while it is hidden, repainting them on the first frame it shows. | Measured again in Phase 6 with a corrected wait (the first measurement could start during the loader), median of five runs: script time per frame falls 10 to 39% and style recalculation 34 to 46% in the hero, build, reel and skills, the footer is unchanged, and frame counts are equal or higher everywhere. The screens match, including returning to the reel and hero after they were hidden. | Polish plan |
| The size budget gains the animated version's pictures (560 KB; 505.6 KB today, including the manifests). The script and stylesheet budgets stay, as those sizes barely moved. Lighthouse on the preview and a frame check on a real mid-range laptop wait for a preview deploy. | The pictures were the bulk of the first load and had no guard. | Polish plan |

## 13 Dec 2026: Phase 4 of the polish plan (structure)

| Decision | Reason | Source |
|---|---|---|
| The six unused logo components and `logo.png` are deleted. `react-icons` is removed: its arrows and spinner are now lucide icons (already a dependency), and the GitHub and LinkedIn marks are two local SVG paths from Font Awesome Free 6 (CC BY 4.0, credited in `components/icons/brand-marks.tsx`). | Nothing imported the logos, and one icon library is enough for three icons. The simple pages are pixel-identical. | Polish plan |
| The animated home is split: `home.tsx` goes from 658 to 411 lines, with the cursor, the project overlay (opening and closing flights, Escape, history), the skip links and the DOM helpers in their own files. | Each part can be read and changed alone. End-to-end tests pass, the build-against-build screens are within noise and the cursor behaves the same. | Polish plan |
| The featured project is one setting, `FEATURED_PROJECT` in `src/data/cinematic/featured-project.ts` (slug, reel row, scene time), used by the entry check, the overlay, the home and the reel instead of separate Findafew checks. | Changing the featured project is one file, though a new one still needs its own animated page. | Polish plan |
| The simple project page is split: `project-detail/index.tsx` goes from 1,856 to 454 lines. The gallery dialog, signal rail, demo player, build steps and tools picker have their own files, and the demo player and tools picker keep their own state. The effect that reset that state on a project change is removed: each project route is its own lazily loaded component, so a project change always mounts a fresh page. | The page component now holds only the journey record, navigation and layout. Playing, muting and switching recordings, opening a build step and picking tools by click, arrow key and hover behave identically on the old and new builds. | Polish plan |
| The animated Findafew page is split into a painter per section, as the features and streets already were: the opening hand-off (`opening.ts`), the numbers (`numbers.ts`, with their markup in `numbers-figures.tsx`) and the cursor dots (`dot-cursor.ts`), with the fonts and the layout kept between visits in `prepare.ts`. `findafew-page.tsx` goes from 677 to 450 lines; what stays is sizing the stage, running the frame in order and the markup. | The plan aimed under 350 lines, but the rest is the page's own work, and moving the sizing out would only pass half its elements to a helper. The page screens match the old build, and the letter lift, cursor dots and link spread match to the hundredth of a pixel. | Polish plan |
| The animated home's frame loop, scroll spring and loader hand-off are hooks (`film-loop.ts`, `use-home-scroll.ts`, `loader/use-loader-handoff.ts`), the pointer is a module (`pointer.ts`) and the screen-reader skills list is a component. `home.tsx` goes from 411 to 332 lines and keeps the hook order, so its effects run in the same sequence. | The plan aimed under 250; the rest is the frame itself, the section jumps and the layout. End-to-end tests pass, the build-against-build screens are within noise, and the parallax and cursor match. | Polish plan |
| `DecryptReveal.tsx` (1,029 lines) stays one file. | It is installed from the canvas-ui registry (`components.json`); splitting it would block updates from there, as with the shadcn parts. | Polish plan |

## 12 Dec 2026: Phase 3 of the polish plan (tests)

| Decision | Reason | Source |
|---|---|---|
| Unit tests cover the bugs found this week: the title flight runs one loop and stops when cancelled; a reopened Findafew page starts unlit; reduced motion grows the features a whole cell at a time (now `featureGrowth` and `featureBirth` in `features.ts`). | Each passed lint, types and the old tests. | Polish plan |
| Automated accessibility checks (axe, WCAG 2.1 AA, serious and critical) run in the end-to-end suite on the simple home and project page and on the animated home, footer and Findafew page. The animated version passed; four simple-site findings are fixed: project buttons' names now contain their visible text, the portrait's decorative "MK/" is drawn by CSS, the demo player's error label matches its message, and the sideways-scrolling list on phones takes keyboard focus. The video's fallback sentence is removed. | Phase 6 would otherwise start from a red CI. | Polish plan |
| A size budget runs in the release gate: entry script 97 KB, entry stylesheet 22 KB, animated script 80 KB, animated stylesheet 13 KB, gzipped. Coverage of `src/lib/cinematic` (100% lines, 96% branches today) has a floor of 98% lines and 92% branches, checked in CI. | Lock in today's sizes and the engines' tests. | Polish plan |
| No jsdom test of the project overlay: jsdom has no canvas, and the end-to-end tests cover opening, closing, focus, history and the scroll lock in a real browser. | A mocked canvas would test the mock. | Polish plan |
| The prototype parity suite is not wired into CI. The app now differs from the prototype on purpose (switch, skip links, loader link, reduced motion), so a 0.5% pixel gate against it would fail on intended changes. It is retired once the port is signed off; a build-against-build visual check comes before the React upgrade. | The plan allowed retiring it after sign-off. | Polish plan |

## 12 Dec 2026: Phase 2 of the polish plan (tooling)

| Decision | Reason | Source |
|---|---|---|
| ESLint 10 with a flat `eslint.config.js`; `@eslint-react` replaces `eslint-plugin-react`; `eslint-plugin-react-hooks` 7 with its React Compiler rules; lint covers source, tests, scripts, configs and the Cloudflare function. | ESLint 8 and 9 are out of support, and `eslint-plugin-react` does not support ESLint 10. The new hook rules found refs read and written during render in the film, now synced in layout effects. | Polish plan |
| TypeScript 6.0.3, not 7. `tsconfig.node.json` now type-checks the Vite and Playwright configs and the browser tests; the `./dist/*` path fallback and `baseUrl` are gone. | `typescript-eslint` supports TypeScript below 6.1 only. TypeScript 6 deprecates `baseUrl` and no longer loads every `@types` package, so the library is set to ES2022 for `.at()`. | Polish plan |
| Husky 9, lint-staged 17, Prettier 3.10, Tailwind 4.3; `tw-animate-css` replaces `tailwindcss-animate` (same class names). | Current versions; `tailwindcss-animate` is a Tailwind 3 plugin. | Polish plan |
| Six `set-state-in-effect` and two `flushSync` findings are kept with a reason beside each: subscription syncs, a DOM-dependent list, storage, View Transitions, and the Classic project page's resets (for the Phase 4 split). | They are deliberate patterns; rewriting them would change behaviour in a tooling pass. | Polish plan |
| Vitest stays at 4.1.10 for now: npm's resolver crashes installing 4.1.12, which fixes the last two moderate advisories (test runner only). Moves to Phase 7 with the Vitest upgrade. | npm `edgesOut` crash in peer resolution. | Open item |

## 12 Dec 2026: Phase 1 of the polish plan

| Decision | Reason | Source |
|---|---|---|
| The switch reads "Simple version" on the animated site and "Animated version" on the simple one. It sits last and at 60% white in the hero menu and the Findafew header, stays in the footer's small print, and appears on the loading screen until the window starts to fly. | Name it by what the visitor gets; make it an option rather than a destination; give a way out at the moment people decide. | Polish plan recommendations, "Follow recommendations" |
| The "Backend Developer, August 2023" timeline entry is removed from `src/data/me.ts`. | It never happened, and the entry script shipped it to every visitor. | "I have never been employed" |
| `rebuild-2026/` moved to the ignored `temp/archive/`; its preview page and Career project doc deleted (the doc's text kept beside the folder). Merged branches deleted; ten unmerged `work/*` branches kept for a decision. Agent skills stay tracked but are marked vendored. | Clean-up from the polish plan. Untracking the skills would have kept them out of new agent worktrees. | Polish plan recommendations |
| "3,116 tests" stays. | It is the sum of the counts already in `src/data/projects/findafew.ts`: 1,758 unit, 1,166 backend and 192 Playwright. | Project data |
| From an independent review: closing a project page now returns focus to the reel row once the row can take it (it was lost after scrolling into the page); the hero and footer section links, used from the keyboard, jump and focus inside the section; the three skip links from v38 (projects, skills, contact) are ported; a render error in the Cinematic version falls back to the Classic site; the project page is a modal dialog, inert while the loader plays; closing steps back through history when the page was opened from the film, so Back no longer reopens it; the film's hidden summary no longer repeats the Process text. | Keyboard focus was dropping to the page on core paths, and an error would have replaced the whole site with an error screen. | Review findings, plan Phase 1 |
| "Built solo" removed from Findafew's Classic summary and project record, and "so one developer ships at team scale" from its AI-first decision. | The 9 Dec instruction not to mention working solo; v53 already removed it from the prototype. | User instruction |

## 12 Dec 2026: App port, Findafew page

| Decision | Reason | Source |
|---|---|---|
| The cinematic Findafew page runs on `/projects/findafew` in the app (commit `ccdac11` on `redesign/cinematic`). It opens from the reel with the title flight and closes by All projects, Escape or Back, returning focus to the row's link. | Port of prototype v54; matches it at 0.8–4.5 screens, with pointer, and in its open and close flights. | "Go on" |
| Under reduced motion, where the prototype is wrong, the app differs: the Tests figure appears only when its fact hides, and the features grow one whole cell at a time with the scroll. | The prototype draws the figure over its fact at 0.66–0.8 screens and shows "1 feature" until 3.25 screens, then all 16 at once. | Found in verification |

## 12 Dec 2026: Prototype cleanup, v54

| Decision | Reason | Source |
|---|---|---|
| v54: dead code removed (the tests grid's 186 KB of test names, cells, blocks, tooltip and styles; 14 unused functions and values; 3 unused CSS classes). The source is split into `src/` (18 script files, 4 stylesheets, 2 data files), formatted, with a header per file; `build.mjs` builds `index.html`. The page is unchanged: the 87 checkpoints compare pixel-identical. | "cleanup the demo and work on its readability". The handoff's coverage check would not have caught data that is built but never read. | User |

---

## 10 Dec 2026: Handoff to GPT, v53

| Decision | Reason | Source |
|---|---|---|
| v53: "Built solo." removed from the Findafew line in the home reel. Nothing else changed. | The user said on 9 Dec not to mention working solo; the reel line was missed then. Found while reviewing the handoff prompt. | User instruction |
| The port to the React app is handed to GPT with `redesign/HANDOFF-PROMPT.md`. Phones and tablets keep the current site; capable desktops get the cinematic version, with a switch back to the current site. | Running low on Claude usage; the scroll-based version would look poor on phones. | User |

---

## 9 Dec 2026 (evening): Project pages, v43 (polish; title transition; whole cards)

| Decision | Reason | Source |
|---|---|---|
| v44: the amber dot rides in front of the logo, so it moves with the tilt; the logo is smaller (466 px); the name sits lower, its baseline shared with the live link; at the end of the hand-off the tests figure sits high, level with the top of the grid. The logo's rows tighten automatically so there is always a character for every test. | "Yellow dot is not moving"; "title lower, logo smaller, test count higher". | User |
| v45: the amber dot is now the word "you", set in amber on a plane in front of the cells. It hides whatever passes behind it, comes forward and opens up as the pointer nears, and in the hand-off its three letters gather into the first square. The tests figure is back at the bottom of the right column, growing in place from the Tests row. On the home page, the focused row is one link from rule to rule and edge to edge; the links and buttons inside keep their own job. | "Bring test count to where it was"; "yellow logo center still stays on the same place … turn it into text as well"; "this whole area should be a link". | User |
| v46: section 2, "Counted, not claimed", built into the live page from the round-2 stills: tests to routes (a shell), routes to tables (arcs), tables to modules (a floor plan), each change in two beats (the needed squares light up and the rest fall away, then they travel on bent paths), the figure counting what lands, one feature line per shape, hover cards, drag to push squares aside. It shares the opening's pinned stage, so the hand-off from the grid is seamless; the page is now 7.5 screens long. The one-tap trace (stills 2e, 2f) is not built. | "implement", "but dont implement the last one". | User |
| v47: section 2 replaced. The numbers as on the old page (3,116 tests, 28 backend modules, 287 HTTP routes, 127 database tables; digits roll; the tests figure is carried up from section 1), then the 42 features as the brand's cells, splitting from one cell that holds the count; the pointer is a cell called "you" and its neighbours light up. The page is 7.4 screens. The "how it's built" beats and the hand-over to section 3 are on hold. | "I want to keep those numbers, which should be followed by the features styled very creative and award winning"; "implement it". | User |
| v48: the tests grid (3,116 squares and the big figure beside it) is removed. The opening hands over in one screen: the logo's words fall away row by row, the name sinks, the facts slide out, and the tests figure grows from its row straight into "By the numbers". The block labels and the hover on test squares went with the grid. | "remove this one" (screenshot of the grid). | User |
| v49: numbers centred on their own screen; the features on the next screen, filling the whole window; 16 features (the strongest of the 42), light DM Sans in sentence case, thinner walls and smaller nodes; names written in letter by letter as each cell is born; cells drift slowly; "you" and its neighbours as before. Page 4.9 screens. | "center the numbers at screen and the features should go as next screen. also polish the features - they are not animated, there are too many of them, too bold". | User |
| v50: the four numbers justified: each column as wide as its figure or caption, the same space between them across the full width; "By the numbers" removed; the row centred vertically. | "justify evenly, remove \"by the numbers\"". | User |
| v51: new feature cells grow from nothing instead of splitting their neighbour in half (a weighted Voronoi: the newcomer starts with a weight that leaves it no room and grows to full size, every wall moving smoothly); features placed by theme round the middle so neighbours belong together; one size for all names with the fewest lines that fit; the count's figure smaller and its word larger. Project header rebuilt in the home page's language: "Mykhailo Kloz" on the left, "All projects", "Live product" and "Get in touch" on the right, underline on hover; the 01 / 06 counter and the seats progress are gone. | "new cells appear too sudden. add smooth animation also which other issues can you see?"; "i dont like the header". | User |
| v52: the logo's centre at the logo's own scale: the words now keep clear of a circle as large as the brand mark's amber dot (radius 10 in its 120 box), and "you" fills it in large amber type. The four cells sit nearly in one plane (depths 1.2, -0.8, 0.4, -1.4 instead of 3 to -4), so their gutters stay open when the mark tilts; the tilt itself is about a third gentler; no dark clearing is punched into the words around "you" any more; rows are no longer squeezed to fit a character per test. | "logo seems to have too small center and when deformed looks weird". | User |
| Plan: no "hard part" section (the departures board) on the Findafew page. Five sections remain: opening, numbers and features, built with, gallery, next project. | "regarding the plan on the page - lets not add the \"hard part\" section". | User |
| Opening a project flies the row's title into the page's giant name (and back on close), instead of flying the image. If the title isn't on screen, the page fades. | "Transition the text instead of image." | User |
| The whole project card in the reel (image or text) opens the project; links and buttons inside keep their own job; hovering the card underlines "View project". | "Make whole project card clickable link to project." | User |
| Polish: letters no longer drop out of the mark on Windows (plates are drawn at real pixel size, not tiny text scaled up); no cut-off words or overlaps, rows filled with words that fit, a clearing round the amber dot; the home ring cursor hides on open and the few dots take over; the layer's own scrollbar is counted when sizing; the street network fills the whole window; the name sinks fully out of view; letters of the name lift under the pointer; tooltip labels in plain words; the progress icon is a table top with seats; no keyboard focus ring after a mouse open. | Audit of every state; user screenshot. | Claude, user |

## 9 Dec 2026 (late afternoon): Project pages, v41 (Findafew opening, live)

| Decision | Reason | Source |
|---|---|---|
| v42: the tagline under the name is removed and the name drops to anchor the bottom (baseline 800 on the stage). Facts are calmer: labels 15 px, values 22 px (were 14 and 32). | "Text difference is too big"; "remove the second line under the project name". | User |
| The v40 project film is gone. The Findafew page now opens with section 1 of the agreed plan, built live: the old hero in this style, with the logo set in the 303 real interests as a 3D mark that tilts with the pointer, a Voronoi street network (the logo's own construction) that bends towards the pointer, a few-dots cursor, and a header that hides on scroll down and returns on scroll up. | "Proceed with implementation." | User |
| Copy written fresh for the page; no mention of working solo. Description: "Say what you'd like to do. Findafew finds the few people nearby who'd enjoy it too, and gives the group what it needs to actually meet." Facts: runs on phone and desktop, since Sep 2025, 565k lines, 3,116 tests. The app's own slogan stays as the tagline. | "Don't mention solo and create the descriptions yourself." | User |
| Scrolling sets the mark, row by row in reading order, into 3,116 squares (backend banded by kind of test, frontend by feature area, journeys as longer bars); the amber dot becomes the first square; the tests figure grows in its own row. Hover a square for a real test name. The page ends there until section 2 is built. | Agreed stills, round 2. | User |
| Opening from the reel flies the card into the mark, which then sets itself in from the top; closing flies back from the mark. The loader lands on the mark. The home page is inert while a project is open, so Tab stays on the project. | Continuity and keyboard. | Claude |
| Test totals are still the portfolio data's (3,116); a static count suggests more. Bands are scaled from the static count until a real test run. | Honesty gate. | Pending user |

## 9 Dec 2026 (afternoon): Project pages, direction A

| Decision | Reason | Source |
|---|---|---|
| v40 (the Findafew scroll film) and the first plan (`PROJECT-PAGE.md`, labelled sections) are rejected: "compared to the main page it sucks"; the plan "doesn't look like what I'd expect" and reads as AI-made. Start again slowly, section by section, agreeing layout and concept first. | User review. | User |
| References gathered from project pages: Victor Silva, Surya Aditya, Aron Vale, Tuccio, Aristide Benoist, Lusion, metic (`references/project-page-references-2026-12-09.jpg`). | "Maybe I will need to look for inspiration online." | Claude |
| Direction A chosen: the project as one canvas. For Findafew, the canvas is a dark city map pinned with everything the product is made of; a camera follows a route of stops (opening, four features, under the hood, the hard part, built with, pull back to a free-to-explore gallery, next project). | "Let's go with A"; he had meant to propose it himself. | User |
| Text not always on screen; header buttons hide on scroll down and return on scroll up. | User rules. | User |
| Refined the same afternoon: no camera path; sections with transitions like the home page. Proposed sections: opening (old hero), "counted, not claimed" (numbers drawn as that many real things), the hard part as a split-flap departures board, the stack as a playable keyboard, a Vorden and Aron Vale gallery, next project. Awaiting agreement. | User direction; concepts by Claude. | User, Claude |

## 9 Dec 2026 (afternoon): Project pages, v40

| Decision | Reason | Source |
|---|---|---|
| After its opening (kept as it was), the Findafew page is one pinned film driven by the scroll, like the home page, in four chapters, with the same readouts as the home page (percentage and ruler on the right) and the chapter name at bottom left. Replaces the v39 strip, decisions list and next card. | "It should also be scroll based", "it should follow the main page idea". | User request |
| 1) The product: the opening image fills the screen in colour, pulls back into a gallery of the six screens (the others ink in from their centres), then the camera visits each screen in turn: it comes into colour with its title rising and its line under it, and a lens magnifies it under the pointer. After Aron Vale (zoom out), Vorden (grid), metic (lens) and Heron (ink). | Shows the real product, from the user's references. | Claude |
| 2) How a group forms, the hard part: the gallery breaks into 50 people around you; every pair is scored once (1,275 lines, weights 54 / 40 / 6 shown as bars); everyone settles by their fit with you; the beam search grows the group step by step (the best candidate groups faint, the leader bright); one group of six remains, each person labelled with what they share and their fit. Hover anyone for their fit, shared interests and closest trait. The people are simulated (said on screen); the scoring and the search are the ones on the home page. | "We can actually add the hard part visualisation." | User request |
| 3) Decisions: the three decisions one at a time, the headline resolving letter by letter from scrambled characters (Alkor), then the four numbers rolling up like odometers (Vorden). The scramble runs in time once a headline arrives, so it never freezes half-resolved. | References the user liked. | Claude |
| 4) Next: UEvent's image grows from a card to the whole screen, with "Next project" and its name rising; contact at the bottom. Click goes back to the reel on UEvent. | Ends on the next thing to see. | Claude |
| Closing the page deep in the film lifts it away from a card in the middle, since the opening image is no longer on screen. | Keeps the close smooth from anywhere. | Claude |

## 9 Dec 2026 (morning): Project pages, v39

| Decision | Reason | Source |
|---|---|---|
| Deep pages for Findafew, UEvent and Webster; lighter pages for Chronos, Usof and Citywheels. | Confirmed. | User answer |
| Keep pages short: about four screens for a deep project. 1) Opening: the name huge, one line, a short description, facts (when, what, built with, live) and the cinematic image, black and white turning to colour as you scroll. 2) The product: a pinned strip of real screens moving sideways, the one in focus in colour, each with a title and one line (the "three beats" live here instead of separate chapters). 3) Three decisions beside the real numbers. 4) Next project: its name and image; choosing it flies the image back into its row in the reel. No separate interactive "hard part" for Findafew, since the home page's build already shows its matching. | "I don't want to make each project too long." | User answer |
| The page is a layer over the film with its own scroll and address (`#/work/findafew`), so opening and closing it never loses the place in the reel. Opening grows the project's reel image (for Findafew, the built app panel) into the page's opening image while the title rises; "All projects" and Escape shrink it back; the browser's back button works. Loading a project's address directly makes the loader land on the opening image. | Keeps the project page a scene of the same film. | Claude |
| Media: Findafew uses its 12 existing showcase screens (1440 × 810); demo videos live on S3 and can't load in the prototype. New high-resolution captures for UEvent and Webster come with their pages. | "Up to you." | User answer |
| Findafew page copy comes from `src/data/projects/findafew.ts` only (decisions: validated science, AI drafts and people decide, Scenario Mode; numbers: 3,116 tests, 28 modules, 287 routes, 127 tables). | Real content only. | Claude |

## 9 Dec 2026 (morning): Prototype 1, v38

| Decision | Reason | Source |
|---|---|---|
| Table relation lines attach to each card as drawn. The cards are drawn 20 px shorter than their data height, but lines were anchored to the full height, so every line ending at a table's bottom stopped short of it (present since the table cards were reshaped, not from today's changes). | "Connections broken." | User feedback |
| Over a stretch of the scroll (once the ribbons are in, until just before they fall) the Core list opens by itself, unless another list is open; hovering another ribbon takes over; leaving that stretch closes it. Replaces the one-time Server and data demo. | "On scroll at some point the core stack should be expanded without hovering (unless another is already expanded)." | User request |
| Keyboard: skip links for the projects, the skills and contact, each landing focus inside its section; a button per skills group (focusing it opens that list, Enter or Down goes into it, Escape comes back, the open list is outlined); a focusable portrait toggle that shows the photo behind the letters; list items and the build's Run again button are unreachable while hidden. All focus states visible. Tested with a scripted Tab walk. | Keyboard and touch pass. | User request |
| Touch: a tap counts as pointing, so ribbons, stack items and the portrait answer to touch; tapping the portrait toggles the photo. | Keyboard and touch pass. | User request |
| Interface: the next row of plans shows the tops of their photos, slightly blurred and in black and white (colour at the colour moment). | The real app shows photos there. | User request |
| Title "Mykhailo Kloz, software engineer" (the artifact is renamed to match, which is what its tab shows), an MK favicon drawn as shapes (`img/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`) and a black theme colour. In claude.ai the tab icon is Claude's own; the favicon is for the real site. | "Page title and favicon." | User request |

## 9 Dec 2026 (morning): Prototype 1, v37

| Decision | Reason | Source |
|---|---|---|
| During the portrait reveal (hover and the loader hand-off), a solid black silhouette sits under both the letters and the photo for the whole dissolve. Before, the soft edge made both layers half see-through at once, so the big white MK behind showed through the face. | "During the reveal I can see the text behind it" (the big MK letters). | User feedback |

## 9 Dec 2026 (morning): Prototype 1, v36

| Decision | Reason | Source |
|---|---|---|
| The stage, the canvases and the loader now all measure the visible area without the scrollbar (`clientWidth`). Before, the page placed its DOM by the window width including the scrollbar while the canvas filled the visible area, so on a desktop with a classic scrollbar (17 px on Windows) the canvas drew everything about 8 px left of the DOM: the loader's photo landed right of the letter portrait. Tested with a forced 17 px scrollbar. | "Position mismatch is still there on load; the loading image is a bit on the right of the original." | User feedback; found the cause |
| Only one copy is ever visible. The loader card lands on the element at the size the page will have when it opens (6% larger), the page appears under it at that same size, the card goes at once (in the build and the skills it fades into what's there), and only then does the page open and settle to 100%. Before, the page started opening while the card was still flying, so both showed. | "Why do we have 2 of them in the first place." | User feedback |
| The centre card sets off as soon as the row is complete; the other cards chase it, grow with it and slip in behind before it lands (behind the footer's cut-out photo they fade early so they never show through it). | "The central image should start moving without waiting for the others; they catch up and go behind it." | User request |

## 9 Dec 2026 (morning): Prototype 1, v35

| Decision | Reason | Source |
|---|---|---|
| Loader cards no longer drift or travel on a curve: the row holds still, then the cards slide straight in along the row into the middle card, nearest first. The flight to the landing is straight too. | "Loading images still move counterclockwise." | User feedback |
| Footer landing: the cut-out photo lands exactly on the letter portrait, and the hand-off goes through the portrait's own reveal: the photo shows in full, then draws back slowly into the letters from the edges in (the same effect as hover, slower). | "The loading portrait goes into the wrong position and there's no smooth animation into the digital version." | User feedback |
| The page now remembers where it was in this tab (sessionStorage) and puts the scroll back itself before the loader starts, so the loader knows the right landing from its first frame instead of waiting for the browser's own restore. Falls back to the browser when storage is blocked. | The landing could go to the hero card when the browser restored the scroll late. | Claude |
| Revealed portrait: the letters are cut away under the photo with the same soft edge, so none show around its outline. | "Letters are visible from behind." | User feedback |
| Interface: the filter-chip outlines are placeholders and each one fades as its own text arrives, so no outline crosses an icon (the real app has no outlines there). | Screenshot of the chips with outlines over the icons. | User feedback |
| The app logo now follows the real one: a map tile with four roads meeting at a dot, grey and white here, turning teal with an orange dot at the colour moment. | "The app logo doesn't match either." | User feedback |

## 9 Dec 2026 (morning): Prototype 1, v34

| Decision | Reason | Source |
|---|---|---|
| Loader: nothing rotates any more (no cylinder bend, no tilt while gathering). The row drifts a little, then the cards glide along a sagging curve into the middle card, which sinks slightly as it takes them in. | "Don't spin images." | User feedback |
| Loader ending reworked so the page opens out of the card: the stacked card flies to the element's exact place and size (easing in and out, with a slight arc), and while it finishes, a window the size of that element opens to the whole screen with a rounded edge, the page settles from a 6% zoom centred on the element, and the card hands over to the real element underneath. Stages overlap so there is no pause between them. On the hero the name rises as the window opens; in the build the card turns into the empty build window on its way; in the reel the card is already in colour, like the focused project. | "It should smoothly transition into the page's selected section." | User feedback |
| Interface matched to the real Findafew screen (`public/project-media/findafew/findafew-dark.webp`, the same 960 × 511 layout): the photo fills only the top of each card and the lower half is the same photo blurred and darkened behind the text, as in the app; no pills behind the category or the fit, and no chip fills (the app has none), with a soft shadow and a top shade for legibility instead; the app's hairlines stay (sidebar edge, under the logo, under the top bar and the filters, inside each card); the active sidebar item is a rounded square with a bar at its edge; "2" badges on home and the bell; the app's map mark replaces the sparkline logo; avatars shaded; heavier titles and slightly larger, brighter description and detail text. Black and white is kept until the colour moment. | "Polish the interface page and compare it to the original app screenshot." | User request |

## 9 Dec 2026 (morning): Prototype 1, v33

| Decision | Reason | Source |
|---|---|---|
| The tile loader is replaced by one modelled on surya-aditya.com (recorded frame by frame from its WebGL canvas): a thin line fills with real loading and turns into the MK mark; a card opens under it from a line, and a row of project cards opens out to both sides from slits, bent slightly as if on a cylinder, drifting slowly behind the middle card. Then the row sags, every card slides along the curve and stacks into the middle one, and that card flies to the element where the page is. It plays on every load. | "The loading should be very similar to how it is on surya-aditya.com." | User request |
| Where the page is decides the top card and the landing: on the hero it's the portrait card and the stack lands on the real card while MK lands on the real mark, and the name rises behind it; in the build it's a Findafew photo landing on the build window; in the reel it's the focused project's image landing on it; in the skills it shrinks into the middle; in the footer the photo cut-out lands on the letter portrait and dissolves into it. The position is read after the browser restores the scroll, before the middle card opens. | "Depending on which place it is located the top card changes as well as the transition." | User request |
| Interface build: texts wipe in left to right in reading order, each placeholder bar gives way to the text that replaces it, and every icon pops in with the text beside it (sidebar icons with their row). The photo cards get blurred dark pills behind the category and the fit score, and the filter chips get a fill, so no text floats on a bright photo or bare background. | "Polish the interface card, and text appear (icons should appear alongside text)." | User request |
| Skills hover is quicker: 70 ms before a ribbon opens (was 160), a quicker close and untwist, and a new ribbon can open while the last one is still letting go. | "Delay between the skills thread hover is counter-intuitive." | User feedback |
| Once per visit, when the ribbons have settled and the page has stopped, the Server and data ribbon opens by itself for about 2.4 s, then closes unless the pointer is on it. | "Trigger once the hover on the server and data line on scroll so the user can see it can be expanded." | User request |

## 9 Dec 2026 (morning): Prototype 1, v32

| Decision | Reason | Source |
|---|---|---|
| The loader comes from `Portfolio Directions/08-selected-alternate` (the only real loader among the nine versions; the others use a small spinner): a 12 × 8 grid of tiles gathers from the edges, a counter runs 000 to 100 with a segmented track and three steps, then the tiles fly apart from the centre while the text splits away. Ported to plain HTML and CSS in black and white (no orange dot, no coloured track). The count follows real loading (fonts and images), takes at least 1.6 s and at most 3.4 s, and the page can't scroll until it's done. It plays once per tab; reduced motion skips it. | User asked for the loader and hero intro from the other version. The giant-name hero from `references/hero-keep-2026-12-08.png` isn't in any of the nine versions or their branches, so the hero stays as built here. | User request; checked |
| A hero intro follows the loader: the name rises letter by letter from below its baseline, then the line under it, the MK mark, the card (rising and growing slightly) and the two lines beside it. | The other version had no hero intro to port; this one follows the brief ("Loading → hero"). | Claude |
| The empty panel after the hero is gone: the photo now fades while the first tables arrive (photo fade 0.66–1.06, tables from 0.9). The interface chapter starts drawing its wireframe while the stack is still flattening (wires 5.0–5.4, top bar 4.98–5.08). | Two dead moments found in a full pass. | Claude review, user approved |
| Under "Selected work": "Six projects, 2023 to now" instead of "Go scroll". | Said nothing useful. | Claude review, user approved |
| Footer: "Let's talk" is itself the email link (an arrow that moves on hover, a thick underline that wipes in); "Start a conversation" is gone. The section links are a quiet column like the contacts: "On this page", The build, Projects, Skills, Back to the top. | The small link was dwarfed by the headline, and the tall nav competed with the MK portrait. | Claude review, user approved |
| Backend stack hover labels drop the white pill: a short leader, the name in white and a quieter detail line under it, with a black halo for legibility. | Matches the rejected-tooltip decision for skills. | Claude review, user approved |
| The skills text for screen readers and search (already on the page) is now a list per group, with the projects that use each skill. Share tags added: description, Open Graph and Twitter card, and a 1200 × 630 share image (`img/og.jpg`: the name, the line under it, the card and the hero lines). The tags point at `https://portfolio.mkloz.com/og.jpg`, so the image must sit at the site root when this ships. | Links pasted into LinkedIn or Slack showed nothing. Correction: the text skills list already existed; the earlier review said it didn't. | Claude review, user approved |

## 9 Dec 2026 (just after midnight): Prototype 1, v31

| Decision | Reason | Source |
|---|---|---|
| Ribbons are now pulled towards the pointer instead of pushed away. Each ribbon bends in a soft, round bump centred on its point nearest the pointer, so letters never bunch at a sharp corner. The bump is strongest at middle distance and fades to nothing when the pointer is on the ribbon, and it lets go as a list opens. The hover reach grew a little to match where a pulled ribbon visibly touches the pointer. | "Make it pull instead of the push." A first try that pulled each point straight at the pointer made a sharp V where letters overlapped. | User feedback |
| Scrolling closes an open skills list, and it only opens again once the pointer moves. A list also can't open while the page is still moving, and leaving the section upwards clears it at once. | The open list stayed on screen after scrolling, even over the hero. | User feedback |
| The line under the name grows about 25%: role and city 11.5 to 14.5px, links 16 to 20px. | "Make second line text bigger as well." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v30

| Decision | Reason | Source |
|---|---|---|
| Hero lines either side of the portrait card go from 19px to 24px (about 25% bigger), still bottom-aligned with the card. | "Make text bigger by around 25%." | User feedback |
| Skills ribbons slimmed by about 30%: band 66 to 46px, letters 34 to 24px, so the ribbon type sits at roughly the same size as the hero lines. The pointer hit area keeps a 10px margin so thinner ribbons stay easy to hover. The open band's type follows (30 to 24px). | Threads looked "unproportionally big in height compared to other text on the page." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v29

| Decision | Reason | Source |
|---|---|---|
| Ribbons stay hoverable while they start to fall, until the moment they break into letters (about four more wheel notches than before). | "Make sure hover works for some time even after the breaking-down animation has begun." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v28

| Decision | Reason | Source |
|---|---|---|
| Table cards: the drawn outline now sits above the header, so the top edge and corners are whole; a quieter grey outline; a header with a soft gradient and a hairline divider; the table's field count on the right ("36 fields", or just "24" when the name is long). | "Polish the table cards (especially tops)." | User feedback |
| The data panel (fill, edge, dot grid) is back from the first frame; only the shine and the top highlight wait for the pull-back. | "Bring back the bg for the initial table but don't add shine glow at the beginning." | User feedback |
| The scale moved in from the edge (x 1352) and its readout now sits to the right of the ticks; the HUD sits above the animation and can't be selected by accident. | "The percentage is sometimes covered by animation; move it to the right of the timeline." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v27

| Decision | Reason | Source |
|---|---|---|
| Hover works from the moment a ribbon appears, on the part of it that has been drawn; opening one that hasn't finished coming in draws it in full. | "Hover effect doesn't work on unfinished lines." | User feedback |
| Lane changes are almost twice as long (620 px instead of 320), so the S-bends flow into each other instead of reading as breaks; crossings stay full, at about 45°. | "Lines' path breaking points are too visible." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v26: data layer, usable scale, a stack that answers

| Decision | Reason | Source |
|---|---|---|
| The first tables draw on the bare page. The panel (fill, edge, top highlight, dot grid) only arrives as the camera pulls back to all 127 tables, so that's the moment the tables become a layer, the one that then tilts into the stack. | "Not sure how I feel about this background of the layer … make it initially not in the layer but once it is zoomed out it becomes a layer." | User feedback |
| The progress scale is a control. Hovering it shows the chapters (Data, Backend, Interface, Ship, Live) beside their marks, makes the ticks near the pointer swell and brighten, enlarges the position dot, and reads out the percentage at the pointer. Click jumps there (smooth scroll), drag scrubs, and as a slider it takes arrow keys, Home and End. | "The progress indicator should be interactive and animated so I could choose the point to jump to." | User feedback |
| In the finished stack, API blocks and tables respond to hover as well as modules. An API block lights its path to its module and the module's tables ("core API: 43 routes"). A table lights up and draws a line to every module that uses it ("OperatorRoleGrant: used by admin"). The nearer layer hides what's under it, so only visible things respond. | "Make not just modules interactive." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v25: lanes that swap

| Decision | Reason | Source |
|---|---|---|
| Every ribbon only needs to cross at least one other. The ribbons now run mostly flat, each in its own lane (five lanes, 170 px apart), and change lanes in short S-bends where two ribbons swap places: one full crossing at a wide angle per swap. Four crossings in all (Interface and Core, Core and Server and data, Server and data and Delivery, Delivery and Testing), alternating over and under. Flatter text reads more easily than the 25° lattice. | "Not all of them should cross each other … as long as they cross any one it is fine." | User feedback |

## 9 Dec 2026 (just after midnight): Prototype 1, v24: a woven lattice

| Decision | Reason | Source |
|---|---|---|
| The threads form a lattice: three rise to the right (Interface, Server and data, Testing) and two fall (Core, Delivery and tooling), about 25° each way with a gentle wave. Ribbons of one family run parallel and never touch; every crossing between the families is a full crossing at roughly 50°, so nothing half-hides another along its length. Crossings alternate over and under along each ribbon like woven straps (each ribbon is drawn whole, then each crossing where the other ribbon should be on top is redrawn over it, from word gap to word gap). All text stays upright. | "Paths should overlap completely, not partially … make all of them overlap but still be readable." | User feedback |
| The ribbon under the pointer, or open as a band, is drawn above every crossing. | A crossing was drawn over the open band. | QA |
| The "used in" strip is quieter: DM Sans 14 px links and a 13 px label instead of 24 px display caps. | "Make the 'used in' project list text smaller; it overwhelms." | User feedback |

## 8 Dec 2026 (late evening): Prototype 1, v23

| Decision | Reason | Source |
|---|---|---|
| Twists removed; the threads keep the weave (over and under) and their soft waves. | "I don't like the twists." | User feedback |
| The photo reveal is centred on the pointer: it starts exactly where the pointer is, follows it while spreading, and grows slowly at first (about 2 s to the whole photo) with a wider soft edge. | "Gradual reveal should start from the mouse position." | User feedback |

## 8 Dec 2026 (late evening): Prototype 1, v22: woven threads; footer reveal; MK

| Decision | Reason | Source |
|---|---|---|
| No thread is ever upside down: every path is a soft wave running left to right (no loops). The twisted look now comes from **weaving** (each ribbon passes over and under the others along its length, with each crossing drawn in one consistent order) and a **twist** per ribbon, where the band turns edge-on and back: it narrows, darkens, and its letters squeeze and fade. | "Make sure none of the threads are upside down"; "think if there is a better way of positioning those threads and their paths". Threads weaving is closer to the idea of threads than loops are. | User feedback; Claude |
| Hovering the footer portrait gradually reveals the whole photo, spreading from the pointer with a soft edge until the full photo shows; it draws back into letters when the pointer leaves. Replaces the small lens. | "On hover it should gradually reveal the whole photo." | User feedback |
| The name behind the portrait is MK, in the hero's monogram face (Archivo Black, stretched 1.32×), instead of KLOZ. | "Use MK instead of KLOZ." | User feedback |
| The hero line beside the portrait is bigger: 19 px instead of 13.5 px. | "Make text bigger." | User feedback |

## 8 Dec 2026 (late evening): Prototype 1, v21: solid loops

| Decision | Reason | Source |
|---|---|---|
| Each ribbon is drawn in short pieces along its length, each piece's text after the next piece's band, so where a loop crosses itself the later part covers the earlier part, its text included. | Text from the lower part of a loop showed through the upper part ("doesn't seem to be solid"). | User screenshot |

## 8 Dec 2026 (late evening): Prototype 1, v20: the open band, refined

| Decision | Reason | Source |
|---|---|---|
| No floating tooltip. Hovering a skill opens a strip at the bottom of the band, in the band's own type: "Playwright is used in", then the projects as links (Anton caps with ↗). | "I don't like the tooltips." | User feedback |
| The group's name moves out of the black pill into a heading column at the band's left (name, then "8 skills"), separated from the list by a hairline. | "Category title seems out of place." | User feedback |
| Ribbons are solid: a lighter grey fill with white text, and the other ribbons no longer fade while one is open. | "Make the threads untransparent." | User feedback |
| The band is placed so the pointer is always inside it (clamped by its measured height) and grows away from the nearer screen edge; it can't close in its first 0.45 s. This fixes the Testing ribbon, whose band used to open above the pointer and close at once. | "Fix the testing line (on hover it immediately unhovers)." | User feedback |

## 8 Dec 2026 (late evening): Prototype 1, v19: twisted at rest, readable on hover

| Decision | Reason | Source |
|---|---|---|
| The ribbons are twisted again at rest (loops, mixed directions; some text upside down, as in the reference). | "It doesn't look twisted enough due to readability." | User feedback |
| Hovering a ribbon for a moment untwists it into a straight band at the pointer's height that lists the whole group once, upright, in rows, with the group's name on a tag. Moving off the band lets it twist back. | "Make an on-hover effect which will make a specific line readable and full"; someone should be able to see a whole category's list easily. | User feedback |
| Hovering a skill in that band shows which projects use it ("Used in 5 projects") with links to each live project. | "On hover on a specific tech it shows the relevant projects' links." | User feedback |
| The groups now hold every technology the six projects use, taken from each project's technology list in the current site (e.g. Express from Usof, GSAP and Framer Motion from Findafew, jsPDF from Webster). JavaScript is dropped: no project lists it. Node.js counts for every project, since each backend runs on it (NestJS or Express). | Real data behind every claim and link. | Site data (`src/data/projects`) |

## 8 Dec 2026 (late evening): Prototype 1, v18: readable threads

| Decision | Reason | Source |
|---|---|---|
| Every ribbon now runs left to right with no loops, so all its text is upright. Ribbons still enter from either side: the ones from the right are drawn from their right end. | "How are people supposed to read the ones which are upside down?" | User feedback |
| Each ribbon starts its run with its group's name on an inverted tag (a light pill on dark ribbons, a dark pill on the white Core ribbon), then lists its skills. The "Skills" caption at the bottom left is gone: the tags name the groups. | Readability; the caption clashed with the full-window ribbons. | User feedback |
| Cleaner ribbons: solid fill with no edge line, a wider black gap where ribbons cross. The text moves at about half its former speed with scroll and stops drifting on the ribbon under the pointer, so it can be read. | "Make it readable and improve the design." | User feedback |

## 8 Dec 2026 (late evening): Prototype 1, v17: calmer threads

| Decision | Reason | Source |
|---|---|---|
| Five ribbons instead of seven: Core, Interface, Server and data, Testing, Delivery and tooling. Wider ribbons (66 px) with bigger type (34 px), long smooth curves mostly running across the screen, and only two loops, both opened up. A slower, smaller undulation. | "Overly dense and messy." | User feedback |
| The threads canvas now covers the whole window instead of the 1440 × 900 stage, so ribbons run off the real screen edges on wide windows instead of stopping at the stage's edge. | The user's screenshot showed ribbons cut off short of the window's sides. | User screenshot |

## 8 Dec 2026 (late evening): Prototype 1, v16: projects → threads → footer

| Decision | Reason | Source |
|---|---|---|
| The threads no longer appear over the projects. The reel first rolls away on its drum (about three more rows) while its band, index and labels fade; the ribbons come in from the sides only after it has gone. | "It should not appear on top of the projects, but rather smoothly transitioned from them." | User feedback |
| The ribbons' entrance is long (about 2.9 scroll units) and the time they spend flowing on screen is short (about 1.2). | "Have more time transitioned than the time it is in rotation." | User feedback |
| The ribbons then fall into the last section, the footer: the letters break off as they drop, and the portrait forms there. | "After that it should go down into the last section where it breaks apart into letters and forms a photo." | User feedback |
| The portrait now comes from the user's new illustrated photo (`references/portrait-2026-12-08.png`), silhouette only: cut out with GrabCut, the blue and orange halo removed, greyscale. | "Use this one (silhouette only)." | User |
| Footer built after Aron Vale: LET'S TALK; "Start a conversation"; Reach me (email that copies on click with feedback, phone, Manchester) and Elsewhere (GitHub, LinkedIn, Telegram, WhatsApp); KLOZ rising behind the portrait; a tall nav (Process, Projects, Skills, Top); © and a live Manchester clock. The letters gather into the portrait first; the name comes up behind it afterwards. | The planned footer; contact "all you can". No CV link: none exists in the current site. | JOURNEY; user |
| Hovering the finished portrait opens a lens that shows the real photo under the letters. | Ties the letter portrait to the photo it was made from; keeps the footer interactive. | Claude |
| The prototype's end note is removed: the footer is now the end of the page. | — | Claude |

## 8 Dec 2026 (late evening): Prototype 1, v15: the skills scene

| Decision | Reason | Source |
|---|---|---|
| The skills scene is added to the same scroll film instead of a separate prototype, so the projects → threads → portrait hand-offs can be judged in one take. | Principle 1 of the journey ("one take"). | Claude |
| Seven ribbons, one per group: Core, Interface, Server, Data, Testing, Delivery, Tooling. Only skills that a project in `src/data/projects` actually uses (e.g. no Express, gRPC, Terraform, MongoDB). | Real content; each ribbon is "a related group of skills". | User plan; site data |
| Threads look inverted for the black page: dark ribbons with light Anton text and a thin edge; Core is the white ribbon (the reference's brand ribbon). Text flows along the ribbons with scroll. | Keeps the reference's graphic, in the site's black and white. | Claude |
| Interactions: the ribbons part around the pointer; hovering one turns it white, dims the rest and swaps the caption to its group's name. | "Superinteractive"; JOURNEY: hover lifts a ribbon and turns it white. | User; JOURNEY |
| Ribbons enter from the sides over the fading reel, then fall, break into about 3,100 letters and gather into a portrait cut out of the hero photo; row by row the letters spell the skills. The finished portrait leans away from the pointer and lights up around it. | User direction: threads come from the sides, fall, break into letters and become a letter portrait in the centre. | User plan |
| The portrait cut-out (texture-based mask of the hero photo) is reusable for the Aron-style footer. | The footer needs a cut-out portrait. | Claude |

## 8 Dec 2026 (late evening): Prototype 1, v14

| Decision | Reason | Source |
|---|---|---|
| The reel's curve now starts at the band: every row tilts on X with its distance from the centre (about 18° one row out, 44° two rows out), so the neighbours tilt at rest and the focused row tilts while it moves. Only the row exactly in the band faces the viewer. | The user wanted the band row and its neighbours to tilt too, not only the edge rows. | User feedback |
| Hero line beside the portrait, all white: "Instead of a list / of what I can do," and "here's one product, / built in front of you." It reads as one sentence across the portrait. | The user asked for no grey text and for wording that doesn't quote them. | User feedback |

## 8 Dec 2026 (evening): Prototype 1, v13

| Decision | Reason | Source |
|---|---|---|
| The reel now rolls over a drum, measured from the reference (victorsilva.work): rows next to the band stay flat; rows further out tilt back on X (about 30° one row out, about 63° two rows out) and sink in depth, rows above tipping their top edge away and rows below their bottom edge. The Findafew window follows the same curve. | The reference's edge projects have an X angle; ours were flat. | User feedback, measured on the reference |
| The project counter keeps the leading 0 still and rolls only the digit that changes. | Matches the reference. | User feedback |

## 8 Dec 2026 (evening): Prototype 1, v12

| Decision | Reason | Source |
|---|---|---|
| The backend stack becomes four clearly separate sheets: wider gaps, a steeper camera, near-opaque sheets, a slab edge under each, and dashed rails between their corners. The API sheet lifts off the modules sheet; the frame widens when the interface lands. | "layers are not that obvious": the sheets were see-through and overlapped, so their contents mixed. | User feedback |
| Layer names leave the sheets and sit in a column on the left (Data, Modules, API, Interface, each with its count), joined to each sheet's corner by a leader line. The newest layer is brightest. Hovering a name isolates that sheet. | Names inside a tilted sheet were tiny and skewed; a label column reads at a glance and adds interaction. | Claude |
| Citywheels added as the sixth project in the reel (2023; graded from the site's own hero image). | It had been left out because no image was at hand, without telling the user. | User question |

## 8 Dec 2026 (evening): Prototype 1, v11

| Decision | Reason | Source |
|---|---|---|
| Text beside the hero portrait: "One proven example / beats a thousand words." and "So here's one. / Scroll to see it built." | User: "make it something about one good proven example is better than thousands words". | User message |
| No instant switches: the portrait card crossfades into the build window, and the Live badge, Run again and the pipeline status icons fade. | User: "effect appear instantly, make sure that it has transition". | User message |
| Every scene responds to the pointer: a custom cursor that grows over anything interactive; the name's letters lift near the pointer and the portrait card tilts with a glare; the build window tilts slightly with the pointer; hover a table to see its relations; hover any backend module to see its routes and the tables it uses; hover any cell of the matching matrix to read that pair's score; the app's cards lift and a light follows the pointer; hover a pipeline step to see the real command it runs; click a project in the reel to go to it. Reduced motion turns the movement off. | User: "ensure that everything we have built so far is superinteractive". | User message |
| "Portfolio - Copy" is an older copy of the site (its only loader is a three-dot spinner). The hero from the user's screenshot is probably in "Portfolio Directions", which is not connected yet. | Checked. | Claude |

## 8 Dec 2026 (evening): Prototype 1, v9

| Decision | Reason | Source |
|---|---|---|
| The film is re-paced: the backend walkthrough gives each module about 7 wheel notches, the dive into matching about 10, and the matching scene about 24. The whole film is about 195 notches. | User: some transitions were too quick (the module walkthrough, matching). | User message |
| Scroll length is measured in page pixels (1,000 px per unit), not window heights, and a mouse-wheel notch always moves the film 100 px, whatever the screen size, scaling or DPI. Trackpads and touch scroll natively. Canvases render at the screen's real pixel density. Tested at 1440 × 900 (1×), 1280 × 720 (1.5×) and 1920 × 1080 (2×): 47 notches land on the same frame. | User: the animation must be easy to view and not depend on DPI. | User message; tested |
| Matching is now a score matrix: the 51 people form a 51 × 51 grid that fills as every pair is scored once; the beam search then slides each chosen person's row and column into the corner, one step at a time; the group's block finally opens up to show all their pair scores. | User: did not like the radar version. | User message |
| Text beside the hero portrait: "Now / Open to full-time roles" and "Building / Findafew, since 2025". | User still disliked "I'd rather show you / than tell you" there; this says something useful to a recruiter without repeating the role line. | User message |

## 8 Dec 2026 (evening): Prototype 1, v5

| Decision | Reason | Source |
|---|---|---|
| The backend shows one module at a time (chat, then plans, then group proposals): its request goes down from its API block to the module, drops to the data layer and fans out to the real tables it uses, which light up. Everything else stays as faint pillars. | User: the connections were "messy and unreadable". | User message |
| Group proposals hands over to matching (dashed links to the four modules that use it), and the camera dives into the matching tile, which becomes the scene. | User: the matching step was "pretty boring"; wants smoother transitions. | User message |
| Matching plays as: people burst out of the tile around "You", a radar sweep scores every pair (with a score arc on each person), the best partial groups grow by one person per step while weaker ones fade, and the final few glide in around "You" with their scores. | Same. | User message |
| Reel text: the year sits on the title line, on the right. Links are one quiet row: "View project" on the left, and two round icon buttons on the right, Live site and Source code. Source code opens a small menu with the frontend and backend repositories. Findafew's code button is dimmed and labelled "Private repository". The focus band keeps only its top and bottom lines. | User: "move year to the right, redesign links from scratch to make intuitive compact, in balance and not too overwhelming. also remove vertical borders from the scope box." | User message |
| **Colour exception (approved):** the project in focus in the reel shows its real colours, graded to stay cinematic (lower saturation, a little contrast and warmth, a vignette, the film grain). Colour blooms in when the project settles and fades as it leaves; everything else stays black and white. Findafew's buttons and logo take its real teal. | User asked "should we make current project not gray scale (but still apply filter to make it cinematic)"; this is the one colour exception the brief allowed. | User message |
| Scrolling: the film follows the scroll position with a critically damped spring and a speed limit, so a wheel notch or a jump plays out smoothly instead of skipping. The project reel no longer pulls to the nearest project, and each project takes about half the scroll it did (0.38 screens to move, a short rest). Usof is reachable as 05. | User: the reel stuck to each project for too long; people scroll in jumps, which made the animation skip. | User message |

## 8 Dec 2026 (evening): Prototype 1, v4

| Decision | Reason | Source |
|---|---|---|
| **Keep the hero** from the version in `Portfolio - Copy` (`references/hero-keep-2026-12-08.png`): giant name, "Software engineer / Manchester, UK", Projects / GitHub / Get in touch, the MK mark over the portrait card. Under the card, text instead of the stack: "I'd rather show you / than tell you." and "So scroll and watch / one app get built." | User: keep the hero, but the bottom should be meaningful text, not the stack, without repeating. | User message |
| The backend is drawn as one connected system from the code: every module tile sits above the tables it reads and writes (248 links found in `src/modules`), every API block sits above its module and holds one tick per route (244 in modules + 43 in core = 287), matching links to the four modules that use it (explore, friendships, group proposals, groups), and requests travel down the layers. The matching scene opens out of its own tile. | User: "backend seems to be disconnected from other layers". | User message; counts verified |
| Ship is the real pipeline as a graph: both repos, the seven parallel gates, the six-step production deploy (Oracle Cloud ARM behind Nginx), the frontend's unit and Playwright runs into Cloudflare Pages, all flowing into the app window, which lights up when it lands. | User: the ship diagram was "overly simplified". | User message |
| Reel polish: more room in the text block, plain word-by-word fade like Victor (no blur or slide), names brighten when settled, images keep clear of the text column. | User: "too tight", "text transition is not the same as on reference", "layout and positioning seems off". | User message |

## 8 Dec 2026 (evening): Prototype 1, v2 after review

| Decision | Reason | Source |
|---|---|---|
| Far less text on screen during the film: act titles and numbers only, no captions or helper labels. | User: "I dont like amount of text on the screen". | User message |
| No top header. A skip link appears only on keyboard focus. | User: "remove top header". | User message |
| The project section follows Victor Silva almost exactly: staggered 340 × 236 images edge to edge, full-width focus band, rolling thin index with "/06", serif title, years and a word-by-word description on the right, snap to the nearest project. | User: "projects section should almost identical to provided referance". | User message |
| More polish: film grain, soft spotlight, glassier planes, light beams between the layers, a canvas matching scene, a graphic pipeline, a cursor click, a light sweep at Live. | User: "visuals can be better and more polished". | User message |
| Reel text uses the site's own type (Anton titles and index, DM Sans text), not Victor's serif. Each project gets icon links: GitHub (frontend and backend, where public), Live, View (its future page). The description and links animate in when a project settles in the band. | User: "text on the projects section should match our app typography", "iconed links to github/live/view", "should apear with transition". Findafew's repos are private, so it shows Live and View only. | User message |

## 8 Dec 2026 (evening): Prototype 1, the process

| Item | Detail | Status |
|---|---|---|
| Built | Scroll-scrubbed prototype: hero stand-in → portrait card becomes the build window → Data (12 core tables, then all 127) → Backend (planes stack in 3D; matching with a real beam search on simulated candidates) → Interface (from a line to a button) → Ship (real pipeline) → Live → Findafew lands as project 01 of a Victor-style list. `prototypes/01-process/`, published at https://claude.ai/artifact/HS6VswL2NgQnXbwP361b2X | Waiting for the user's reaction |
| Counts corrected from the repo | 295 foreign-key relations (not 270), 42 controllers, 1 Socket.IO gateway (not 2) | Verified |
| Not done yet | Phone cut; the real hero from `Portfolio - Copy`; sound; real high-resolution captures | Later |

## 8 Dec 2026 (evening): The user's plan replaces the six concepts

| Decision | Reason | Source |
|---|---|---|
| The home page follows the user's plan: loading → hero (Surya Aditya) → process (metic) → projects (Victor Silva) → skills threads (Threads ribbons) → footer (Aron Vale). | The user's own picks; it keeps the journey's order and makes it concrete. Saved as `references/plan-2026-12-08.png`. | User message |
| All backgrounds black. | User direction. | User message |
| **No About section.** | User: "dont add about section". The portrait moments carry the person. | User message |
| The process shows Findafew in this order: data (tables) → backend → frontend/design → cloud, and keeps its final screen, which becomes project 01. | User direction; the order stresses range beyond frontend. | User message |
| Projects → skills: threads come in from the sides, then fall and break into letters that form a letter portrait in the centre. | User direction. | User message |
| Hero → process: the portrait card is the hinge and grows into the build window. The letter portrait resolves into the footer photo. | The user left the hero → process move to Claude; one rule for all transitions ("each scene grows out of an object in the one before"). | Proposed, prototype |
| The process uses only real material: real table names and relations (127 tables in `schema.prisma`), the real pipeline (GitHub Actions: check, contract tests, secret scan, unit, integration, e2e, build, deploy over SSH to the ARM production server), real matching numbers. | Honesty gate; verified in `findafew-backend`. | Verified |
| Stage 4 prototypes: (1) process + hand-off into projects, (2) threads → letter portrait. The hero starts from the version in `Portfolio - Copy`. | The two riskiest pieces. | Proposed; user said "proceed" |
| The six concepts and the style canvas are parked (kept for reference). | Superseded by the plan. | Claude |

## 8 Dec 2026 (afternoon): Stage 3 concepts written and reviewed

| Item | Detail | Status |
|---|---|---|
| Six directions written independently | Darkroom, As Built, Picture Lock, Exploded view, Low Key, Literal (`concepts/`) | Done |
| Independent review | Low Key 38, As Built 37, Darkroom 35, Literal 34, Picture Lock 33, Exploded view 32 (`concepts/REVIEW.md`) | Done |
| Recommendation | Merge A "Low Key, as built" (base 05 + 02's system drawings in Work + 01's stack density and contact-sheet portrait), or Merge B "As Built, at night"; prototype the two riskiest pieces first (`concepts/OVERVIEW.md`) | **Awaiting user** |
| Matching facts corrected | Pair score 54% traits / 40% interests / 6% type; up to 1,275 pairs; the old 0.34… constant is not the matching weights | Done (`CONTENT.md`) |
| Colour | Reviewer and Claude recommend greyscale by default, with at most one colour moment at "Live"; show both in stage 4 | **Awaiting user** |

## 8 Dec 2026 (midday): Style, footer, project pages

| Decision | Reason | Source |
|---|---|---|
| **Black and white, with cinematic images, sometimes greyscale.** | User direction; replaces the "one accent colour" pattern. | User |
| **Footer** in the spirit of Aron Vale's footer and Surya Aditya's hero (`references/`): giant name, B&W portrait, contact on the sides, condensed nav. | User references. | User |
| **Each project gets its own page**, designed **after** the home page is finished. | User decision. | User |
| The user makes portrait and other images himself (ChatGPT image generation, internet). | User capability. | User |
| Stage 3 started: 6 visual directions for the same storyboard, written independently, then scored by an independent reviewer. | The process agreed on 7 Dec. | Process |

## 8 Dec 2026: Journey and content answers

| Decision | Reason | Source |
|---|---|---|
| The home page is **one immersive, scroll-driven film with many interactions** ("like a motion video put into a page"). | User direction. | User |
| Signature sequence: **the build**. A product is built layer by layer until it becomes the real, live result. | User direction; also covers "how I work" and "beyond frontend". | User |
| **No case-study breakdowns on the home page.** Projects are a creative, scroll-driven list. | User direction. | User |
| A **very creative tech-stack animation** is its own scene. | User direction. | User |
| Storyboard v0: Opening → Build → Work → Stack → About → Contact, as one take (each scene turns into the next). | Gives the film a throughline; see `JOURNEY.md`. | Proposed |
| Scroll stays native (no scroll-jacking); every scene has a still frame; phone is its own cut; direct jumps to Work and Contact at all times. | Keeps the film inside the gates (accessible, real content, phone). | Proposed |
| Hero line direction **B**: "I'd rather show you than tell you. Full-stack developer, Manchester." Personality, catchy, concise, professional, welcoming. | User choice. | User |
| UEvent and Webster were team projects: **mention neither team nor solo**. | User instruction. | User |
| **No past employment.** Remove "Backend Developer, Aug 2023" from the new site (and the current site and CV). | User fact. | User |
| KhPI is finished. Contact shows every channel. | User facts. | User |
| UEvent hardening: **not done**. No idempotency or test claims for UEvent. | User decision. | User |
| Code is shown only inside animations. | User preference. | User |
| Assets are made from scratch; AI-generated portraits from real photos are fine. | User direction. | User |
| **Still open:** does each project get its own page? | Asked 8 Dec. | Pending |

## 7 Dec 2026: Content draft (stage 2)

| Decision or finding | Reason | Status |
|---|---|---|
| Brief approved ("proceed"). | — | User |
| Proposed theme: **actions over words** (the site shows instead of claiming). | Taken from the user's own intro text. | Proposed |
| Each case study has one interactive "hard part": Findafew = the matching algorithm visualised; UEvent = "follow the money" through the signed webhook and transaction; Webster = a live mini-canvas with a visible history. | Proves "beyond frontend" with real logic, and gives each project its own wow. | Proposed |
| UEvent webhook: no idempotency for retries, and a missing `break`; no tests. Recommend fixing before launch. | Found in `uevent-backend`; turns a risk into the strongest interview story. | Awaiting user |
| Webster README claims real-time collaboration, which wasn't built. | Honesty gate. | Fix needed |
| Several numbers disagree (years, lines of code, modules, commits). | Consistency across site, CV and LinkedIn. | Fix needed (CONTENT.md §8) |
| New portrait photos are needed (only a 480 px screen-print exists). | Every stylised-portrait concept depends on them. | Awaiting user |

## 7 Dec 2026: Brief, round 1

| Decision | Reason | Source |
|---|---|---|
| The site design shows the creative and motion side; the content shows end-to-end ownership; the projects show range beyond frontend. | The user's own framing; it becomes the "three layers of proof" rule. | User answer |
| Feel: **cinematic and bold** + **precise and clever**. | User choice; it matches the strongest picks (Vorden, Palmer, Aron + metic, Tuccio, Heron). | User answer |
| Deep case studies: **Findafew, UEvent, Webster**. Lighter list: Chronos, Usof, Citywheels. | User choice; it also matches the job-search plan (UEvent and Findafew lead). | User answer |
| Name: **Findafew** (not TeamForge). | User confirmed. The CV source needs updating outside this repo. | User answer |
| Stack: keep React + TypeScript and add motion libraries as needed; Vite or Next.js decided in concepts. | Keeps evidence of the user's main stack and allows any motion technique. | User answer |
| Personality: work first, a touch of personality. | User choice. | User answer |
| Portrait: the face appears, stylised with a strong effect; both "made of" portraits and real photos with an effect are open. | User choice. | User answer |
| Timeline: no deadline, quality first. | User choice. The full 7-stage process applies. | User answer |
| People stay longer if it's genuinely entertaining, so optimise for **earned attention**: a hook that carries information, a guided story, details as evidence, and a wow. | User direction, replacing the earlier "60-second" framing. | User message |
| Scoring list: 7 criteria, "Sells you" and "Craft" count double, plus 4 gates (honest, accessible, phone, real content). | Gives every later choice an explicit test. | Proposed; awaiting review |
| The redesign lives in `redesign/`. Root `PRODUCT.md` and `DESIGN.md` are replaced only at stage 5. | Avoids breaking the current site and its tooling before the new system exists. | Proposed |

## Pending

- The folder `rebuild-2026/`, its published preview page and the Career project doc `claude/portfolio-rebuild-2026.md` come from an earlier misunderstanding (a rebuild that wasn't requested). Keep or delete: **user to decide**.
