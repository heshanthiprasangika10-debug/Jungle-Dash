/* =========================================================
   Jungle Dash v2 - a 3D endless runner built with Three.js
   Features: power-ups, rolling boulders, levels with changing
   scenery, difficulty modes, pause, sound, particles, top-5 scores.
   ========================================================= */
(() => {
  "use strict";

  // ---------- Settings ----------
  const LANES = [-2.2, 0, 2.2];
  const TILE_LEN = 20;
  const TILE_COUNT = 8;
  const GRAVITY = -38;
  const JUMP_VELOCITY = 13.5;
  const SLIDE_TIME = 0.7;
  const SPAWN_Z = -130;
  const PLAYER_HALF_WIDTH = 0.4;
  const PLAYER_HALF_DEPTH = 0.4;
  const STAND_HEIGHT = 1.8;
  const SLIDE_HEIGHT = 0.9;
  const PLAYER_VISUAL_HEIGHT = 2.1;
  const LEVEL_DISTANCE = 500;
  const CAMERA_Y = 4.2;
  const CAMERA_Z = 7.5;
  const BASE_FOV = 65;
  const MAX_PARTICLES = 250;

  const DIFFICULTIES = {
    easy: { start: 15, max: 34, accel: 0.25, gapMul: 1.25 },
    normal: { start: 18, max: 42, accel: 0.35, gapMul: 1.0 },
    hard: { start: 22, max: 52, accel: 0.5, gapMul: 0.85 },
  };

  const POWER_TYPES = ["magnet", "shield", "double", "boost"];
  const POWER_DURATION = { magnet: 8, shield: 12, double: 10, boost: 5 };
  const POWER_COLOR = { magnet: 0xff4d6d, shield: 0x4dc3ff, double: 0xffd23f, boost: 0xff8c1a };
  const POWER_LABEL = {
    magnet: "Coin Magnet!",
    shield: "Shield!",
    double: "Double Coins!",
    boost: "Speed Boost!",
  };

  const BIOMES = [
    { name: "Jungle", sky: 0x8fd3c4, gA: 0x8d7b5a, gB: 0x9a8864, leaf: 0x2e7d32, leaf2: 0x43a047, wall: 0x6f7f6a, amb: 0.75, sun: 0.8 },
    { name: "Desert", sky: 0xf2c98a, gA: 0xd2a95f, gB: 0xdcb66f, leaf: 0x8a9a3a, leaf2: 0xa5b24a, wall: 0xb59a6a, amb: 0.85, sun: 1.0 },
    { name: "Sunset", sky: 0xe08a6a, gA: 0x7a5a64, gB: 0x86666f, leaf: 0x5a3a6a, leaf2: 0x7a4a80, wall: 0x6a5060, amb: 0.6, sun: 0.6 },
    { name: "Night", sky: 0x0f1430, gA: 0x3a3f5e, gB: 0x444a6c, leaf: 0x1b3a3a, leaf2: 0x24504a, wall: 0x30364e, amb: 0.45, sun: 0.35 },
  ];

  // ---------- Storage helpers ----------
  function load(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* ignore */
    }
  }

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const container = $("game");
  const hud = $("hud");
  const overlay = $("overlay");
  const titleEl = $("title");
  const subtitleEl = $("subtitle");
  const resultEl = $("result");
  const scoresBox = $("scoresBox");
  const scoresList = $("scores");
  const diffBox = $("diffBox");
  const diffButtons = Array.prototype.slice.call(document.querySelectorAll(".diff"));
  const totalCoinsEl = $("totalCoins");
  const playBtn = $("playBtn");
  const pauseBtn = $("pauseBtn");
  const muteBtn = $("muteBtn");
  const touchControls = $("touchControls");
  const toastEl = $("toast");
  const scoreEl = $("score");
  const coinsEl = $("coins");
  const bestEl = $("best");
  const levelEl = $("level");
  const chips = {};
  POWER_TYPES.forEach((t) => {
    const el = $("chip-" + t);
    chips[t] = { el: el, label: el.querySelector("span") };
  });

  // ---------- Game state ----------
  let state = "menu"; // menu | playing | paused | over
  let diffKey = load("jd_diff", "normal");
  if (!DIFFICULTIES[diffKey]) diffKey = "normal";
  let cfg = DIFFICULTIES[diffKey];
  let muted = load("jd_muted", false);
  let best = load("jd_best", 0);
  let totalCoins = load("jd_totalCoins", 0);

  let speed = cfg.start;
  let distance = 0;
  let bonusScore = 0;
  let coinCount = 0;
  let level = 1;
  let targetBiome = 0;

  let laneIndex = 1;
  let velocityY = 0;
  let onGround = true;
  let sliding = false;
  let slideTimer = 0;
  let runClock = 0;
  let distSinceSpawn = 0;
  let nextGap = 30;
  let invuln = 0;
  let shake = 0;
  let toastTimer = 0;
  let lastMove = 0;
  let fov = BASE_FOV;
  let musicTimer = 0;
  let musicStep = 0;

  const power = { magnet: 0, shield: 0, double: 0, boost: 0 };
  const obstacles = [];
  const coins = [];
  const powerUps = [];
  const particles = [];

  // ---------- Three.js setup ----------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BIOMES[0].sky);
  scene.fog = new THREE.Fog(BIOMES[0].sky, 40, 125);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(0, CAMERA_Y, CAMERA_Z);
  camera.lookAt(0, 1.2, -8);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(0xffffff, BIOMES[0].amb);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xfff3d6, BIOMES[0].sun);
  sun.position.set(6, 14, 8);
  scene.add(sun);

  // ---------- Shared materials and geometries ----------
  const mats = {
    groundA: new THREE.MeshLambertMaterial({ color: BIOMES[0].gA }),
    groundB: new THREE.MeshLambertMaterial({ color: BIOMES[0].gB }),
    line: new THREE.MeshLambertMaterial({ color: 0x6d5d42 }),
    wall: new THREE.MeshLambertMaterial({ color: BIOMES[0].wall }),
    pillar: new THREE.MeshLambertMaterial({ color: 0xa9a28c }),
    trunk: new THREE.MeshLambertMaterial({ color: 0x5b3b22 }),
    leaf: new THREE.MeshLambertMaterial({ color: BIOMES[0].leaf }),
    leaf2: new THREE.MeshLambertMaterial({ color: BIOMES[0].leaf2 }),
    stone: new THREE.MeshLambertMaterial({ color: 0x7b7b80 }),
    rock: new THREE.MeshLambertMaterial({ color: 0x6b5a4a, flatShading: true }),
    wood: new THREE.MeshLambertMaterial({ color: 0x8b4a2b }),
    beam: new THREE.MeshLambertMaterial({ color: 0xb5523b }),
    coin: new THREE.MeshLambertMaterial({ color: 0xffc928, emissive: 0x6b4a00 }),
  };

  const powerMats = {};
  POWER_TYPES.forEach((t) => {
    powerMats[t] = new THREE.MeshLambertMaterial({ color: POWER_COLOR[t], emissive: POWER_COLOR[t], emissiveIntensity: 0.6 });
  });

  const geo = {
    block: new THREE.BoxGeometry(1.9, 1.7, 1.3),
    low: new THREE.BoxGeometry(7, 0.8, 0.7),
    beam: new THREE.BoxGeometry(7, 0.6, 0.7),
    post: new THREE.BoxGeometry(0.6, 3, 0.7),
    boulder: new THREE.IcosahedronGeometry(0.7, 1),
    coin: new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20),
    power: new THREE.OctahedronGeometry(0.55),
  };
  geo.coin.rotateX(Math.PI / 2);

  // ---------- Biomes (level themes) ----------
  const biomeTargets = BIOMES.map((b) => ({
    sky: new THREE.Color(b.sky),
    gA: new THREE.Color(b.gA),
    gB: new THREE.Color(b.gB),
    leaf: new THREE.Color(b.leaf),
    leaf2: new THREE.Color(b.leaf2),
    wall: new THREE.Color(b.wall),
  }));

  function applyBiomeInstant(i) {
    targetBiome = i;
    const t = biomeTargets[i];
    scene.background.copy(t.sky);
    scene.fog.color.copy(t.sky);
    mats.groundA.color.copy(t.gA);
    mats.groundB.color.copy(t.gB);
    mats.leaf.color.copy(t.leaf);
    mats.leaf2.color.copy(t.leaf2);
    mats.wall.color.copy(t.wall);
    ambient.intensity = BIOMES[i].amb;
    sun.intensity = BIOMES[i].sun;
  }

  function lerpBiome(dt) {
    const t = biomeTargets[targetBiome];
    const k = Math.min(1, dt * 1.2);
    scene.background.lerp(t.sky, k);
    scene.fog.color.copy(scene.background);
    mats.groundA.color.lerp(t.gA, k);
    mats.groundB.color.lerp(t.gB, k);
    mats.leaf.color.lerp(t.leaf, k);
    mats.leaf2.color.lerp(t.leaf2, k);
    mats.wall.color.lerp(t.wall, k);
    ambient.intensity += (BIOMES[targetBiome].amb - ambient.intensity) * k;
    sun.intensity += (BIOMES[targetBiome].sun - sun.intensity) * k;
  }

  // ---------- Player (cartoon boy sprite) ----------
  const player = new THREE.Group();
  const spriteMaterial = window.PLAYER_SPRITE
    ? new THREE.MeshBasicMaterial({
        map: new THREE.TextureLoader().load(window.PLAYER_SPRITE),
        transparent: true,
        alphaTest: 0.1,
        fog: false,
      })
    : new THREE.MeshBasicMaterial({ color: 0xe8702a });
  const sprite = new THREE.Mesh(
    new THREE.PlaneGeometry(PLAYER_VISUAL_HEIGHT * (window.PLAYER_ASPECT || 0.5), PLAYER_VISUAL_HEIGHT),
    spriteMaterial
  );
  sprite.position.y = PLAYER_VISUAL_HEIGHT / 2;
  player.add(sprite);

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.25, fog: false })
  );
  shieldBubble.position.y = 1.05;
  shieldBubble.visible = false;
  player.add(shieldBubble);

  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.05, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xff4d6d, fog: false })
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 1.0;
  magnetRing.visible = false;
  player.add(magnetRing);
  scene.add(player);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, fog: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  scene.add(shadow);

  // ---------- Ground tiles ----------
  const tiles = [];

  function buildTile(index) {
    const tile = new THREE.Group();

    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.4, TILE_LEN),
      index % 2 === 0 ? mats.groundA : mats.groundB
    );
    ground.position.y = -0.2;
    tile.add(ground);

    [-1.1, 1.1].forEach((x) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, TILE_LEN), mats.line);
      line.position.set(x, 0.01, 0);
      tile.add(line);
    });

    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, TILE_LEN), mats.wall);
      wall.position.set(side * 4.7, 0.55, 0);
      tile.add(wall);

      for (let i = 0; i < 2; i++) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 1), mats.pillar);
        pillar.position.set(side * 4.7, 1.3, -TILE_LEN / 2 + 5 + i * 10);
        tile.add(pillar);
      }

      for (let i = 0; i < 2; i++) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 8), mats.trunk);
        trunk.position.y = 1.5;
        const top1 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 8), mats.leaf);
        top1.position.y = 4;
        const top2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 8), mats.leaf2);
        top2.position.y = 5.4;
        tree.add(trunk, top1, top2);
        tree.position.set(side * (7 + Math.random() * 4), 0, -TILE_LEN / 2 + Math.random() * TILE_LEN);
        const s = 0.8 + Math.random() * 0.7;
        tree.scale.set(s, s, s);
        tile.add(tree);
      }
    });

    return tile;
  }

  for (let i = 0; i < TILE_COUNT; i++) {
    const t = buildTile(i);
    t.position.z = TILE_LEN / 2 - i * TILE_LEN;
    scene.add(t);
    tiles.push(t);
  }

  // ---------- Particles ----------
  const particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  const particleMats = {};
  function particleMat(color) {
    if (!particleMats[color]) particleMats[color] = new THREE.MeshBasicMaterial({ color: color });
    return particleMats[color];
  }

  function burst(x, y, z, color, count, spread) {
    const sp = spread || 4;
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) return;
      const m = new THREE.Mesh(particleGeo, particleMat(color));
      m.position.set(x, y, z);
      const life = 0.5 + Math.random() * 0.4;
      m.userData = {
        vx: (Math.random() - 0.5) * sp * 2,
        vy: Math.random() * sp + 1,
        vz: (Math.random() - 0.5) * sp * 2,
        life: life,
        max: life,
      };
      scene.add(m);
      particles.push(m);
    }
  }

  function updateParticles(dt, move) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const d = p.userData;
      d.life -= dt;
      if (d.life <= 0) {
        scene.remove(p);
        particles.splice(i, 1);
        continue;
      }
      d.vy -= 14 * dt;
      p.position.x += d.vx * dt;
      p.position.y = Math.max(0.05, p.position.y + d.vy * dt);
      p.position.z += d.vz * dt + move;
      const s = d.life / d.max;
      p.scale.set(s, s, s);
    }
  }

  // ---------- Obstacles, coins and power-ups ----------
  function randInt(n) {
    return Math.floor(Math.random() * n);
  }

  function addObstacle(type, x, z) {
    let mesh;
    let info;

    if (type === "block") {
      mesh = new THREE.Mesh(geo.block, mats.stone);
      mesh.position.set(x, 0.85, z);
      info = { halfW: 0.95, halfD: 0.65, minY: 0, maxY: 1.7 };
    } else if (type === "low") {
      mesh = new THREE.Mesh(geo.low, mats.wood);
      mesh.position.set(0, 0.4, z);
      info = { halfW: 3.5, halfD: 0.35, minY: 0, maxY: 0.8 };
    } else if (type === "boulder") {
      mesh = new THREE.Mesh(geo.boulder, mats.rock);
      mesh.position.set(x, 0.7, z);
      info = { halfW: 0.7, halfD: 0.7, minY: 0, maxY: 1.4, vx: (Math.random() < 0.5 ? -1 : 1) * 3.2 };
    } else {
      mesh = new THREE.Group();
      const bar = new THREE.Mesh(geo.beam, mats.beam);
      bar.position.y = 1.8;
      const p1 = new THREE.Mesh(geo.post, mats.stone);
      p1.position.set(-3.6, 1.5, 0);
      const p2 = new THREE.Mesh(geo.post, mats.stone);
      p2.position.set(3.6, 1.5, 0);
      mesh.add(bar, p1, p2);
      mesh.position.set(0, 0, z);
      info = { halfW: 3.5, halfD: 0.35, minY: 1.5, maxY: 2.1 };
    }

    mesh.userData = info;
    scene.add(mesh);
    obstacles.push(mesh);
  }

  function addCoin(x, y, z) {
    const c = new THREE.Mesh(geo.coin, mats.coin);
    c.position.set(x, y, z);
    scene.add(c);
    coins.push(c);
  }

  function addPowerUp(x, z) {
    const type = POWER_TYPES[randInt(POWER_TYPES.length)];
    const p = new THREE.Mesh(geo.power, powerMats[type]);
    p.position.set(x, 1.3, z);
    p.userData = { type: type };
    scene.add(p);
    powerUps.push(p);
  }

  function spawnRow(z) {
    const r = Math.random();

    if (r < 0.28) {
      const free = randInt(3);
      const extraFree = Math.random() < 0.4 ? randInt(3) : -1;
      for (let i = 0; i < 3; i++) {
        if (i !== free && i !== extraFree) addObstacle("block", LANES[i], z);
      }
      for (let k = -2; k <= 2; k++) addCoin(LANES[free], 1, z + k * 1.6);
    } else if (r < 0.42) {
      addObstacle("low", 0, z);
      for (let k = -1; k <= 1; k++) addCoin(LANES[1], 2.3, z + k * 1.4);
    } else if (r < 0.56) {
      addObstacle("high", 0, z);
      const lane = randInt(3);
      for (let k = -1; k <= 1; k++) addCoin(LANES[lane], 0.8, z + k * 1.4);
    } else if (r < 0.68) {
      const lane = randInt(3);
      addObstacle("boulder", LANES[lane], z);
      const other = (lane + 1 + randInt(2)) % 3;
      for (let k = -2; k <= 2; k++) addCoin(LANES[other], 1, z + k * 1.6);
    } else if (r < 0.8) {
      const lane = randInt(3);
      for (let k = -3; k <= 3; k++) {
        addCoin(LANES[lane], 1 + Math.sin(((k + 3) / 6) * Math.PI) * 1.6, z + k * 1.3);
      }
    } else {
      const lane = randInt(3);
      for (let k = 0; k < 6; k++) addCoin(LANES[lane], 1, z + k * 1.6);
    }

    if (Math.random() < 0.12) addPowerUp(LANES[randInt(3)], z + 8);
  }

  function removeAll(list) {
    list.forEach((o) => scene.remove(o));
    list.length = 0;
  }

  function clearWorld() {
    removeAll(obstacles);
    removeAll(coins);
    removeAll(powerUps);
    removeAll(particles);
  }

  // ---------- Sound (Web Audio) ----------
  let audioCtx = null;

  function beep(freq, dur, type, vol, delay) {
    if (!audioCtx || muted) return;
    const t0 = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.05, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  }

  const MUSIC_NOTES = [110, 131, 165, 196, 165, 131, 98, 123, 147, 185, 147, 123];
  function musicUpdate(dt) {
    if (!audioCtx || muted) return;
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = Math.max(0.12, 0.26 - (speed - cfg.start) * 0.004);
      beep(MUSIC_NOTES[musicStep % MUSIC_NOTES.length], 0.2, "triangle", 0.03);
      musicStep++;
    }
  }

  function updateMuteButton() {
    muteBtn.textContent = muted ? "🔇" : "🔊";
  }

  function toggleMute() {
    muted = !muted;
    save("jd_muted", muted);
    updateMuteButton();
  }

  // ---------- UI helpers ----------
  function showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.remove("hidden");
    toastTimer = 2.2;
  }

  function currentScore() {
    return Math.floor(distance) + bonusScore;
  }

  function renderScores() {
    const list = load("jd_scores", []);
    scoresList.innerHTML = list.length
      ? list.map((s) => "<li>" + s + "</li>").join("")
      : "<li class='empty'>No scores yet</li>";
    totalCoinsEl.textContent = "Coin bank: " + totalCoins;
    bestEl.textContent = best;
  }

  function highlightDifficulty() {
    diffButtons.forEach((b) => b.classList.toggle("active", b.dataset.diff === diffKey));
  }

  function setDifficulty(key) {
    if (!DIFFICULTIES[key]) return;
    diffKey = key;
    cfg = DIFFICULTIES[key];
    save("jd_diff", key);
    highlightDifficulty();
  }

  function showOverlay(mode) {
    const paused = mode === "paused";
    overlay.classList.remove("hidden");
    scoresBox.classList.toggle("hidden", paused);
    diffBox.classList.toggle("hidden", paused);
    totalCoinsEl.classList.toggle("hidden", paused);
    resultEl.classList.toggle("hidden", mode !== "over");
    if (mode === "menu") {
      titleEl.textContent = "Jungle Dash";
      subtitleEl.textContent = "Run through the ancient ruins. Don't crash!";
      playBtn.textContent = "Play";
    } else if (paused) {
      titleEl.textContent = "Paused";
      subtitleEl.textContent = "Take a short break.";
      playBtn.textContent = "Resume";
    }
    if (!paused) renderScores();
  }

  // ---------- Controls ----------
  function moveLane(dir) {
    const next = laneIndex + dir;
    if (next < 0 || next > 2) return;
    laneIndex = next;
    beep(300, 0.06, "triangle", 0.04);
  }

  function jump() {
    if (!onGround) return;
    velocityY = JUMP_VELOCITY;
    onGround = false;
    sliding = false;
    slideTimer = 0;
    beep(520, 0.15, "square", 0.05);
  }

  function slide() {
    if (!onGround) {
      velocityY = Math.min(velocityY, -22);
      return;
    }
    sliding = true;
    slideTimer = SLIDE_TIME;
    beep(200, 0.15, "sawtooth", 0.04);
  }

  window.addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();

    if (k === "m") {
      toggleMute();
      return;
    }

    if (state === "playing") {
      if (k === "p" || k === "escape") {
        pauseGame();
      } else if (k === "arrowleft" || k === "a") {
        moveLane(-1);
      } else if (k === "arrowright" || k === "d") {
        moveLane(1);
      } else if (k === "arrowup" || k === "w" || k === " ") {
        e.preventDefault();
        jump();
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        slide();
      }
    } else if (state === "paused") {
      if (k === "p" || k === "escape" || k === "enter" || k === " ") {
        e.preventDefault();
        resumeGame();
      }
    } else {
      if (k === "enter" || k === " ") {
        e.preventDefault();
        startGame();
      } else if (k === "1") setDifficulty("easy");
      else if (k === "2") setDifficulty("normal");
      else if (k === "3") setDifficulty("hard");
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === " ") e.preventDefault();
  });

  const touchControlActions = {
    left: () => moveLane(-1),
    right: () => moveLane(1),
    jump: jump,
    slide: slide,
  };
  touchControls.querySelectorAll("button").forEach((button) => {
    button.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (state !== "playing") return;
      const action = touchControlActions[button.dataset.control];
      if (action) action();
    });
  });

  let touchStart = null;
  function isButtonTarget(e) {
    return e.target && e.target.closest && e.target.closest("button");
  }
  window.addEventListener(
    "touchstart",
    (e) => {
      if (isButtonTarget(e)) {
        touchStart = null;
        return;
      }
      const t = e.changedTouches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    },
    { passive: true }
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart || state !== "playing" || isButtonTarget(e)) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) {
        jump();
      } else if (Math.abs(dx) > Math.abs(dy)) {
        moveLane(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        jump();
      } else {
        slide();
      }
    },
    { passive: true }
  );

  playBtn.addEventListener("click", () => {
    if (state === "paused") resumeGame();
    else startGame();
  });
  pauseBtn.addEventListener("click", () => {
    if (state === "playing") pauseGame();
    else if (state === "paused") resumeGame();
  });
  muteBtn.addEventListener("click", () => {
    toggleMute();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  diffButtons.forEach((b) => b.addEventListener("click", () => setDifficulty(b.dataset.diff)));

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pauseGame();
  });

  // ---------- Game flow ----------
  function blurFocus() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function startGame() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        audioCtx = null;
      }
    }
    blurFocus();
    clearWorld();
    state = "playing";
    speed = cfg.start;
    distance = 0;
    bonusScore = 0;
    coinCount = 0;
    level = 1;
    laneIndex = 1;
    velocityY = 0;
    onGround = true;
    sliding = false;
    slideTimer = 0;
    distSinceSpawn = 0;
    nextGap = 30;
    invuln = 0;
    shake = 0;
    fov = BASE_FOV;
    musicTimer = 0;
    musicStep = 0;
    POWER_TYPES.forEach((t) => {
      power[t] = 0;
      chips[t].el.classList.add("hidden");
    });
    player.position.set(0, 0, 0);
    player.scale.y = 1;
    player.rotation.set(0, 0, 0);
    sprite.visible = true;
    applyBiomeInstant(0);
    scoreEl.textContent = "0";
    coinsEl.textContent = "0";
    levelEl.textContent = "1";
    bestEl.textContent = best;
    toastEl.classList.add("hidden");
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
    pauseBtn.classList.remove("hidden");
    touchControls.classList.remove("hidden");
  }

  function pauseGame() {
    if (state !== "playing") return;
    state = "paused";
    touchControls.classList.add("hidden");
    showOverlay("paused");
  }

  function resumeGame() {
    if (state !== "paused") return;
    blurFocus();
    state = "playing";
    overlay.classList.add("hidden");
    touchControls.classList.remove("hidden");
  }

  function gameOver() {
    state = "over";
    touchControls.classList.add("hidden");
    shake = 1.2;
    sprite.visible = true;
    burst(player.position.x, 1, 0, 0xff5252, 24, 6);
    beep(160, 0.25, "sawtooth", 0.08);
    beep(110, 0.4, "sawtooth", 0.08, 0.15);

    const score = currentScore();
    const isNewBest = score > best;
    if (isNewBest) {
      best = score;
      save("jd_best", best);
    }
    totalCoins += coinCount;
    save("jd_totalCoins", totalCoins);
    const list = load("jd_scores", []);
    list.push(score);
    list.sort((a, b) => b - a);
    save("jd_scores", list.slice(0, 5));

    titleEl.textContent = "Game Over";
    subtitleEl.textContent = isNewBest ? "New high score!" : "Try again and beat your best.";
    resultEl.innerHTML =
      "Score: <b>" + score + "</b><br>Coins: <b>" + coinCount + "</b><br>Distance: <b>" +
      Math.floor(distance) + " m</b><br>Level reached: <b>" + level + "</b>";
    playBtn.textContent = "Play Again";
    showOverlay("over");
    hud.classList.add("hidden");
    pauseBtn.classList.add("hidden");
  }

  // ---------- Power-ups ----------
  function activatePower(type) {
    power[type] = POWER_DURATION[type];
    if (type === "boost") {
      invuln = Math.max(invuln, 0.3);
      shake = Math.max(shake, 0.4);
    }
    showToast(POWER_LABEL[type]);
    burst(player.position.x, 1.2, 0, POWER_COLOR[type], 14, 5);
    beep(660, 0.1, "triangle", 0.06);
    beep(990, 0.12, "triangle", 0.06, 0.08);
  }

  function smash(o, color) {
    burst(o.position.x, 0.9, o.position.z, color || 0x9a9aa0, 14, 5);
    scene.remove(o);
  }

  // ---------- Update ----------
  function hits(o) {
    const d = o.userData;
    const pTop = player.position.y + (sliding ? SLIDE_HEIGHT : STAND_HEIGHT);
    const pBottom = player.position.y;
    return (
      Math.abs(o.position.x - player.position.x) < d.halfW + PLAYER_HALF_WIDTH &&
      Math.abs(o.position.z - player.position.z) < d.halfD + PLAYER_HALF_DEPTH &&
      pBottom < d.maxY &&
      pTop > d.minY
    );
  }

  function updateChips() {
    POWER_TYPES.forEach((t) => {
      const chip = chips[t];
      if (power[t] > 0) {
        chip.el.classList.remove("hidden");
        chip.label.textContent = Math.ceil(power[t]);
      } else {
        chip.el.classList.add("hidden");
      }
    });
  }

  function updatePlaying(dt) {
    speed = Math.min(cfg.max, speed + cfg.accel * dt);
    const boosting = power.boost > 0;
    const move = speed * (boosting ? 1.5 : 1) * dt;
    lastMove = move;
    distance += move * 0.5;

    // power-up timers
    POWER_TYPES.forEach((t) => {
      if (power[t] > 0) {
        power[t] = Math.max(0, power[t] - dt);
        if (t === "boost" && power[t] === 0) invuln = Math.max(invuln, 1);
      }
    });
    if (invuln > 0) invuln -= dt;

    // level up and scenery change
    const newLevel = 1 + Math.floor(distance / LEVEL_DISTANCE);
    if (newLevel !== level) {
      level = newLevel;
      targetBiome = (level - 1) % BIOMES.length;
      levelEl.textContent = level;
      showToast("Level " + level + " - " + BIOMES[targetBiome].name);
      beep(523, 0.12, "triangle", 0.06);
      beep(659, 0.12, "triangle", 0.06, 0.1);
      beep(784, 0.2, "triangle", 0.06, 0.2);
    }

    // lane movement
    const targetX = LANES[laneIndex];
    player.position.x += (targetX - player.position.x) * Math.min(1, dt * 14);

    // jump physics
    if (!onGround) {
      velocityY += GRAVITY * dt;
      player.position.y += velocityY * dt;
      if (player.position.y <= 0) {
        player.position.y = 0;
        velocityY = 0;
        onGround = true;
        burst(player.position.x, 0.1, 0, 0xd9c9a0, 6, 2);
      }
    }

    // slide
    if (sliding) {
      slideTimer -= dt;
      if (slideTimer <= 0) sliding = false;
    }
    player.scale.y += ((sliding ? 0.5 : 1) - player.scale.y) * Math.min(1, dt * 20);

    // player visuals
    runClock += dt * speed * 0.5;
    const lean = (player.position.x - targetX) * 0.12;
    if (onGround && !sliding) {
      sprite.position.y = PLAYER_VISUAL_HEIGHT / 2 + Math.abs(Math.sin(runClock)) * 0.12;
      sprite.rotation.z = Math.sin(runClock) * 0.08 + lean;
    } else {
      sprite.position.y = PLAYER_VISUAL_HEIGHT / 2;
      sprite.rotation.z = lean;
    }
    sprite.visible = invuln <= 0 || Math.floor(performance.now() / 90) % 2 === 0;
    shieldBubble.visible = power.shield > 0;
    const pulse = 1 + Math.sin(runClock * 2) * 0.04;
    shieldBubble.scale.set(pulse, pulse, pulse);
    magnetRing.visible = power.magnet > 0;
    magnetRing.rotation.z += dt * 4;
    shadow.position.x = player.position.x;
    const sh = 1 / (1 + player.position.y * 0.5);
    shadow.scale.set(sh, sh, sh);

    if (boosting && Math.random() < 0.7) {
      burst(player.position.x, 0.9, 0.6, 0xff8c1a, 1, 2);
    }

    // camera field of view grows with speed
    const fovTarget =
      BASE_FOV + ((speed - cfg.start) / (cfg.max - cfg.start)) * 6 + (boosting ? 7 : 0);
    fov += (fovTarget - fov) * Math.min(1, dt * 4);
    camera.fov = fov;
    camera.updateProjectionMatrix();

    // move tiles
    tiles.forEach((t) => {
      t.position.z += move;
      if (t.position.z > TILE_LEN * 1.5) t.position.z -= TILE_COUNT * TILE_LEN;
    });

    // spawn rows
    distSinceSpawn += move;
    if (distSinceSpawn >= nextGap) {
      distSinceSpawn = 0;
      nextGap = Math.max(16, speed * 0.9) * cfg.gapMul + Math.random() * 8;
      spawnRow(SPAWN_Z);
    }

    // obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.position.z += move;
      const d = o.userData;
      if (d.vx) {
        o.position.x += d.vx * dt;
        if (Math.abs(o.position.x) > 2.6) {
          d.vx = -d.vx;
          o.position.x = Math.sign(o.position.x) * 2.6;
        }
        o.rotation.x -= dt * 6;
      }
      if (o.position.z > 12) {
        scene.remove(o);
        obstacles.splice(i, 1);
        continue;
      }
      if (hits(o)) {
        if (power.boost > 0) {
          smash(o);
          obstacles.splice(i, 1);
          bonusScore += 25;
          beep(240, 0.08, "square", 0.05);
          continue;
        }
        if (invuln > 0) continue;
        if (power.shield > 0) {
          power.shield = 0;
          invuln = 1.2;
          shake = 0.6;
          burst(player.position.x, 1, 0, 0x66ccff, 20, 6);
          smash(o);
          obstacles.splice(i, 1);
          showToast("Shield broken!");
          beep(300, 0.2, "sawtooth", 0.07);
          continue;
        }
        gameOver();
        return;
      }
    }

    // coins
    const pTop = player.position.y + (sliding ? SLIDE_HEIGHT : STAND_HEIGHT);
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.position.z += move;
      c.rotation.y += dt * 5;
      if (c.position.z > 12) {
        scene.remove(c);
        coins.splice(i, 1);
        continue;
      }
      if (power.magnet > 0 && c.position.z < 2) {
        const dx = player.position.x - c.position.x;
        const dy = player.position.y + 1 - c.position.y;
        const dz = -c.position.z;
        if (Math.sqrt(dx * dx + dy * dy + dz * dz) < 9) {
          const f = Math.min(1, dt * 7);
          c.position.x += dx * f;
          c.position.y += dy * f;
          c.position.z += dz * f * 0.5;
        }
      }
      if (
        Math.abs(c.position.x - player.position.x) < 0.75 &&
        Math.abs(c.position.z) < 0.8 &&
        player.position.y < c.position.y + 0.4 &&
        pTop > c.position.y - 0.4
      ) {
        scene.remove(c);
        coins.splice(i, 1);
        coinCount++;
        bonusScore += power.double > 0 ? 20 : 10;
        coinsEl.textContent = coinCount;
        burst(c.position.x, c.position.y, 0, 0xffd54a, 5, 3);
        beep(880, 0.1, "triangle", 0.05);
      }
    }

    // power-up pickups
    for (let i = powerUps.length - 1; i >= 0; i--) {
      const p = powerUps[i];
      p.position.z += move;
      p.rotation.y += dt * 3;
      p.position.y = 1.3 + Math.sin(runClock * 2 + i) * 0.15;
      if (p.position.z > 12) {
        scene.remove(p);
        powerUps.splice(i, 1);
        continue;
      }
      if (
        Math.abs(p.position.x - player.position.x) < 0.9 &&
        Math.abs(p.position.z) < 0.9 &&
        player.position.y < p.position.y + 0.5 &&
        pTop > p.position.y - 0.5
      ) {
        activatePower(p.userData.type);
        scene.remove(p);
        powerUps.splice(i, 1);
      }
    }

    // HUD
    scoreEl.textContent = currentScore();
    updateChips();
    musicUpdate(dt);

    // camera follows the player a little
    camera.position.x += (player.position.x * 0.5 - camera.position.x) * Math.min(1, dt * 5);
    camera.lookAt(player.position.x * 0.3, 1.2, -8);
  }

  function update(dt) {
    if (state === "paused") return;

    shake *= Math.exp(-dt * 6);
    camera.position.y = CAMERA_Y + (Math.random() - 0.5) * shake;
    camera.position.z = CAMERA_Z + (Math.random() - 0.5) * shake * 0.5;
    lerpBiome(dt);

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add("hidden");
    }

    lastMove = 0;
    if (state === "playing") {
      updatePlaying(dt);
    } else {
      runClock += dt * 3;
      player.rotation.y = Math.sin(runClock * 0.5) * 0.4;
      shieldBubble.visible = false;
      magnetRing.visible = false;
    }
    updateParticles(dt, state === "playing" ? lastMove : 0);
  }

  // ---------- Main loop ----------
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  updateMuteButton();
  highlightDifficulty();
  showOverlay("menu");
  requestAnimationFrame(loop);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
