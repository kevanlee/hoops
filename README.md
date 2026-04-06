# Dominion QA Prototype

## Overview

This project is a browser-only prototype for a single-player Dominion-inspired tournament deckbuilder. The current design target is:

- Start a seeded 15-round tournament run.
- Begin each round with a fresh `7 Copper / 3 Estate` deck plus your stashed cards.
- Review a round preview before play starts, including opponent, win condition, stash/helpers, and supply.
- Beat the round's `X VP within X turns` goal.
- After each win, either stash one eligible card from the final hand or buy one helper using banked unused turns.
- Bank both unused turns and excess VP at the end of each winning round.
- If you run out of turns before the VP target, spend banked assets on emergency rescue options to continue or restart the round.
- Use the app as a QA and balancing sandbox rather than a production game client.

The app is intentionally self-contained and does not require a build step or local dev server.

## How To Run

Open [index.html](/Users/kevanlee/Desktop/dominion/index.html) in a browser.

For browser tests, open [tests.html](/Users/kevanlee/Desktop/dominion/tests.html) in a browser. The page runs a direct-open smoke test and reports pass/fail output on screen.

## Seeded Runs

The welcome screen accepts a seed string.

- If you enter the same seed again, the round supplies and helper shops will be identical.
- If you leave it blank, the app generates a timestamp-based seed for that run.
- The active seed is shown beside the Run heading so QA can capture it in bug reports.

Example QA report:

`Seed: qa-rebrand-01`

`Issue: Round 7 helper shop offered the wrong helper set`

## Rules Snapshot

- Tournament length: 15 rounds.
- Round start deck: 7 Copper, 3 Estate, plus all stashed cards.
- Base supply: Copper, Silver, Gold, Estate, Duchy, Province.
- Kingdom: 10 cards selected from curated-chaotic supply buckets.
- Turn structure: Action -> Buy -> Cleanup.
- Buy phase automatically plays all Treasure cards in hand.
- Winning a round banks unused turns and VP above the target.
- Stash rule: one drawn non-VP card from the final hand.
- Helpers are persistent powerups bought between rounds.
- Each round opens with a scouting preview window.
- Running out of turns can open an emergency rescue shop:
- `Restart This Round`: costs `6` banked VP.
- `Add 1 Turn`: costs `1` banked turn and can be bought repeatedly.
- `Add 5 Turns`: costs `4` banked turns.
- Losing a round still ends the run if you cannot or do not want to buy a rescue.

## Project Structure

- [index.html](/Users/kevanlee/Desktop/dominion/index.html): static app shell and accessible UI landmarks.
- [style.css](/Users/kevanlee/Desktop/dominion/style.css): layout, card styling, and test page styles.
- [main.js](/Users/kevanlee/Desktop/dominion/main.js): modular source entry for DOM wiring, rendering, focus handling, and event dispatch.
- [app.bundle.js](/Users/kevanlee/Desktop/dominion/app.bundle.js): plain browser script used by [index.html](/Users/kevanlee/Desktop/dominion/index.html) so the app works over `file://`.
- [game/cards.js](/Users/kevanlee/Desktop/dominion/game/cards.js): card definitions, supply constants, and kingdom pool.
- [game/effects.js](/Users/kevanlee/Desktop/dominion/game/effects.js): action effect resolution.
- [game/random.js](/Users/kevanlee/Desktop/dominion/game/random.js): deterministic seeded random helpers.
- [game/reducer.js](/Users/kevanlee/Desktop/dominion/game/reducer.js): reducer-based game state transitions and selectors.
- [tests.html](/Users/kevanlee/Desktop/dominion/tests.html), [tests.js](/Users/kevanlee/Desktop/dominion/tests.js), and [tests.bundle.js](/Users/kevanlee/Desktop/dominion/tests.bundle.js): browser-runnable test entry points.

## What Changed In This Refactor

- Fixed the `Rebrand` pending flow bug.
- Cleaned up pending prompts and logs so they use the correct card names.
- Moved card data and effect handlers out of the UI file.
- Replaced direct ad hoc mutation with reducer-driven state updates.
- Added deterministic seeds for reproducible QA runs.
- Added browser-native tests and a direct-open smoke-test path.
- Improved accessibility with dialog semantics, keyboard escape for the glossary, visible focus styles, and live regions for status updates.

## Known Limits

- This is still a prototype, not a full Dominion rules implementation.
- There is no package manager or CI setup in this folder.
- The modular source files remain in the repo, but direct browser opens use the checked-in plain-script bundles.
- Tests are not auto-run; they are intended to be opened manually in a browser.

## Features and to-do list

- Keep the basketball wrapper as a tournament climb while the gameplay focuses on round-by-round deckbuilding.
- Add authored boss rounds later, after the baseline tournament balance feels good.
- Add per-team Scouting Report palettes driven by curated logo colors.
- Implement this with a small team palette map that sets CSS variables such as accent, soft background, and ink for the preview UI.
- Avoid fully automatic runtime color-picking from logos for now; curated palettes should be more readable and art-directable.
- Change the empty state styling of the text in hand
- Mouseover state to describe what the action cards In Play do

## Card QA

Seed #1

Chapel - Y
Conspirator - Y
Courtyard - Y
Expansion - The "gain a card" logic is not super clear, so perhaps there's a way to make that more obvious
Mine -  Y, but it's not obvious that I need to scroll down and pick a treasure. Can the action bar persist or can the decision be made inside the action bar?
Nobles - Y
Planning - Y - Might need visual cue that something happened
Rebrand - Is the picked up card supposed to go back to my hand or to my discard? It goes to discard
Steward - Y
Vassal - Needs a UI note that a card was drawn and it is either action or not

Seed #27

Council Room - Y
Harbinger - Y
Library - Y
Mint - Y
Remodel - Y but when you "gain a card" it goes to your top deck or to discard?
Sentry - When I click a card to select it to trash/discard/keep, the card UI changes but it doesn't look "selected" like cards do in other action windows. Does "keep" it mean put it in my hand or back on the top of my deck?
Village - Y
Workshop - Y

Seed #626

Cellar - Y
Engine Room - Y
Laboratory - Y
Lookout - Should probably have the same sort of select/confirm handling as other to-be-trashed action cards
Market Square - Y
Warehouse - Y

Seed #4

Counting House - Y
Forge - Y
Grand Market - Y
Moneylender - Y, when you try to trash with no copper, we need to update teh Turn Controls text

Seed #105

Festival - Y
Gardens - Y
Market - Y
Pawn - for this and other cards wher eyou choose 2 of x options, can we show the selected options before they disappear then with some sort of "confirm" that apepars once you've chosen two. Kind of like the Warehouse - Y
Smithy - Y

Do we like the interaction bar below the Hand or above teh Hand??
Take away the Target Hit Early wording and just say You've Won!
End-game box, can it appear as a modal? rather than in-line
Reorder glossary Action cards alphabetically
