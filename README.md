# First to Find

**A treasure hunt with friends, in the browser.** Three places to search. Four ways to play. One treasure.

### [Play it now](https://first-to-find.onrender.com)

![The mela at night](docs/mela.jpg)

Clues are written fresh from what is really standing around you in that match, so no two hunts are the same.

## Four ways to play
| | |
|---|---|
| ![Team Hunt](docs/hunt.jpg) | **Team Hunt.** Two teams race to the same hidden treasure. Every checkpoint on the way is different, so nobody can follow the other team. |
| ![Trust Nobody](docs/trust.jpg) | **Trust Nobody.** Everyone is alone. Soak someone with a water balloon and you get to read their clue for a few seconds. Whoever is winning had better hide. |
| ![Night Shift](docs/night.jpg) | **Night Shift.** All together, in the dark, with a torch and a clock. Watchmen patrol. If one catches you, you are thrown out at the gate and time is lost. |
| ![Prop Hunt](docs/prop.jpg) | **Prop Hunt.** Random hunters count to 25 while everyone else turns into benches, scooters and kulfi carts. Rude noises, banana peels, farting decoys and sudden dance parties give people away. Get caught and you are out: watch the rest, and boo as loudly as you like. |

## Three places
| College | Old Fort | Night Mela |
|---|---|---|
| ![College](public/assets/map_campus.jpg) | ![Old Fort](docs/fort.jpg) | ![Night Mela](docs/mela.jpg) |
| Library, hostel, labs, pond, cricket ground, mango grove | Durbar hall, mirror palace, treasury, bazaar, stables, cannons | Giant wheel, carousel, circus, haunted house, arcade, beach |

| Pick a game and a place | Play with friends |
|---|---|
| ![Menu](docs/menu.jpg) | ![Room](docs/room.jpg) |

## What makes it fun
- **Eight kinds of clue:** photos taken inside the match, compass steps, counting, secret codes, riddles, distances, crossing things off, and clues torn in half that teammates must piece together.
- **Never the same twice:** 3,600 generated hunts, 57,600 clues, no repeats.
- **Up to 8 friends:** private rooms with a five-letter code, chat, and bots in any empty place, or no bots at all.
- **Water balloons,** because the rivals deserve it.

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
