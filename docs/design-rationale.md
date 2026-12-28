# Design rationale

Why the site looks and behaves the way it does. The values themselves (every colour, size and spacing step) live in [`design-system/varun-kambali-portfolio/MASTER.md`](../design-system/varun-kambali-portfolio/MASTER.md) and [`assets/css/tokens.css`](../assets/css/tokens.css); this file records the reasons. Current design: "dot plates" (2026-12-22), with a new first screen (2026-12-28).

## Brief and mood

- **Who uses it, on what:** recruiters and hiring managers, often on a phone between other tabs, sometimes on a laptop when they are comparing candidates.
- **The one task:** find out what I have built and see the proof for a skill they care about, quickly.
- **Three feeling words:** curious, specific, trustworthy.
- **Must never happen:** a claim with nothing behind it, or a page that breaks on a small phone.
- **What the last design lacked:** it was clear and honest, an annotated resume on near-white paper, but nothing on it could only be mine. I kept its structure and its highlighter, and gave it one idea of its own.

## The idea: a pattern that isn't obvious at first glance

I describe myself as someone who looks for "the pattern that isn't obvious at first glance". There is a well-known picture of exactly that: the colour-vision plate, a disc of dots with a number hidden in it. So the site's numbers surface out of fields of dots.

- **The first screen** is a bed of dots with one lamp over it. Move the lamp and the result it stands over lights up. My name is solid, so it casts a shadow.
- **Each project opens with a picture made of its own facts.** The meal planner has 553 dots, one per recipe, and 479 of them light up because 479 pass every check. The nutrition server has a thali of 107 dots: 41 dishes and 66 ingredients. A dot on a project picture always stands for one real thing.
- **The skills panel** has one dot per piece of work. Pick a skill and the dots that used it light up.
- **The footer** plate says hi.

One shape does all of it, which is what makes the page feel like one piece of work rather than a set of effects.

Colour-vision plates have an obvious risk: some people can't read them. Every number in a plate is therefore also written as text beside it, and the figure differs from the ground in lightness (yellow on dark green), not only in hue.

## Palette

- **A deep green field** (`#12291F`) carries the plates. It is the same in light and dark mode, so a plate never changes.
- **One yellow** (`#FBD24E`) means "look here": the figure in a plate, the section being read, the pressed choice, the matching dot. The highlighter from the last design is a paler version of the same yellow.
- **The page** leans slightly green (`#F7F8F3` light, `#0A120E` dark), so the field and the page look like the same material. I aim for about 60 parts page, 30 parts field and 10 parts yellow.
- **Warm and red dots** appear once, in the thali, because dal, rice and rajma have those colours.
- **Status words** use green, amber and grey. They are words as well as colours.

## Type

- **Anek Latin, expanded and bold,** for my name, section heads and the big figures. It belongs to a type family drawn for Indian scripts by a foundry in India, its wide round letters sit well next to circles, and nothing else on the page is as heavy.
- **IBM Plex Sans** for everything you read, **Plex Mono** for dates, status words and the printed slip.
- **The ranks:** name in capitals, two columns wide, section heads up to 52px, project and role titles 26px, entry titles 21px, body 17px. Before, a section head was 22px and the page read as one grey run; now each part has a clear start.

## Layout

- **Order: projects, then experience.** The projects are the only work here that anyone can open and check.
- **A project is a picture, then the result in one bold sentence, then the story.** Someone who reads only the first line of each still leaves with the measured outcome.
- **Experience is a rail:** a dot per piece of work, and its number in a column of its own, so the figures can be scanned from top to bottom.
- **More space between sections (128px) than between projects (96px),** so the bigger break reads as bigger.
- **Dots spill over the edge of the hero and the footer,** so the field dissolves into the page instead of ending in a straight cut.

## Motion

Motion shows how something came to be, or answers a press. I went through recordings of three portfolios I admire and a set of design tips, took the behaviours that explain something, and rebuilt them in dots.

| What moves | Why |
|---|---|
| A plate changes from left to right | You watch the number surface. A split-flap board turns over the same way |
| The lamp crosses the first screen once, then rests | A visitor who touches nothing still sees what the light does |
| The lamp follows a mouse, a thumb or the page scrolling | You choose what to light, and the name's shadow moves with it |
| 46 lit dots become 479 when the meal planner comes into view | The improvement is the story, so you see it happen |
| The nutrition answer prints out of a slot and stops before the total | The server computes the total; it doesn't guess it |
| The stages of a system light up in order | It is the order the data moves in |
| The theme opens as a circle from its button | The change starts where you pressed |

- **Nothing moves by itself for more than five seconds,** so nothing needs a pause button. The lamp crosses in 2.4 seconds and stops.
- **With reduced motion on, nothing moves** and every picture is already in its final state. The same is true without JavaScript.
- **In the profile README** an image can't have a pause button, so its pictures play four times and then rest.
- **Left out on purpose:** splash screens, sound, custom cursors, tilted text and hovers that push the layout around. They looked good in the recordings and would cost a reader time here.

## Words

- **No version numbers.** A project is "Shipped" or "In progress". The version is on its releases page, where it means something.
- **Every number comes from my resume or from a results file in the project's repo.** The page says "<5 min" only because my resume says under 5 minutes.
- **Stage names are short** because the sentence above them already carries the detail.

## Checked on 2026-12-22

| Pair | Light | Dark |
|---|---|---|
| Text on page | 15.6:1 | 16.6:1 |
| Muted text on page | 6.8:1 | 8.9:1 |
| Button edges on page | 3.7:1 | 4.5:1 |
| Text on the highlighter | 13.3:1 | 7.6:1 |
| Status words on page (lowest) | 6.4:1 | 10.8:1 |
| Text, muted text and yellow on the field | 14.0, 8.5 and 10.6:1 | the same |

- **Widths:** 320, 360, 375, 414, 768, 1024, 1280, 1440 and 1920px. No sideways scroll and nothing cut off.
- **Keyboard:** every control is reachable in reading order with a visible ring. Enter on a number changes the plate, "See this work" moves focus to the piece of work, Escape clears the map.
- **Slow connection (400ms delay, 50KB a second):** first paint at 3.4 seconds, my name readable 0.6 seconds later, no layout shift.
- **Failures:** if the dot data doesn't load, or scripts are off, the plates stay as images and every number keeps its note. If GitHub doesn't answer, the page keeps the text from the last sync.
- **Phones:** the main controls (a hero number, pause, the recipe switch, theme and a skill area) tapped on an iPhone 15 and a Galaxy S24 preset (Safari's and Chrome's engines), upright and on its side, with no errors.
- **Tap targets:** 44px under a finger, 32px under a mouse.
- **Automated:** axe and HTML_CodeSniffer (WCAG 2 AA) on 8 states with 0 errors, and clean HTML validation.

**Found and fixed in this pass:** a row of stages that ran off the page at 1440px, a theme button that wrapped to three lines at 320px, a footer address cut off at 320px, and section gaps no bigger than project gaps.

**Kept on purpose:**

- **Large round numbers such as "10M+" and "2M+".** They can look like filler, but each one is on my resume and links to the work behind it.
- **More words than a landing page would have.** This is a resume, and people come here to check details.
- **32px controls under a mouse.** The skills list is a tool someone scans, and taller rows would push half of it off the screen.

## The first screen, 2026-12-28

The first version hid my results in a round plate beside my name. It read as a colour-blindness test, and the name beside it was plain. I looked at three replacements and kept the one with the lamp.

- **The name was much bigger at first,** two lines from edge to edge. It shouted. It now takes two of the four columns, about a fifth of the area it had, and the light is what you see first.
- **The gap beside the name is on purpose:** the light falls through it onto the result below.
- **Checked:** 16 widths from 320 to 2560px, a phone on its side, keyboard, mouse and touch, reduced motion, no JavaScript. 60 frames a second on a laptop, about 30 with the processor slowed four times.

## Decided against

- **A plate that hides the four results on the first screen:** see above.
- **A jam of dots behind my name that a press clears:** the closest to how I describe my work, but it depended on a press and was weaker on a phone.
- **A page that corrects its own vague words:** clear, but the most to read and the least to look at.

- **My name as the hero plate on the site:** the name is already the headline there, and the results are the news.
- **My name in dots, anywhere:** I drew it for the GitHub profile and the link preview. Each stroke is only two dots wide, so the edges came out ragged and twelve letters took a second look. A name should be read at once. Dots suit two or three big digits; the name is set in type.
- **A small moving map beside my name in the profile banner:** dots joined by lines that drew themselves. It said nothing the page below doesn't, and it pulled the eye off the name.
- **Rotating skill words in the profile banner** (the old one had them): they repeated what the page says below, and moving text is hard to read.
- **Plates that change with light and dark mode:** a plate should be the same object everywhere, and yellow needs a dark ground to stand out.
- **A slip that prints without a stop:** it would read as a loading bar. The pause before the total is what makes it an answer.
- **44px controls everywhere,** as before: right under a finger, but with a mouse it stretched the skills panel for no gain. The size now follows the pointer.
- **Letting long labels wrap wherever the line runs out:** "Model benchmarking (quality," / "latency, cost)" splits the meaning. Labels have planned break points instead.
