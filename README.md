# Pop-up Christmas card

A WebGL pop-up card (Three.js, Vite) with editable wording.

- `npm install && npm run dev` to run it, `npm run build` for a static `dist/`.
- Change the plain link's wording, time zone and sky in `DEFAULTS` in `src/content.js`. Colour themes sit just below it.
- Wording typed in the Customise panel is stored in the link after `#card=`. Nothing is saved on a server.
- "Follow the clock" shows the day sky from 7 am to 7 pm in the card's time zone (`src/clock.js`).
- Santa, the reindeer and the dwarfs are built in `src/characters.js`. The North Pole backdrop is drawn in `src/northpole.js`. Their movement is in `src/scene.js`.
