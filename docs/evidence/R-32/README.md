# R-32 screen evidence

## Guided tour in the browser (close-out)

Tree: `roop/R-34-visual-excellence--closeout` (collaboration with R-24 merged; R-25 not in it). Mock build unless a line says real backend, admin user, installed Microsoft Edge (headless), 28 Dec 2026. Script-driven checks; no screen reader, no manual pointer testing.

| Check | Result |
|---|---|
| Starts on first login | pass at 375, 1366, 1440, 1920, 2560 |
| 10 steps walked with Next and Finish | pass at all five widths: card on screen, no sideways scroll, spotlight on steps 1 to 9; step 10 is a centred card by design |
| Skip persists | pass: not shown after reload, state `skipped` stored per user |
| Keyboard | Tab stays in the step card (12 presses), ArrowRight and ArrowLeft move, Escape closes |
| Resume | a reload at step 2 resumes at step 2, when the Overview is visited (not on other pages) |
| Restart from page help and from the user menu | pass after a fix: focus moves into the tour, and Escape returns it to the control used |
| Page help position | same place on 16 pages |

**Defect fixed:** after "Restart tour" (page help or user menu) focus stayed outside the tour. Tests in `features/tour/tour.test.tsx`.

Not checked: WCAG 2.4.11 "focus not obscured" on each step, voice narration.
