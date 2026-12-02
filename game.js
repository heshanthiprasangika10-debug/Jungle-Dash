/* =========================================================
   Jungle Dash - a 3D endless runner built with Three.js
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
  const START_SPEED = 18;
  const MAX_SPEED = 42;
  const ACCELERATION = 0.35;
  const SPAWN_Z = -130;
  const PLAYER_HALF_WIDTH = 0.4;
  const PLAYER_HALF_DEPTH = 0.4;
  const STAND_HEIGHT = 1.8;
  const SLIDE_HEIGHT = 0.9;

  // ---------- DOM ----------
  const container = document.getElementById("game");
  const hud = document.getElementById("hud");
  const overlay = document.getElementById("overlay");
  const titleEl = document.getElementById("title");
  const subtitleEl = document.getElementById("subtitle");
  const resultEl = document.getElementById("result");
  const playBtn = document.getElementById("playBtn");
  const scoreEl = document.getElementById("score");
  const coinsEl = document.getElementById("coins");
  const bestEl = document.getElementById("best");

  // ---------- Game state ----------
  let state = "menu"; // menu | playing | over
  let speed = START_SPEED;
  let distance = 0;
  let coinCount = 0;
  let best = 0;
  try {
    best = parseInt(localStorage.getItem("jungleDashBest") || "0", 10) || 0;
  } catch (e) {
    best = 0;
  }
  bestEl.textContent = best;

  let laneIndex = 1;
  let velocityY = 0;
  let onGround = true;
  let sliding = false;
  let slideTimer = 0;
  let runClock = 0;
  let distSinceSpawn = 0;
  let nextGap = 30;

  const obstacles = [];
  const coins = [];

  // ---------- Three.js setup ----------
  const scene = new THREE.Scene();
  const skyColor = 0x8fd3c4;
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, 40, 125);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(0, 4.2, 7.5);
  camera.lookAt(0, 1.2, -8);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xfff3d6, 0.8);
  sun.position.set(6, 14, 8);
  scene.add(sun);

  // ---------- Shared materials and geometries ----------
  const mats = {
    groundA: new THREE.MeshLambertMaterial({ color: 0x8d7b5a }),
    groundB: new THREE.MeshLambertMaterial({ color: 0x9a8864 }),
    line: new THREE.MeshLambertMaterial({ color: 0x6d5d42 }),
    wall: new THREE.MeshLambertMaterial({ color: 0x6f7f6a }),
    pillar: new THREE.MeshLambertMaterial({ color: 0xa9a28c }),
    trunk: new THREE.MeshLambertMaterial({ color: 0x5b3b22 }),
    leaf: new THREE.MeshLambertMaterial({ color: 0x2e7d32 }),
    leaf2: new THREE.MeshLambertMaterial({ color: 0x43a047 }),
    stone: new THREE.MeshLambertMaterial({ color: 0x7b7b80 }),
    wood: new THREE.MeshLambertMaterial({ color: 0x8b4a2b }),
    beam: new THREE.MeshLambertMaterial({ color: 0xb5523b }),
    coin: new THREE.MeshLambertMaterial({ color: 0xffc928, emissive: 0x6b4a00 }),
    body: new THREE.MeshLambertMaterial({ color: 0xe8702a }),
    skin: new THREE.MeshLambertMaterial({ color: 0xf0c39a }),
    pants: new THREE.MeshLambertMaterial({ color: 0x2b4a7a }),
    hat: new THREE.MeshLambertMaterial({ color: 0x5b3b22 }),
  };

  const geo = {
    block: new THREE.BoxGeometry(1.9, 1.7, 1.3),
    low: new THREE.BoxGeometry(7, 0.8, 0.7),
    beam: new THREE.BoxGeometry(7, 0.6, 0.7),
    post: new THREE.BoxGeometry(0.6, 3, 0.7),
    coin: new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20),
  };
  geo.coin.rotateX(Math.PI / 2);

  // ---------- Player ----------
  const player = new THREE.Group();
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.5), mats.body);
  bodyMesh.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), mats.skin);
  head.position.y = 1.85;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 16), mats.hat);
  hat.position.y = 2.05;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), mats.pants);
  const legR = legL.clone();
  legL.position.set(-0.2, 0.35, 0);
  legR.position.set(0.2, 0.35, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.22), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.52, 1.2, 0);
  armR.position.set(0.52, 1.2, 0);
  player.add(bodyMesh, head, hat, legL, legR, armL, armR);
  scene.add(player);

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

    // lane dividers
    [-1.1, 1.1].forEach((x) => {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, TILE_LEN), mats.line);
      line.position.set(x, 0.01, 0);
      tile.add(line);
    });

    // side walls and pillars
    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.1, TILE_LEN), mats.wall);
      wall.position.set(side * 4.7, 0.55, 0);
      tile.add(wall);

      for (let i = 0; i < 2; i++) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 1), mats.pillar);
        pillar.position.set(side * 4.7, 1.3, -TILE_LEN / 2 + 5 + i * 10);
        tile.add(pillar);
      }

      // trees
      for (let i = 0; i < 2; i++) {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 3, 8), mats.trunk);
        trunk.position.y = 1.5;
        const top1 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 8), mats.leaf);
        top1.position.y = 4;
        const top2 = new THREE.Mesh(new THREE.ConeGeometry(1.2, 2.4, 8), mats.leaf2);
        top2.position.y = 5.4;
        tree.add(trunk, top1, top2);
        tree.position.set(
          side * (7 + Math.random() * 4),
          0,
          -TILE_LEN / 2 + Math.random() * TILE_LEN
        );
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

  // ---------- Obstacles and coins ----------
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
    } else {
      // high beam: slide under it
      mesh = new THREE.Group();
      const bar = new THREE.Mesh(geo.beam, mats.beam);
      bar.position.y = 1.8;
      const p1 = new THREE.Mesh(geo.post, mats.stone);
      p1.position.set(-3.6, 1.5, 0);
      const p2 = p1.clone();
      p2.position.x = 3.6;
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

  function randInt(n) {
    return Math.floor(Math.random() * n);
  }

  function spawnRow(z) {
    const r = Math.random();

    if (r < 0.35) {
      // stone blocks, at least one lane is always free
      const free = randInt(3);
      const extraFree = Math.random() < 0.4 ? randInt(3) : -1;
      for (let i = 0; i < 3; i++) {
        if (i !== free && i !== extraFree) addObstacle("block", LANES[i], z);
      }
      for (let k = -2; k <= 2; k++) addCoin(LANES[free], 1, z + k * 1.6);
    } else if (r < 0.55) {
      // low barrier: jump over it
      addObstacle("low", 0, z);
      for (let k = -1; k <= 1; k++) addCoin(LANES[1], 2.3, z + k * 1.4);
    } else if (r < 0.75) {
      // high beam: slide under it
      addObstacle("high", 0, z);
      const lane = randInt(3);
      for (let k = -1; k <= 1; k++) addCoin(LANES[lane], 0.8, z + k * 1.4);
    } else {
      // just coins
      const lane = randInt(3);
      for (let k = 0; k < 6; k++) addCoin(LANES[lane], 1, z + k * 1.6);
    }
  }

  function clearWorld() {
    obstacles.forEach((o) => scene.remove(o));
    coins.forEach((c) => scene.remove(c));
    obstacles.length = 0;
    coins.length = 0;
  }

  // ---------- Sound (simple Web Audio beeps) ----------
  let audioCtx = null;

  function beep(freq, dur, type, vol) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "square";
    osc.frequency.value = freq;
    gain.gain.value = vol || 0.05;
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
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
      velocityY = Math.min(velocityY, -22); // fast fall
      return;
    }
    sliding = true;
    slideTimer = SLIDE_TIME;
    beep(200, 0.15, "sawtooth", 0.04);
  }

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();

    if (state !== "playing") {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if (k === "arrowleft" || k === "a") moveLane(-1);
    else if (k === "arrowright" || k === "d") moveLane(1);
    else if (k === "arrowup" || k === "w" || k === " ") {
      e.preventDefault();
      jump();
    } else if (k === "arrowdown" || k === "s") {
      e.preventDefault();
      slide();
    }
  });

  let touchStart = null;
  window.addEventListener(
    "touchstart",
    (e) => {
      const t = e.changedTouches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    },
    { passive: true }
  );
  window.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart || state !== "playing") return;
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

  playBtn.addEventListener("click", startGame);

  // ---------- Game flow ----------
  function startGame() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        audioCtx = null;
      }
    }
    clearWorld();
    state = "playing";
    speed = START_SPEED;
    distance = 0;
    coinCount = 0;
    laneIndex = 1;
    velocityY = 0;
    onGround = true;
    sliding = false;
    slideTimer = 0;
    distSinceSpawn = 0;
    nextGap = 30;
    player.position.set(0, 0, 0);
    player.scale.y = 1;
    player.rotation.set(0, 0, 0);
    scoreEl.textContent = "0";
    coinsEl.textContent = "0";
    bestEl.textContent = best;
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
  }

  function gameOver() {
    state = "over";
    beep(120, 0.5, "sawtooth", 0.08);
    const score = Math.floor(distance) + coinCount * 10;
    const isNewBest = score > best;
    if (isNewBest) {
      best = score;
      try {
        localStorage.setItem("jungleDashBest", String(best));
      } catch (e) {
        /* ignore */
      }
    }
    bestEl.textContent = best;
    titleEl.textContent = "Game Over";
    subtitleEl.textContent = isNewBest ? "New high score!" : "Try again and beat your best.";
    resultEl.classList.remove("hidden");
    resultEl.innerHTML =
      "Score: <b>" + score + "</b><br>Coins: <b>" + coinCount + "</b><br>Best: <b>" + best + "</b>";
    playBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
    hud.classList.add("hidden");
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

  function update(dt) {
    if (state === "playing") {
      speed = Math.min(MAX_SPEED, speed + ACCELERATION * dt);
      const move = speed * dt;
      distance += move * 0.5;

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
        }
      }

      // slide timer
      if (sliding) {
        slideTimer -= dt;
        if (slideTimer <= 0) sliding = false;
      }
      player.scale.y += ((sliding ? 0.5 : 1) - player.scale.y) * Math.min(1, dt * 20);

      // running animation
      runClock += dt * speed * 0.5;
      const swing = onGround && !sliding ? Math.sin(runClock) * 0.7 : 0.2;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing;
      armR.rotation.x = swing;

      // move tiles
      tiles.forEach((t) => {
        t.position.z += move;
        if (t.position.z > TILE_LEN * 1.5) t.position.z -= TILE_COUNT * TILE_LEN;
      });

      // spawn rows
      distSinceSpawn += move;
      if (distSinceSpawn >= nextGap) {
        distSinceSpawn = 0;
        nextGap = Math.max(16, speed * 0.9) + Math.random() * 8;
        spawnRow(SPAWN_Z);
      }

      // obstacles
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.position.z += move;
        if (o.position.z > 12) {
          scene.remove(o);
          obstacles.splice(i, 1);
          continue;
        }
        if (hits(o)) {
          gameOver();
          return;
        }
      }

      // coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.position.z += move;
        c.rotation.y += dt * 5;
        if (c.position.z > 12) {
          scene.remove(c);
          coins.splice(i, 1);
          continue;
        }
        const pTop = player.position.y + (sliding ? SLIDE_HEIGHT : STAND_HEIGHT);
        if (
          Math.abs(c.position.x - player.position.x) < 0.75 &&
          Math.abs(c.position.z) < 0.8 &&
          player.position.y < c.position.y + 0.4 &&
          pTop > c.position.y - 0.4
        ) {
          scene.remove(c);
          coins.splice(i, 1);
          coinCount++;
          coinsEl.textContent = coinCount;
          beep(880, 0.1, "triangle", 0.05);
        }
      }

      scoreEl.textContent = Math.floor(distance) + coinCount * 10;

      // camera follows player a little
      camera.position.x += (player.position.x * 0.5 - camera.position.x) * Math.min(1, dt * 5);
      camera.lookAt(player.position.x * 0.3, 1.2, -8);
    } else {
      // menu / game over: idle animation
      runClock += dt * 3;
      player.rotation.y = Math.sin(runClock * 0.5) * 0.4;
      coins.forEach((c) => (c.rotation.y += dt * 3));
    }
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
  requestAnimationFrame(loop);

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
})();
