const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const playerScoreEl = document.getElementById("playerScore");
const cpuScoreEl = document.getElementById("cpuScore");
const powerPercentEl = document.getElementById("powerPercent");
const powerMeterFillEl = document.getElementById("powerMeterFill");
const statusTextEl = document.getElementById("statusText");
const restartButton = document.getElementById("restartButton");

const game = {
  width: canvas.width,
  height: canvas.height,
  goalHeight: 190,
  winningScore: 7,
  isGameOver: false,
  playerScore: 0,
  cpuScore: 0,
};

const player = {
  x: 74,
  y: game.height / 2 - 56,
  width: 16,
  height: 104,
  speed: 6.5,
};

const cpu = {
  x: game.width - 90,
  y: game.height / 2 - 56,
  width: 16,
  height: 112,
  speed: 5.8,
};

const ball = {
  x: game.width / 2,
  y: game.height / 2,
  radius: 11,
  vx: 0,
  vy: 0,
  speed: 6.8,
};

const keys = {
  ArrowUp: false,
  ArrowDown: false,
  w: false,
  s: false,
  W: false,
  S: false,
};

const powerShot = {
  charging: false,
  charge: 0,
  maxCharge: 1,
  chargeRate: 0.015,
  primed: false,
  primedFrames: 0,
  primedMaxFrames: 360,
  cooldown: 0,
  cooldownMax: 120,
};

let spaceDown = false;

function randomDirection() {
  return Math.random() < 0.5 ? -1 : 1;
}

function resetBall(scoredOnLeft) {
  ball.x = game.width / 2;
  ball.y = game.height / 2;
  const angle = (Math.random() * 0.9 - 0.45);
  const dir = scoredOnLeft ? -1 : 1;
  ball.vx = dir * ball.speed;
  ball.vy = ball.speed * angle;
}

function fullReset() {
  game.playerScore = 0;
  game.cpuScore = 0;
  game.isGameOver = false;
  player.y = game.height / 2 - player.height / 2;
  cpu.y = game.height / 2 - cpu.height / 2;
  playerScoreEl.textContent = "0";
  cpuScoreEl.textContent = "0";
  statusTextEl.textContent = "Faceoff in progress...";
  ball.speed = 6.8;
  powerShot.charging = false;
  powerShot.charge = 0;
  powerShot.primed = false;
  powerShot.primedFrames = 0;
  powerShot.cooldown = 0;
  updatePowerUI();
  resetBall(Math.random() < 0.5);
}

function clampPaddles() {
  player.y = Math.max(0, Math.min(game.height - player.height, player.y));
  cpu.y = Math.max(0, Math.min(game.height - cpu.height, cpu.y));
}

function updatePlayer() {
  if (keys.ArrowUp || keys.w || keys.W) {
    player.y -= player.speed;
  }
  if (keys.ArrowDown || keys.s || keys.S) {
    player.y += player.speed;
  }
}

function updateCpu() {
  const cpuCenter = cpu.y + cpu.height / 2;
  const followOffset = 7;

  if (cpuCenter < ball.y - followOffset) {
    cpu.y += cpu.speed;
  } else if (cpuCenter > ball.y + followOffset) {
    cpu.y -= cpu.speed;
  }
}

function paddleBounce(paddle, isPlayer) {
  const relativeIntersect = (ball.y - (paddle.y + paddle.height / 2)) / (paddle.height / 2);
  const capped = Math.max(-1, Math.min(1, relativeIntersect));
  const maxDeflect = 0.9;
  const deflect = capped * maxDeflect;
  const xDir = isPlayer ? 1 : -1;

  ball.vx = xDir * ball.speed * (1 - Math.abs(deflect) * 0.2);
  ball.vy = ball.speed * deflect;
  ball.speed = Math.min(11.5, ball.speed + 0.22);

  if (isPlayer) {
    const chargedLiveHit = spaceDown && powerShot.charge > 0.12 && powerShot.cooldown <= 0;
    const usePowerShot = powerShot.primed || chargedLiveHit;

    if (usePowerShot) {
      const effectiveCharge = Math.max(powerShot.charge, chargedLiveHit ? 0.2 : 0);
      const boostScale = 1 + 3.2 * effectiveCharge;
      ball.vx *= boostScale;
      ball.vy *= 1 + 1.35 * effectiveCharge;
      ball.speed = Math.min(36.0, ball.speed + 14.0 * effectiveCharge);

      powerShot.primed = false;
      powerShot.primedFrames = 0;
      powerShot.charging = false;
      powerShot.charge = 0;
      powerShot.cooldown = powerShot.cooldownMax;
      statusTextEl.textContent = "POWER SHOT!";
      updatePowerUI();
    }
  }
}

function updatePowerUI() {
  const percent = Math.round(powerShot.charge * 100);
  powerMeterFillEl.style.width = `${percent}%`;
  powerPercentEl.textContent = `${percent}%`;
}

function updatePowerShot() {
  if (powerShot.cooldown > 0) {
    powerShot.cooldown -= 1;
  }

  if (powerShot.primed) {
    powerShot.primedFrames += 1;
    if (powerShot.primedFrames > powerShot.primedMaxFrames) {
      powerShot.primed = false;
      powerShot.primedFrames = 0;
      powerShot.charge = 0;
      updatePowerUI();
      statusTextEl.textContent = "Power shot expired.";
      return;
    }
    powerMeterFillEl.style.width = "100%";
    powerPercentEl.textContent = "100%";
    return;
  }

  if (spaceDown && powerShot.cooldown <= 0) {
    powerShot.charging = true;
    powerShot.charge = Math.min(powerShot.maxCharge, powerShot.charge + powerShot.chargeRate);
    updatePowerUI();
  } else if (powerShot.charging) {
    powerShot.charging = false;
    if (powerShot.charge > 0.08) {
      powerShot.primed = true;
      powerShot.primedFrames = 0;
      statusTextEl.textContent = "Power shot primed!";
      updatePowerUI();
    } else {
      powerShot.charge = 0;
      updatePowerUI();
    }
  }
}

function checkCollisions() {
  if (ball.y - ball.radius <= 0 || ball.y + ball.radius >= game.height) {
    ball.vy *= -1;
  }

  const hitPlayer =
    ball.x - ball.radius <= player.x + player.width &&
    ball.x + ball.radius >= player.x &&
    ball.y >= player.y &&
    ball.y <= player.y + player.height &&
    ball.vx < 0;

  if (hitPlayer) {
    ball.x = player.x + player.width + ball.radius;
    paddleBounce(player, true);
  }

  const hitCpu =
    ball.x + ball.radius >= cpu.x &&
    ball.x - ball.radius <= cpu.x + cpu.width &&
    ball.y >= cpu.y &&
    ball.y <= cpu.y + cpu.height &&
    ball.vx > 0;

  if (hitCpu) {
    ball.x = cpu.x - ball.radius;
    paddleBounce(cpu, false);
  }
}

function checkGoal() {
  const goalTop = (game.height - game.goalHeight) / 2;
  const goalBottom = goalTop + game.goalHeight;
  const inGoalMouth = ball.y >= goalTop && ball.y <= goalBottom;

  // Left end line: score only if the ball crosses through the goal opening.
  if (ball.x - ball.radius <= 0) {
    if (inGoalMouth) {
      game.cpuScore += 1;
      cpuScoreEl.textContent = String(game.cpuScore);
      statusTextEl.textContent = "CPU scored. Resetting...";
      if (game.cpuScore >= game.winningScore) {
        endGame(false);
        return;
      }
      ball.speed = Math.max(6.8, ball.speed - 0.4);
      resetBall(true);
    } else {
      ball.x = ball.radius;
      ball.vx *= -1;
      statusTextEl.textContent = "End line save!";
    }
  }

  // Right end line: score only if the ball crosses through the goal opening.
  if (ball.x + ball.radius >= game.width) {
    if (inGoalMouth) {
      game.playerScore += 1;
      playerScoreEl.textContent = String(game.playerScore);
      statusTextEl.textContent = "You scored. Nice shot!";
      if (game.playerScore >= game.winningScore) {
        endGame(true);
        return;
      }
      ball.speed = Math.max(6.8, ball.speed - 0.4);
      resetBall(false);
    } else {
      ball.x = game.width - ball.radius;
      ball.vx *= -1;
      statusTextEl.textContent = "End line save!";
    }
  }
}

function endGame(playerWon) {
  game.isGameOver = true;
  ball.vx = 0;
  ball.vy = 0;
  statusTextEl.textContent = playerWon ? "You win the arcade showdown!" : "CPU wins this one. Run it back!";
}

function drawField() {
  ctx.fillStyle = "#0b2a1f";
  ctx.fillRect(0, 0, game.width, game.height);

  ctx.strokeStyle = "#b1ffd8";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(game.width / 2, 0);
  ctx.lineTo(game.width / 2, game.height);
  ctx.stroke();
  ctx.setLineDash([]);

  const goalY = (game.height - game.goalHeight) / 2;
  ctx.strokeStyle = "#f8a5ff";
  ctx.lineWidth = 4;
  ctx.strokeRect(8, goalY, 28, game.goalHeight);
  ctx.strokeRect(game.width - 36, goalY, 28, game.goalHeight);
}

function drawObjects() {
  ctx.fillStyle = "#69ffd0";
  ctx.fillRect(player.x, player.y, player.width, player.height);
  ctx.fillRect(cpu.x, cpu.y, cpu.width, cpu.height);

  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = "#fff8a8";
  ctx.fill();
  ctx.closePath();
}

function update() {
  if (!game.isGameOver) {
    updatePlayer();
    updateCpu();
    clampPaddles();
    updatePowerShot();

    ball.x += ball.vx;
    ball.y += ball.vy;

    checkCollisions();
    checkGoal();
  }
}

function render() {
  drawField();
  drawObjects();
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    spaceDown = true;
    e.preventDefault();
  }
  if (e.key in keys) {
    keys[e.key] = true;
    e.preventDefault();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "Space") {
    spaceDown = false;
    e.preventDefault();
  }
  if (e.key in keys) {
    keys[e.key] = false;
    e.preventDefault();
  }
});

restartButton.addEventListener("click", () => {
  fullReset();
});

// Start with a random faceoff direction.
ball.vx = randomDirection() * ball.speed;
ball.vy = (Math.random() * 0.8 - 0.4) * ball.speed;
gameLoop();
