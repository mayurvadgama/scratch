// Game variables
let scene, camera, renderer, clock;
let player = {
    position: { x: 0, y: 2, z: 0 },
    rotation: { x: 0, y: 0 },
    health: 100,
    ammo: 30,
    maxAmmo: 30
};

let npcs = [];
let bullets = [];
let walls = [];
let gameObjects = [];
let gun;

let score = 0;
let mouseX = 0, mouseY = 0;
let keys = {};
let isPointerLocked = false;

// Initialize the game
function init() {
    // Create scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB);
    
    // Create camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(player.position.x, player.position.y, player.position.z);
    
    // Create renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('gameContainer').appendChild(renderer.domElement);
    
    clock = new THREE.Clock();
    
    // Create lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(50, 50, 50);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);
    
    // Create map
    createMap();
    
    // Create NPCs
    createNPCs();
    
    // Create gun
    createGun();
    
    // Setup controls
    setupControls();
    
    // Start game loop
    animate();
}

function createMap() {
    // Ground
    const groundGeometry = new THREE.PlaneGeometry(100, 100);
    const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x90EE90 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    
    // Create walls for boundaries
    const wallHeight = 5;
    const wallThickness = 1;
    
    // Wall positions (creating a rectangular arena)
    const wallPositions = [
        { x: 0, z: 25, w: 50, h: wallHeight, d: wallThickness }, // North wall
        { x: 0, z: -25, w: 50, h: wallHeight, d: wallThickness }, // South wall
        { x: 25, z: 0, w: wallThickness, h: wallHeight, d: 50 }, // East wall
        { x: -25, z: 0, w: wallThickness, h: wallHeight, d: 50 } // West wall
    ];
    
    wallPositions.forEach(pos => {
        const wallGeometry = new THREE.BoxGeometry(pos.w, pos.h, pos.d);
        const wallMaterial = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
        const wall = new THREE.Mesh(wallGeometry, wallMaterial);
        wall.position.set(pos.x, pos.h / 2, pos.z);
        wall.castShadow = true;
        wall.receiveShadow = true;
        scene.add(wall);
        walls.push(wall);
    });
    
    // Add some cover objects with collision detection
    const coverPositions = [];
    for (let i = 0; i < 8; i++) {
        let attempts = 0;
        let validPosition = false;
        let boxPosition;
        
        // Try to find a non-overlapping position
        while (!validPosition && attempts < 50) {
            boxPosition = {
                x: (Math.random() - 0.5) * 40,
                z: (Math.random() - 0.5) * 40
            };
            
            // Check distance from walls (keep away from boundaries)
            if (Math.abs(boxPosition.x) > 5 && Math.abs(boxPosition.z) > 5) {
                // Check distance from other cover objects
                let tooClose = false;
                for (let j = 0; j < coverPositions.length; j++) {
                    const distance = Math.sqrt(
                        Math.pow(boxPosition.x - coverPositions[j].x, 2) +
                        Math.pow(boxPosition.z - coverPositions[j].z, 2)
                    );
                    if (distance < 4) { // Minimum 4 units apart
                        tooClose = true;
                        break;
                    }
                }
                
                if (!tooClose) {
                    validPosition = true;
                    coverPositions.push(boxPosition);
                }
            }
            attempts++;
        }
        
        if (validPosition) {
            const boxGeometry = new THREE.BoxGeometry(2, 3, 2);
            const boxMaterial = new THREE.MeshLambertMaterial({ color: 0x654321 });
            const box = new THREE.Mesh(boxGeometry, boxMaterial);
            
            box.position.set(boxPosition.x, 1.5, boxPosition.z);
            box.castShadow = true;
            box.receiveShadow = true;
            scene.add(box);
            walls.push(box);
        }
    }
}   

function createGun() {
    // Create gun group
    gun = new THREE.Group();
    
    // Gun barrel
    const barrelGeometry = new THREE.CylinderGeometry(0.05, 0.05, 1);
    const barrelMaterial = new THREE.MeshLambertMaterial({ color: 0x444444 });
    const barrel = new THREE.Mesh(barrelGeometry, barrelMaterial);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.5, 0, 0);
    gun.add(barrel);
    
    // Gun body
    const bodyGeometry = new THREE.BoxGeometry(0.3, 0.2, 0.8);
    const bodyMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.position.set(0, 0, 0);
    gun.add(body);
    
    // Gun handle
    const handleGeometry = new THREE.BoxGeometry(0.15, 0.4, 0.2);
    const handleMaterial = new THREE.MeshLambertMaterial({ color: 0x654321 });
    const handle = new THREE.Mesh(handleGeometry, handleMaterial);
    handle.position.set(0, -0.3, -0.2);
    gun.add(handle);
    
    // Position gun relative to camera
    gun.position.set(0.5, -0.3, -0.8);
    gun.rotation.set(0, 0, 0);
    
    camera.add(gun);
}

function createNPCs() {
    // Limit to 3 NPCs maximum
    for (let i = 0; i < 3; i++) {
        // Create NPC using cylinder geometry instead of capsule
        const npcGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2);
        const npcMaterial = new THREE.MeshLambertMaterial({ color: 0xFF4444 });
        const npc = new THREE.Mesh(npcGeometry, npcMaterial);
        
        // Random position
        npc.position.set(
            (Math.random() - 0.5) * 40,
            1.5,
            (Math.random() - 0.5) * 40
        );
        
        npc.castShadow = true;
        npc.userData = {
            health: 100,
            speed: 2,
            direction: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
            changeDirectionTime: 0
        };
        
        scene.add(npc);
        npcs.push(npc);
    }
}

function setupControls() {
    // Keyboard controls
    document.addEventListener('keydown', (e) => {
        keys[e.code] = true;
        
        if (e.code === 'KeyR') {
            reload();
        }
    });
    
    document.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });
    
    // Mouse controls
    document.addEventListener('click', () => {
        if (!isPointerLocked) {
            renderer.domElement.requestPointerLock();
        } else {
            shoot();
        }
    });
    
    document.addEventListener('pointerlockchange', () => {
        isPointerLocked = document.pointerLockElement === renderer.domElement;
    });
    
    document.addEventListener('mousemove', (e) => {
        if (isPointerLocked) {
            // Smooth mouse movement with consistent sensitivity
            const sensitivity = 0.002;
            
            // Only apply movement along X and Y axes
            mouseX += e.movementX * sensitivity;
            mouseY -= e.movementY * sensitivity;
            
            // Clamp vertical rotation to prevent over-rotation
            mouseY = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, mouseY));
            
            // Ensure mouseX stays within reasonable bounds (optional)
            mouseX = mouseX % (2 * Math.PI);
        }
    });
}

function shoot() {
    if (player.ammo <= 0) return;
    
    player.ammo--;
    
    // Gun recoil animation
    if (gun) {
        gun.rotation.x = -0.1;
        setTimeout(() => {
            if (gun) gun.rotation.x = 0;
        }, 100);
    }
    
    // Create bullet
    const bulletGeometry = new THREE.SphereGeometry(0.05);
    const bulletMaterial = new THREE.MeshBasicMaterial({ color: 0xFFFF00 });
    const bullet = new THREE.Mesh(bulletGeometry, bulletMaterial);
    
    bullet.position.copy(camera.position);
    
    // Calculate bullet direction
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    
    bullet.userData = {
        velocity: direction.multiplyScalar(50),
        life: 100
    };
    
    scene.add(bullet);
    bullets.push(bullet);
}

function reload() {
    player.ammo = player.maxAmmo;
}

function updatePlayer(deltaTime) {
    const moveSpeed = 10;
    const moveVector = new THREE.Vector3();
    
    // Calculate movement direction
    if (keys['KeyW']) moveVector.z -= 1;
    if (keys['KeyS']) moveVector.z += 1;
    if (keys['KeyA']) moveVector.x -= 1;
    if (keys['KeyD']) moveVector.x += 1;
    
    if (moveVector.length() > 0) {
        moveVector.normalize();
        
        // Apply rotation to movement
        const rotationMatrix = new THREE.Matrix4().makeRotationY(mouseX);
        moveVector.applyMatrix4(rotationMatrix);
        
        // Move player
        const newPosition = {
            x: player.position.x + moveVector.x * moveSpeed * deltaTime,
            y: player.position.y,
            z: player.position.z + moveVector.z * moveSpeed * deltaTime
        };
        
        // Enhanced collision detection
        let canMove = true;
        
        // Check boundary collision
        if (Math.abs(newPosition.x) >= 22 || Math.abs(newPosition.z) >= 22) {
            canMove = false;
        }
        
        // Check collision with cover objects
        if (canMove) {
            for (let i = 0; i < walls.length; i++) {
                const wall = walls[i];
                // Skip boundary walls (they're handled above)
                if (wall.position.y === 2.5) continue;
                
                const distance = Math.sqrt(
                    Math.pow(newPosition.x - wall.position.x, 2) +
                    Math.pow(newPosition.z - wall.position.z, 2)
                );
                
                if (distance < 1.5) { // Player radius + wall radius
                    canMove = false;
                    break;
                }
            }
        }
        
        // Apply movement if no collision
        if (canMove) {
            player.position.x = newPosition.x;
            player.position.z = newPosition.z;
        }
    }
    
    // Update camera - only rotate around X and Y axes
    camera.position.set(player.position.x, player.position.y, player.position.z);
    camera.rotation.set(mouseY, mouseX, 0); // X, Y, Z rotation - Z is always 0
}

function updateNPCs(deltaTime) {
    npcs.forEach((npc, index) => {
        if (npc.userData.health <= 0) {
            scene.remove(npc);
            npcs.splice(index, 1);
            score += 100;
            
            // Spawn new NPC only if there are fewer than 3
            setTimeout(() => {
                if (npcs.length < 3) {
                    const npcGeometry = new THREE.CylinderGeometry(0.5, 0.5, 2);
                    const npcMaterial = new THREE.MeshLambertMaterial({ color: 0xFF4444 });
                    const newNpc = new THREE.Mesh(npcGeometry, npcMaterial);
                    
                    // Random position away from walls
                    let spawnPos;
                    do {
                        spawnPos = {
                            x: (Math.random() - 0.5) * 40,
                            z: (Math.random() - 0.5) * 40
                        };
                    } while (Math.abs(spawnPos.x) > 20 || Math.abs(spawnPos.z) > 20);
                    
                    newNpc.position.set(spawnPos.x, 1, spawnPos.z);
                    
                    newNpc.castShadow = true;
                    newNpc.userData = {
                        health: 100,
                        speed: 2,
                        direction: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
                        changeDirectionTime: 0
                    };
                    
                    scene.add(newNpc);
                    npcs.push(newNpc);
                }
            }, 3000);
            return;
        }
        
        // Change direction occasionally
        npc.userData.changeDirectionTime -= deltaTime;
        if (npc.userData.changeDirectionTime <= 0) {
            npc.userData.direction = new THREE.Vector3(
                Math.random() - 0.5,
                0,
                Math.random() - 0.5
            ).normalize();
            npc.userData.changeDirectionTime = 2 + Math.random() * 3;
        }
        
        // Calculate new position
        const newPos = npc.position.clone().add(
            npc.userData.direction.clone().multiplyScalar(npc.userData.speed * deltaTime)
        );
        
        // Check collision with walls and boundaries
        let canMove = true;
        
        // Check boundary collision
        if (Math.abs(newPos.x) >= 22 || Math.abs(newPos.z) >= 22) {
            canMove = false;
            // Bounce off walls
            if (Math.abs(newPos.x) >= 22) {
                npc.userData.direction.x *= -1;
            }
            if (Math.abs(newPos.z) >= 22) {
                npc.userData.direction.z *= -1;
            }
        }
        
        // Check collision with cover objects
        if (canMove) {
            for (let i = 0; i < walls.length; i++) {
                const wall = walls[i];
                // Skip boundary walls (they're handled above)
                if (wall.position.y === 2.5) continue;
                
                const distance = Math.sqrt(
                    Math.pow(newPos.x - wall.position.x, 2) +
                    Math.pow(newPos.z - wall.position.z, 2)
                );
                
                if (distance < 1.5) { // NPC radius + wall radius
                    canMove = false;
                    // Calculate bounce direction
                    const bounceDir = new THREE.Vector3(
                        newPos.x - wall.position.x,
                        0,
                        newPos.z - wall.position.z
                    ).normalize();
                    npc.userData.direction.copy(bounceDir);
                    break;
                }
            }
        }
        
        // Apply movement if no collision
        if (canMove) {
            npc.position.copy(newPos);
        }
        
        // Simple AI - occasionally move towards player
        if (Math.random() < 0.005) {
            const dirToPlayer = new THREE.Vector3()
                .subVectors(camera.position, npc.position)
                .normalize();
            npc.userData.direction = dirToPlayer;
        }
    });
}

function updateBullets(deltaTime) {
    bullets.forEach((bullet, bulletIndex) => {
        bullet.position.add(bullet.userData.velocity.clone().multiplyScalar(deltaTime));
        bullet.userData.life--;
        
        // Remove old bullets
        if (bullet.userData.life <= 0) {
            scene.remove(bullet);
            bullets.splice(bulletIndex, 1);
            return;
        }
        
        // Check collision with NPCs
        npcs.forEach(npc => {
            if (bullet.position.distanceTo(npc.position) < 1) {
                npc.userData.health -= 34;
                scene.remove(bullet);
                bullets.splice(bulletIndex, 1);
                
                // Visual hit effect
                npc.material.color.setHex(0xFF0000);
                setTimeout(() => {
                    if (npc.material) npc.material.color.setHex(0xFF4444);
                }, 100);
            }
        });
    });
}

function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('health').textContent = player.health;
}

function animate() {
    requestAnimationFrame(animate);
    
    const deltaTime = clock.getDelta();
    
    updatePlayer(deltaTime);
    updateNPCs(deltaTime);
    updateBullets(deltaTime);
    updateUI();
    
    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start the game
init();
