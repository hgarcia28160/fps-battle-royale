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

function initializeScene() {
    const canvas = document.getElementById('renderCanvas');
    engine = new BABYLON.Engine(canvas, true);
    scene = new BABYLON.Scene(engine);
    
    // Camera (First Person)
    camera = new BABYLON.UniversalCamera('camera1', new BABYLON.Vector3(0, 1.6, 0));
    camera.attachControl(canvas, true);
    camera.speed = 0.15;
    camera.inertia = 0.5;
    camera.angularSensibility = 1000;
    
    // Lights
    light = new BABYLON.HemisphericLight('light1', new BABYLON.Vector3(0, 1, 0));
    light.intensity = 0.9;
    
    let pointLight = new BABYLON.PointLight('pointLight', new BABYLON.Vector3(0, 10, 0));
    pointLight.range = 100;
    pointLight.intensity = 0.5;
    
    // Sky
    const skybox = BABYLON.MeshBuilder.CreateBox('skyBox', { size: 1000 }, scene);
    const skyMaterial = new BABYLON.StandardMaterial('skyMat', scene);
    skyMaterial.emissiveColor = new BABYLON.Color3(0.3, 0.5, 0.7);
    skybox.material = skyMaterial;
    
    // Ground
    const ground = BABYLON.MeshBuilder.CreateGround('ground', { width: 500, height: 500 }, scene);
    const groundMaterial = new BABYLON.StandardMaterial('groundMat', scene);
    groundMaterial.diffuse = new BABYLON.Color3(0.2, 0.5, 0.2);
    ground.material = groundMaterial;
    ground.checkCollisions = true;
    
    // Camera collision
    camera.checkCollisions = true;
    camera.collisionRadius = new BABYLON.Vector3(0.2, 0.9, 0.2);
    
    // Create game objects
    createGameEnvironment();
    createEnemies();
    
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
}

function createGameEnvironment() {
    // Create some buildings/obstacles
    for (let i = 0; i < 10; i++) {
        const box = BABYLON.MeshBuilder.CreateBox('box' + i, { size: Math.random() * 20 + 10 }, scene);
        box.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 400,
            (Math.random() * 20 + 10) / 2,
            (Math.random() - 0.5) * 400
        );
        const mat = new BABYLON.StandardMaterial('mat' + i, scene);
        mat.diffuse = new BABYLON.Color3(Math.random(), Math.random(), Math.random());
        box.material = mat;
        box.checkCollisions = true;
    }
}

function createEnemies() {
    enemies = [];
    
    // Create 5 enemy AI
    for (let i = 0; i < 5; i++) {
        const sphere = BABYLON.MeshBuilder.CreateSphere('enemy' + i, { diameter: 1 }, scene);
        sphere.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 300,
            1,
            (Math.random() - 0.5) * 300
        );
        
        const enemyMaterial = new BABYLON.StandardMaterial('enemyMat' + i, scene);
        enemyMaterial.diffuse = new BABYLON.Color3(1, 0, 0); // Red for enemy team
        sphere.material = enemyMaterial;
        
        const enemy = {
            mesh: sphere,
            health: 100,
            team: 'enemy',
            speed: 0.05,
            shootCooldown: 0,
            isAlive: true
        };
        
        enemies.push(enemy);
    }
    
    // Create 5 ally AI
    for (let i = 0; i < 5; i++) {
        const sphere = BABYLON.MeshBuilder.CreateSphere('ally' + i, { diameter: 1 }, scene);
        sphere.position = new BABYLON.Vector3(
            (Math.random() - 0.5) * 300 - 100,
            1,
            (Math.random() - 0.5) * 300
        );
        
        const allyMaterial = new BABYLON.StandardMaterial('allyMat' + i, scene);
        allyMaterial.diffuse = new BABYLON.Color3(0, 1, 0); // Green for allies
        sphere.material = allyMaterial;
        
        const ally = {
            mesh: sphere,
            health: 100,
            team: 'ally',
            speed: 0.05,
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
    enemies.forEach(enemy => {
        if (!enemy.isAlive) return;
        
        // Simple AI - move towards player or allies
        const targetPos = enemy.team === 'enemy' ? camera.position : new BABYLON.Vector3(-100, 1, 0);
        const direction = targetPos.subtract(enemy.mesh.position).normalize();
        
        enemy.mesh.position.addInPlace(direction.scale(enemy.speed));
        enemy.shootCooldown--;
        
        // Shoot at player
        if (enemy.team === 'enemy' && enemy.shootCooldown <= 0) {
            const dist = BABYLON.Vector3.Distance(camera.position, enemy.mesh.position);
            if (dist < 100) {
                damagePlayer(Math.random() * 5 + 5);
                enemy.shootCooldown = 60;
            }
        }
    });
    
    // Handle player input
    handlePlayerInput();
    
    // Game over check
    if (remaining <= 0) {
        endGame();
    }
}

function handlePlayerInput() {
    if (BABYLON.KeyboardEventTypes.KeyDown) {
        // Shooting
        const canvas = document.getElementById('renderCanvas');
        canvas.addEventListener('click', () => {
            if (gameState.ammo > 0) {
                shoot();
            }
        });
    }
}

function shoot() {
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
        // Find the enemy
        const enemy = enemies.find(e => e.mesh === hit.mesh);
        if (enemy) {
            enemy.health -= 25;
            if (enemy.health <= 0) {
                enemy.isAlive = false;
                enemy.mesh.dispose();
                
                if (enemy.team === 'enemy') {
                    gameState.kills++;
                    gameState.teamScore++;
                    updateKillCount();
                    updateTeamScore();
                }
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
    document.getElementById('healthFill').style.width = (gameState.health / gameState.maxHealth * 100) + '%';
    document.getElementById('healthText').textContent = gameState.health + '/' + gameState.maxHealth;
}

function updateAmmo() {
    document.getElementById('ammoText').textContent = gameState.ammo + '/' + gameState.maxAmmo;
}

function updateKillCount() {
    document.getElementById('killCount').textContent = 'Kills: ' + gameState.kills;
}

function updateTeamScore() {
    document.getElementById('teamScore').textContent = 'Team: ' + gameState.teamScore + ' | Enemy: ' + gameState.enemyScore;
}

function updateTimer(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    document.getElementById('timer').textContent = mins + ':' + (secs < 10 ? '0' : '') + secs;
}

function startGame() {
    // Hide home screen
    document.getElementById('homeScreen').classList.remove('active');
    document.getElementById('gameHUD').style.display = 'block';
    
    // Initialize scene if not done
    if (!engine) {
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
    
    // Lock pointer
    document.getElementById('renderCanvas').requestPointerLock = document.getElementById('renderCanvas').requestPointerLock || document.getElementById('renderCanvas').mozRequestPointerLock;
    document.getElementById('renderCanvas').requestPointerLock();
}

function endGame(won = gameState.teamScore > gameState.enemyScore) {
    isPlaying = false;
    document.getElementById('gameHUD').style.display = 'none';
    
    // Calculate coins earned
    const coinsEarned = won ? 500 : 250;
    gameState.coins += coinsEarned;
    localStorage.setItem('playerCoins', gameState.coins);
    
    // Show game over screen
    const gameOverContent = document.getElementById('gameOverContent');
    if (won) {
        gameOverContent.classList.remove('lose');
        gameOverContent.classList.add('win');
        gameOverContent.querySelector('h1').textContent = 'VICTORY!';
    } else {
        gameOverContent.classList.remove('win');
        gameOverContent.classList.add('lose');
        gameOverContent.querySelector('h1').textContent = 'DEFEAT!';
    }
    
    document.getElementById('finalKills').textContent = gameState.kills;
    gameOverContent.querySelector('.coins-earned').textContent = '+' + coinsEarned;
    
    document.getElementById('gameOverScreen').classList.add('active');
}

function showShop() {
    document.getElementById('homeScreen').classList.remove('active');
    document.getElementById('shopScreen').classList.add('active');
    
    updateShopDisplay();
}

function updateShopDisplay() {
    document.getElementById('shopCoins').textContent = gameState.coins;
    
    const shopGrid = document.getElementById('shopGrid');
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
    if (gameState.coins < weapon.price) return;
    
    gameState.coins -= weapon.price;
    gameState.ownedWeapons.push(weaponId);
    
    localStorage.setItem('playerCoins', gameState.coins);
    localStorage.setItem('ownedWeapons', JSON.stringify(gameState.ownedWeapons));
    
    updateShopDisplay();
}

function backToHome() {
    document.getElementById('shopScreen').classList.remove('active');
    document.getElementById('gameOverScreen').classList.remove('active');
    document.getElementById('homeScreen').classList.add('active');
    
    document.getElementById('coinsDisplay').textContent = gameState.coins;
}

// Initialize coins display on page load
window.addEventListener('load', () => {
    document.getElementById('coinsDisplay').textContent = gameState.coins;
});
