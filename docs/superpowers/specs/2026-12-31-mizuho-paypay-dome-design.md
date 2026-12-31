# Mizuho PayPay Dome

**Why:** a fourth stadium, and the first with a roof: みずほPayPayドーム福岡, home of the Fukuoka SoftBank Hawks.

**Not included:** team or sponsor logos and ads, the field seats along the foul lines, a survey-accurate model.

## What it's based on

- Published: 100 m down the lines, 122 m to centre, about 110 m to the gaps since the Home Run Terrace (2015); a 4.2 m fence, 2.7 m of padding under 1.5 m of net; the 5.84 m old wall behind it; a round roof of three equal panels, 68 m above the field, two of which turn to open it; about 1,900 m² of screens.
- Judged from photos (up to 2026): foul ground, seat slopes, colours, the dirt cutouts, the suites and floodlights, and the hotel tower beyond the outfield.

## How it plays

- The fence cuts in at the gaps, with the terrace seats between it and the old wall.
- The roof is closed during a round. A ball that hits it is in play, where it struck.
- Setting a new best opens the roof before the summary. A click, tap or Space skips ahead. With reduced motion the summary comes straight away, with the roof already open. The next round starts with it closed.

## Approaches

- **Picked:** another description in `parks.js`, with its own drawing in `paypaydome.js`. The shared code learns a gap distance, a net on the fence, a roof and dirt cutouts. Physics and graphics use the same shapes.
- **Rejected:** a ready-made 3D model. A big download on phones, and its walls could differ from what the ball hits.
- **Roof:** always closed, always open, or **closed until a new best (picked by the user)**, because the real one opens after the Hawks win.
