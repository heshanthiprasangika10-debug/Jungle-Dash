# Jungle Dash

A 3D endless runner game for the browser, built with **HTML, CSS, JavaScript and Three.js**.
Run through ancient jungle ruins, collect coins, jump over barriers, slide under beams and dodge stone blocks. The game gets faster the longer you survive.

> This is an original game inspired by the endless-runner genre. It does not use any assets, names or characters from other games.

## Features

- 3D graphics with Three.js (no installation needed)
- 3 lanes: change lane, jump and slide
- Three obstacle types (stone blocks, low barriers, high beams)
- Coins and a score system
- Speed increases over time
- High score saved in your browser (localStorage)
- Sound effects (Web Audio API)
- Works on desktop (keyboard) and mobile (swipe)

## Controls

| Action | Keyboard | Mobile |
| ------ | -------- | ------ |
| Move left / right | Left / Right arrow, A / D | Swipe left / right |
| Jump | Up arrow, W, Space | Swipe up or tap |
| Slide | Down arrow, S | Swipe down |
| Start / restart | Enter or Space | Tap the button |

## How to run

1. Download or clone this repository.
2. Open `index.html` in a browser (an internet connection is needed to load Three.js from a CDN).

Or run a small local server:

```bash
python -m http.server 8000
```

Then open http://localhost:8000

## Project structure

```
jungle-dash/
├── index.html   # page layout and HUD
├── style.css    # styles
├── game.js      # all game logic
├── assets.js    # player sprite (embedded image data)
├── assets/      # player.png (the sprite image)
├── README.md
├── LICENSE
└── .gitignore
```

## Deploy for free (GitHub Pages)

1. Push the project to GitHub.
2. Go to **Settings > Pages**.
3. Under **Branch**, choose `main` and `/ (root)`, then save.
4. Your game will be live at `https://YOUR-USERNAME.github.io/jungle-dash/`.

## Ideas for future improvements

- Turning corners
- Power-ups (magnet, shield, double coins)
- Different themes and characters
- Online leaderboard with Firebase

## License

MIT License. See the `LICENSE` file.
