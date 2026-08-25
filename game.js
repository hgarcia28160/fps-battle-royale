// Game State
let gameState = {
    screen: 'home',
    coins: localStorage.getItem('playerCoins') ? parseInt(localStorage.getItem('playerCoins')) : 1000,
    health: 100,
    maxHealth: 100,
    ammo: 30,
    maxAmmo: 120,
    kills: 0,
    gameTime: 300, // 5 minutes
    currentWeapon: 'AR-15',
    ownedWeapons: localStorage.getItem('ownedWeapons') ? JSON.parse(localStorage.getItem('ownedWeapons')) : ['AR-15'],
    teamScore: 0,
    enemyScore: 0
};

// Weapons Database
const weapons = [
    { id: 'AR-15', name: 'AR-15', price: 0, damage: 30, fireRate: 0.1, magazine: 30, type: 'rifle', owned: true },
    { id: 'M4A1', name: 'M4A1 Carbine', price: 500, damage: 35, fireRate: 0.08, magazine: 25, type: 'rifle', owned: false },
    { id: 'AK47', name: 'AK-47', price: 600, damage: 40, fireRate: 0.12, magazine: 30, type: 'rifle', owned: false },
    { id: 'SHOTGUN', name: 'Combat Shotgun', price: 800, damage: 80, fireRate: 0.5, magazine: 8, type: 'shotgun', owned: false },
    { id: 'SNIPER', name: 'Bolt Sniper', price: 1200, damage: 100, fireRate: 0.8, magazine: 10, type: 'sniper', owned: false },
    { id: 'PISTOL', name: 'Glock 9mm', price: 300, damage: 20, fireRate: 0.05, magazine: 15, type: 'pistol', owned: false },
    { id: 'KNIFE', name: 'Combat Knife', price: 100, damage: 50, fireRate: 0.3, magazine: 999, type: 'melee', owned: false }
];

// Babylon.js Scene Setup
let engine, scene, camera, light;
let enemies = [];
let isPlaying = false;
let gameStartTime = 0;
let lastShotTime = 0;
let gameInitialized = false;

function initializeScene() {
    if (gameInitialized) return;
    
    const canvas = document.getElementById('renderCanvas');
    if (!canvas) return;
    
    engine = new BABYLON.Engine(canvas, true);
    scene = new BABYLON.Scene(engine);
    scene.collisionsEnabled = true;
    scene.gravity = new BABYLON.Vector3(0, -9.81, 0);
    
    // Camera (First Person)
    camera = new BABYLON.UniversalCamera('camera1', new BABYLON.Vector3(0, 1.6, -50));
    camera.attachControl(canvas, true);
    camera.speed = 0.15;
    camera.inertia = 0.5;
    camera.angularSensibility = 1000;
    camera.checkCollisions = true;
    camera.collisionRadius = new BABYLON.Vector3(0.2, 0.9, 0.2);
    
    // Lights
    const light1 = new BABYLON.HemisphericLight('light1', new BABYLON.Vector3(0, 1, 0));
    light1.intensity = 1.2;
    
    const pointLight = new BABYLON.PointLight('pointLight', new BABYLON.Vector3(0, 50, 0));
    pointLight.range = 500;
    pointLight.intensity = 0.8;
    
    // Skybox
    const skybox = BABYLON.MeshBuilder.CreateBox('skyBox', { size: 1000 }, scene);
    const skyMaterial = new BABYLON.StandardMaterial('skyMat', scene);
    skyMaterial.emissiveColor = new BABYLON.Color3(0.5, 0.7, 0.9);
    skyMaterial.backFaceCulling = false;
    skybox.material = skyMaterial;
    
    // Ground
    const ground = BABYLON.MeshBuilder.CreateGround('ground', { width: 500, height: 500 }, scene);
    const groundMaterial = new BABYLON.StandardMaterial('groundMat', scene);
    groundMaterial.diffuse = new BABYLON.Color3(0.4, 0.6, 0.3);
    ground.material = groundMaterial;
    ground.checkCollisions = true;
    
    // Create game objects
    createGameEnvironment();
    createEnemies();
    
    // Add mouse click handler for shooting
    canvas.addEventListener('click', () => {
        if (isPlaying) {
            shoot();
        }
    });
    
    // Register render loop
    engine.runRenderLoop(() => {
        if (isPlaying) {
            updateGame();
        }
        scene.render();
    });
    
    window.addEventListener('resize', () => {
        engine.resize();
    });
    
    gameInitialized = true;
    console.log('Game initialized successfully');
}

function createGameEnvironment() {
    // Create some buildings/obstacles
    for (let i = 0; i < 15; i++) {
        const size = Math.random() * 20 + 10;
        const box = BABYLON.MeshBuilder.CreateBox('obstacle' + i, { size: size }, scene);
        box.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 400,
            size / 2,
            (Math.random() - 0.5) * 400
        );
        const mat = new BABYLON.StandardMaterial('obstacleMat' + i, scene);
        mat.diffuse = new BABYLON.Color3(
            0.3 + Math.random() * 0.4,
            0.3 + Math.random() * 0.4,
            0.3 + Math.random() * 0.4
        );
        box.material = mat;
        box.checkCollisions = true;
    }
}

function createEnemies() {
    enemies = [];
    
    // Create 5 enemy AI (Red team)
    for (let i = 0; i < 5; i++) {
        const sphere = BABYLON.MeshBuilder.CreateSphere('enemy' + i, { diameter: 1.5 }, scene);
        sphere.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 300 + 100,
            1,
            (Math.random() - 0.5) * 300 + 100
        );
        
        const enemyMaterial = new BABYLON.StandardMaterial('enemyMat' + i, scene);
        enemyMaterial.diffuse = new BABYLON.Color3(1, 0.2, 0.2); // Red
        sphere.material = enemyMaterial;
        sphere.checkCollisions = true;
        
        const enemy = {
            mesh: sphere,
            health: 100,
            team: 'enemy',
            speed: 0.03,
            shootCooldown: 0,
            isAlive: true
        };
        
        enemies.push(enemy);
    }
    
    // Create 5 ally AI (Green team)
    for (let i = 0; i < 5; i++) {
        const sphere = BABYLON.MeshBuilder.CreateSphere('ally' + i, { diameter: 1.5 }, scene);
        sphere.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 300 - 150,
            1,
            (Math.random() - 0.5) * 300 - 150
        );
        
        const allyMaterial = new BABYLON.StandardMaterial('allyMat' + i, scene);
        allyMaterial.diffuse = new BABYLON.Color3(0.2, 1, 0.2); // Green
        sphere.material = allyMaterial;
        sphere.checkCollisions = true;
        
        const ally = {
            mesh: sphere,
            health: 100,
            team: 'ally',
            speed: 0.03,
            shootCooldown: 0,
            isAlive: true
        };
        
        enemies.push(ally);
    }
}

function updateGame() {
    // Update timer
    const elapsed = Math.floor((Date.now() - gameStartTime) / 1000);
    const remaining = Math.max(0, gameState.gameTime - elapsed);
    updateTimer(remaining);
    
    // Update enemies AI
    enemies.forEach((enemy, index) => {
        if (!enemy.isAlive) return;
        
        // Simple AI - move towards target
        let targetPos;
        if (enemy.team === 'enemy') {
            targetPos = camera.position;
        } else {
            // Allies move towards enemies
            const nearestEnemy = enemies.find(e => e.team === 'enemy' && e.isAlive);
            targetPos = nearestEnemy ? nearestEnemy.mesh.position : camera.position;
        }
        
        const direction = targetPos.subtract(enemy.mesh.position).normalize();
        const newPos = enemy.mesh.position.add(direction.scale(enemy.speed));
        
        // Clamp to ground level
        if (newPos.y < 1) newPos.y = 1;
        enemy.mesh.position = newPos;
        
        enemy.shootCooldown--;
        
        // Enemies shoot at player
        if (enemy.team === 'enemy' && enemy.shootCooldown <= 0) {
            const dist = BABYLON.Vector3.Distance(camera.position, enemy.mesh.position);
            if (dist < 150) {
                damagePlayer(Math.random() * 3 + 2);
                enemy.shootCooldown = 120; // Shoot less frequently
            }
        }
        
        // Allies shoot at enemies
        if (enemy.team === 'ally' && enemy.shootCooldown <= 0) {
            const targets = enemies.filter(e => e.team === 'enemy' && e.isAlive);
            if (targets.length > 0) {
                const target = targets[0];
                const dist = BABYLON.Vector3.Distance(target.mesh.position, enemy.mesh.position);
                if (dist < 150) {
                    target.health -= Math.random() * 5 + 3;
                    if (target.health <= 0) {
                        target.isAlive = false;
                        target.mesh.dispose();
                        gameState.enemyScore++;
                        updateTeamScore();
                    }
                    enemy.shootCooldown = 120;
                }
            }
        }
    });
    
    // Game over check
    if (remaining <= 0) {
        endGame();
    }
}

function shoot() {
    const now = Date.now();
    if (now - lastShotTime < 100) return; // Prevent spam
    lastShotTime = now;
    
    if (gameState.ammo <= 0) return;
    
    gameState.ammo--;
    updateAmmo();
    
    // Raycast for hits
    const origin = camera.position;
    const direction = camera.getDirection(BABYLON.Axis.Z);
    const length = 500;
    const ray = new BABYLON.Ray(origin, direction, length);
    
    const hit = scene.pickWithRay(ray, (mesh) => {
        return mesh.name.startsWith('enemy') || mesh.name.startsWith('ally');
    });
    
    if (hit && hit.hit) {
        const enemy = enemies.find(e => e.mesh === hit.mesh);
        if (enemy && enemy.isAlive) {
            enemy.health -= 25;
            
            // Visual feedback - change color briefly
            const originalColor = enemy.mesh.material.diffuse.clone();
            enemy.mesh.material.diffuse = new BABYLON.Color3(1, 1, 0);
            
            setTimeout(() => {
                if (enemy.mesh.material) {
                    enemy.mesh.material.diffuse = originalColor;
                }
            }, 100);
            
            if (enemy.health <= 0) {
                enemy.isAlive = false;
                
                if (enemy.team === 'enemy') {
                    gameState.kills++;
                    gameState.teamScore++;
                    updateKillCount();
                    updateTeamScore();
                    
                    // Create new enemy to replace
                    const newEnemy = BABYLON.MeshBuilder.CreateSphere('enemy_new', { diameter: 1.5 }, scene);
                    newEnemy.position = new BABYLON.Vector3(
                        (Math.random() - 0.5) * 300 + 100,
                        1,
                        (Math.random() - 0.5) * 300 + 100
                    );
                    const mat = new BABYLON.StandardMaterial('newEnemyMat', scene);
                    mat.diffuse = new BABYLON.Color3(1, 0.2, 0.2);
                    newEnemy.material = mat;
                    newEnemy.checkCollisions = true;
                    
                    const newEnemyObj = {
                        mesh: newEnemy,
                        health: 100,
                        team: 'enemy',
                        speed: 0.03,
                        shootCooldown: 0,
                        isAlive: true
                    };
                    enemies.push(newEnemyObj);
                }
                
                // Dispose old mesh after delay
                setTimeout(() => {
                    try {
                        enemy.mesh.dispose();
                    } catch (e) {}
                }, 200);
            }
        }
    }
}

function damagePlayer(damage) {
    gameState.health -= damage;
    if (gameState.health < 0) gameState.health = 0;
    updateHealth();
    
    if (gameState.health <= 0) {
        endGame(false);
    }
}

function updateHealth() {
    const fillElement = document.getElementById('healthFill');
    const textElement = document.getElementById('healthText');
    if (fillElement) fillElement.style.width = (gameState.health / gameState.maxHealth * 100) + '%';
    if (textElement) textElement.textContent = gameState.health + '/' + gameState.maxHealth;
}

function updateAmmo() {
    const ammoText = document.getElementById('ammoText');
    if (ammoText) ammoText.textContent = gameState.ammo + '/' + gameState.maxAmmo;
}

function updateKillCount() {
    const killCount = document.getElementById('killCount');
    if (killCount) killCount.textContent = 'Kills: ' + gameState.kills;
}

function updateTeamScore() {
    const teamScore = document.getElementById('teamScore');
    if (teamScore) teamScore.textContent = 'Team: ' + gameState.teamScore + ' | Enemy: ' + gameState.enemyScore;
}

function updateTimer(seconds) {
    const timer = document.getElementById('timer');
    if (timer) {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timer.textContent = mins + ':' + (secs < 10 ? '0' : '') + secs;
    }
}

function startGame() {
    // Hide home screen
    const homeScreen = document.getElementById('homeScreen');
    if (homeScreen) homeScreen.classList.remove('active');
    
    const gameHUD = document.getElementById('gameHUD');
    if (gameHUD) gameHUD.style.display = 'block';
    
    // Initialize scene
    if (!gameInitialized) {
        initializeScene();
    }
    
    // Reset game state
    gameState.health = gameState.maxHealth;
    gameState.ammo = gameState.maxAmmo;
    gameState.kills = 0;
    gameState.teamScore = 0;
    gameState.enemyScore = 0;
    gameState.gameTime = 300;
    
    updateHealth();
    updateAmmo();
    updateKillCount();
    updateTeamScore();
    
    isPlaying = true;
    gameStartTime = Date.now();
    
    console.log('Game started!');
}

function endGame(won = gameState.teamScore > gameState.enemyScore) {
    isPlaying = false;
    const gameHUD = document.getElementById('gameHUD');
    if (gameHUD) gameHUD.style.display = 'none';
    
    // Calculate coins earned
    const coinsEarned = won ? 500 : 250;
    gameState.coins += coinsEarned;
    localStorage.setItem('playerCoins', gameState.coins);
    
    // Show game over screen
    const gameOverContent = document.getElementById('gameOverContent');
    if (gameOverContent) {
        if (won) {
            gameOverContent.classList.remove('lose');
            gameOverContent.classList.add('win');
            const h1 = gameOverContent.querySelector('h1');
            if (h1) h1.textContent = 'VICTORY!';
        } else {
            gameOverContent.classList.remove('win');
            gameOverContent.classList.add('lose');
            const h1 = gameOverContent.querySelector('h1');
            if (h1) h1.textContent = 'DEFEAT!';
        }
    }
    
    const finalKills = document.getElementById('finalKills');
    if (finalKills) finalKills.textContent = gameState.kills;
    
    const coinsEarned_elem = gameOverContent ? gameOverContent.querySelector('.coins-earned') : null;
    if (coinsEarned_elem) coinsEarned_elem.textContent = '+' + coinsEarned;
    
    const gameOverScreen = document.getElementById('gameOverScreen');
    if (gameOverScreen) gameOverScreen.classList.add('active');
    
    console.log('Game ended! Won:', won);
}

function showShop() {
    const homeScreen = document.getElementById('homeScreen');
    if (homeScreen) homeScreen.classList.remove('active');
    
    const shopScreen = document.getElementById('shopScreen');
    if (shopScreen) shopScreen.classList.add('active');
    
    updateShopDisplay();
}

function updateShopDisplay() {
    const shopCoins = document.getElementById('shopCoins');
    if (shopCoins) shopCoins.textContent = gameState.coins;
    
    const shopGrid = document.getElementById('shopGrid');
    if (!shopGrid) return;
    
    shopGrid.innerHTML = '';
    
    weapons.forEach(weapon => {
        const isOwned = gameState.ownedWeapons.includes(weapon.id);
        
        const item = document.createElement('div');
        item.className = 'shop-item';
        item.innerHTML = `
            <h3>${weapon.name}</h3>
            <p>${weapon.type.toUpperCase()} • DMG: ${weapon.damage}</p>
            <div class="price">${isOwned ? 'OWNED' : '💰 ' + weapon.price}</div>
            <button onclick="buyWeapon('${weapon.id}')" ${isOwned ? 'disabled' : ''}>${isOwned ? 'OWNED' : 'BUY'}</button>
        `;
        shopGrid.appendChild(item);
    });
}

function buyWeapon(weaponId) {
    const weapon = weapons.find(w => w.id === weaponId);
    
    if (!weapon) return;
    if (gameState.ownedWeapons.includes(weaponId)) return;
    if (gameState.coins < weapon.price) {
        alert('Not enough coins!');
        return;
    }
    
    gameState.coins -= weapon.price;
    gameState.ownedWeapons.push(weaponId);
    
    localStorage.setItem('playerCoins', gameState.coins);
    localStorage.setItem('ownedWeapons', JSON.stringify(gameState.ownedWeapons));
    
    updateShopDisplay();
}

function backToHome() {
    const shopScreen = document.getElementById('shopScreen');
    if (shopScreen) shopScreen.classList.remove('active');
    
    const gameOverScreen = document.getElementById('gameOverScreen');
    if (gameOverScreen) gameOverScreen.classList.remove('active');
    
    const homeScreen = document.getElementById('homeScreen');
    if (homeScreen) homeScreen.classList.add('active');
    
    const coinsDisplay = document.getElementById('coinsDisplay');
    if (coinsDisplay) coinsDisplay.textContent = gameState.coins;
}

// Initialize coins display on page load
window.addEventListener('load', () => {
    const coinsDisplay = document.getElementById('coinsDisplay');
    if (coinsDisplay) coinsDisplay.textContent = gameState.coins;
    
    console.log('Page loaded, game ready to start');
});
