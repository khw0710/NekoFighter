(() => {
  "use strict";

  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const menu = document.querySelector("#menu");
  const menuTitle = document.querySelector("#menu-title");
  const menuCopy = document.querySelector("#menu-copy");
  const startButton = document.querySelector("#start-button");
  const soundButton = document.querySelector("#sound-button");
  const pauseBanner = document.querySelector("#pause-banner");
  const announcer = document.querySelector("#announcer");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const STEP = 1000 / 60;
  const ROUND_SECONDS = 60;
  const ARENA = { left: 72, right: 888, top: 318, bottom: 455 };
  const keys = new Set();
  const pressed = new Set();
  const particles = [];
  const projectiles = [];

  let gameState = "menu";
  let paused = false;
  let lastTime = performance.now();
  let accumulator = 0;
  let roundTime = ROUND_SECONDS;
  let roundIntro = 0;
  let roundEndTimer = 0;
  let hitStop = 0;
  let screenShake = 0;
  let soundEnabled = true;
  let audioContext = null;
  let roundNumber = 1;

  const controls = [
    { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD", attack: "KeyF", special: "KeyG", guard: "KeyH" },
    { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", attack: "KeyJ", special: "KeyK", guard: "KeyL" },
  ];

  const colors = [
    { fur: "#ff8caf", dark: "#8d3156", light: "#ffd7e4", accent: "#ffd166" },
    { fur: "#6ed4ff", dark: "#1d6286", light: "#d8f5ff", accent: "#ffad5a" },
  ];

  const players = [createPlayer(0, "Kowloon Claw", 260, 382, 1), createPlayer(1, "Harbour Paw", 700, 382, -1)];

  function createPlayer(index, name, x, y, facing) {
    return {
      index,
      name,
      x,
      y,
      vx: 0,
      vy: 0,
      facing,
      health: 100,
      energy: 55,
      rounds: 0,
      attackTimer: 0,
      attackHit: false,
      specialCooldown: 0,
      hurtTimer: 0,
      flashTimer: 0,
      guarding: false,
      stepPhase: index * Math.PI,
    };
  }

  function resetPlayer(player, x, facing) {
    player.x = x;
    player.y = 382;
    player.vx = 0;
    player.vy = 0;
    player.facing = facing;
    player.health = 100;
    player.energy = 55;
    player.attackTimer = 0;
    player.attackHit = false;
    player.specialCooldown = 0;
    player.hurtTimer = 0;
    player.flashTimer = 0;
    player.guarding = false;
  }

  function resetMatch() {
    players[0].rounds = 0;
    players[1].rounds = 0;
    roundNumber = 1;
    startRound();
  }

  function startRound() {
    resetPlayer(players[0], 260, 1);
    resetPlayer(players[1], 700, -1);
    particles.length = 0;
    projectiles.length = 0;
    roundTime = ROUND_SECONDS;
    roundIntro = 1500;
    roundEndTimer = 0;
    hitStop = 0;
    gameState = "playing";
    paused = false;
    pauseBanner.hidden = true;
    menu.hidden = true;
    announce(`Round ${roundNumber}`);
  }

  function finishRound(winner) {
    if (gameState !== "playing" || roundEndTimer > 0) return;
    roundEndTimer = 2200;
    if (winner) {
      winner.rounds += 1;
      announce(`${winner.name} wins round ${roundNumber}`);
      sound("win");
    } else {
      announce(`Round ${roundNumber} is a draw`);
    }
  }

  function completeRound() {
    const matchWinner = players.find((player) => player.rounds >= 2);
    if (matchWinner) {
      gameState = "matchOver";
      menuTitle.textContent = `${matchWinner.name} rules the harbour!`;
      menuCopy.textContent = `Final score ${players[0].rounds}–${players[1].rounds}. The fish market will be hearing about this.`;
      startButton.textContent = "Play another match";
      menu.hidden = false;
      announce(`${matchWinner.name} wins the match`);
      return;
    }
    roundNumber += 1;
    startRound();
  }

  function announce(message) {
    announcer.textContent = message;
  }

  function ensureAudio() {
    if (!audioContext) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) audioContext = new AudioCtor();
    }
    if (audioContext?.state === "suspended") audioContext.resume();
  }

  function sound(type) {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioContext) return;

    const now = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const settings = {
      scratch: [170, 95, 0.06, "sawtooth"],
      hit: [120, 55, 0.09, "square"],
      guard: [420, 260, 0.06, "triangle"],
      yarn: [520, 220, 0.16, "sine"],
      win: [280, 620, 0.38, "triangle"],
    }[type] || [200, 100, 0.08, "sine"];

    oscillator.type = settings[3];
    oscillator.frequency.setValueAtTime(settings[0], now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, settings[1]), now + settings[2]);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.13, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + settings[2]);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + settings[2] + 0.02);
  }

  function update(dt) {
    if (gameState !== "playing" || paused) return;

    if (roundIntro > 0) {
      roundIntro -= dt;
      return;
    }

    if (roundEndTimer > 0) {
      roundEndTimer -= dt;
      updateParticles(dt);
      if (roundEndTimer <= 0) completeRound();
      return;
    }

    if (hitStop > 0) {
      hitStop -= dt;
      updateParticles(dt * 0.25);
      return;
    }

    roundTime = Math.max(0, roundTime - dt / 1000);
    if (roundTime <= 0) {
      const difference = players[0].health - players[1].health;
      finishRound(Math.abs(difference) < 0.01 ? null : difference > 0 ? players[0] : players[1]);
      return;
    }

    players.forEach((player, index) => updatePlayer(player, players[1 - index], dt));
    resolvePlayerPush();
    updateProjectiles(dt);
    updateParticles(dt);
    screenShake = Math.max(0, screenShake - dt * 0.025);

    const defeated = players.find((player) => player.health <= 0);
    if (defeated) finishRound(players[1 - defeated.index]);

    pressed.clear();
  }

  function updatePlayer(player, opponent, dt) {
    const control = controls[player.index];
    const delta = dt / 1000;
    player.attackTimer = Math.max(0, player.attackTimer - dt);
    player.specialCooldown = Math.max(0, player.specialCooldown - dt);
    player.hurtTimer = Math.max(0, player.hurtTimer - dt);
    player.flashTimer = Math.max(0, player.flashTimer - dt);
    player.energy = Math.min(100, player.energy + delta * 6);
    player.guarding = keys.has(control.guard) && player.hurtTimer <= 0 && player.attackTimer <= 0;

    if (player.hurtTimer > 0) {
      player.x += player.vx * delta;
      player.y += player.vy * delta;
      player.vx *= Math.pow(0.002, delta);
      player.vy *= Math.pow(0.003, delta);
    } else if (!player.guarding && player.attackTimer <= 0) {
      let moveX = Number(keys.has(control.right)) - Number(keys.has(control.left));
      let moveY = Number(keys.has(control.down)) - Number(keys.has(control.up));
      const magnitude = Math.hypot(moveX, moveY) || 1;
      moveX /= magnitude;
      moveY /= magnitude;
      const moving = Math.abs(moveX) + Math.abs(moveY) > 0;
      player.x += moveX * 205 * delta;
      player.y += moveY * 132 * delta;
      if (moveX !== 0) player.facing = Math.sign(moveX);
      if (moving) player.stepPhase += delta * 13;
    }

    player.x = clamp(player.x, ARENA.left, ARENA.right);
    player.y = clamp(player.y, ARENA.top, ARENA.bottom);

    if (pressed.has(control.attack) && player.attackTimer <= 0 && player.hurtTimer <= 0 && !player.guarding) {
      player.attackTimer = 360;
      player.attackHit = false;
      sound("scratch");
    }

    if (player.attackTimer > 105 && player.attackTimer < 245 && !player.attackHit) {
      const inFront = (opponent.x - player.x) * player.facing > -8;
      const inRange = Math.abs(opponent.x - player.x) < 83 && Math.abs(opponent.y - player.y) < 38;
      if (inFront && inRange) {
        player.attackHit = true;
        dealDamage(opponent, player, 9, 185, 22);
      }
    }

    if (
      pressed.has(control.special) &&
      player.specialCooldown <= 0 &&
      player.energy >= 30 &&
      player.hurtTimer <= 0 &&
      !player.guarding
    ) {
      player.energy -= 30;
      player.specialCooldown = 950;
      player.attackTimer = Math.max(player.attackTimer, 260);
      projectiles.push({
        owner: player.index,
        x: player.x + player.facing * 42,
        y: player.y - 28,
        lane: player.y,
        vx: player.facing * 370,
        life: 1550,
        spin: 0,
      });
      sound("yarn");
    }

    if (Math.abs(opponent.x - player.x) > 12) player.facing = Math.sign(opponent.x - player.x);
  }

  function resolvePlayerPush() {
    const [a, b] = players;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0 && distance < 46) {
      const push = (46 - distance) * 0.5;
      a.x -= (dx / distance) * push;
      a.y -= (dy / distance) * push * 0.45;
      b.x += (dx / distance) * push;
      b.y += (dy / distance) * push * 0.45;
    }
  }

  function dealDamage(target, source, amount, knockbackX, knockbackY) {
    const guarded = target.guarding && (source.x - target.x) * target.facing > -12;
    const actualDamage = guarded ? amount * 0.25 : amount;
    target.health = Math.max(0, target.health - actualDamage);
    target.flashTimer = 120;
    target.hurtTimer = guarded ? 80 : 220;
    target.vx = source.facing * knockbackX * (guarded ? 0.2 : 1);
    const laneDirection = Math.sign(target.y - source.y);
    target.vy = laneDirection * knockbackY * (guarded ? 0.15 : 1);
    hitStop = guarded ? 35 : 70;
    screenShake = guarded ? 3 : 8;
    burst(target.x, target.y - 38, guarded ? "#9cecff" : "#fff0a8", guarded ? 5 : 12);
    sound(guarded ? "guard" : "hit");
  }

  function updateProjectiles(dt) {
    for (let index = projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = projectiles[index];
      projectile.x += projectile.vx * (dt / 1000);
      projectile.life -= dt;
      projectile.spin += dt * 0.016;
      const target = players[1 - projectile.owner];

      if (Math.abs(target.x - projectile.x) < 34 && Math.abs(target.y - projectile.lane) < 34) {
        dealDamage(target, players[projectile.owner], 14, 245, 38);
        burst(projectile.x, projectile.y, colors[projectile.owner].accent, 15);
        projectiles.splice(index, 1);
      } else if (projectile.life <= 0 || projectile.x < 20 || projectile.x > WIDTH - 20) {
        projectiles.splice(index, 1);
      }
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 45 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 220 + Math.random() * 280,
        maxLife: 500,
        color,
        size: 2 + Math.random() * 4,
      });
    }
  }

  function updateParticles(dt) {
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.x += particle.vx * (dt / 1000);
      particle.y += particle.vy * (dt / 1000);
      particle.vy += 180 * (dt / 1000);
      particle.life -= dt;
      if (particle.life <= 0) particles.splice(index, 1);
    }
  }

  function render() {
    const shakeX = screenShake ? (Math.random() - 0.5) * screenShake : 0;
    const shakeY = screenShake ? (Math.random() - 0.5) * screenShake * 0.55 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawHongKong();
    drawArena();

    const drawables = [
      ...players.map((player) => ({ type: "player", y: player.y, value: player })),
      ...projectiles.map((projectile) => ({ type: "projectile", y: projectile.lane, value: projectile })),
    ].sort((a, b) => a.y - b.y);

    drawables.forEach((item) => {
      if (item.type === "player") drawCat(item.value);
      else drawProjectile(item.value);
    });

    drawParticles();
    ctx.restore();
    drawHud();
    drawAnnouncement();
  }

  function drawHongKong() {
    const sky = ctx.createLinearGradient(0, 0, 0, 350);
    sky.addColorStop(0, "#070b24");
    sky.addColorStop(0.55, "#19295b");
    sky.addColorStop(1, "#e56c80");
    ctx.fillStyle = sky;
    ctx.fillRect(-16, -16, WIDTH + 32, 390);

    ctx.fillStyle = "rgba(248, 238, 190, 0.92)";
    ctx.beginPath();
    ctx.arc(790, 90, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(7, 11, 36, 0.35)";
    ctx.beginPath();
    ctx.arc(776, 78, 34, 0, Math.PI * 2);
    ctx.fill();

    drawBuilding(18, 170, 84, 170, "#121a3d", 7, 8);
    drawBuilding(98, 208, 70, 132, "#17214a", 6, 6);
    drawBuilding(160, 140, 90, 200, "#111a40", 8, 10);
    drawBuilding(244, 225, 58, 115, "#18224a", 5, 5);
    drawBuilding(300, 175, 85, 165, "#101839", 7, 8);
    drawBuilding(378, 215, 62, 125, "#18234b", 5, 6);
    drawBuilding(438, 128, 80, 212, "#101638", 6, 11);
    drawBuilding(512, 198, 86, 142, "#172149", 7, 7);
    drawBuilding(592, 154, 68, 186, "#11183a", 5, 9);
    drawBuilding(654, 212, 58, 128, "#18234b", 5, 6);
    drawBuilding(708, 162, 94, 178, "#10183b", 8, 8);
    drawBuilding(796, 204, 66, 136, "#162149", 5, 6);
    drawBuilding(858, 148, 88, 192, "#11183a", 7, 9);

    ctx.strokeStyle = "rgba(114, 219, 255, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(478, 128);
    ctx.lineTo(478, 79);
    ctx.moveTo(450, 228);
    ctx.lineTo(506, 150);
    ctx.moveTo(450, 150);
    ctx.lineTo(506, 228);
    ctx.stroke();

    const water = ctx.createLinearGradient(0, 330, 0, 460);
    water.addColorStop(0, "#102c59");
    water.addColorStop(1, "#07152f");
    ctx.fillStyle = water;
    ctx.fillRect(-16, 330, WIDTH + 32, 150);
    for (let y = 340; y < 462; y += 12) {
      ctx.strokeStyle = `rgba(${90 + (y % 40)}, 180, 220, ${0.08 + (y % 3) * 0.03})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = -20; x <= WIDTH + 20; x += 34) {
        ctx.lineTo(x, y + Math.sin(x * 0.035 + y) * 3);
      }
      ctx.stroke();
    }

    drawJunkBoat(750, 308);

    ctx.fillStyle = "rgba(255, 60, 112, 0.95)";
    ctx.shadowColor = "#ff376c";
    ctx.shadowBlur = 12;
    roundedRect(52, 238, 54, 80, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff2cf";
    ctx.font = "700 24px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("香", 79, 268);
    ctx.fillText("港", 79, 298);
  }

  function drawBuilding(x, y, width, height, color, columns, rows) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    const gapX = width / (columns + 1);
    const gapY = height / (rows + 1);
    for (let row = 1; row <= rows; row += 1) {
      for (let column = 1; column <= columns; column += 1) {
        const lit = ((row * 7 + column * 11 + Math.round(x)) % 5) < 2;
        ctx.fillStyle = lit ? "rgba(255, 220, 126, 0.72)" : "rgba(68, 106, 160, 0.22)";
        ctx.fillRect(x + gapX * column - 2, y + gapY * row - 2, 4, 4);
      }
    }
  }

  function drawJunkBoat(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#2a1632";
    ctx.beginPath();
    ctx.moveTo(-50, 20);
    ctx.lineTo(55, 20);
    ctx.lineTo(35, 34);
    ctx.lineTo(-35, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#3a203c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(2, 20);
    ctx.lineTo(2, -68);
    ctx.stroke();
    ctx.fillStyle = "rgba(219, 49, 72, 0.88)";
    ctx.beginPath();
    ctx.moveTo(-2, -64);
    ctx.quadraticCurveTo(-58, -32, -6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7, -60);
    ctx.quadraticCurveTo(53, -28, 9, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawArena() {
    const floor = ctx.createLinearGradient(0, 390, 0, HEIGHT);
    floor.addColorStop(0, "#202438");
    floor.addColorStop(1, "#0b0e19");
    ctx.fillStyle = floor;
    ctx.beginPath();
    ctx.moveTo(-20, 420);
    ctx.lineTo(WIDTH + 20, 420);
    ctx.lineTo(WIDTH + 20, HEIGHT + 20);
    ctx.lineTo(-20, HEIGHT + 20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(0, 421, WIDTH, 4);
    for (let x = 0; x < WIDTH; x += 96) {
      ctx.fillStyle = x % 192 === 0 ? "rgba(255,255,255,0.025)" : "rgba(255,255,255,0.012)";
      ctx.fillRect(x, 425, 48, HEIGHT - 425);
    }
  }

  function drawCat(player) {
    const color = colors[player.index];
    const bob = player.attackTimer > 0 ? -2 : Math.sin(player.stepPhase) * 2;
    const scale = 0.9 + ((player.y - ARENA.top) / (ARENA.bottom - ARENA.top)) * 0.13;
    const attacking = player.attackTimer > 105 && player.attackTimer < 275;
    const attackReach = attacking ? 24 + Math.sin(((player.attackTimer - 105) / 170) * Math.PI) * 26 : 0;

    ctx.save();
    ctx.translate(player.x, player.y + bob);
    ctx.scale(player.facing * scale, scale);

    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 5, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = player.hurtTimer > 0 ? 0.84 : 1;
    ctx.strokeStyle = color.dark;
    ctx.lineCap = "round";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-18, -36);
    ctx.quadraticCurveTo(-53, -55, -47, -21);
    ctx.stroke();

    ctx.fillStyle = player.flashTimer > 0 ? "#ffffff" : color.fur;
    ctx.strokeStyle = color.dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-2, -39, 30, 35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color.dark;
    roundedRect(-26, -18, 18, 13, 7);
    ctx.fill();
    roundedRect(7, -18, 18, 13, 7);
    ctx.fill();

    ctx.fillStyle = player.flashTimer > 0 ? "#ffffff" : color.fur;
    ctx.beginPath();
    ctx.arc(6, -76, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-18, -94);
    ctx.lineTo(-10, -116);
    ctx.lineTo(1, -98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, -99);
    ctx.lineTo(31, -114);
    ctx.lineTo(33, -89);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color.light;
    ctx.beginPath();
    ctx.ellipse(12, -67, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0b1020";
    ctx.beginPath();
    ctx.ellipse(-2, -81, 3, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(17, -81, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color.accent;
    ctx.beginPath();
    ctx.moveTo(8, -72);
    ctx.lineTo(14, -69);
    ctx.lineTo(9, -65);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.74)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, -67);
    ctx.lineTo(37, -71);
    ctx.moveTo(12, -63);
    ctx.lineTo(38, -58);
    ctx.stroke();

    ctx.fillStyle = player.flashTimer > 0 ? "#ffffff" : color.fur;
    ctx.strokeStyle = color.dark;
    ctx.lineWidth = 3;
    roundedRect(18 + attackReach, -61, 27, 17, 8);
    ctx.fill();
    ctx.stroke();

    if (attacking) {
      ctx.strokeStyle = color.accent;
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(48 + attackReach, -63 + i * 7);
        ctx.lineTo(62 + attackReach, -71 + i * 7);
        ctx.stroke();
      }
    }

    if (player.guarding) {
      ctx.strokeStyle = "rgba(134, 229, 255, 0.9)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(22, -57, 52, -1.1, 1.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectile(projectile) {
    const color = colors[projectile.owner];
    ctx.save();
    ctx.translate(projectile.x, projectile.y);
    ctx.rotate(projectile.spin);
    ctx.shadowColor = color.accent;
    ctx.shadowBlur = 16;
    ctx.fillStyle = color.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 1.4);
    ctx.arc(3, -2, 5, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach((particle) => {
      ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    });
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    ctx.save();
    ctx.fillStyle = "rgba(4, 7, 20, 0.72)";
    roundedRect(26, 22, 360, 76, 12);
    ctx.fill();
    roundedRect(574, 22, 360, 76, 12);
    ctx.fill();

    drawPlayerHud(players[0], 44, false);
    drawPlayerHud(players[1], 916, true);

    ctx.fillStyle = "rgba(5, 8, 22, 0.9)";
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 52, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.stroke();
    ctx.fillStyle = "#f7f3e9";
    ctx.font = "900 24px system-ui";
    ctx.textAlign = "center";
    ctx.fillText(Math.ceil(roundTime).toString(), WIDTH / 2, 60);
    ctx.font = "700 10px system-ui";
    ctx.fillStyle = "#aeb6c7";
    ctx.fillText(`ROUND ${roundNumber}`, WIDTH / 2, 92);
    ctx.restore();
  }

  function drawPlayerHud(player, x, rightAligned) {
    const color = colors[player.index];
    const width = 320;
    const left = rightAligned ? x - width : x;
    ctx.textAlign = rightAligned ? "right" : "left";
    ctx.fillStyle = "#f7f3e9";
    ctx.font = "800 15px system-ui";
    ctx.fillText(player.name, x, 45);
    ctx.fillStyle = "#0d1329";
    roundedRect(left, 55, width, 15, 7);
    ctx.fill();
    const healthWidth = width * (player.health / 100);
    ctx.fillStyle = color.fur;
    roundedRect(rightAligned ? left + width - healthWidth : left, 55, healthWidth, 15, 7);
    ctx.fill();
    ctx.fillStyle = "#0d1329";
    roundedRect(left, 76, width, 7, 4);
    ctx.fill();
    const energyWidth = width * (player.energy / 100);
    ctx.fillStyle = color.accent;
    roundedRect(rightAligned ? left + width - energyWidth : left, 76, energyWidth, 7, 4);
    ctx.fill();

    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < player.rounds ? color.accent : "rgba(255,255,255,0.15)";
      ctx.beginPath();
      ctx.arc(rightAligned ? x - i * 16 : x + i * 16, 92, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAnnouncement() {
    let line = "";
    let subline = "";
    if (roundIntro > 500) {
      line = `ROUND ${roundNumber}`;
      subline = "READY";
    } else if (roundIntro > 0) {
      line = "FIGHT!";
    } else if (roundEndTimer > 0) {
      const alive = players.filter((player) => player.health > 0);
      const winner = alive.length === 1 ? alive[0] : players[0].health === players[1].health ? null : players[0].health > players[1].health ? players[0] : players[1];
      line = winner ? `${winner.name} WINS` : "DRAW";
      subline = `${players[0].rounds} — ${players[1].rounds}`;
    }
    if (!line) return;

    ctx.save();
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.65)";
    ctx.shadowBlur = 16;
    ctx.fillStyle = "#fff8e8";
    ctx.font = "900 52px system-ui";
    ctx.fillText(line, WIDTH / 2, 224);
    if (subline) {
      ctx.fillStyle = "#ffd166";
      ctx.font = "800 16px system-ui";
      ctx.fillText(subline, WIDTH / 2, 255);
    }
    ctx.restore();
  }

  function roundedRect(x, y, width, height, radius) {
    const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function loop(now) {
    const frameTime = Math.min(100, now - lastTime);
    lastTime = now;
    accumulator += frameTime;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    render();
    requestAnimationFrame(loop);
  }

  function togglePause() {
    if (gameState !== "playing" || roundEndTimer > 0) return;
    paused = !paused;
    pauseBanner.hidden = !paused;
    announce(paused ? "Game paused" : "Game resumed");
  }

  window.addEventListener("keydown", (event) => {
    const gameKeys = [...Object.values(controls[0]), ...Object.values(controls[1]), "Escape", "KeyR"];
    if (gameKeys.includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) pressed.add(event.code);
    keys.add(event.code);
    if (event.code === "Escape") togglePause();
    if (event.code === "KeyR" && !event.repeat) resetMatch();
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
    pressed.clear();
    if (gameState === "playing" && !paused) togglePause();
  });

  startButton.addEventListener("click", () => {
    ensureAudio();
    resetMatch();
  });

  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundButton.textContent = `Sound: ${soundEnabled ? "on" : "off"}`;
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    if (soundEnabled) sound("guard");
  });

  // A read-only diagnostic surface for smoke tests and future replay/desync tooling.
  window.NekoFighter = Object.freeze({
    getState() {
      return {
        gameState,
        paused,
        roundNumber,
        roundTime,
        roundIntro,
        roundEndTimer,
        projectileCount: projectiles.length,
        players: players.map((player) => ({
          name: player.name,
          x: player.x,
          y: player.y,
          health: player.health,
          energy: player.energy,
          rounds: player.rounds,
          guarding: player.guarding,
        })),
      };
    },
  });

  render();
  requestAnimationFrame(loop);
})();
