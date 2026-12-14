"use strict";
// Web Audio API を使った効果音クラス（外部ファイル不要）
class SoundFX {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
    }
    ensureContext() {
        if (this.isMuted)
            return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
        return this.ctx;
    }
    // ハートを投げる音（シュッ・ポン）
    playShoot() {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.08);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.17);
    }
    // ヒット音（キュン！ゲージが増えるほど音程が上がる）
    playHit(currentScore) {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        const now = ctx.currentTime;
        const baseFreq = 523.25 + (currentScore / 10) * 35; // ド(C5)から徐々に上昇
        const notes = [baseFreq, baseFreq * 1.25]; // 長三度の可愛い和音
        notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + idx * 0.045;
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.22, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.26);
        });
    }
    // 外れた時の控えめな着弾音（ポコッ）
    playMiss() {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
    }
    // 100%恋に落ちた時のファンファーレ
    playClear() {
        const ctx = this.ensureContext();
        if (!ctx)
            return;
        const now = ctx.currentTime;
        const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5]; // C5 E5 G5 C6 E6
        melody.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const start = now + i * 0.09;
            osc.type = "triangle";
            osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.22, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.45);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(start);
            osc.stop(start + 0.46);
        });
    }
}
const sound = new SoundFX();
// DOM要素の取得
const bgHearts = document.getElementById("bg-hearts");
const startScreen = document.getElementById("start-screen");
const clearScreen = document.getElementById("clear-screen");
const imageInput = document.getElementById("image-input");
const demoBtn = document.getElementById("demo-btn");
const retryBtn = document.getElementById("retry-btn");
const muteBtn = document.getElementById("mute-btn");
const gameArea = document.getElementById("game-area");
const targetImg = document.getElementById("target");
const finalImage = document.getElementById("final-image");
const scoreText = document.getElementById("score-text");
const gaugeFill = document.getElementById("gauge-fill");
// ゲーム状態
let isPlaying = false;
let loveScore = 0;
const TARGET_SIZE = 120;
const FLIGHT_DURATION = 340; // 手前から奥へ着弾するまでの時間(ms)
// ターゲットの座標と動き（先読みしやすい滑らかな速度）
let targetX = 100;
let targetY = 150;
let vx = 3.2;
let vy = 2.6;
let swayPhase = 0;
let projectiles = [];
// 1. 背景のハート生成
function createBackgroundHearts(count) {
    const heartIcons = ["❤", "💖", "💕", "💗", "💓"];
    for (let i = 0; i < count; i++) {
        const span = document.createElement("span");
        span.className = "bg-heart";
        span.textContent = heartIcons[Math.floor(Math.random() * heartIcons.length)];
        span.style.left = `${Math.random() * 100}vw`;
        span.style.fontSize = `${16 + Math.random() * 28}px`;
        span.style.animationDuration = `${5 + Math.random() * 7}s`;
        span.style.animationDelay = `${Math.random() * 5}s`;
        bgHearts.appendChild(span);
    }
}
// お試し画像生成
function createDemoImageUrl() {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 200;
    const ctx = canvas.getContext("2d");
    if (ctx) {
        ctx.fillStyle = "#ffe5ec";
        ctx.fillRect(0, 0, 200, 200);
        ctx.font = "110px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🥰", 100, 108);
    }
    return canvas.toDataURL();
}
// 2. ゲーム開始
function startGame(imageUrl) {
    targetImg.src = imageUrl;
    finalImage.src = imageUrl;
    targetImg.style.display = "block";
    loveScore = 0;
    updateGauge();
    targetX = window.innerWidth / 2 - TARGET_SIZE / 2;
    targetY = window.innerHeight / 2 - TARGET_SIZE / 2;
    vx = (Math.random() > 0.5 ? 1 : -1) * 3.2;
    vy = (Math.random() > 0.5 ? 1 : -1) * 2.5;
    swayPhase = 0;
    projectiles.forEach((p) => p.el.remove());
    projectiles = [];
    startScreen.classList.add("hidden");
    clearScreen.classList.add("hidden");
    isPlaying = true;
}
function updateGauge() {
    scoreText.textContent = `${loveScore}`;
    gaugeFill.style.width = `${loveScore}%`;
}
// 着弾時の波紋リング
function spawnImpactRing(x, y, isHit) {
    const ring = document.createElement("div");
    ring.className = isHit ? "impact-ring hit" : "impact-ring";
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    gameArea.appendChild(ring);
    setTimeout(() => ring.remove(), 350);
}
// ヒット時の文字エフェクト
function spawnPopText(x, y) {
    const words = ["キュン♡", "+10%", "好き！", "ドキッ💓"];
    const text = document.createElement("div");
    text.className = "pop-text";
    text.textContent = words[Math.floor(Math.random() * words.length)];
    text.style.left = `${x}px`;
    text.style.top = `${y}px`;
    gameArea.appendChild(text);
    setTimeout(() => text.remove(), 750);
}
// 3. クリックした座標へ、手前から奥へハートを飛ばす
gameArea.addEventListener("click", (e) => {
    if (!isPlaying)
        return;
    // ミュートボタンなどのHUDクリックは無視
    if (e.target.closest(".hud"))
        return;
    sound.playShoot();
    const heartEl = document.createElement("div");
    heartEl.className = "projectile-heart";
    heartEl.textContent = "💖";
    heartEl.style.left = `${e.clientX}px`;
    heartEl.style.top = `${e.clientY}px`;
    gameArea.appendChild(heartEl);
    projectiles.push({
        el: heartEl,
        targetX: e.clientX,
        targetY: e.clientY,
        startTime: performance.now(),
        duration: FLIGHT_DURATION,
    });
});
// 4. メインループ
function gameLoop(now) {
    if (isPlaying) {
        const maxX = window.innerWidth - TARGET_SIZE - 20;
        const maxY = window.innerHeight - TARGET_SIZE - 20;
        const minX = 20;
        const minY = 95;
        // ターゲットの移動（基本の直線＋わずかなふわふわ揺れで先読みしやすく）
        swayPhase += 0.03;
        targetX += vx + Math.sin(swayPhase) * 0.6;
        targetY += vy + Math.cos(swayPhase * 0.8) * 0.6;
        // 画面端でなめらかに跳ね返る
        if (targetX <= minX || targetX >= maxX) {
            vx = -vx;
            targetX = Math.max(minX, Math.min(targetX, maxX));
        }
        if (targetY <= minY || targetY >= maxY) {
            vy = -vy;
            targetY = Math.max(minY, Math.min(targetY, maxY));
        }
        targetImg.style.left = `${targetX}px`;
        targetImg.style.top = `${targetY}px`;
        const centerX = targetX + TARGET_SIZE / 2;
        const centerY = targetY + TARGET_SIZE / 2;
        // 手前から奥へ飛ぶハートの更新
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            const t = Math.min(1, (now - p.startTime) / p.duration);
            // 奥へ行くほど急激に小さくなるイージング（遠近感の強調）
            const easeOut = 1 - Math.pow(1 - t, 2);
            const scale = 3.2 - easeOut * 2.55; // 3.2倍（手前） -> 0.65倍（奥）
            // クリック位置の少し下から放物線を描いて着弾点へ飛び込む演出
            const yFromBottom = (1 - easeOut) * 70;
            const arcLift = Math.sin(t * Math.PI) * -45;
            const offsetY = yFromBottom + arcLift;
            // 軽く回転させながら奥へ
            const rotate = (1 - t) * -20;
            p.el.style.transform = `translate(-50%, calc(-50% + ${offsetY}px)) scale(${scale}) rotate(${rotate}deg)`;
            p.el.style.opacity = `${Math.min(1, t * 4)}`; // 出現直後のチラつき防止
            // 奥の面に着弾した瞬間（t >= 1）に当たり判定！
            if (t >= 1) {
                p.el.remove();
                projectiles.splice(i, 1);
                const dist = Math.hypot(p.targetX - centerX, p.targetY - centerY);
                const hitRadius = TARGET_SIZE / 2 + 16; // 少し優しめの当たり判定
                if (dist <= hitRadius) {
                    // ヒット！
                    loveScore = Math.min(100, loveScore + 5);
                    updateGauge();
                    spawnImpactRing(p.targetX, p.targetY, true);
                    spawnPopText(centerX, targetY);
                    targetImg.classList.remove("hit");
                    void targetImg.offsetWidth;
                    targetImg.classList.add("hit");
                    if (loveScore >= 100) {
                        sound.playClear();
                        isPlaying = false;
                        targetImg.style.display = "none";
                        clearScreen.classList.remove("hidden");
                        break;
                    }
                    else {
                        sound.playHit(loveScore);
                    }
                }
                else {
                    // ミス（奥の壁に当たった演出）
                    sound.playMiss();
                    spawnImpactRing(p.targetX, p.targetY, false);
                }
            }
        }
    }
    requestAnimationFrame(gameLoop);
}
// イベントリスナー登録
imageInput.addEventListener("change", (e) => {
    const input = e.target;
    if (input.files && input.files[0]) {
        const objectUrl = URL.createObjectURL(input.files[0]);
        startGame(objectUrl);
    }
});
demoBtn.addEventListener("click", () => {
    startGame(createDemoImageUrl());
});
retryBtn.addEventListener("click", () => {
    clearScreen.classList.add("hidden");
    startScreen.classList.remove("hidden");
});
muteBtn.addEventListener("click", () => {
    sound.isMuted = !sound.isMuted;
    muteBtn.textContent = sound.isMuted ? "🔇" : "🔊";
});
// 初期化
createBackgroundHearts(50);
requestAnimationFrame(gameLoop);
