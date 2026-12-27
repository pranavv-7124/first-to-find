# Lowkey Lost

**Five party games with friends, in the browser.** Read the clue, hide as a bench, haunt your friends. Somebody is always lost.

### [Play it now](https://lowkey-lost.onrender.com)

![The mela at night](docs/mela.jpg)

Clues are written fresh from what is really standing around you in that match, so no two hunts are the same.

## Five ways to play
| | |
|---|---|
| ![Team Hunt](docs/hunt.jpg) | **Team Hunt.** Two teams race to the same hidden treasure. Every checkpoint on the way is different, so nobody can follow the other team. |
| ![Trust Nobody](docs/trust.jpg) | **Trust Nobody.** Everyone is alone. Soak someone with a water balloon and you get to read their clue for a few seconds. Whoever is winning had better hide. |
| ![Night Shift](docs/night.jpg) | **Night Shift.** All together, in the dark, with a torch and a clock. Watchmen patrol. If one catches you, you are thrown out at the gate and time is lost. |
| ![Haunted](docs/haunted.jpg) | **Haunted.** Everyone looks for the treasure together, and one of you is secretly the ghost. Get touched and you run screaming to the gate. Soak the ghost to turn it back, then point a finger. You only get one try. |
| ![Prop Hunt](docs/prop.jpg) | **Prop Hunt.** Random hunters count to 25 while everyone else turns into benches, scooters and kulfi carts. The whole map is open, with about a hundred extra objects to hide among. Rude noises, banana peels, farting decoys and sudden dance parties give people away. Get caught and you are out: watch the rest, and boo as loudly as you like. |

### Game Night
All five games in one evening, places drawn at random, one scoreboard, and a gold crown for the champion. Whoever comes last in a round spins the wheel and plays the next one with a giant head, squeaky shoes or backwards legs.

| After every round | At the end of the night |
|---|---|
| ![Scoreboard and wheel](docs/gamenight.jpg) | ![Two champions sharing the crown](docs/champion.jpg) |

## Five places
| College | Old Fort | Night Mela |
|---|---|---|
| ![College](public/assets/map_campus.jpg) | ![Old Fort](docs/fort.jpg) | ![Night Mela](docs/mela.jpg) |
| Library, hostel, labs, pond, cricket ground, mango grove | Durbar hall, mirror palace, treasury, bazaar, stables, cannons | Giant wheel, carousel, circus, haunted house, arcade, beach |

| Hill Station | Galaxy Mall |
|---|---|
| ![Hill Station](docs/hills.jpg) | ![Galaxy Mall](docs/mall.jpg) |
| Toy train you can walk through, tea garden, church, old hotel, lake, pine wood | Ten shops, cinema, food court, ball pit, moving stairs, car park |

| Pick a game and a place | Play with friends |
|---|---|
| ![Menu](docs/menu.jpg) | ![Room](docs/room.jpg) |

## What makes it fun
- **Eight kinds of clue:** photos taken inside the match, compass steps, counting, secret codes, riddles, distances, crossing things off, and clues torn in half that teammates must piece together.
- **Never the same twice:** thousands of generated hunts are checked for repeats, and there are none.
- **Up to 8 friends:** private rooms with a five-letter code, chat, and bots in any empty place, or no bots at all.
- **Mystery boxes:** speed samosas, smoke bombs, giant balloons and fake clues that send your rivals the wrong way.
- **Shouts and dances** on the number keys, because winning quietly is no fun.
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
