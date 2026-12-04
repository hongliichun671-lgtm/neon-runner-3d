/*
 * Neon Runner 3D
 * A 3D Cyberpunk Runner Game with advanced camera movement
 * Inspired by Kimi 3D Make
 */

// ---------- Global state ----------
let scene, camera, renderer, player, playerLight;
let obstacles = [];
let crystals = [];
let buildings = [];
let score = 0;
let highScore = 0;
let gameStarted = false;
let gameOver = false;
let speed = 0.5;
let combo = 1;
let comboTimer = 0;
const keys = {};

// ---------- Config ----------
const LANE_WIDTH = 4;
const LANES = [-LANE_WIDTH, 0, LANE_WIDTH];
const PLAYER_SPEED = 0.3;
const JUMP_FORCE = 0.35;
const GRAVITY = 0.015;
const OBSTACLE_SPAWN_RATE = 60;
const CRYSTAL_SPAWN_RATE = 40;

// ---------- Audio ----------
let audioContext;
function playSound(freq, duration, type = 'sine') {
  if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.connect(gain);
  gain.connect(audioContext.destination);
  osc.frequency.value = freq;
  osc.type = type;
  gain.gain.setValueAtTime(0.3, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
  osc.start();
  osc.stop(audioContext.currentTime + duration);
}

// ---------- Init ----------
function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05051a);
  scene.fog = new THREE.Fog(0x05051a, 10, 80);

  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 3, 8);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game-container').appendChild(renderer.domElement);

  // Lights
  const ambient = new THREE.AmbientLight(0x303050, 0.5);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0x4040ff, 0.6);
  dirLight.position.set(10, 20, 10);
  dirLight.castShadow = true;
  scene.add(dirLight);

  createRoad();
  createPlayer();
  createCity();

  // Input
  window.addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key === 'ArrowUp') jump();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('resize', onResize);

  // Mobile controls
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  if (isMobile) {
    document.getElementById('mobile-controls').classList.remove('hidden');
    document.querySelectorAll('.control-btn').forEach(btn => {
      btn.addEventListener('touchstart', e => {
        e.preventDefault();
        const action = btn.dataset.action;
        if (action === 'left') moveLeft();
        else if (action === 'right') moveRight();
        else if (action === 'jump') jump();
      });
    });
  }

  document.getElementById('start-btn').addEventListener('click', startGame);

  animate();
}

// ---------- Road ----------
function createRoad() {
  const roadGeo = new THREE.PlaneGeometry(12, 200);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x0a0a2a, metalness: 0.7, roughness: 0.3 });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.z = -80;
  road.receiveShadow = true;
  scene.add(road);

  // Lane markers
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
  for (let i = -1; i <= 1; i++) {
    for (let z = 0; z > -200; z -= 4) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.01, 2), markerMat);
      marker.position.set(i * LANE_WIDTH, 0.01, z);
      scene.add(marker);
    }
  }
}

// ---------- Player ----------
function createPlayer() {
  player = new THREE.Group();

  // Body
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 0.8), bodyMat);
  body.position.y = 0.6;
  body.castShadow = true;
  player.add(body);

  // Head
  const headMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0.8 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), headMat);
  head.position.y = 1.5;
  head.castShadow = true;
  player.add(head);

  // Visor
  const visorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.1), visorMat);
  visor.position.set(0, 1.5, 0.31);
  player.add(visor);

  // Light
  playerLight = new THREE.PointLight(0x00ffff, 1.5, 15);
  playerLight.position.y = 2.5;
  player.add(playerLight);

  player.position.set(0, 0, 0);
  scene.add(player);
}

// ---------- City (Buildings) ----------
function createCity() {
  const buildingMat = new THREE.MeshStandardMaterial({ color: 0x1a1a4a, emissive: 0x2244ff, emissiveIntensity: 0.3 });
  const windowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });

  for (let i = 0; i < 30; i++) {
    const height = 5 + Math.random() * 15;
    const width = 3 + Math.random() * 5;
    const geo = new THREE.BoxGeometry(width, height, width);
    const building = new THREE.Mesh(geo, buildingMat);
    
    const side = Math.random() > 0.5 ? 1 : -1;
    building.position.set(side * (10 + Math.random() * 10), height / 2, -Math.random() * 150);
    building.castShadow = true;
    scene.add(building);
    buildings.push(building);

    // Windows
    for (let wy = 1; wy < height - 1; wy += 2) {
      for (let wx = -width / 2 + 1; wx < width / 2 - 1; wx += 2) {
        if (Math.random() > 0.3) {
          const window = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), windowMat);
          window.position.set(wx, wy, width / 2 + 0.05);
          building.add(window);
        }
      }
    }
  }
}

// ---------- Obstacles ----------
function spawnObstacle() {
  const lane = LANES[Math.floor(Math.random() * 3)];
  const type = Math.random() > 0.5 ? 'barrier' : 'spike';
  
  let obs;
  if (type === 'barrier') {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff2244, emissiveIntensity: 0.5 });
    obs = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 1), mat);
  } else {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff2244, emissiveIntensity: 0.5 });
    obs = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 4), mat);
  }
  
  obs.position.set(lane, type === 'barrier' ? 0.75 : 1, -100);
  obs.castShadow = true;
  scene.add(obs);
  obstacles.push(obs);
}

// ---------- Crystals ----------
function spawnCrystal() {
  const lane = LANES[Math.floor(Math.random() * 3)];
  const mat = new THREE.MeshStandardMaterial({ color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 0.9 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat);
  crystal.position.set(lane, 1, -100);
  scene.add(crystal);
  crystals.push(crystal);
}

// ---------- Player Movement ----------
function moveLeft() {
  if (!gameStarted || gameOver) return;
  const currentLane = LANES.findIndex(l => Math.abs(player.position.x - l) < 0.1);
  if (currentLane > 0) {
    player.position.x = LANES[currentLane - 1];
    playSound(400, 0.1, 'square');
  }
}

function moveRight() {
  if (!gameStarted || gameOver) return;
  const currentLane = LANES.findIndex(l => Math.abs(player.position.x - l) < 0.1);
  if (currentLane < 2) {
    player.position.x = LANES[currentLane + 1];
    playSound(400, 0.1, 'square');
  }
}

function jump() {
  if (!gameStarted || gameOver) return;
  if (player.position.y <= 0.01) {
    player.userData.jumpVelocity = JUMP_FORCE;
    playSound(600, 0.15, 'sine');
  }
}

// ---------- Game Logic ----------
function startGame() {
  score = 0;
  combo = 1;
  speed = 0.5;
  gameStarted = true;
  gameOver = false;
  
  // Clear old objects
  obstacles.forEach(o => scene.remove(o));
  crystals.forEach(c => scene.remove(c));
  obstacles = [];
  crystals = [];
  
  player.position.set(0, 0, 0);
  player.userData.jumpVelocity = 0;
  
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('gameover-screen').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  
  updateHUD();
}

function restartGame() {
  startGame();
}

function endGame() {
  gameOver = true;
  highScore = Math.max(highScore, score);
  
  document.getElementById('final-score').textContent = score;
  document.getElementById('high-score').textContent = highScore;
  document.getElementById('gameover-screen').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  
  playSound(200, 0.5, 'sawtooth');
}

function updateHUD() {
  document.getElementById('score').textContent = 'SCORE: ' + score;
  document.getElementById('speed').textContent = 'SPEED: ' + speed.toFixed(1) + 'x';
  document.getElementById('combo').textContent = 'COMBO: x' + combo;
}

// ---------- Update ----------
function updatePlayer() {
  // Keyboard input
  if (keys['arrowleft'] || keys['a']) moveLeft();
  if (keys['arrowright'] || keys['d']) moveRight();
  
  // Jump physics
  if (player.userData.jumpVelocity) {
    player.position.y += player.userData.jumpVelocity;
    player.userData.jumpVelocity -= GRAVITY;
    if (player.position.y <= 0) {
      player.position.y = 0;
      player.userData.jumpVelocity = 0;
    }
  }
  
  // Combo timer
  if (comboTimer > 0) {
    comboTimer--;
    if (comboTimer === 0) combo = 1;
  }
}

function updateObstacles() {
  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.position.z += speed;
    
    // Collision
    const dist = Math.sqrt(
      Math.pow(player.position.x - obs.position.x, 2) +
      Math.pow(player.position.z - obs.position.z, 2)
    );
    if (dist < 1.5 && player.position.y < 1.5) {
      endGame();
      return;
    }
    
    // Remove if passed
    if (obs.position.z > 10) {
      scene.remove(obs);
      obstacles.splice(i, 1);
      score += 10 * combo;
      comboTimer = 120;
      updateHUD();
    }
  }
}

function updateCrystals() {
  for (let i = crystals.length - 1; i >= 0; i--) {
    const crystal = crystals[i];
    crystal.position.z += speed;
    crystal.rotation.y += 0.05;
    
    // Collect
    const dist = Math.sqrt(
      Math.pow(player.position.x - crystal.position.x, 2) +
      Math.pow(player.position.z - crystal.position.z, 2)
    );
    if (dist < 1.5) {
      scene.remove(crystal);
      crystals.splice(i, 1);
      score += 50 * combo;
      combo = Math.min(combo + 1, 10);
      comboTimer = 180;
      playSound(800, 0.2, 'sine');
      updateHUD();
    }
    
    // Remove if passed
    if (crystal.position.z > 10) {
      scene.remove(crystal);
      crystals.splice(i, 1);
    }
  }
}

function updateCity() {
  buildings.forEach(b => {
    b.position.z += speed;
    if (b.position.z > 20) {
      b.position.z = -150;
      b.position.x = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 10);
    }
  });
}

function updateCamera() {
  // Smooth follow with slight offset
  const targetX = player.position.x * 0.5;
  const targetZ = player.position.z + 8;
  const targetY = 3 + player.position.y * 0.5;
  
  camera.position.x += (targetX - camera.position.x) * 0.1;
  camera.position.z += (targetZ - camera.position.z) * 0.1;
  camera.position.y += (targetY - camera.position.y) * 0.1;
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z);
}

// ---------- Spawn ----------
let frameCount = 0;
function spawnObjects() {
  frameCount++;
  if (frameCount % OBSTACLE_SPAWN_RATE === 0) spawnObstacle();
  if (frameCount % CRYSTAL_SPAWN_RATE === 0) spawnCrystal();
  
  // Increase speed over time
  if (frameCount % 600 === 0) {
    speed += 0.1;
    updateHUD();
  }
}

// ---------- Resize ----------
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ---------- Main Loop ----------
function animate() {
  requestAnimationFrame(animate);
  
  if (gameStarted && !gameOver) {
    updatePlayer();
    updateObstacles();
    updateCrystals();
    updateCity();
    spawnObjects();
  }
  
  updateCamera();
  
  // Pulse player light
  if (playerLight) {
    playerLight.intensity = 1.5 + Math.sin(Date.now() * 0.005) * 0.5;
  }
  
  renderer.render(scene, camera);
}

// ---------- Boot ----------
window.addEventListener('load', init);
