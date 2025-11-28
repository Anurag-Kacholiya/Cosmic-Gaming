// Basic Scene Setup
let scene, camera, renderer, world;
let ball, pins = [], lane, gutters = [];
let ballBody, pinBodies = [], laneBody, gutterBodies = [];

// Game State
let gameState = 'loading'; // loading, ready, aiming, powering, rolling, finished
let scores = [];
let frame = 1, ballInFrame = 1;
let pinsDownInFrame = [];
let spacebarPressed = false;

// Controls
let aimDirection = 0; // -1 for left, 1 for right, 0 for still
let power = 0;
let powerIncreasing = true;

// Constants
const PIN_COUNT = 10;
const BALL_RADIUS = 0.15;
const PIN_HEIGHT = 0.4;
const LANE_WIDTH = 1.07;
const LANE_LENGTH = 18.29;
const HEAD_PIN_Z = -LANE_LENGTH / 2 + 0.5;

function init() {
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);
    scene.fog = new THREE.Fog(0x111827, 10, 25);

    // Camera
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    resetCamera();

    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    document.getElementById('game-container').appendChild(renderer.domElement);
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 2);
    scene.add(ambientLight);

    const spotLight = new THREE.SpotLight(0xffffff, 1.5);
    spotLight.position.set(0, 10, 5);
    spotLight.angle = Math.PI / 6;
    spotLight.penumbra = 0.5;
    spotLight.castShadow = true;
    scene.add(spotLight);

    const laneLight = new THREE.PointLight(0x8a2be2, 3, 20);
    laneLight.position.set(0, 1, -LANE_LENGTH / 4);
    scene.add(laneLight);
    
    const pinLight = new THREE.PointLight(0x00ffff, 3, 10);
    pinLight.position.set(0, 1, HEAD_PIN_Z - 2);
    scene.add(pinLight);
    
    // Physics World
    world = new CANNON.World();
    world.gravity.set(0, -9.82, 0);
    world.broadphase = new CANNON.NaiveBroadphase();
    world.solver.iterations = 10;
    world.allowSleep = true; 

    createMaterials();
    createBowlingAlley();
    createBall();
    createPins();
    
    setupEventListeners();
    initializeScoreboard();
    
    gameState = 'aiming'; 
    animate();
}

function createMaterials() {
    const ballMaterial = new CANNON.Material('ballMaterial');
    const pinMaterial = new CANNON.Material('pinMaterial');
    const laneMaterial = new CANNON.Material('laneMaterial');
    world.addMaterial(ballMaterial);
    world.addMaterial(pinMaterial);
    world.addMaterial(laneMaterial);

    const ballLaneContact = new CANNON.ContactMaterial(ballMaterial, laneMaterial, {
        friction: 0.1, restitution: 0.5 });
    world.addContactMaterial(ballLaneContact);
    
    const ballPinContact = new CANNON.ContactMaterial(ballMaterial, pinMaterial, {
        friction: 0.1, restitution: 0.8 });
    world.addContactMaterial(ballPinContact);

    const pinPinContact = new CANNON.ContactMaterial(pinMaterial, pinMaterial, {
        friction: 0.2, restitution: 0.6 });
    world.addContactMaterial(pinPinContact);
}

function createBowlingAlley() {
    const laneGeo = new THREE.BoxGeometry(LANE_WIDTH, 0.1, LANE_LENGTH);
    const laneMat = new THREE.MeshStandardMaterial({ color: 0x3c2f2f, roughness: 0.2, metalness: 0.1 });
    lane = new THREE.Mesh(laneGeo, laneMat);
    lane.position.y = -BALL_RADIUS - 0.05;
    lane.receiveShadow = true;
    scene.add(lane);

    laneBody = new CANNON.Body({
        mass: 0,
        shape: new CANNON.Box(new CANNON.Vec3(LANE_WIDTH / 2, 0.05, LANE_LENGTH / 2)),
        position: new CANNON.Vec3(0, -BALL_RADIUS - 0.05, 0),
        material: world.materials.find(m => m.name === 'laneMaterial')
    });
    world.addBody(laneBody);
    
    const gutterWidth = 0.3;
    const gutterGeo = new THREE.BoxGeometry(gutterWidth, 0.1, LANE_LENGTH);
    const gutterMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

    [-1, 1].forEach(side => {
        const gutter = new THREE.Mesh(gutterGeo, gutterMat);
        gutter.position.set((LANE_WIDTH/2 + gutterWidth/2) * side, -BALL_RADIUS - 0.05, 0);
        scene.add(gutter);
        gutters.push(gutter);
        
        const gutterBody = new CANNON.Body({
            mass: 0,
            shape: new CANNON.Box(new CANNON.Vec3(gutterWidth/2, 0.05, LANE_LENGTH/2)),
            position: new CANNON.Vec3(gutter.position.x, gutter.position.y, gutter.position.z)
        });
        world.addBody(gutterBody);
        gutterBodies.push(gutterBody);
    });
}

function createBall() {
    const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 32, 32);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0x9500ff, roughness: 0.1, metalness: 0.75 });
    ball = new THREE.Mesh(ballGeo, ballMat);
    ball.castShadow = true;
    scene.add(ball);

    ballBody = new CANNON.Body({
        mass: 10,
        shape: new CANNON.Sphere(BALL_RADIUS),
        position: new CANNON.Vec3(0, 0, LANE_LENGTH / 2 - 1),
        material: world.materials.find(m => m.name === 'ballMaterial')
    });
    ballBody.linearDamping = 0.1; 
    ballBody.angularDamping = 0.1;
    world.addBody(ballBody);
}

function createPins() {
    const pinGeo = new THREE.CylinderGeometry(0.05, 0.03, PIN_HEIGHT, 16);
    const pinMat = new THREE.MeshStandardMaterial({ color: 0x00ff5e, roughness: 0.3, metalness: 0.2 });
    
    const pinPositions = [
        [0], [-0.1, 0.1], [-0.2, 0, 0.2], [-0.3, -0.1, 0.1, 0.3]
    ];
    
    pinPositions.forEach((row, rowIndex) => {
        row.forEach(posX => {
            const pin = new THREE.Mesh(pinGeo, pinMat);
            const zPos = HEAD_PIN_Z - rowIndex * 0.17;
            pin.position.set(posX, PIN_HEIGHT / 2 - BALL_RADIUS, zPos);
            pin.castShadow = true;
            pins.push(pin);
            scene.add(pin);
            
            const pinBody = new CANNON.Body({
                mass: 0.5,
                position: new CANNON.Vec3(pin.position.x, pin.position.y, pin.position.z),
                shape: new CANNON.Cylinder(0.05, 0.03, PIN_HEIGHT, 16),
                material: world.materials.find(m => m.name === 'pinMaterial')
            });
            
            pinBody.sleep();
            pinBodies.push(pinBody);
            world.addBody(pinBody);
        });
    });
}

function setupEventListeners() {
    window.addEventListener('resize', onWindowResize, false);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.getElementById('new-game-btn').addEventListener('click', newGame);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function onKeyDown(event) {
    if (event.code === 'ArrowLeft' && gameState === 'aiming') {
        aimDirection = -1;
    } else if (event.code === 'ArrowRight' && gameState === 'aiming') {
        aimDirection = 1;
    } else if (event.code === 'Space' && !spacebarPressed) {
        spacebarPressed = true;
        if (gameState === 'aiming') {
            startPowerMeter();
        } else if (gameState === 'powering') {
            throwBall();
        }
    }
}

function onKeyUp(event) {
     if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        aimDirection = 0;
    }
    if (event.code === 'Space') {
        spacebarPressed = false;
    }
}

function startPowerMeter() {
    if (gameState !== 'aiming') return;
    gameState = 'powering';
    power = 0;
    powerIncreasing = true;
    document.getElementById('power-meter-container').style.display = 'block';
    document.getElementById('instructions').innerText = 'Press SPACE again to throw!';
}

function throwBall() {
    if (gameState !== 'powering') return;
    gameState = 'rolling';
    const force = power * 5 + 10;
    const angle = ballBody.position.x * 0.1;
    
    ballBody.wakeUp();
    ballBody.velocity.set(Math.sin(angle) * force, 0, -Math.cos(angle) * force);
    ballBody.angularVelocity.set(-force, 0, 0);
    
    document.getElementById('power-meter-container').style.display = 'none';
    document.getElementById('instructions').innerText = '...';
    
    setTimeout(evaluateTurn, 5000); 
}

function evaluateTurn() {
    if (gameState !== 'rolling') return;
    
    let fallenThisThrow = 0;
    let currentFallenIndices = [];
    pinBodies.forEach((pinBody, i) => {
        const isDown = pinBody.quaternion.x > 0.3 || pinBody.quaternion.z > 0.3 || Math.abs(pinBody.position.y - (PIN_HEIGHT/2 - BALL_RADIUS)) > 0.1;
        if (isDown) {
            if (!pinsDownInFrame.includes(i)) {
                fallenThisThrow++;
            }
            currentFallenIndices.push(i);
        }
    });
    
    pinsDownInFrame = [...new Set([...pinsDownInFrame, ...currentFallenIndices])];

    processScore(fallenThisThrow);
}

function processScore(pinsKnocked) {
    if (!scores[frame - 1]) scores[frame - 1] = [];
    scores[frame - 1][ballInFrame - 1] = pinsKnocked;
    
    updateScoreboard();

    if (frame < 10) {
        if (ballInFrame === 1) {
            if (pinsKnocked === 10) {
                showMessage("STRIKE!", "text-cyan-300");
                setTimeout(nextFrame, 2000);
            } else {
                ballInFrame = 2;
                setTimeout(resetForSecondThrow, 2000);
            }
        } else { 
            const frameTotal = scores[frame - 1][0] + pinsKnocked;
            if (frameTotal === 10) {
                showMessage("SPARE!", "text-green-300");
            }
            setTimeout(nextFrame, 2000);
        }
    } 
    else { 
        if (ballInFrame === 1) {
            if (pinsKnocked === 10) {
                showMessage("STRIKE!", "text-cyan-300");
                ballInFrame++;
                setTimeout(resetForBonusThrow, 2000);
            } else {
                ballInFrame++;
                setTimeout(resetForSecondThrow, 2000);
            }
        } else if (ballInFrame === 2) {
            const firstBall = scores[9][0];
            if (firstBall === 10) {
                if (pinsKnocked === 10) showMessage("STRIKE!", "text-cyan-300");
                ballInFrame++;
                setTimeout(resetForBonusThrow, 2000);
            } else if (firstBall + pinsKnocked === 10) {
                showMessage("SPARE!", "text-green-300");
                ballInFrame++;
                setTimeout(resetForBonusThrow, 2000);
            } else {
                endGame();
            }
        } else {
            endGame();
        }
    }
}

function resetForSecondThrow() {
    resetBall();
    gameState = 'aiming';
}

function resetForBonusThrow() {
    resetBall();
    resetPins(); 
    pinsDownInFrame = [];
    gameState = 'aiming';
}

function nextFrame() {
    if (frame >= 10) {
        endGame();
        return;
    }
    frame++;
    ballInFrame = 1;
    pinsDownInFrame = [];
    resetBall();
    resetPins();
    gameState = 'aiming';
}

function endGame() {
    gameState = 'finished';
    updateScoreboard(); 
    const totalScore = calculateTotalScore();
    showMessage(`Game Over! Final Score: ${totalScore}`, "text-yellow-400");
    document.getElementById('instructions').innerText = 'Press "New Game" to play again!';
}

function newGame() {
    scores = [];
    frame = 1;
    ballInFrame = 1;
    pinsDownInFrame = [];
    initializeScoreboard();
    resetBall();
    resetPins();
    resetCamera();
    gameState = 'aiming';
    hideMessage();
    document.getElementById('instructions').innerText = 'Use ARROW KEYS to aim. Press SPACE to start power, and SPACE again to throw.';
}

function resetBall() {
    ballBody.velocity.set(0, 0, 0);
    ballBody.angularVelocity.set(0, 0, 0);
    ballBody.position.set(0, 0, LANE_LENGTH / 2 - 1);
    ballBody.quaternion.setFromAxisAngle(new CANNON.Vec3(0,1,0), 0);
    ballBody.sleep();
}

function resetPins() {
    pins.forEach(p => scene.remove(p));
    pinBodies.forEach(pb => world.removeBody(pb));
    pins = [];
    pinBodies = [];
    createPins(); 
}

function resetCamera() {
    camera.position.set(0, 1.5, LANE_LENGTH / 2 + 1.5);
    camera.lookAt(0, 0, 0);
}

function initializeScoreboard() {
    const scoreboard = document.getElementById('scoreboard-frames');
    scoreboard.innerHTML = '';
    for (let i = 1; i <= 10; i++) {
        const frameEl = document.createElement('div');
        frameEl.className = 'frame p-1 sm:p-2';
        frameEl.innerHTML = `
            <div class="text-xs sm:text-sm font-bold mb-1">${i}</div>
            <div class="flex justify-end bg-black bg-opacity-30 rounded-t">
                <div id="throw-${i}-1" class="throw-box"></div>
                <div id="throw-${i}-2" class="throw-box"></div>
                ${i === 10 ? '<div id="throw-10-3" class="throw-box"></div>' : ''}
            </div>
            <div id="frame-score-${i}" class="text-base sm:text-xl font-bold p-1 bg-black bg-opacity-30 rounded-b"></div>
        `;
        scoreboard.appendChild(frameEl);
    }
    document.getElementById('total-score').innerText = '0';
}

function getScoreSymbol(val, isFirstThrow, frameTotal) {
    if (val === undefined) return '';
    if (isFirstThrow && val === 10) return 'X';
    if (!isFirstThrow && frameTotal === 10) return '/';
    return val;
}

function updateScoreboard() {
    for(let i = 0; i < 10; i++) {
        const frameScores = scores[i] || [];
        const throw1 = frameScores[0];
        const throw2 = frameScores[1];
        const throw3 = frameScores[2];

        document.getElementById(`throw-${i+1}-1`).innerText = getScoreSymbol(throw1, true);
        if (i<9) {
            if(throw1 === 10) {
                 document.getElementById(`throw-${i+1}-2`).innerText = '';
            } else {
                 document.getElementById(`throw-${i+1}-2`).innerText = getScoreSymbol(throw2, false, throw1 + throw2);
            }
        } else { 
            document.getElementById(`throw-${i+1}-2`).innerText = getScoreSymbol(throw2, throw1 === 10, throw1+throw2);
            document.getElementById(`throw-10-3`).innerText = getScoreSymbol(throw3, throw1 === 10 || (throw1+throw2 === 10), throw2+throw3);
        }
    }

    let runningTotal = 0;
    for(let i=0; i < 10; i++) {
        const frameScore = getFrameScore(i);
        if (frameScore !== null) {
            runningTotal += frameScore;
            document.getElementById(`frame-score-${i+1}`).innerText = runningTotal;
        } else {
            document.getElementById(`frame-score-${i+1}`).innerText = '';
        }
    }
    document.getElementById('total-score').innerText = runningTotal;
}

function calculateTotalScore() {
    let total = 0;
     for (let i = 0; i < 10; i++) {
        const frameScore = getFrameScore(i);
        if (frameScore !== null) {
            total += frameScore;
        } else {
            break; 
        }
    }
    return total;
}

function getFrameScore(frameIndex) {
    if (!scores[frameIndex] || scores[frameIndex][0] === undefined) return null;
    const throw1 = scores[frameIndex][0];
    
    if (throw1 === 10) {
         if (frameIndex < 9) {
            const nextFrame = scores[frameIndex + 1];
            if (!nextFrame || nextFrame[0] === undefined) return null;
            if (nextFrame[0] === 10) {
                const frameAfterNext = scores[frameIndex + 2];
                if (frameIndex < 8 && (!frameAfterNext || frameAfterNext[0] === undefined)) return null;
                if(frameIndex === 8) {
                   if(!scores[9] || scores[9][1] === undefined) return null;
                   return 10 + 10 + scores[9][1];
                }
                return 10 + 10 + frameAfterNext[0];
            }
            if (nextFrame[1] === undefined) return null;
            return 10 + nextFrame[0] + nextFrame[1];
         } else { 
             if(scores[9][1] === undefined || scores[9][2] === undefined) return null;
             return 10 + scores[9][1] + scores[9][2];
         }
    }
    
    const throw2 = scores[frameIndex][1];
    if (throw2 === undefined) return null;

    if (throw1 + throw2 === 10) {
        if (frameIndex < 9) {
            const nextFrame = scores[frameIndex + 1];
            if (!nextFrame || nextFrame[0] === undefined) return null;
            return 10 + nextFrame[0];
        } else { 
            if(scores[9][2] === undefined) return null;
            return 10 + scores[9][2];
        }
    }

    return throw1 + throw2;
}

function showMessage(text, colorClass = "text-yellow-300") {
    const el = document.getElementById('message-box');
    const textEl = document.getElementById('message-text');
    textEl.innerText = text;
    textEl.className = `text-5xl md:text-7xl font-bold ${colorClass}`;
    el.style.opacity = '1';
    el.style.transform = 'scale(1)';
    setTimeout(hideMessage, 2000);
}

function hideMessage() {
    const el = document.getElementById('message-box');
    el.style.opacity = '0';
    el.style.transform = 'scale(0.95)';
}

const clock = new THREE.Clock();
function animate() {
    requestAnimationFrame(animate);
    const deltaTime = clock.getDelta();

    if(gameState === 'aiming' && aimDirection !== 0) {
        ballBody.position.x += aimDirection * 0.5 * deltaTime;
        if (ballBody.position.x > LANE_WIDTH / 2 - BALL_RADIUS) ballBody.position.x = LANE_WIDTH / 2 - BALL_RADIUS;
        if (ballBody.position.x < -LANE_WIDTH / 2 + BALL_RADIUS) ballBody.position.x = -LANE_WIDTH / 2 + BALL_RADIUS;
    }
    
    if (gameState === 'powering') {
        if (powerIncreasing) {
            power += 1.5 * deltaTime;
            if (power > 1) { power = 1; powerIncreasing = false; }
        } else {
            power -= 1.5 * deltaTime;
            if (power < 0) { power = 0; powerIncreasing = true; }
        }
        document.getElementById('power-meter-bar').style.width = `${power * 100}%`;
    }

    world.step(1 / 60, deltaTime, 3);

    ball.position.copy(ballBody.position);
    ball.quaternion.copy(ballBody.quaternion);

    pins.forEach((pin, i) => {
        if(pinBodies[i]) {
            pin.position.copy(pinBodies[i].position);
            pin.quaternion.copy(pinBodies[i].quaternion);
        }
    });
    
    if(gameState === 'rolling') {
        camera.position.x = ball.position.x * 0.3;
        camera.position.z = ball.position.z + 5;
        camera.lookAt(ball.position.x, ball.position.y, ball.position.z - 2);
    } else if (gameState === 'aiming' || gameState === 'powering') {
        resetCamera();
    }

    renderer.render(scene, camera);
}

init();

