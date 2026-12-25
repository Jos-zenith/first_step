# Visual review

Full-page screenshots were captured from the production build in Chromium at 390×844, 768×1024 and 1280×800, and a selection across those sizes was read by eye on 24 December 2026. This was not hands-on testing on a device. Notes for the earlier product are in the git history.

## Found and fixed

| Problem | Fix |
| --- | --- |
| On a phone, the six main steps and the six form sections were two identical rows of numbers | Form sections show as bars with "Section n of 6: name" |
| Section buttons were announced as "5Goals" | A space between number and name |
| The product name wrapped onto two lines at 390px | Kept on one line |
| "1.1 months" and "₹1,000 short" broke across lines in tables | Figure cells do not wrap |
| The footer did not line up with the header and landing page | Same content width and padding |
| "a 3 months target" | Reworded |
| A focused field could sit under the sticky step bar | Scroll padding added (not seen in a screenshot) |

## Still to check by hand

- A real Android phone and iPhone, including the number keyboard
- A screen reader
- Printing
