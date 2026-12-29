# Sevens

A booking page for a 7-a-side football turf. It's a concept project: the turf, the prices and the taken slots are made up.

Open `index.html` to run it. There is nothing to install.

- Pick a day and one or more hours in a row. The bill shows the total and what each player pays.
- Send the booking to the team on WhatsApp.
- Drag players around the pitch, switch formation and type in names.
- Save the line-up as an image, with your bib colour.
- Toss a coin and time both halves.

The players in the banner are drawn on a canvas in `banner.js`. They run at the cursor, and rest when nobody is there.

Bookings and line-ups are saved in the browser, so there is no server. `isTaken()` in `script.js` is where a real booking API would go.

## CSS

Bootstrap is used for `row` and `col` only. Everything else is in `style.css`: flexbox, px values, one block per section, and the breakpoints at the end of the file. The bento boxes are nested flex rows.

The typeface is Inter Tight, under the SIL Open Font License (`assets/fonts/OFL.txt`).
