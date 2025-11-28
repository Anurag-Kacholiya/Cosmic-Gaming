# 🎳 Cosmic Bowling

A fully interactive **3D bowling game** built using **Three.js** and **Cannon.js**, featuring realistic physics, smooth gameplay, dynamic lighting, and a polished UI.

---

## 🚀 Features

* **Realistic 3D Gameplay**
  Full bowling alley simulation with ball physics, pin collisions, gutters, and lane interactions.

* **Smooth Controls**

  * Arrow Keys → Aim
  * Space → Start/stop power meter & throw the ball

* **Dynamic Scoring System**
  Complete 10-frame bowling logic with automatic strike/spare detection and a live scoreboard.

* **Polished UI/UX**
  Power meter, game messages (STRIKE!, SPARE!), responsive design, and a neon cosmic aesthetic.

* **Reset & Replay**
  One-click “New Game” button resets ball, pins, frame logic, and camera.

---

## 🛠️ Tech Stack

* **Three.js** – Rendering 3D environment and animations
* **Cannon.js** – Physics simulation (ball motion, pin collisions)
* **JavaScript (ES6)** – Game logic and controls
* **TailwindCSS** – UI styling
* **HTML & CSS** – Layout structure and overlay UI

---

## 📸 Gameplay Overview

* 3D bowling lane with pins arranged in standard formation
* Real-time camera follow during rolling
* Fog & lighting effects for a cosmic look
* Fully animated power meter
* Accurate scoring following bowling rules

---

## 🎮 Controls

| Action                         | Key       |
| ------------------------------ | --------- |
| Aim Left                       | ← Arrow   |
| Aim Right                      | → Arrow   |
| Start/Stop Power Meter & Throw | Space     |
| New Game                       | UI Button |

---

## 📂 Project Structure

```
📁 Cosmic-Bowling
├── index.html        # Main UI + canvas + overlay
├── style.css         # Styling & UI components
└── script.js         # Game logic + physics + 3D scene
```

---

## 🧠 How It Works (Internals)

* **Three.js** builds the bowling lane, ball, camera, pins, and lights.
* **Cannon.js** simulates physics (gravity, friction, collisions).
* Ball force is computed from the power meter.
* Pins are detected as “fallen” based on rotation & height.
* Each frame’s score is calculated (strike/spare/open frames).
* Camera smoothly follows the rolling ball for a more immersive feel.

---

## ▶️ Running the Game

Just open `index.html` in a browser.
(No build steps, no dependencies — everything loads via CDN.)

---

## 🧩 Future Improvements

* Sound effects for strikes/spares
* Better models for pins/ball
* Ball movement from left to right at the beginning to select the position to bowl.
* Multiplayer or score history

---

### Author 
- Anurag Kacholiya