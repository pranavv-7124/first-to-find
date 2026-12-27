# First to Find

**A team treasure hunt on a college campus, in the browser.** Two teams. Different clues. One treasure.

### [Play it now](https://first-to-find.onrender.com)

![The hunt](docs/hunt.jpg)

Both teams race to the same hidden treasure, but every checkpoint on the way is different, so nobody can follow the other team. Each clue is written fresh from what is really standing on the campus in that match.

| Pick your rivals | Play with friends |
|---|---|
| ![Menu](docs/menu.jpg) | ![Room](docs/room.jpg) |

## What makes it fun
- **Eight kinds of clue:** photos taken inside the match, compass steps, counting, secret codes, riddles, distances, crossing things off, and clues torn in half that teammates must piece together.
- **Never the same twice:** 1,500 generated hunts, 15,000 clues, no repeats.
- **2 v 2 up to 4 v 4:** private rooms with a five-letter code, team chat, and bots in any empty place.
- **Water balloons,** because the rivals deserve it.
- **A big campus:** library, hostel, science block, pond, greenhouse, cricket ground, mango grove, fest stalls and more.

## How it works
- One TypeScript rules engine runs both the solo game and the server.
- The server decides everything. Each player's own movement is predicted and corrected, so it feels instant even with lag.
- Hints are checked by the generator to point at exactly one object.
- Three.js with custom lighting that runs on integrated graphics, and a picture that is built up over several frames and tunes itself to each laptop.

## Run it
```
npm install
npm run dev
```
Then open http://localhost:3000. Run the checks with `npm test`. Models and textures are listed in [CREDITS.md](CREDITS.md).
