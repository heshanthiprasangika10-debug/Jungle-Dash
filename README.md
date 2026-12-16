# Jungle Dash

A 3D endless runner game for the browser, built with **HTML, CSS, JavaScript and Three.js**.
Run through ancient jungle ruins, collect coins, jump over barriers, slide under beams and dodge stone blocks. The game gets faster the longer you survive.

> This is an original game inspired by the endless-runner genre. It does not use any assets, names or characters from other games.

## Features

- 3D graphics with Three.js (no installation needed)
- 3 lanes: change lane, jump and slide
- Four obstacle types: stone blocks, low barriers, high beams and **rolling boulders** that move sideways
- **Power-ups**: Magnet (pulls coins), Shield (blocks one hit), Double (double coin score), Boost (speed up and smash obstacles)
- **Levels** every 500 m, with changing scenery (Jungle, Desert, Sunset, Night)
- **Difficulty modes**: Easy, Normal, Hard
- Particle effects, screen shake, player shadow and a field of view that widens with speed
- Pause (P), mute (M), music and sound effects (Web Audio API)
- Top 5 scores, best score and coin bank saved in your browser (localStorage)
- Works on desktop (keyboard) and mobile (swipe)

## Controls

| Action | Keyboard | Mobile |
| ------ | -------- | ------ |
| Move left / right | Left / Right arrow, A / D | On-screen buttons or swipe left / right |
| Jump | Up arrow, W, Space | On-screen button, swipe up or tap |
| Slide | Down arrow, S | On-screen button or swipe down |
| Start / restart | Enter or Space | Tap the button |
| Pause / resume | P or Esc | Pause button |
| Mute | M | Mute button |
| Difficulty (menu) | 1, 2, 3 | Tap a button |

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
- More characters to unlock with the coin bank
- Online leaderboard with Firebase

## License

MIT License. See the `LICENSE` file.
