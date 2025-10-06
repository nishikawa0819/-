// ==================== 初期設定・変数 ====================
const box = document.getElementById('box');
const startButton = document.getElementById('startButton');
const shield = document.getElementById('shield');
const blueShield = document.getElementById('blueShield');
// --- ここを追加（初期化直後：box / shield を box の子にしておく） ---
if (getComputedStyle(box).position === 'static') {
  // CSSで position が指定されていなければ相対配置にしておく（absolute 子の基準にするため）
  box.style.position = 'relative';
}
// shield 要素が box の外にあれば移動する（DOM上で一度だけ）
if (shield.parentElement !== box) box.appendChild(shield);
if (blueShield.parentElement !== box) box.appendChild(blueShield);
// --- boneContainer を box の子に作成（初期化時に一度だけ） ---
let boneContainer = document.getElementById('boneContainer');
if (!boneContainer) {
  boneContainer = document.createElement('div');
  boneContainer.id = 'boneContainer';
  // box と同じ座標原点にする
  boneContainer.style.position = 'absolute';
  boneContainer.style.left = '0';
  boneContainer.style.top = '0';
  boneContainer.style.width = '100%';
  boneContainer.style.height = '100%';
  boneContainer.style.pointerEvents = 'none'; // クリック等を邪魔しない
  box.appendChild(boneContainer);
}
// 🎵 BGMの再生時間を取得する関数
function getGameTime() {
  return bgm ? bgm.currentTime : 0;
}
// ----------------------------------------------------------------
let screenEffectSchedule = [];
let BACKGROUND_FLASH_SCHEDULE = [];
let BG_LINE_SCHEDULE = [];


let cx, cy;
let score = 0;
let hp = 99; // 最大HP
let gameRunning = true; // ゲームが動いているかのフラグ
let gameStartTime = null; // ← タイマー開始時刻
let combo = 0;
let maxCombo = 0;
let gameLoopRunning = false; // ゲームループが既に走っているか管理するフラグ
// ==================== デバッグモード（HOMEで切り替え / プレイ開始で固定） ====================
let debugMode = false;        // ホーム画面で選択する用
let currentDebugMode = false; // ゲーム開始時に固定する用

const debugButton = document.getElementById('debugButton');
const debugLabel  = document.getElementById('debugLabel');

debugButton.addEventListener('click', () => {
  debugMode = !debugMode;
  debugButton.src = debugMode ? "DEBUG1.png" : "DEBUG.png";

  // ✅ HOME画面でのラベル表示切替は削除！
   //debugLabel.style.display = debugMode ? "block" : "none";
});

// ==================== BGM管理 ====================
function playBGM(file) {
  if (bgm) {
    bgm.pause();
    bgm.currentTime = 0;
  }
  bgm = new Audio(file);
  bgm.loop = false;
  bgm.volume = 1.0;

  bgm.addEventListener("ended", () => {
    if (gameRunning) {
      showResultScreen("gameclear");
    }
  });

  bgm.play().catch(err => console.log("BGM再生エラー:", err));
}

function stopBGM() {
  if (bgm) {
    bgm.pause();
    bgm.currentTime = 0;
  }
}

const startScreen = document.getElementById('startScreen');
const startLogo = document.getElementById('startLogo');
const pressZ = document.getElementById('pressZ');
const homeScreen = document.getElementById('homeScreen');
const flashOverlay = document.getElementById('flashOverlay');
const homeBGM = document.getElementById("homeBGM"); // ← 追加

let startTriggered = false;

document.addEventListener('keydown', (e) => {
  if (startTriggered) return;
  if (e.key.toLowerCase() === 'z') {
    startTriggered = true;

    // Press Z 非表示
    pressZ.style.display = 'none';

    // GIF表示時の効果音
    const donSound = new Audio("donn.wav");
    donSound.play().catch(e => console.log("donn.wav再生エラー:", e));

    // GIF表示
    startLogo.src = 'ad2d151ec9bf13b.gif';
    startLogo.style.opacity = 1;

    // GIF表示時間（例: 12秒）
    setTimeout(() => {
      // ロゴ表示時の効果音
      const transformSound = new Audio("変身する音.wav");
      transformSound.play().catch(e => console.log("変身する音.wav再生エラー:", e));

      // ロゴに切り替え
      startLogo.src = 'ロゴイントロ.png';

      // 白フラッシュ表示
      flashOverlay.style.opacity = 1;
      setTimeout(() => {
        flashOverlay.style.opacity = 0;
      }, 100); // 白フラッシュは0.1秒

      // ロゴを少し拡大
      startLogo.classList.add('flashScale');

      // 0.5秒で元サイズに戻す
      setTimeout(() => {
        startLogo.classList.remove('flashScale');
      }, 500);

      // 1秒ほど表示してからフェードアウト
      setTimeout(() => {
        startLogo.style.transition = "opacity 1s ease";
        startLogo.style.opacity = 0;

        // フェードアウト後ホーム画面へ
        setTimeout(() => {
          startScreen.style.display = 'none';
          homeScreen.style.display = 'block';

          // ✅ ホームBGM再生開始
          homeBGM.volume = 0.5;
          homeBGM.currentTime = 0;
          homeBGM.play().catch(err => console.log("ホームBGM再生エラー:", err));

        }, 1000); // フェードアウト時間
      }, 1000); // 表示1秒
    }, 12000); // GIF表示時間
  }
});

// 追加：箱サイズの定数（使い回す）
const BOX_SHIELD_SIZE = 120; // 盾モード時の箱サイズ（px）
const BOX_DODGE_SIZE  = 250; // 回避モード時の箱サイズ（px）
// ---------- モード & 赤ソウル用変数 ----------
let gameMode = 'shield'; // 'shield'（盾モード）または 'dodge'（回避モード）
let soulX = 0, soulY = 0; // 回避モードで使うソウルの box 内座標
// === 赤ソウル滑らか移動用 ===
let soulSpeed = 4; // 速度（調整可）
const input = { up: false, down: false, left: false, right: false }; // 押下フラグ
// 骨画像の種類マップ
const BONE_IMAGES = {
  tiny: "bone極小.png",
  short: "bone短.png",
  normal: "bone普.png",
  long: "bone長.png",
  longest: "bone最長.png"
};
const BONE_SPEED = 6;       // 骨の基本速度（調整可）

// ==================== 骨パターン定義 ====================
const BONE_PATTERNS = {
  boneLeftToRightTop: {
    startX: -80,
    startY: 125,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: 125,
    speed: 8,
    rotate: 0,
    boneType: 'normal'
  },

  boneRightToLeftMiddle: {
    startX: box.clientWidth + 300, // 右外
    startY: -20,   // 中央より下
    endX: -100,
    endY: -20,
    speed: 8,
    rotate: 0,
    boneType: 'normal'
  },

  // 上から下に流れる骨
  boneTopToBottom: {
    startX: 45,  // 中央X
    startY: -250,  // 画面の上外から
    endX: 45,    // Xはそのまま
    endY: 250,    // 画面の下外まで
    speed: 8,
    rotate: 90,   // 骨を縦に向けたいなら 90
    boneType: 'normal'
  },

  // 下から上に流れる骨
  boneBottomToTop: {
    startX: 185,  // 中央X（微妙にずらしてもOK）
    startY: 250,  // 下の外から
    endX: 185,
    endY: -250,    // 上の外まで
    speed: 8,
    rotate: -90,  // 縦向き
    boneType: 'normal'
  },

  boneCenterToBottom: {
    startX: 300,
    startY: 170,   // 上側
    endX: box.clientWidth + -80, // 右外（動的に box 幅を使うのが安全）
    endY: 170,
    speed: 8,
    rotate: 0,
    boneType: 'normal'
  },

  boneCenterToTop: {
    startX: -80,
    startY: -50,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: -50,
    speed: 8,
    rotate: 0,
    boneType: 'normal'
  },

bone1: {
    startX: -80,
    startY: -75,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: -75,
    speed: 15,
    rotate: 0,
    boneType: 'longest'
  },

bone2: {
  startX: box.clientWidth + 300, // 右外からスタート
  startY: -75,                   // Yは同じ高さ
  endX: -80,                      // 左外まで移動
  endY: -75,                      // Yはそのまま
  speed: 15,
  rotate: 0,                    // 骨の向きを反転
  boneType: 'longest'
},

bone3: {
    startX: -80,
    startY: -75,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: -75,
    speed: 15,
    rotate: 0,
    boneType: 'long'
  },

bone4: {
  startX: box.clientWidth + 300, // 右外からスタート
  startY: -75,                   // Yは同じ高さ
  endX: -80,                      // 左外まで移動
  endY: -75,                      // Yはそのまま
  speed: 15,
  rotate: 0,                    // 骨の向きを反転
  boneType: 'long'
},

bone5: {
    startX: -80,
    startY: -75,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: -75,
    speed: 15,
    rotate: 0,
    boneType: 'short'
  },

bone6: {
  startX: box.clientWidth + 300, // 右外からスタート
  startY: -75,                   // Yは同じ高さ
  endX: -80,                      // 左外まで移動
  endY: -75,                      // Yはそのまま
  speed: 15,
  rotate: 0,                    // 骨の向きを反転
  boneType: 'short'
},

bone7: {
    startX: -80,
    startY: -75,   // 上側
    endX: box.clientWidth + 300, // 右外（動的に box 幅を使うのが安全）
    endY: -75,
    speed: 15,
    rotate: 0,
    boneType: 'tiny'
  },

bone8: {
  startX: box.clientWidth + 300, // 右外からスタート
  startY: -75,                   // Yは同じ高さ
  endX: -80,                      // 左外まで移動
  endY: -75,                      // Yはそのまま
  speed: 15,
  rotate: 0,                    // 骨の向きを反転
  boneType: 'tiny'
},
}

const positionsRed = {};
const positionsBlue = {};
const barrageSchedule = [];
let currentDirectionRed = 'up';
let currentDirectionBlue = 'up';

const projectiles = [];

// ==================== 一斉発光関数 ====================
function flashBackground() {
  const wrapper = document.getElementById('gameWrapper');
  wrapper.classList.remove('bg-flash');
  void wrapper.offsetWidth; // ← 強制リフローでアニメ再適用
  wrapper.classList.add('bg-flash');
}

function spawnBgLine({type, x, y, slide, color = 'white', thickness = 2}) {
  const line = document.createElement('div');
  line.classList.add('bg-line', type);

  line.style.backgroundColor = color;
  line.style.zIndex = 0; // 背景
  if (type === 'vertical') {
    line.style.width = thickness + 'px';
    line.style.left = x + 'px';
    line.style.top = '0px';
  } else {
    line.style.height = thickness + 'px';
    line.style.top = y + 'px';
    line.style.left = slide ? slide[0] + 'px' : '0px';
  }

  const wrapper = document.getElementById('gameWrapper');
  wrapper.insertBefore(line, wrapper.firstChild); // ← 最背面に追加
  bgLines.push(line);

  // 横スライドアニメーション
  if (type === 'horizontal' && slide) {
    line.animate(
      [
        { left: slide[0] + 'px' },
        { left: slide[1] + 'px' }
      ],
      { duration: 1000, easing: 'linear', fill: 'forwards' }
    );
  }

  // フェードアウト
  setTimeout(() => {
    line.classList.add('fade-out');
    line.addEventListener('transitionend', () => {
      line.remove();
      bgLines = bgLines.filter(l => l !== line);
    });
  }, 500);
}

function applyScreenEffect({ scale = 1, rotate = 0, flipX = false, flipY = false, shake = false, duration = 0.5 }) {
  const scaleX = flipX ? -1 : 1;
  const scaleY = flipY ? -1 : 1;
  
  // 基本変形
  gameWrapper.style.transform = `scale(${scale * scaleX}, ${scale * scaleY}) rotate(${rotate}deg)`;

  // 震動処理
  if (shake) {
    const startTime = performance.now();
    const originalStyle = gameWrapper.style.transform;
    function shakeFrame(now) {
      const elapsed = (now - startTime) / 1000;
      if (elapsed < duration) {
        const offsetX = (Math.random() - 0.5) * 10; // 横振動 ±5px
        const offsetY = (Math.random() - 0.5) * 10; // 縦振動 ±5px
        gameWrapper.style.transform = `${originalStyle} translate(${offsetX}px, ${offsetY}px)`;
        requestAnimationFrame(shakeFrame);
      } else {
        gameWrapper.style.transform = originalStyle; // 元に戻す
      }
    }
    requestAnimationFrame(shakeFrame);
  }
}

// 🔊 効果音を再生する関数
function playGasterChargeSound() {
  const sound = new Audio("ブラスターチャージ.wav");
  sound.play();
}

function playGasterFireSound() {
  const sound = new Audio("ブラスター放出.wav");
  sound.play();
}

function playShieldBlockSound() {
  const sound = new Audio("防御.wav");
  sound.play().catch(e => console.log("防御音エラー:", e));
}

// 警告マークの音
function playWarningSound() {
  const sound = new Audio("警告.wav");
  sound.volume = 1.0;
  sound.play().catch(e => console.log("警告音エラー:", e));
}

// 斬撃の音
function playSlashSound() {
  const sound = new Audio("斬撃.wav");
  sound.volume = 1.0;
  sound.play().catch(e => console.log("斬撃音エラー:", e));
}

// 点滅の音
function playFlashSound() {
  const sound = new Audio("チャ.wav"); // ファイル名はお好みで
  sound.volume = 1.0; // 必要なら調整
  sound.play().catch(e => console.log("点滅音エラー:", e));
}

function playSelectHoverSound() {
  const sound = new Audio("選択の音.wav");
  sound.play().catch(e => console.log("ホバー音エラー:", e));
}

function playSelectClickSound() {
  const sound = new Audio("選択を決める音.wav");
  sound.play().catch(e => console.log("クリック音エラー:", e));
}

let lastHoverTime = 0;
const hoverSoundCooldown = 150; // ms 単位

function initMenuButtonSounds() {
  document.querySelectorAll(".menu-button").forEach(button => {
    if (button.dataset.soundAttached) return;

    button.addEventListener("mouseenter", () => {
      const now = Date.now();
      if (now - lastHoverTime > hoverSoundCooldown) {
        playSelectHoverSound();
        lastHoverTime = now;
      }
    });

    button.addEventListener("click", () => {
      playSelectClickSound();
    });

    button.dataset.soundAttached = "true";
  });
}

window.addEventListener("DOMContentLoaded", () => {
  initMenuButtonSounds();
});

const screenEffectTriggered = new Array(screenEffectSchedule.length).fill(false);
const gameWrapper = document.getElementById('gameWrapper');
gameWrapper.style.transition = 'transform 0.5s ease-in-out';

let bgFlashIndex = 0;
let bgLines = [];
let bgLineIndex = 0;

// 曲データをまとめて管理（今は1曲だけ）
const songs = {
  megalovania: {
    name: "Megalovania",
    bgmFile: "Megalovania.mp3",
    schedule: [
//イントロ
      { time: 0.9, direction: 'up', type: 'red' },
      { time: 2.9, direction: 'down', type: 'blue' },
      { time: 4.9, direction: 'left', type: 'red' },
      { time: 6.9, direction: 'down', type: 'red' },
      { time: 7.2, direction: 'down', type: 'red' },
      { time: 7.4, direction: 'down', type: 'red' },
      { time: 9.0, direction: 'up', type: 'blue' },
      { time: 9.3, direction: 'up', type: 'blue' },
      { time: 9.5, direction: 'up', type: 'blue' },
      { time: 11.0, direction: 'right', type: 'red' },
      { time: 11.2, direction: 'right', type: 'red' },
      { time: 11.5, direction: 'right', type: 'red' },
      { time: 13.0, direction: 'left', type: 'blue' },
      { time: 13.2, direction: 'left', type: 'blue' },
      { time: 13.5, direction: 'left', type: 'blue' },
      { time: 14.9, direction: 'up', type: 'red' },
      { time: 15.2, direction: 'down', type: 'blue' },
      { time: 15.5, direction: 'left', type: 'red' },
      { time: 16.9, direction: 'right', type: 'blue' },
      { time: 17.1, direction: 'up', type: 'red' },
      { time: 17.4, direction: 'down', type: 'blue' },

      { time: 18.9, direction: 'right', type: 'blue' },
      { time: 19.2, direction: 'up', type: 'red' },
      { time: 19.5, direction: 'right', type: 'blue' },
      { time: 19.9, direction: 'left', type: 'red' },
      { time: 20.1, direction: 'down', type: 'blue' },
      { time: 20.4, direction: 'left', type: 'red' },

      { time: 20.9, direction: 'right', type: 'blue' },
      { time: 21.2, direction: 'up', type: 'red' },
      { time: 21.5, direction: 'right', type: 'blue' },
      { time: 21.9, direction: 'left', type: 'red' },
      { time: 22.1, direction: 'down', type: 'blue' },
      { time: 22.4, direction: 'left', type: 'red' },


//開始
      { time: 23.0, direction: 'left', type: 'gaster-left' },
      { time: 23.0, direction: 'right', type: 'gaster' },
      { time: 23.0, direction: 'right', type: 'blue' },
      { time: 23.2, direction: 'left',  type: 'red' },
      { time: 24.0, direction: 'right', type: 'blue' },
      { time: 24.2, direction: 'left',  type: 'red' },
      { time: 25.0, direction: 'right', type: 'blue' },
      { time: 25.2, direction: 'left',  type: 'red' },
      { time: 25.4, direction: 'down',  type: 'blue' },
      { time: 25.9, direction: 'left', type: 'blue' },
      { time: 26.1, direction: 'right',  type: 'red' },
      { time: 26.4, direction: 'up',  type: 'blue' },
      { time: 27.0, direction: 'right', type: 'blue' },
      { time: 27.2, direction: 'left',  type: 'red' },
      { time: 27.4, direction: 'down',  type: 'blue' },
      { time: 27.9, direction: 'left', type: 'blue' },
      { time: 28.1, direction: 'right',  type: 'red' },
      { time: 28.4, direction: 'up',  type: 'blue' },
      { time: 29.0, direction: 'right', type: 'blue' },
      { time: 29.2, direction: 'left',  type: 'red' },
      { time: 29.4, direction: 'down',  type: 'blue' },
      { time: 29.7, direction: 'right', type: 'gaster' },
      { time: 29.9, direction: 'left', type: 'blue' },
      { time: 30.1, direction: 'right',  type: 'red' },
      { time: 30.1, direction: 'right', type: 'gaster' },
      { time: 30.4, direction: 'up',  type: 'blue' },

      { time: 31.0, direction: 'left', type: 'blue' },
      { time: 31.2, direction: 'right', type: 'red' },
      { time: 31.4, direction: 'up', type: 'blue' },
      { time: 31.9, direction: 'left', type: 'red' },
      { time: 32.1, direction: 'right', type: 'blue' },
      { time: 32.4, direction: 'down', type: 'blue' },
      { time: 33.0, direction: 'left', type: 'blue' },
      { time: 33.2, direction: 'right', type: 'red' },
      { time: 33.4, direction: 'up', type: 'blue' },
      { time: 33.9, direction: 'left', type: 'red' },
      { time: 34.1, direction: 'right', type: 'blue' },
      { time: 34.4, direction: 'down', type: 'blue' },
      { time: 35.0, direction: 'left', type: 'blue' },
      { time: 35.2, direction: 'right', type: 'red' },
      { time: 35.4, direction: 'up', type: 'blue' },
      { time: 35.9, direction: 'left', type: 'red' },
      { time: 36.1, direction: 'right', type: 'blue' },
      { time: 36.4, direction: 'down', type: 'blue' },
      { time: 37.0, direction: 'left', type: 'blue' },
      { time: 37.2, direction: 'right', type: 'red' },
      { time: 37.4, direction: 'up', type: 'blue' },
      { time: 37.7, direction: 'left', type: 'gaster-left' },
      { time: 37.9, direction: 'left', type: 'red' },
      { time: 38.1, direction: 'left', type: 'gaster-left' },
      { time: 38.1, direction: 'right', type: 'blue' },
      { time: 38.4, direction: 'right', type: 'blue' },
      { time: 38.1, direction: 'right', type: 'blue' },
      { time: 38.4, direction: 'right', type: 'blue' },

      { time: 40.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
//場面切り替え
      { time: 40.5, type: 'switch', mode: 'dodge' },
      { time: 41.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 41.5, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 42.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 42.5, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 43.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 43.0, direction: 'left', type: 'gaster-left' },
      { time: 43.5, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 44.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 44.5, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 45.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 45.5, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      // スケジュール
      { time: 45.5, type: 'slash-warning', angle: 0, length: 400 },
      { time: 46.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 46.5, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 46.5, type: 'switch', mode: 'shield' },
      { time: 46.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
// 前半 red のみ
      { time: 47.0, direction: 'down',  type: 'red' },
      { time: 47.2, direction: 'right', type: 'red' },
      { time: 47.4, direction: 'left',  type: 'red' },
      { time: 48.0, direction: 'down',  type: 'red' },
      { time: 48.2, direction: 'right', type: 'red' },
      { time: 48.4, direction: 'left',  type: 'red' },
      { time: 49.0, direction: 'up',    type: 'red' },
      { time: 49.2, direction: 'right', type: 'red' },
      { time: 49.4, direction: 'down',  type: 'red' },
      { time: 50.0, direction: 'left',  type: 'red' },
      { time: 50.2, direction: 'up',    type: 'red' },
      { time: 50.4, direction: 'down',  type: 'red' },
      { time: 51.0, direction: 'right', type: 'red' },
      { time: 51.2, direction: 'up',    type: 'red' },
      { time: 51.4, direction: 'left',  type: 'red' },  
      { time: 52.0, direction: 'down',  type: 'red' },
      { time: 52.2, direction: 'right', type: 'red' },
      { time: 52.4, direction: 'up',    type: 'red' },
      { time: 53.0, direction: 'left',  type: 'red' },
      { time: 53.2, direction: 'up',    type: 'red' },
      { time: 53.4, direction: 'left',  type: 'red' },
      { time: 54.0, direction: 'up',    type: 'red' },
      { time: 54.2, direction: 'left',  type: 'red' },
      { time: 54.4, direction: 'right', type: 'red' },

      { time: 55.0, direction: 'down',  type: 'blue' },
      { time: 55.2, direction: 'right', type: 'blue' },
      { time: 55.4, direction: 'up',    type: 'blue' },
      { time: 56.0, direction: 'left',  type: 'blue' },
      { time: 56.2, direction: 'down',  type: 'blue' },
      { time: 56.4, direction: 'right', type: 'blue' },
      { time: 57.0, direction: 'up',    type: 'blue' },
      { time: 57.2, direction: 'left',  type: 'blue' },
      { time: 57.4, direction: 'right', type: 'blue' },
      { time: 58.0, direction: 'down',  type: 'blue' },
      { time: 58.2, direction: 'left',  type: 'blue' },
      { time: 58.4, direction: 'up',    type: 'blue' },
      { time: 59.0, direction: 'right', type: 'blue' },
      { time: 59.2, direction: 'down',  type: 'blue' },
      { time: 59.4, direction: 'left',  type: 'blue' },
      { time: 60.0, direction: 'right', type: 'blue' },
      { time: 60.2, direction: 'down',  type: 'blue' },
      { time: 60.4, direction: 'up',    type: 'blue' },
      { time: 61.0, direction: 'down',  type: 'blue' },
      { time: 61.2, direction: 'right', type: 'blue' },
      { time: 61.4, direction: 'up',    type: 'blue' },
      { time: 62.0, direction: 'left',  type: 'blue' },
      { time: 62.2, direction: 'down',  type: 'blue' },
      { time: 62.4, direction: 'right', type: 'blue' },
      { time: 63.0, direction: 'right', type: 'blue' },
      { time: 63.2, direction: 'down',  type: 'blue' },
      { time: 63.4, direction: 'left',  type: 'blue' },
      { time: 64.0, direction: 'right', type: 'blue' },
      { time: 64.2, direction: 'down',  type: 'blue' },
      { time: 64.4, direction: 'up',    type: 'blue' },
      { time: 65.0, direction: 'left',  type: 'blue' },
      { time: 65.2, direction: 'down',  type: 'blue' },
      { time: 65.4, direction: 'right', type: 'blue' },
      { time: 66.0, direction: 'right', type: 'red' },
      { time: 66.2, direction: 'right',  type: 'red' },
      { time: 66.4, direction: 'right',  type: 'red' },
      { time: 67.4, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 67.4, type: 'switch', mode: 'dodge' },
      { time: 68.0, type: 'bone', pattern: 'boneCenterToTop' },//間空き骨右から
      { time: 68.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 68.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 69.0, type: 'bone', pattern: 'boneLeftToRightTop' },//間空き骨右から
      { time: 69.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 69.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 70.0, type: 'bone', pattern: 'boneCenterToTop' },//間空き骨右から
      { time: 70.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 70.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 71.0, type: 'switch', mode: 'shield' },
      { time: 71.0, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      // 前半 red のみ（反転後）
      { time: 72.0, direction: 'up',    type: 'blue' },
      { time: 72.2, direction: 'left',  type: 'blue' },
      { time: 72.4, direction: 'right', type: 'blue' },
      { time: 73.0, direction: 'down',  type: 'blue' },
      { time: 73.2, direction: 'left',  type: 'blue' },
      { time: 73.4, direction: 'up',    type: 'blue' },
      { time: 74.0, direction: 'right', type: 'blue' },
      { time: 74.2, direction: 'down',  type: 'blue' },
      { time: 74.4, direction: 'up',    type: 'blue' },
      { time: 75.0, direction: 'left',  type: 'blue' },
      { time: 75.2, direction: 'down',  type: 'blue' },
      { time: 75.4, direction: 'right', type: 'blue' },  
      { time: 76.0, direction: 'up',    type: 'blue' },
      { time: 76.2, direction: 'left',  type: 'blue' },
      { time: 76.4, direction: 'down',  type: 'blue' },
      { time: 77.0, direction: 'right', type: 'blue' },
      { time: 77.2, direction: 'down',  type: 'blue' },
      { time: 77.4, direction: 'right', type: 'blue' },
      { time: 78.0, direction: 'down',  type: 'blue' },
      { time: 78.2, direction: 'right', type: 'blue' },
      { time: 78.4, direction: 'left',  type: 'blue' },

      { time: 79.0, direction: 'up',    type: 'red' },
      { time: 79.2, direction: 'left',  type: 'red' },
      { time: 79.4, direction: 'down',  type: 'red' },
      { time: 80.0, direction: 'right', type: 'red' },
      { time: 80.2, direction: 'up',    type: 'red' },
      { time: 80.4, direction: 'left',  type: 'red' },
      { time: 81.0, direction: 'down',  type: 'red' },
      { time: 81.2, direction: 'right', type: 'red' },
      { time: 81.4, direction: 'left',  type: 'red' },
      { time: 82.0, direction: 'up',    type: 'red' },
      { time: 82.2, direction: 'right', type: 'red' },
      { time: 82.4, direction: 'down',  type: 'red' },
      { time: 83.4, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 83.4, type: 'switch', mode: 'dodge' },
      { time: 84.0, type: 'bone', pattern: 'boneCenterToBottom' },//間空き骨左から
      { time: 84.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 84.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 85.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//間空き骨左から
      { time: 85.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 85.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 86.0, type: 'bone', pattern: 'boneCenterToBottom' },//間空き骨左から
      { time: 86.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 86.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 87.0, type: 'switch', mode: 'shield' },
      { time: 87.0, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      //切り替え
      { time: 88.0, direction: 'right', type: 'red' },
      { time: 88.2, direction: 'down',  type: 'blue' },
      { time: 88.4, direction: 'left',  type: 'red' },
      { time: 89.0, direction: 'right', type: 'red' },
      { time: 89.2, direction: 'up',    type: 'blue' },
      { time: 89.4, direction: 'left',  type: 'red' },
      { time: 90.0, direction: 'right', type: 'red' },
      { time: 90.2, direction: 'down',  type: 'blue' },
      { time: 90.4, direction: 'left',  type: 'red' },
      { time: 91.0, direction: 'right', type: 'red' },
      { time: 91.2, direction: 'up',    type: 'blue' },
      { time: 91.4, direction: 'left',  type: 'red' },
      { time: 92.0, direction: 'right', type: 'red' },
      { time: 92.2, direction: 'down',  type: 'blue' },
      { time: 92.4, direction: 'left',  type: 'red' },
      { time: 93.0, direction: 'right', type: 'red' },
      { time: 93.2, direction: 'up',    type: 'blue' },
      { time: 93.4, direction: 'left',  type: 'red' },
      { time: 93.7, direction: 'left',  type: 'gaster-left' },
      { time: 94.0, direction: 'left', type: 'red' },
      { time: 94.1, direction: 'left',  type: 'gaster-left' },
      { time: 94.2, direction: 'down',  type: 'blue' },
      { time: 94.4, direction: 'left',  type: 'red' },
      { time: 95.0, direction: 'left', type: 'red' },
      { time: 95.2, direction: 'up',    type: 'blue' },
      { time: 95.4, direction: 'left',  type: 'red' },

{ time: 96.0, direction: 'left',  type: 'red' },
{ time: 96.2, direction: 'up',    type: 'blue' },
{ time: 96.4, direction: 'right', type: 'red' },
{ time: 97.0, direction: 'left',  type: 'red' },
{ time: 97.2, direction: 'down',  type: 'blue' },
{ time: 97.4, direction: 'right', type: 'red' },
{ time: 98.0, direction: 'left',  type: 'red' },
{ time: 98.2, direction: 'up',    type: 'blue' },
{ time: 98.4, direction: 'right', type: 'red' },
{ time: 99.0, direction: 'left',  type: 'red' },
{ time: 99.2, direction: 'down',  type: 'blue' },
{ time: 99.4, direction: 'right', type: 'red' },
{ time: 100.0, direction: 'left',  type: 'red' },
{ time: 100.2, direction: 'up',    type: 'blue' },
{ time: 100.4, direction: 'right', type: 'red' },
{ time: 101.0, direction: 'left',  type: 'red' },
{ time: 101.2, direction: 'down',  type: 'blue' },
{ time: 101.4, direction: 'right', type: 'red' },
{ time: 101.6, direction: 'right', type: 'red' },
{ time: 101.7, direction: 'right', type: 'gaster' },
{ time: 102.0, direction: 'right', type: 'red' },
{ time: 102.1, direction: 'right', type: 'gaster' },
      { time: 102.2, direction: 'up',    type: 'blue' },
      { time: 102.4, direction: 'right',  type: 'red' },
      { time: 103.0, direction: 'right', type: 'red' },
      { time: 103.2, direction: 'down',    type: 'blue' },
      { time: 103.4, direction: 'left',  type: 'red' },
      { time: 104.0, direction: 'right', type: 'red' },
      { time: 104.2, direction: 'up',  type: 'blue' },
      { time: 104.4, direction: 'left',  type: 'red' },
      { time: 105.0, direction: 'right', type: 'red' },
      { time: 105.2, direction: 'down',    type: 'blue' },
      { time: 105.4, direction: 'left',  type: 'red' },
      { time: 106.0, direction: 'right', type: 'red' },
      { time: 106.2, direction: 'up',  type: 'blue' },
      { time: 106.4, direction: 'left',  type: 'red' },
      { time: 107.0, direction: 'right', type: 'red' },
      { time: 107.2, direction: 'down',  type: 'blue' },
      { time: 107.4, direction: 'left',  type: 'red' },
      { time: 108.0, direction: 'right', type: 'red' },
      { time: 108.2, direction: 'up',    type: 'blue' },
      { time: 108.4, direction: 'left',  type: 'red' },
      { time: 109.0, direction: 'right', type: 'red' },
      { time: 109.2, direction: 'down',    type: 'blue' },
      { time: 109.4, direction: 'left',  type: 'red' },
      { time: 109.7, direction: 'left',  type: 'gaster-left' },
      { time: 109.7, direction: 'right', type: 'gaster' },
      { time: 110.0, direction: 'right', type: 'red' },
      { time: 110.1, direction: 'left',  type: 'gaster-left' },
      { time: 110.1, direction: 'right', type: 'gaster' },
      { time: 110.1, direction: 'right', type: 'red' },
      { time: 110.2, direction: 'left',    type: 'blue' },
      { time: 110.4, direction: 'right',  type: 'red' },
      { time: 111.0, direction: 'left', type: 'blue' },
      { time: 111.2, direction: 'right',    type: 'red' },
      { time: 111.4, direction: 'left',  type: 'blue' },
      { time: 112.0, direction: 'right', type: 'red' },
      { time: 112.2, direction: 'left',    type: 'blue' },
      { time: 112.4, direction: 'right',  type: 'red' },
      { time: 113.0, direction: 'left', type: 'red' },
      { time: 113.2, direction: 'right',    type: 'blue' },
      { time: 113.4, direction: 'left',  type: 'red' },
      { time: 114.0, direction: 'right', type: 'red' },
      { time: 114.2, direction: 'left',    type: 'blue' },
      { time: 114.4, direction: 'right',  type: 'red' },
      { time: 115.0, direction: 'left', type: 'red' },
      { time: 115.2, direction: 'right',    type: 'blue' },
      { time: 115.4, direction: 'left',  type: 'red' },
      { time: 116.0, direction: 'right', type: 'red' },
      { time: 116.2, direction: 'left',    type: 'blue' },
      { time: 116.4, direction: 'right',  type: 'red' },
      { time: 117.0, direction: 'right', type: 'red' },
      { time: 117.2, direction: 'left',    type: 'blue' },
      { time: 117.4, direction: 'right',  type: 'red' },
      { time: 117.7, direction: 'left',  type: 'gaster-left' },
      { time: 117.7, direction: 'right', type: 'gaster' },
      { time: 118.0, direction: 'right', type: 'red' },
      { time: 118.1, direction: 'left',  type: 'gaster-left' },
      { time: 118.1, direction: 'right', type: 'gaster' },
      { time: 118.2, direction: 'left',    type: 'blue' },
      { time: 118.4, direction: 'right',  type: 'red' },
      { time: 119.0, direction: 'right', type: 'red' },
      { time: 119.2, direction: 'left',    type: 'blue' },
      { time: 119.4, direction: 'right',  type: 'red' },
      { time: 120.5, type: 'dark-flash', duration: 0.1 }, // 超速点滅

      { time: 120.5, type: 'switch', mode: 'dodge' },
      { time: 121.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 121.0, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 121.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 122.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 122.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 122.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 123.0, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 123.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 123.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 124.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 124.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 124.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 125.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 125.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 125.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 126.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 126.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 126.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 127.0, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 127.0, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 127.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 127.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 127.0, direction: 'left',  type: 'gaster-left' },
      { time: 127.0, direction: 'right', type: 'gaster' },
      { time: 127.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 127.5, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 128.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 128.5, type: 'slash-warning', angle: 0, length: 300 },
      { time: 129.0, type: 'slash-warning', angle: 90, length: 300 },
      { time: 129.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 129.5, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 130.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 130.5, direction: 'left',  type: 'gaster-left' },
      { time: 130.5, direction: 'right', type: 'gaster' },
      { time: 130.5, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 131.0, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 131.0, direction: 'left',  type: 'gaster-left' },
      { time: 131.0, direction: 'right', type: 'gaster' },
      { time: 132.5, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 133.0, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 133.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 133.5, direction: 'left',  type: 'gaster-left' },
      { time: 133.5, direction: 'right', type: 'gaster' },
      { time: 134.5, type: 'slash-warning', angle: 90, length: 300 },
      { time: 135.0, type: 'switch', mode: 'shield' },
      { time: 135.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 136.0, direction: 'right', type: 'blue' },
      { time: 136.2, direction: 'left',  type: 'red' },
      { time: 137.0, direction: 'right', type: 'blue' },
      { time: 137.2, direction: 'left',  type: 'red' },
      { time: 137.4, direction: 'down',  type: 'blue' },
      { time: 137.9, direction: 'left', type: 'blue' },
      { time: 138.1, direction: 'right',  type: 'red' },
      { time: 138.4, direction: 'up',  type: 'blue' },
      { time: 139.0, direction: 'right', type: 'blue' },
      { time: 139.2, direction: 'left',  type: 'red' },
      { time: 139.4, direction: 'down',  type: 'blue' },
      { time: 139.9, direction: 'left', type: 'blue' },
      { time: 140.1, direction: 'right',  type: 'red' },
      { time: 140.4, direction: 'up',  type: 'blue' },
      { time: 141.0, direction: 'right', type: 'blue' },
      { time: 141.2, direction: 'left',  type: 'red' },
      { time: 141.4, direction: 'down',  type: 'blue' },
      { time: 141.7, direction: 'right', type: 'gaster' },
      { time: 141.9, direction: 'left', type: 'blue' },
      { time: 142.1, direction: 'right',  type: 'red' },
      { time: 142.1, direction: 'right', type: 'gaster' },
      { time: 142.4, direction: 'up',  type: 'blue' },

      { time: 143.0, direction: 'left', type: 'blue' },
      { time: 143.2, direction: 'right', type: 'red' },
      { time: 143.4, direction: 'up', type: 'blue' },
      { time: 143.9, direction: 'left', type: 'red' },
      { time: 144.1, direction: 'right', type: 'blue' },
      { time: 144.4, direction: 'down', type: 'blue' },
      { time: 145.0, direction: 'left', type: 'blue' },
      { time: 145.2, direction: 'right', type: 'red' },
      { time: 145.4, direction: 'up', type: 'blue' },
      { time: 145.9, direction: 'left', type: 'red' },
      { time: 146.1, direction: 'right', type: 'blue' },
      { time: 146.4, direction: 'down', type: 'blue' },
      { time: 147.0, direction: 'left', type: 'blue' },
      { time: 147.2, direction: 'right', type: 'red' },
      { time: 147.4, direction: 'up', type: 'blue' },
      { time: 147.9, direction: 'left', type: 'red' },
      { time: 148.1, direction: 'right', type: 'blue' },
      { time: 148.4, direction: 'down', type: 'blue' },
      { time: 149.0, direction: 'left', type: 'blue' },
      { time: 149.2, direction: 'right', type: 'red' },
      { time: 149.4, direction: 'up', type: 'blue' },
      { time: 149.7, direction: 'left', type: 'gaster-left' },
      { time: 149.9, direction: 'left', type: 'red' },
      { time: 150.0, direction: 'up', type: 'blue' },
      { time: 150.0, direction: 'left', type: 'gaster-left' },
      { time: 150.3, direction: 'up', type: 'blue' },
      { time: 150.5, direction: 'up', type: 'blue' },
      { time: 151.1, direction: 'right', type: 'red' },
      { time: 151.3, direction: 'right', type: 'red' },
      { time: 151.5, direction: 'right', type: 'red' },
      { time: 153.0, direction: 'left', type: 'blue' },
      { time: 153.3, direction: 'left', type: 'blue' },
      { time: 153.5, direction: 'left', type: 'blue' },
      { time: 155.1, direction: 'down', type: 'red' },
      { time: 155.3, direction: 'down', type: 'red' },
      { time: 155.5, direction: 'down', type: 'red' },
      { time: 156.9, direction: 'up', type: 'red' },
      { time: 158.9, direction: 'down', type: 'blue' },
      { time: 160.9, direction: 'left', type: 'red' },
      { time: 162.9, direction: 'right', type: 'blue' },
      { time: 164.9, direction: 'up', type: 'red' },
      ],

bgLines: [
  // 0～8秒：縦線のみ、細め
  { time: 2000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 2200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 2400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 4000, type: 'vertical', x: 200, color: 'red', thickness: 2 },
  { time: 4200, type: 'vertical', x: 500, color: 'red', thickness: 2 },
  { time: 4400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 6000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 6200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 6400, type: 'vertical', x: 700, color: 'red', thickness: 2 },

  // 8秒～：徐々に太さアップ、横線も追加
  { time: 8000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 8200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 8400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 10000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 10200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 10400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 12000, type: 'vertical', x: 200, color: 'red', thickness: 4 },
  { time: 12200, type: 'vertical', x: 500, color: 'red', thickness: 4 },
  { time: 12400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 14000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 14200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 14400, type: 'vertical', x: 700, color: 'red', thickness: 4 },

  { time: 15000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 15200, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 15400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 16000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 16200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 16400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 17000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 17200, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 17400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 18000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 18200, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 18400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 19000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 19200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 19400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 20000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 20200, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 20400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 21000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 21200, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 21400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 23000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 23200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23200, type: 'vertical', x: 400, color: 'red', thickness: 6 },

  { time: 23400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 24000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 24200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 24400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 25000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 25200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 25400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 26000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 26200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 26400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 27000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 27200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 27400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 28000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 28200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 28400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 29000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 29200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 29400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 30000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 30200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 30400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 31000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 31200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 31400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 32000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 32200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 32400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 33000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 33200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 33400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 34000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 34200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 34400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 35000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 35200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 35400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 36000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 36200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 36400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 37000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 37200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 37400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 38000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 38200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 38400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 39000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 39200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 39400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 40000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 40000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 40000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 40200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 40200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 40200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 40400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 40400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 40400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 41000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 41200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 41400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 42000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 42200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 42400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 43000, type: 'vertical', x: 200, color: 'red', thickness: 4 },
  { time: 43200, type: 'vertical', x: 500, color: 'red', thickness: 4 },
  { time: 43400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 44000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 44200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 44400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 45000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 45200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 45400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 46000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 46200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 46400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 47000, type: 'vertical', x: 200, color: 'red', thickness: 4 },
  { time: 47200, type: 'vertical', x: 500, color: 'red', thickness: 4 },
  { time: 47400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 48000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 48200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 48400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 49000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 49200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 49400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 50000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 50200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 50400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 51000, type: 'vertical', x: 200, color: 'red', thickness: 4 },
  { time: 51200, type: 'vertical', x: 500, color: 'red', thickness: 4 },
  { time: 51400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 52000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 52200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 52400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 53000, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 53200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 53400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 54000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 54200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 54400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 55000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 55200, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 55400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 56000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 56200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 56400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 57000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 57200, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 57400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 58000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 58200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 58400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 59000, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 59200, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 59400, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 60000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 60200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 60400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 61000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 61200, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 61400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 62000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 62200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 62400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 63000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 63200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 63400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 64000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 64200, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 64400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 65000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 65200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 65400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 66000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 66200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 66400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 67000, type: 'vertical', x: 200, color: 'white', thickness: 4 },
  { time: 67200, type: 'vertical', x: 500, color: 'white', thickness: 4 },
  { time: 67400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 68000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 68200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 68400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 69000, type: 'vertical', x: 200, color: 'white', thickness: 4 },
  { time: 69200, type: 'vertical', x: 500, color: 'white', thickness: 4 },
  { time: 69400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 70000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 70200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 70400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 71000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 71200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 71400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 72000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 72200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 72400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 73000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 73200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 73400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 74000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 74200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 74400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 75000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 75200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 75400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 76000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 76200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 76400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 77000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 77200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 77400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 78000, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 78200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 78400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 79000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 79200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 79400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 80000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 80200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 80400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 81000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 81200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 81400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 82000, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 82200, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 82400, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 83000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 83200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 83400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 84000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 84200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 84400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 85000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 85200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 85400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 86000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 86200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 86400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 87000, type: 'vertical', x: 100, color: 'white', thickness: 4 },
  { time: 87200, type: 'vertical', x: 400, color: 'white', thickness: 4 },
  { time: 87400, type: 'vertical', x: 700, color: 'white', thickness: 4 },
  { time: 88000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 88200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 88400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 100000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 100000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 100200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 100200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 100400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 100400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 101000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 101000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 101200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 101200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 101400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 101400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 102000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 102000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 102200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 102200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 102400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 102400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 103000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 103000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 103200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 103200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 103400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 103400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 104000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 104000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 104200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 104200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 104400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 104400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 105000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 105000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 105200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 105200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 105400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 105400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 106000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 106000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 106200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 106200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 106400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 106400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 107000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 107000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 107200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 107200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 107400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 107400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 108000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 108000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 108200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 108200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 108400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 108400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 109000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 109000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 109200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 109200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 109400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 109400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 110000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 110000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 110200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 110200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 110400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 110400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 111000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 111000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 111200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 111200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 111400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 111400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 112000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 112000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 112200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 112200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 112400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 112400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 113000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 113000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 113200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 113200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 113400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 113400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 114000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 114000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 114200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 114200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 114400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 114400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 115000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 115000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 115200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 115200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 115400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 115400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 116000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 116000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 116200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 116200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 116400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 116400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 117000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 117000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 117200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 117200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 117400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 117400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 118000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 118000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 118200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 118200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 118400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 118400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 119000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 119000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 119200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 119200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 119400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 119400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 120000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 120000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 120000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 120200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 120200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 120200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 120400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 120400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 120400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 121000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 121000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 121000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 121200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 121200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 121200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 121400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 121400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 121400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 122000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 122000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 122000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 122200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 122200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 122200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 122400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 122400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 122400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 123000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 123000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 123000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 123200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 123200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 123200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 123400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 123400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 123400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 124000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 124000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 124000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 124200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 124200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 124200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 124400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 124400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 124400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 125000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 125000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 125000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 125200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 125200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 125200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 125400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 125400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 125400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 126000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 126000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 126000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 126200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 126200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 126200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 126400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 126400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 126400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 127000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 127000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 127000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 127200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 127200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 127200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 127400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 127400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 127400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 128000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 128000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 128000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 128200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 128200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 128200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 128400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 128400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 128400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 129000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 129000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 129000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 129200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 129200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 129200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 129400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 129400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 129400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 130000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 130000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 130000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 130200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 130200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 130200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 130400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 130400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 130400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 131000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 131000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 131000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 131200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 131200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 131200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 131400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 131400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 131400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 132000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 132000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 132000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 132200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 132200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 132200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 132400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 132400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 132400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 133000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 133000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 133000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 133200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 133200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 133200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 133400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 133400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 133400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 134000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 134000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 134000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 134200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 134200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 134200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 134400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 134400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 134400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 135000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 135000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 135000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 135200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 135200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 135200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 135400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 135400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 135400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 136000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 136000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 136000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 136200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 136200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 136200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 136400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 136400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 136400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 137000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 137000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 137000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 137200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 137200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 137200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 137400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 137400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 137400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 138000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 138000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 138000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 138200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 138200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 138200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 138400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 138400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 138400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 139000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 139000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 139000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 139200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 139200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 139200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 139400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 139400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 139400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 140000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 140000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 140000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 140200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 140200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 140200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 140400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 140400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 140400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 141000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 141000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 141000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 141200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 141200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 141200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 141400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 141400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 141400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 142000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 142000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 142000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 142200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 142200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 142200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 142400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 142400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 142400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 143000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 143000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 143000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 143200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 143200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 143200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 143400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 143400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 143400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 144000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 144000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 144000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 144200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 144200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 144200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 144400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 144400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 144400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 145000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 145000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 145000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 145200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 145200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 145200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 145400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 145400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 145400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 146000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 146000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 146000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 146200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 146200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 146200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 146400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 146400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 146400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 147000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 147000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 147000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 147200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 147200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 147200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 147400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 147400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 147400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 148000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 148000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 148000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 148200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 148200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 148200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 148400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 148400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 148400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 149000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 149000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 149000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 149200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 149200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 149200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 149400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 149400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 149400, type: 'vertical', x: 700, color: 'red', thickness: 6 },
  { time: 150000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 150200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 150400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 151000, type: 'vertical', x: 200, color: 'red', thickness: 2 },
  { time: 151200, type: 'vertical', x: 500, color: 'red', thickness: 2 },
  { time: 151400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 152000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 152200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 152400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 153000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 153200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 153400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 154000, type: 'vertical', x: 200, color: 'red', thickness: 2 },
  { time: 154200, type: 'vertical', x: 500, color: 'red', thickness: 2 },
  { time: 154400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 155000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 155200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 155400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 156000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 156200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 156400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 157000, type: 'vertical', x: 200, color: 'red', thickness: 2 },
  { time: 157200, type: 'vertical', x: 500, color: 'red', thickness: 2 },
  { time: 157400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 158000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 158200, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 158400, type: 'vertical', x: 700, color: 'red', thickness: 2 },
],

backgroundFlashes: [
  { time: 11000 },
  { time: 14000 },
  { time: 16000 },
  { time: 18000 },
  { time: 24000 },
  { time: 25000 },
  { time: 27000 },
  { time: 31000 },
  { time: 31500 },
  { time: 36000 },
  { time: 39000 },
  { time: 39500 },
  { time: 44000 },
  { time: 47000 },
  { time: 49500 },
  { time: 74000 },
  { time: 88000 },
  { time: 96000 },
  { time: 104000 },
  { time: 111000 },
  { time: 111500 },
  { time: 112000 },
  { time: 123600 },
  { time: 124000 },
  { time: 124300 },
  { time: 124700 },
],

screenEffects: [
  { time: 1, effect: { scale: 2.0 } }, 
  { time: 23, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 29, effect: { flipX: true } },           // 8秒で横反転
  { time: 30, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 37, effect: { flipX: true } },           // 8秒で横反転
  { time: 38, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 46, effect: { rotate: 180 } },           // 2秒で180度回転
  { time: 47, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 88, effect: { flipX: true } },           // 8秒で横反転
  { time: 93, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 95, effect: { flipX: true } },           // 8秒で横反転
  { time: 102, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 116, effect: { flipX: true } },           // 8秒で横反転
  { time: 117, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 120, effect: { scale: 2.0 } },
  { time: 127, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 133, effect: { flipX: true } },           // 8秒で横反転
  { time: 134, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 140, effect: { flipX: true } },   
  { time: 141, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
  { time: 148, effect: { flipX: true } },   
  { time: 149, effect: { scale: 1, rotate: 0, flipX: false, flipY: false } }, // 元に戻す
],
},
theWorldRevolving: {
name: "THE_WORLD_REVOLVING",
    bgmFile: "THE_WORLD_REVOLVING.mp3",
    schedule: [

      { time: 1.0, direction: 'left', type: 'blue' },
      { time: 1.3, direction: 'down', type: 'blue' },
      { time: 1.3, direction: 'right', type: 'gaster' },
      { time: 1.6, direction: 'up', type: 'red' },
      { time: 1.7, direction: 'right', type: 'gaster' },
      { time: 2.0, direction: 'up', type: 'red' },
      { time: 2.4, direction: 'up', type: 'red' },
      { time: 2.7, direction: 'right', type: 'red' },
      { time: 3.1, direction: 'down', type: 'red' },
      { time: 3.5, direction: 'left', type: 'red' },
      { time: 3.8, direction: 'down', type: 'red' },
      { time: 4.1, direction: 'right', type: 'red' },
      { time: 4.4, direction: 'up', type: 'blue' },
      { time: 4.7, direction: 'left', type: 'blue' },
      { time: 5.0, direction: 'down', type: 'blue' },
      { time: 5.3, direction: 'right', type: 'blue' },
      { time: 5.6, direction: 'up', type: 'blue' },
      { time: 5.9, direction: 'left', type: 'blue' },
      { time: 6.2, direction: 'down', type: 'blue' },
      { time: 6.3, direction: 'left', type: 'gaster-left' },
      { time: 6.5, direction: 'left', type: 'blue' },
      { time: 6.75, direction: 'left', type: 'gaster-left' },
      { time: 7.5, direction: 'up', type: 'red' },
      { time: 7.8, direction: 'up', type: 'red' },
      { time: 8.1, direction: 'right', type: 'red' },
      { time: 8.4, direction: 'down', type: 'red' },
      { time: 8.7, direction: 'left', type: 'red' },
      { time: 9.0, direction: 'down', type: 'red' },
      { time: 9.3, direction: 'right', type: 'red' },
      { time: 9.6, direction: 'up', type: 'red' },
      { time: 10.0, direction: 'up', type: 'red' },
      { time: 10.3, direction: 'right', type: 'red' },
      { time: 10.6, direction: 'down', type: 'red' },
      { time: 10.9, direction: 'left', type: 'red' },
      { time: 11.3, direction: 'down', type: 'red' },
      { time: 11.4, direction: 'right', type: 'gaster' },
      { time: 11.6, direction: 'right', type: 'red' },
      { time: 11.9, direction: 'left', type: 'blue' },
      { time: 11.9, direction: 'right', type: 'gaster' },
      { time: 12.3, direction: 'left', type: 'blue' },
      { time: 12.6, direction: 'down', type: 'blue' },
      { time: 12.9, direction: 'right', type: 'blue' },
      { time: 13.2, direction: 'up', type: 'blue' },
      { time: 13.6, direction: 'left', type: 'blue' },
      { time: 13.9, direction: 'down', type: 'blue' },
      { time: 14.2, direction: 'right', type: 'blue' },
      { time: 14.5, direction: 'up', type: 'blue' },
      { time: 14.8, direction: 'left', type: 'blue' },
      { time: 15.1, direction: 'down', type: 'blue' },
      { time: 15.4, direction: 'right', type: 'blue' },
      { time: 15.7, direction: 'up', type: 'blue' },
      { time: 16.0, direction: 'left', type: 'blue' },
      { time: 16.3, direction: 'down', type: 'blue' },
      { time: 16.5, direction: 'up', type: 'red' },
      { time: 17.0, direction: 'right', type: 'red' },
      { time: 17.6, direction: 'up', type: 'red' },
      { time: 18.0, direction: 'left', type: 'red' },
      { time: 18.4, direction: 'left', type: 'red' },
      { time: 18.5, direction: 'left', type: 'red' },
      { time: 18.6, direction: 'left', type: 'red' },

      { time: 19.1, direction: 'right', type: 'blue' },
      { time: 19.4, direction: 'up', type: 'blue' },
      { time: 19.8, direction: 'left', type: 'blue' },
      { time: 20.1, direction: 'down', type: 'blue' },
      { time: 20.4, direction: 'right', type: 'blue' },
      { time: 20.7, direction: 'up', type: 'blue' },
      { time: 21.0, direction: 'left', type: 'blue' },
      { time: 21.3, direction: 'down', type: 'blue' },

      { time: 21.7, direction: 'right', type: 'blue' },
      { time: 21.8, direction: 'right', type: 'blue' },
      { time: 21.9, direction: 'right', type: 'blue' },
      { time: 22.0, direction: 'right', type: 'blue' },
      { time: 22.2, direction: 'right', type: 'red' },

      { time: 22.3, direction: 'left', type: 'blue' },
      { time: 22.4, direction: 'left', type: 'blue' },
      { time: 22.5, direction: 'left', type: 'blue' },
      { time: 22.6, direction: 'left', type: 'blue' },
      { time: 22.8, direction: 'left', type: 'red' },

      { time: 22.9, direction: 'down', type: 'blue' },
      { time: 23.0, direction: 'down', type: 'blue' },
      { time: 23.1, direction: 'down', type: 'blue' },
      { time: 23.2, direction: 'down', type: 'blue' },
      { time: 23.4, direction: 'down', type: 'red' },

      { time: 23.5, direction: 'up', type: 'blue' },
      { time: 23.6, direction: 'up', type: 'blue' },
      { time: 23.7, direction: 'up', type: 'blue' },
      { time: 23.8, direction: 'up', type: 'blue' },
      { time: 24.0, direction: 'up', type: 'red' },

      { time: 24.3, direction: 'up', type: 'red' },
      { time: 24.6, direction: 'left', type: 'red' },
      { time: 24.9, direction: 'down', type: 'red' },
      { time: 25.2, direction: 'right', type: 'red' },
      { time: 25.6, direction: 'up', type: 'red' },
      { time: 25.9, direction: 'left', type: 'red' },
      { time: 26.2, direction: 'down', type: 'red' },
      { time: 26.5, direction: 'right', type: 'red' },

      { time: 26.8, direction: 'up', type: 'red' },
      { time: 26.9, direction: 'up', type: 'red' },
      { time: 27.0, direction: 'up', type: 'red' },
      { time: 27.1, direction: 'up', type: 'red' },
      { time: 27.2, direction: 'up', type: 'blue' },

      { time: 27.5, direction: 'down', type: 'red' },
      { time: 27.6, direction: 'down', type: 'red' },
      { time: 27.7, direction: 'down', type: 'red' },
      { time: 27.8, direction: 'down', type: 'red' },
      { time: 27.9, direction: 'down', type: 'blue' },

      { time: 28.1, direction: 'left', type: 'red' },
      { time: 28.2, direction: 'left', type: 'red' },
      { time: 28.3, direction: 'left', type: 'red' },
      { time: 28.4, direction: 'left', type: 'red' },
      { time: 28.5, direction: 'left', type: 'blue' },

      { time: 28.7, direction: 'right', type: 'red' },
      { time: 28.8, direction: 'right', type: 'red' },
      { time: 28.9, direction: 'right', type: 'red' },
      { time: 29.0, direction: 'right', type: 'red' },
      { time: 29.1, direction: 'right', type: 'blue' },

      { time: 29.4, direction: 'right', type: 'blue' },
      { time: 29.7, direction: 'up', type: 'blue' },
      { time: 30.0, direction: 'left', type: 'blue' },
      { time: 30.3, direction: 'down', type: 'blue' },
      { time: 30.6, direction: 'right', type: 'blue' },
      { time: 30.9, direction: 'up', type: 'blue' },
      { time: 31.2, direction: 'left', type: 'blue' },
      { time: 31.5, direction: 'down', type: 'blue' },

      { time: 31.8, direction: 'right', type: 'blue' },
      { time: 31.9, direction: 'right', type: 'blue' },
      { time: 32.0, direction: 'right', type: 'blue' },
      { time: 32.1, direction: 'right', type: 'blue' },
      { time: 32.3, direction: 'right', type: 'red' },

      { time: 32.4, direction: 'left', type: 'blue' },
      { time: 32.5, direction: 'left', type: 'blue' },
      { time: 32.6, direction: 'left', type: 'blue' },
      { time: 32.7, direction: 'left', type: 'blue' },
      { time: 32.8, direction: 'left', type: 'red' },

      { time: 32.9, direction: 'down', type: 'blue' },
      { time: 33.0, direction: 'down', type: 'blue' },
      { time: 33.1, direction: 'down', type: 'blue' },
      { time: 33.2, direction: 'down', type: 'blue' },
      { time: 33.4, direction: 'down', type: 'red' },

      { time: 33.5, direction: 'up', type: 'blue' },
      { time: 33.6, direction: 'up', type: 'blue' },
      { time: 33.7, direction: 'up', type: 'blue' },
      { time: 33.8, direction: 'up', type: 'blue' },
      { time: 34.0, direction: 'up', type: 'red' },


      { time: 34.3, direction: 'up', type: 'red' },
      { time: 34.6, direction: 'left', type: 'red' },
      { time: 34.9, direction: 'down', type: 'red' },
      { time: 35.2, direction: 'right', type: 'red' },
      { time: 35.6, direction: 'up', type: 'red' },
      { time: 35.9, direction: 'left', type: 'red' },
      { time: 36.2, direction: 'down', type: 'red' },
      { time: 36.5, direction: 'right', type: 'red' },

      { time: 36.8, direction: 'up', type: 'red' },
      { time: 36.9, direction: 'up', type: 'red' },
      { time: 37.0, direction: 'up', type: 'red' },
      { time: 37.1, direction: 'up', type: 'red' },
      { time: 37.2, direction: 'up', type: 'blue' },

      { time: 37.5, direction: 'down', type: 'red' },
      { time: 37.6, direction: 'down', type: 'red' },
      { time: 37.7, direction: 'down', type: 'red' },
      { time: 37.8, direction: 'down', type: 'red' },
      { time: 37.9, direction: 'down', type: 'blue' },

      { time: 38.1, direction: 'left', type: 'red' },
      { time: 38.2, direction: 'left', type: 'red' },
      { time: 38.3, direction: 'left', type: 'red' },
      { time: 38.4, direction: 'left', type: 'red' },
      { time: 38.5, direction: 'left', type: 'blue' },

      { time: 39.3, type: 'dark-flash', duration: 0.2 }, // 超速点滅
      { time: 39.3, type: 'switch', mode: 'dodge' },
      { time: 40.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 40.0, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 40.7, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 40.7, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 41.4, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 41.4, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 42.1, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 42.1, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 42.8, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 42.8, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 43.1, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 43.4, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 43.7, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 44.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 44.0, type: 'slash-warning', angle: 0, length: 400 },
      { time: 44.0, type: 'slash-warning', angle: 90, length: 400 },
      { time: 45.0, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 45.0, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 45.7, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 45.7, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 46.4, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 46.4, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 47.1, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 47.1, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 47.8, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨左右
      { time: 47.8, type: 'bone', pattern: 'boneLeftToRightTop' },//回転骨左右
      { time: 48.1, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 48.4, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 48.7, type: 'bone', pattern: 'boneTopToBottom' },//回転骨上下
      { time: 49.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨上下
      { time: 49.0, type: 'slash-warning', angle: 0, length: 400 },
      { time: 49.0, type: 'slash-warning', angle: 90, length: 400 },
{ time: 50.0, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 50.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 50.7, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 50.7, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 51.4, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 51.4, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 52.1, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 52.1, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 52.8, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 52.8, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ

{ time: 53.1, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨 左→右
{ time: 53.4, type: 'bone', pattern: 'boneLeftToRightTop' },   //回転骨 右→左
{ time: 53.7, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨 左→右
{ time: 54.0, type: 'bone', pattern: 'boneLeftToRightTop' },   //回転骨 右→左

      { time: 54.0, type: 'slash-warning', angle: 0, length: 400 },
      { time: 54.0, type: 'slash-warning', angle: 90, length: 400 },
{ time: 55.0, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 55.0, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 55.7, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 55.7, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 56.4, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 56.4, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 57.1, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 57.1, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ
{ time: 57.8, type: 'bone', pattern: 'boneTopToBottom' },//回転骨 下へ
{ time: 57.8, type: 'bone', pattern: 'boneBottomToTop' },//回転骨 上へ

{ time: 58.1, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨 左→右
{ time: 58.4, type: 'bone', pattern: 'boneLeftToRightTop' },   //回転骨 右→左
{ time: 58.7, type: 'bone', pattern: 'boneRightToLeftMiddle' },//回転骨 左→右
{ time: 59.0, type: 'bone', pattern: 'boneLeftToRightTop' },   //回転骨 右→左

      { time: 59.0, type: 'slash-warning', angle: 0, length: 400 },
      { time: 59.0, type: 'slash-warning', angle: 90, length: 400 },
      { time: 59.5, type: 'switch', mode: 'shield' },
      { time: 59.5, type: 'dark-flash', duration: 0.2 }, // 超速点滅

{ time: 60.0, direction: 'left', type: 'blue' },
{ time: 60.3, direction: 'down', type: 'blue' },
{ time: 60.4, direction: 'right', type: 'gaster' },
{ time: 60.6, direction: 'right', type: 'red' },
{ time: 60.9, direction: 'up', type: 'blue' },

{ time: 61.2, direction: 'left', type: 'blue' },
{ time: 61.5, direction: 'down', type: 'blue' },
{ time: 61.8, direction: 'left', type: 'red' },
{ time: 62.1, direction: 'up', type: 'blue' },

{ time: 62.4, direction: 'left', type: 'blue' },
{ time: 62.7, direction: 'down', type: 'blue' },
{ time: 62.8, direction: 'left', type: 'gaster-left' },
{ time: 63.3, direction: 'left', type: 'red' },
{ time: 63.6, direction: 'up', type: 'blue' },

{ time: 63.9, direction: 'left', type: 'blue' },
{ time: 64.2, direction: 'down', type: 'blue' },
{ time: 64.5, direction: 'left', type: 'red' },
{ time: 64.8, direction: 'up', type: 'blue' },

{ time: 65.1, direction: 'left', type: 'blue' },
{ time: 65.4, direction: 'down', type: 'blue' },
{ time: 65.5, direction: 'right', type: 'gaster' },
{ time: 66.0, direction: 'right', type: 'red' },
{ time: 66.3, direction: 'up', type: 'blue' },

{ time: 66.6, direction: 'left', type: 'blue' },
{ time: 66.9, direction: 'down', type: 'blue' },
{ time: 67.2, direction: 'left', type: 'red' },
{ time: 67.5, direction: 'up', type: 'blue' },

{ time: 67.8, direction: 'left', type: 'blue' },
{ time: 68.1, direction: 'down', type: 'blue' },
{ time: 68.2, direction: 'left', type: 'gaster-left' },
{ time: 68.7, direction: 'left', type: 'red' },
{ time: 69.0, direction: 'up', type: 'blue' },

{ time: 69.3, direction: 'left', type: 'blue' },
{ time: 69.6, direction: 'down', type: 'blue' },
{ time: 69.9, direction: 'left', type: 'red' },
{ time: 70.2, direction: 'up', type: 'blue' },

{ time: 70.5, direction: 'left', type: 'blue' },
{ time: 70.8, direction: 'down', type: 'blue' },
{ time: 70.9, direction: 'right', type: 'gaster' },
{ time: 71.4, direction: 'right', type: 'red' },
{ time: 71.7, direction: 'up', type: 'blue' },

{ time: 72.0, direction: 'left', type: 'blue' },
{ time: 72.3, direction: 'down', type: 'blue' },
{ time: 72.6, direction: 'left', type: 'red' },
{ time: 72.9, direction: 'up', type: 'blue' },

{ time: 73.2, direction: 'left', type: 'blue' },
{ time: 73.5, direction: 'down', type: 'blue' },
{ time: 73.6, direction: 'left', type: 'gaster-left' },
{ time: 74.1, direction: 'left', type: 'red' },
{ time: 74.4, direction: 'up', type: 'blue' },

{ time: 74.7, direction: 'left', type: 'blue' },
{ time: 75.0, direction: 'down', type: 'blue' },
{ time: 75.3, direction: 'left', type: 'red' },
{ time: 75.6, direction: 'up', type: 'blue' },

{ time: 75.9, direction: 'left', type: 'blue' },
{ time: 76.2, direction: 'down', type: 'blue' },
{ time: 76.3, direction: 'right', type: 'gaster' },
{ time: 76.8, direction: 'right', type: 'red' },
{ time: 77.1, direction: 'up', type: 'blue' },

{ time: 77.4, direction: 'left', type: 'blue' },
{ time: 77.7, direction: 'down', type: 'blue' },
{ time: 78.0, direction: 'left', type: 'red' },
{ time: 78.3, direction: 'up', type: 'blue' },

      { time: 78.3, direction: 'left', type: 'gaster-left' },
      { time: 78.6, direction: 'right', type: 'gaster' },
      { time: 78.9, direction: 'left', type: 'gaster-left' },
      { time: 79.2, direction: 'right', type: 'gaster' },
      { time: 79.6, direction: 'left', type: 'gaster-left' },

      { time: 81.2, direction: 'up', type: 'blue' },
      { time: 81.5, direction: 'left', type: 'blue' },
      { time: 81.8, direction: 'down', type: 'blue' },
      { time: 82.1, direction: 'right', type: 'blue' },
      { time: 82.2, direction: 'left', type: 'gaster-left' },
      { time: 82.5, direction: 'right', type: 'blue' },


      { time: 83.4, direction: 'up', type: 'blue' },
      { time: 83.7, direction: 'up', type: 'blue' },
      { time: 84.0, direction: 'left', type: 'blue' },
      { time: 84.3, direction: 'down', type: 'blue' },
      { time: 84.6, direction: 'right', type: 'blue' },
      { time: 84.6, direction: 'right', type: 'gaster' },
      { time: 84.9, direction: 'up', type: 'blue' },

      { time: 86.0, direction: 'up', type: 'blue' },
      { time: 86.3, direction: 'up', type: 'blue' },
      { time: 86.6, direction: 'left', type: 'blue' },
      { time: 86.9, direction: 'down', type: 'blue' },
      { time: 87.2, direction: 'right', type: 'blue' },
      { time: 87.2, direction: 'left', type: 'gaster-left' },
      { time: 87.5, direction: 'right', type: 'blue' },

      { time: 88.4, direction: 'up', type: 'blue' },
      { time: 88.7, direction: 'up', type: 'blue' },
      { time: 89.0, direction: 'left', type: 'blue' },
      { time: 89.3, direction: 'down', type: 'blue' },
      { time: 89.6, direction: 'right', type: 'blue' },
      { time: 89.6, direction: 'right', type: 'gaster' },
      { time: 89.9, direction: 'up', type: 'blue' },

      { time: 91.0, direction: 'up', type: 'blue' },
{ time: 91.3, direction: 'down', type: 'blue' },
{ time: 91.6, direction: 'right', type: 'blue' },
{ time: 91.9, direction: 'up', type: 'blue' },
{ time: 92.2, direction: 'left', type: 'blue' },
      { time: 92.2, direction: 'left', type: 'gaster-left' },
{ time: 92.5, direction: 'left', type: 'blue' },

{ time: 93.4, direction: 'down', type: 'blue' },
{ time: 93.7, direction: 'down', type: 'blue' },
{ time: 94.0, direction: 'right', type: 'blue' },
{ time: 94.3, direction: 'up', type: 'blue' },
{ time: 94.6, direction: 'left', type: 'blue' },
      { time: 94.6, direction: 'right', type: 'gaster' },
{ time: 94.9, direction: 'down', type: 'blue' },


      { time: 96.0, direction: 'up', type: 'blue' },
{ time: 96.3, direction: 'down', type: 'blue' },
{ time: 96.6, direction: 'right', type: 'blue' },
{ time: 96.9, direction: 'up', type: 'blue' },
{ time: 97.2, direction: 'left', type: 'blue' },
      { time: 97.2, direction: 'left', type: 'gaster-left' },
{ time: 97.5, direction: 'left', type: 'blue' },


{ time: 98.4, direction: 'down', type: 'blue' },
{ time: 98.7, direction: 'down', type: 'blue' },
{ time: 99.0, direction: 'right', type: 'blue' },
{ time: 99.3, direction: 'up', type: 'blue' },
{ time: 99.7, direction: 'left', type: 'blue' },

    ],
    screenEffects: [

    ],
    backgroundFlashes: [
  { time: 2500 },
  { time: 7500 },
  { time: 12500 },
  { time: 20000 },
  { time: 22500 },
  { time: 27500 },
  { time: 32500 },
  { time: 37500 },
  { time: 42500 },
  { time: 47500 },
  { time: 54500 },
  { time: 61500 },
  { time: 68000 },
  { time: 75500 },
  { time: 82500 },
  { time: 89500 },
  { time: 96500 },
  { time: 93500 },
  { time: 100500 },
    ],
   bgLines: [
  { time: 2000, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 2300, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 2600, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 2900, type: 'vertical', x: 200, color: 'red', thickness: 2 },
  { time: 3200, type: 'vertical', x: 500, color: 'red', thickness: 2 },
  { time: 3500, type: 'vertical', x: 700, color: 'red', thickness: 2 },
  { time: 3800, type: 'vertical', x: 100, color: 'red', thickness: 2 },
  { time: 4100, type: 'vertical', x: 400, color: 'red', thickness: 2 },
  { time: 4400, type: 'vertical', x: 700, color: 'red', thickness: 2 },

  // 8秒～：徐々に太さアップ、横線も追加
  { time: 4700, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 5000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 5300, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 5600, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 5900, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 6200, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 6500, type: 'vertical', x: 200, color: 'red', thickness: 4 },
  { time: 6800, type: 'vertical', x: 500, color: 'red', thickness: 4 },
  { time: 7100, type: 'vertical', x: 700, color: 'red', thickness: 4 },
  { time: 7400, type: 'vertical', x: 100, color: 'red', thickness: 4 },
  { time: 7700, type: 'vertical', x: 400, color: 'red', thickness: 4 },
  { time: 8000, type: 'vertical', x: 700, color: 'red', thickness: 4 },

  { time: 8300, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 8600, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 8900, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 9200, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 9500, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 9800, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 10100, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 10400, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 10700, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 11000, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 11300, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 11600, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 11900, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 12200, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 12500, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 12800, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 13100, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 13400, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 13700, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 14000, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 14300, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 14600, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 14900, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 15200, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 15500, type: 'vertical', x: 0,   color: 'red', thickness: 4 },
  { time: 15800, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 16100, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 16400, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 16700, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 17000, type: 'vertical', x: 0, color: 'red', thickness: 4 },
  { time: 17300, type: 'vertical', x: 300, color: 'red', thickness: 4 },
  { time: 17600, type: 'vertical', x: 600, color: 'red', thickness: 4 },
  { time: 17900, type: 'vertical', x: 0, color: 'red', thickness: 4 },

  { time: 20000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 20000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 20000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 20300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 20300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 20300, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 20600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 20600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 20600, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 20900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 20900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 20900, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 21200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 21200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 21200, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 21500, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 21500, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 21500, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 21800, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 21800, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 21800, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 22100, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 22100, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 22100, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 22400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 22400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 22400, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 22700, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 22700, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 22700, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 23000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 23300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23300, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 23600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23600, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 23900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 23900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 23900, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 24200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24200, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 24500, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24500, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24500, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 24800, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 24800, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 24800, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 25100, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25100, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25100, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 25400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25400, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 25700, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 25700, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 25700, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 26000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26000, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 26300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26300, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 26700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 26700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 26700, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 27000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27000, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 27300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27300, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 27600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27600, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 27900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 27900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 27900, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 28200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 28500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28500, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 28800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 28800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 28800, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 29100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29100, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 29400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29400, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 29700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 29700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 29700, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 30000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30000, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 30300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30300, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 30600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30600, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 30900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 30900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 30900, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 31200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 31500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31500, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 31800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 31800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 31800, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 32100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32100, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 32400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32400, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 32700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 32700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 32700, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 33000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33000, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 33300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33300, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 33600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33600, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 33900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 33900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 33900, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 34200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 34500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34500, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 34800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 34800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 34800, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 35100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35100, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 35400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35400, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 35700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 35700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 35700, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 36000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36000, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 36300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36300, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 36600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36600, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 36900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 36900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 36900, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 37200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37200, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 37500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37500, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 37800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 37800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 37800, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 38100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38100, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 38400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38400, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 38700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 38700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 38700, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 39000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39000, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 39300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39300, type: 'vertical', x: 400, color: 'red', thickness: 6 },
  { time: 39600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39600, type: 'vertical', x: 100, color: 'red', thickness: 6 },
  { time: 39900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 39900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 39900, type: 'vertical', x: 400, color: 'red', thickness: 6 },
 { time: 40000, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 40300, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 40600, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 40900, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 41200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 41500, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 41800, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 42100, type: 'vertical', x: 500, color: 'bule', thickness: 4 },
  { time: 42400, type: 'vertical', x: 700, color: 'bule', thickness: 4 },
  { time: 42700, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 43000, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 43300, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 43600, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 43900, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 44200, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 44500, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 44800, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 45100, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 45400, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 45700, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 46000, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 46300, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 46600, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 46900, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 47200, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 47500, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 47800, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 48100, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 48400, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 48700, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 49000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 49300, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 49600, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 49900, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 50200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 50500, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 50800, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 51100, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 51400, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 51700, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 52000, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 52300, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 52600, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 52900, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 53200, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 53500, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 53800, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 54100, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 54400, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 54700, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 55000, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 55300, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 55600, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 55900, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 56200, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 56500, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 56800, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 57100, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 57400, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 57700, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 58000, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 58300, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 58600, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 58900, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 59200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 59500, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 59800, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 60100, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 60400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 60700, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 61000, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 61300, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 61600, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 61900, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 62200, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 62500, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 62800, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 63100, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 63400, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 63700, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 64000, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 64300, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 64600, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 64900, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 65200, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 65500, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 65800, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 66100, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 66400, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 66700, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 67000, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 67300, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 67600, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 67900, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 68200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 68500, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 68800, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 69100, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 69400, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 69700, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 70000, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 70300, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 70600, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 70900, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 71200, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 71500, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 71800, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 72100, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 72400, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 72700, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 73000, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 73300, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 73600, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 73900, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 74200, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 74500, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 74800, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 75100, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 75400, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 75700, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 76000, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 76300, type: 'vertical', x: 300, color: 'blue', thickness: 4 },
  { time: 76600, type: 'vertical', x: 600, color: 'blue', thickness: 4 },
  { time: 76900, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 77200, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 77500, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 77800, type: 'vertical', x: 200, color: 'blue', thickness: 4 },
  { time: 78100, type: 'vertical', x: 500, color: 'blue', thickness: 4 },
  { time: 78400, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 78700, type: 'vertical', x: 100, color: 'blue', thickness: 4 },
  { time: 79000, type: 'vertical', x: 400, color: 'blue', thickness: 4 },
  { time: 79300, type: 'vertical', x: 700, color: 'blue', thickness: 4 },
  { time: 79600, type: 'vertical', x: 0,   color: 'blue', thickness: 4 },
  { time: 79900, type: 'vertical', x: 300, color: 'blue', thickness: 4 },

  { time: 80000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 80000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 80300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 80300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 80600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 80600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 80900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 80900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 81200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 81200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 81500, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 81500, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 81800, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 81800, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 82100, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 82100, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 82400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 82400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 82700, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 82700, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 83000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 83000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 83300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 83300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 83600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 83600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 83900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 83900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 84200, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 84200, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 84500, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 84500, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 84800, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 84800, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 85100, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 85100, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 85400, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 85400, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 85700, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 85700, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 86000, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 86000, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 86300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 86300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 86700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 86700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 87000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 87000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 87300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 87300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 87600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 87600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 87900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 87900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 88200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 88500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 88800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 88800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 89700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 89700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 90900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 90900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 91800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 91800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 92700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 92700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 93900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 93900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 94800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 94800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 95700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 95700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96300, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96300, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96600, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96600, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 96900, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 96900, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97200, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97200, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97500, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97500, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 97800, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 97800, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98100, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98100, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98400, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98400, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 98700, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 98700, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99000, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99000, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99300, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99300, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99600, type: 'horizontal', y: 300, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99600, type: 'horizontal', y: 600, slide: [800, -200], color: 'white', thickness: 4 },
  { time: 99900, type: 'horizontal', y: 100, slide: [-800, 200], color: 'white', thickness: 4 },
  { time: 99900, type: 'horizontal', y: 700, slide: [800, -200], color: 'white', thickness: 4 },
  
  ]
  }
};
let currentSong = null; // 選択中の曲データ

// ページ読み込み時にホームBGM再生
window.addEventListener("load", () => {
  homeBGM.volume = 0.5;
  homeBGM.loop = true;
  homeBGM.play().catch(err => console.log("自動再生ブロック:", err));
});

// スタートボタンに処理を追加
document.getElementById("startButton").addEventListener("click", () => {
  // 🔹 ホームBGMを停止
  if (!homeBGM.paused) {
    homeBGM.pause();
    homeBGM.currentTime = 0;
  }

  const selectedSong = document.getElementById("songSelect").value;

  // 曲データをセット
  currentSong = songs[selectedSong];
  barrageSchedule.length = 0; // 今のスケジュールをクリア
  barrageSchedule.push(...currentSong.schedule);

  // ホーム画面を消してゲーム開始
  document.getElementById("homeScreen").style.display = "none";

  // --- DEBUGボタン自動生成 ---
  (function createDebugUI() {
    if (document.getElementById('debugButton')) return;
    const debugBtn = document.createElement('img');
    debugBtn.id = 'debugButton';
    debugBtn.src = 'DEBUG.png';
    debugBtn.alt = 'Debug Mode';
    debugBtn.style.cursor = 'pointer';
    debugBtn.style.display = 'block';
    debugBtn.style.margin = '8px auto 0';
    debugBtn.style.width = '80px';

    const debugLabel = document.createElement('div');
    debugLabel.id = 'debugLabel';
    debugLabel.textContent = 'Debug Mode ON';
    debugLabel.style.marginTop = '6px';
    debugLabel.style.fontWeight = 'bold';
    debugLabel.style.color = 'red';
    debugLabel.style.textAlign = 'center';
    debugLabel.style.display = 'none';

    if (startButton && startButton.parentElement) {
      startButton.parentElement.insertBefore(debugBtn, startButton.nextSibling);
      startButton.parentElement.insertBefore(debugLabel, debugBtn.nextSibling);
    } else {
      document.body.appendChild(debugBtn);
      document.body.appendChild(debugLabel);
    }

    debugBtn.addEventListener('click', () => {
      debugMode = !debugMode;
      debugBtn.src = debugMode ? 'DEBUG1.png' : 'DEBUG.png';
      debugLabel.style.display = debugMode ? 'block' : 'none';
      console.log('DebugMode (HOME):', debugMode);
    });
  })();

  startGame();
});

let scheduleIndex = 0;

const projectilePool = [];  // 追加：使いまわす弾のプール

// プールから弾を取得（なければ作成）
function getProjectileFromPool() {
  if (projectilePool.length > 0) {
    return projectilePool.pop();
  }
  const projectileEl = document.createElement('img');
  projectileEl.classList.add('projectile');
  box.appendChild(projectileEl);
  return projectileEl;
}

// 弾を使い終わったらプールに戻す
function returnProjectileToPool(projectileEl) {
  projectileEl.style.display = 'none';
  projectilePool.push(projectileEl);
}

// ==================== シールド位置計算 ====================
function calcPositions() {
  const shieldW = shield.clientWidth, shieldH = shield.clientHeight;
  const soul = document.getElementById('soul');
  const sw = soul.clientWidth, sh = soul.clientHeight;
  const rw = shieldW / 2, rh = shieldH / 2;
  const srw = sw / 2, srh = sh / 2;
  const gapV = 20, gapH = 20;
  const offL = 30, offR = -30;

  positionsRed.up = { top: cy - srh - gapV - shieldH, left: cx - rw, rotate: 0 };
  positionsRed.down = { top: cy + srh + gapV, left: cx - rw, rotate: 180 };
  positionsRed.left = { top: cy - rh, left: cx - srw - gapH - shieldW + offL, rotate: 270 };
  positionsRed.right = { top: cy - rh, left: cx + srw + gapH + offR, rotate: 90 };

  const bW = blueShield.clientWidth, bH = blueShield.clientHeight;
  const brw = bW / 2, brh = bH / 2;
  positionsBlue.up = { top: cy - srh - gapV - bH, left: cx - brw, rotate: 0 };
  positionsBlue.down = { top: cy + srh + gapV, left: cx - brw, rotate: 180 };
  positionsBlue.left = { top: cy - brh, left: cx - srw - gapH - bW + offL, rotate: 270 };
  positionsBlue.right = { top: cy - brh, left: cx + srw + gapH + offR, rotate: 90 };
}
// ==================== シールド位置計算 ====================
function setShieldPosition(shieldElement, positionMap, direction) {
  const pos = positionMap[direction];
  shieldElement.style.top = pos.top + 'px';
  shieldElement.style.left = pos.left + 'px';
  shieldElement.style.transform = `rotate(${pos.rotate}deg)`;
}
// ==================== スコア表示更新 ====================
function updateScoreDisplay() {
  const scoreStr = score.toString().padStart(6, '0');
  const digits = scoreStr.split('');
  const scoreImages = document.querySelectorAll('#scoreDisplay img');
  digits.forEach((d, i) => {
    scoreImages[i].src = `${d}.png`;
    scoreImages[i].alt = d;
  });
}
// ==================== コンボ ====================
function updateComboDisplay() {
  const comboStr = combo.toString().padStart(3, '0');
  const digits = comboStr.split('');
  const comboDisplay = document.getElementById('comboDisplay');
  comboDisplay.innerHTML = ''; // リセット

  digits.forEach(d => {
    const img = document.createElement('img');
    img.src = `${d}.png`;
    img.alt = d;
    comboDisplay.appendChild(img);
  });

  if (combo > 0) {
    // いったん非表示にしてから再表示（連続更新でも動くようにするハック）
    comboDisplay.classList.remove('show');
    void comboDisplay.offsetWidth; // ← 再描画を強制

    // フェードイン
    comboDisplay.classList.add('show');

    // 1秒後にフェードアウト（調整可）
    setTimeout(() => {
      comboDisplay.classList.remove('show');
    }, 500);
  } else {
    comboDisplay.classList.remove('show'); // コンボ0なら即非表示
  }
}

function showJudgement(type) {
  const judgementDisplay = document.getElementById('judgementDisplay');
  const img = judgementDisplay.querySelector('img');
  img.src = `${type}.png`;
  img.alt = type;

  // いったん強制的に非表示にしてから再表示（連続判定でも動くように）
  judgementDisplay.classList.remove('show');
  void judgementDisplay.offsetWidth; // ← 再描画を強制するハック

  // フェードイン
  judgementDisplay.classList.add('show');

  // 0.5秒後にフェードアウト
  setTimeout(() => {
    judgementDisplay.classList.remove('show');
  }, 500);
}

// ==================== タイマー表示更新 ====================
function updateTimeDisplay() {
  if (!gameRunning) return; // ← これを最初に追加！
  const now = Date.now();
  const elapsedMs = now - gameStartTime;
  const elapsedSec = (elapsedMs / 1000).toFixed(2); // 小数点第2位まで

  // 数値を "000.00" 形式にする
  const [sec, frac] = elapsedSec.split('.');
  const paddedSec = sec.padStart(3, '0');
  const timeStr = paddedSec + '.' + frac;

  const digits = timeStr.split('');
  const timeImages = document.querySelectorAll('#timeDisplay img');

  digits.forEach((char, i) => {
    if (char === '.') {
      timeImages[i].src = 'slash.png';
      timeImages[i].alt = '/';
    } else {
      timeImages[i].src = `${char}.png`;
      timeImages[i].alt = char;
    }
  });
}

// ==================== HPバー更新 ====================
function updateHPBar() {
  const hpFill = document.getElementById('hpFill');
  const hpLost = document.getElementById('hpLost');
  const hpText = document.getElementById('hpText');

  hpFill.style.width = hp + '%';
  hpLost.style.width = (100 - hp) + '%';

  // HP画像数値表示更新
  const hpString = `${hp}/99`; // 例: "70/100"
  hpText.innerHTML = ''; // 画像を一度クリア

  [...hpString].forEach(char => {
    const img = document.createElement('img');
    img.src = char === '/' ? 'slash.png' : `${char}.png`;
    img.alt = char;
    img.style.width = '20px';
    img.style.imageRendering = 'pixelated';
    hpText.appendChild(img);
  });
}

// ==================== ソウルの当たり判定矩形取得 ====================
function getSoulRect() {
  const soul = document.getElementById('soul');
  const rect = soul.getBoundingClientRect();

  // ← 左右の当たり判定を5pxずつ内側に縮める
  return {
    top: rect.top,
    bottom: rect.bottom,
    left: rect.left + 10,   // ここを調整（数値を増やすと遅らせる）
    right: rect.right - 10, // 同様にこちらも
  };
}

// ==================== 矩形の重なり判定 ====================
function isOverlap(rect1, rect2) {
  return !(rect2.left > rect1.right ||
           rect2.right < rect1.left ||
           rect2.top > rect1.bottom ||
           rect2.bottom < rect1.top);
}
// ==================== 弾の生成 ====================
function spawnScheduledProjectile(direction, type, event = null) {
  if (!gameRunning) return;

  // スケジュールから来た「暗転」イベントを処理
  if (type === 'dark-flash' || type === 'dark') {
    // event があれば個別パラメータを取得できる（duration, opacity, times）
    const opts = {
      duration: (event && event.duration) ? event.duration : 250,
      opacity:  (typeof (event && event.opacity) === 'number') ? event.opacity : 0.85,
      times:    (event && event.times) ? event.times : 1
    };
    darkFlash(opts);
    return;
  }

    if (type === 'gaster-left') {
    spawnLeftGasterBlaster(); // ← あなたの元コードを呼び出す
    return;
  }

  if (type === 'gaster') {
    // ---------------- Gaster Blaster を生成 ----------------
    const gasterEl = document.createElement('img');
    gasterEl.src = 'GB太1.png';
    gasterEl.classList.add('gaster');
    gasterEl.style.position = 'absolute';
    gasterEl.style.width = '150px';
    gasterEl.style.zIndex = 10;
    box.appendChild(gasterEl);

    // 開始位置と中心
    const startX = 750;
    const centerX = box.clientWidth / 2 + 100;
    const centerY = box.clientHeight / 2 - 40;

    gasterEl.style.left = `${startX}px`;
    gasterEl.style.top = `${centerY}px`;
    gasterEl.style.transform = 'rotate(0deg)';
    gasterEl.style.transition = 'transform 1s ease-in-out, left 1s ease-in-out';

    // 移動開始
    requestAnimationFrame(() => {
      gasterEl.style.left = `${centerX}px`;
      gasterEl.style.transform = 'rotate(180deg)';
      playGasterChargeSound();
    });

    // ---------------- 発射（ビーム & エフェクト） ----------------
    setTimeout(() => {
      // 🔊 発射音
      playGasterFireSound();

      // 🔥 発射エフェクト（ここが②）
      const gasterRect = gasterEl.getBoundingClientRect();
      const boxRect = box.getBoundingClientRect();
      const effectX = gasterRect.left - boxRect.left + gasterEl.clientWidth;
      const effectY = gasterRect.top - boxRect.top + gasterEl.clientHeight / 2;
      showGasterFireEffect(effectX, effectY);

      // ---------------- ビーム生成 ----------------
      const beam = document.createElement('div');
      beam.classList.add('gaster-beam');
      beam.style.position = 'absolute';
      beam.style.width = '140px';
      beam.style.height = '40px';
      beam.style.backgroundColor = 'white';
      beam.style.transform = 'scaleX(-1)';
      beam.style.transformOrigin = 'left center';
      beam.style.opacity = '1';
      beam.style.zIndex = '5';
      box.appendChild(beam);

      const beamLeft = gasterRect.left - boxRect.left + gasterEl.clientWidth - 30;
      const beamTop = gasterRect.top - boxRect.top + gasterEl.clientHeight / 2 - 20;
      beam.style.left = `${beamLeft}px`;
      beam.style.top = `${beamTop}px`;

      // アニメーション用フレーム切替
      let frame = 0;
      const frames = ['GB太3.png', 'GB太5.png'];
      const fireInterval = setInterval(() => {
        gasterEl.src = frames[frame % frames.length];
        frame++;
      }, 100);

      const maxBeamLength = 2000;
      let shieldHit = false;
      let shieldHitLength = null;

      // ---------------- ビーム衝突判定 ----------------
      const collisionInterval = setInterval(() => {
        if (!beam) return;

        const beamRect = beam.getBoundingClientRect();
        const shieldRect = shield.getBoundingClientRect();
        const blueShieldRect = blueShield.getBoundingClientRect();
        const soulRect = getSoulRect();

        const intersects = (r1, r2) =>
          !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);

        // 盾に当たった場合
        if (!shieldHit && (intersects(beamRect, shieldRect) || intersects(beamRect, blueShieldRect))) {
          playShieldBlockSound();
          shieldHit = true;
          const targetRect = intersects(beamRect, shieldRect) ? shieldRect : blueShieldRect;
          const shieldCenterX = targetRect.left + targetRect.width / 2 - boxRect.left;
          shieldHitLength = shieldCenterX - beamLeft;
          beam.style.width = `${shieldHitLength}px`; // 盾まで短縮
          return;
        }

        // 最大長さまで伸ばす
        if (!shieldHit) beam.style.width = `${maxBeamLength}px`;

        // ソウルに当たった場合
if (intersects(beamRect, soulRect)) {
  // HP のみデバッグ時は減らさない（それ以外の演出は残す）
  if (!currentDebugMode) {
    hp = Math.max(0, hp - 1);
    updateHPBar();

    if (hp === 0) {
      stopBGM();
      gameRunning = false;
      soulBreakEffect(() => {
        showResultScreen();
      });
    }
  }
}
      }, 50);

      // ---------------- 退場アニメーション ----------------
      setTimeout(() => {
        gasterEl.style.transition = 'left 1s ease-in-out';
        const offscreenX = box.clientWidth + 680;
        gasterEl.style.left = `${offscreenX}px`;

        if (shieldHit && shieldHitLength !== null) {
          beam.style.left = 'auto';
          beam.style.right = `${box.clientWidth - (beamLeft + shieldHitLength)}px`;
          beam.style.transformOrigin = 'right center';
          beam.style.transition = 'width 1s linear, opacity 0.4s ease-in-out';
          const extendDistance = 600;
          beam.style.width = `${shieldHitLength + extendDistance}px`;
          beam.style.opacity = '0';
          setTimeout(() => {
            beam.style.transition = 'opacity 0.5s ease-out';
            beam.style.opacity = '0';
          }, 1000);
        } else {
          beam.style.transition = 'left 1s ease-in-out, opacity 1s ease-in-out';
          beam.style.left = `${offscreenX + gasterEl.clientWidth / 2}px`;
          beam.style.opacity = '0';
        }

  // 🔽 ここからフェードアウト
  beam.classList.add('fade-out');
        // クリーンアップ
        setTimeout(() => {
          clearInterval(fireInterval);
          clearInterval(collisionInterval);
          gasterEl.remove();
          beam.remove();
        }, 1200);
      }, 100);
    }, 1000);

    return;
  }

  // 赤/青弾は既存処理のまま
  const projectileEl = getProjectileFromPool();
  projectileEl.src = type === 'blue' ? 'Costume1.png' : 'Costume2.png';
  projectileEl.style.display = 'block';

  cx = box.clientWidth / 2;
  cy = box.clientHeight / 2;

  let startX, startY, vx = 0, vy = 0;

  switch (direction) {
    case 'up':
      startX = cx - 15;
      startY = -500;
      vy = 10;
      projectileEl.style.transform = 'rotate(270deg)';
      break;
    case 'down':
      startX = cx - 15;
      startY = box.clientHeight + 500;
      vy = -10;
      projectileEl.style.transform = 'rotate(90deg)';
      break;
    case 'left':
      startX = -500;
      startY = cy - 15;
      vx = 10;
      projectileEl.style.transform = 'scaleX(-1)';
      break;
    case 'right':
      startX = box.clientWidth + 500;
      startY = cy - 15;
      vx = -10;
      projectileEl.style.transform = 'none';
      break;
  }

  projectileEl.style.left = `${startX}px`;
  projectileEl.style.top = `${startY}px`;
  box.appendChild(projectileEl);

  projectiles.push({
    el: projectileEl,
    x: startX,
    y: startY,
    vx,
    vy,
    spawnSide: direction,
    type
  });
}

// 骨生成（完全指定パターン対応版）
function spawnBone(boneType = 'normal', direction = 'up', patternName = null) {
  if (!gameRunning) return;

  const bone = document.createElement('img');
  bone.classList.add('projectile', 'bone');
  bone.style.position = 'absolute';
  bone.style.imageRendering = 'pixelated';

  // 🔽 骨専用コンテナに追加
  const boneContainer = document.getElementById('boneContainer');
  boneContainer.appendChild(bone);

  // 画像切り替え
  bone.src = BONE_IMAGES[boneType] || BONE_IMAGES.normal;

  let startX, startY, endX, endY, vx = 0, vy = 0, rotate = 0, speed = BONE_SPEED;

  if (patternName && BONE_PATTERNS[patternName]) {
    // --- 完全指定パターンを使用 ---
    const pat = BONE_PATTERNS[patternName];
    startX = pat.startX;
    startY = pat.startY;
    endX = pat.endX;
    endY = pat.endY;
    speed = pat.speed;
    rotate = pat.rotate;
    bone.src = BONE_IMAGES[pat.boneType] || BONE_IMAGES.normal;

    // 速度ベクトルを計算
    const dx = endX - startX;
    const dy = endY - startY;
    const len = Math.sqrt(dx*dx + dy*dy);
    vx = (dx / len) * speed;
    vy = (dy / len) * speed;

  } else {
    // --- ランダム方向処理 ---
    if (direction === 'up') {
      startX = Math.random() * (box.clientWidth - 20);
      startY = -80;
      vy = BONE_SPEED;
      rotate = 180;
    } else if (direction === 'down') {
      startX = Math.random() * (box.clientWidth - 20);
      startY = box.clientHeight + 80;
      vy = -BONE_SPEED;
      rotate = 0;
    } else if (direction === 'left') {
      startX = -80;
      startY = Math.random() * (box.clientHeight - 40);
      vx = BONE_SPEED;
      rotate = 90;
    } else { // right
      startX = box.clientWidth + 80;
      startY = Math.random() * (box.clientHeight - 40);
      vx = -BONE_SPEED;
      rotate = -90;
    }
  }

  bone.style.left = `${startX}px`;
  bone.style.top = `${startY}px`;
  bone.style.transform = `rotate(${rotate}deg)`;

  projectiles.push({
    el: bone,
    x: startX,
    y: startY,
    vx,
    vy,
    spawnSide: direction,
    type: 'bone',
    boneType
  });

  // 🔊 ここで骨の効果音を再生
  playBoneSpawnSound();
}

// 骨出現の効果音
function playBoneSpawnSound() {
  const sound = new Audio("ほね出す音声.wav");
  sound.play().catch(e => console.log("骨出す音声エラー:", e));
}

// ==================== 左向き Gaster Blaster ====================
function spawnLeftGasterBlaster() {
  if (!gameRunning) return;

  const gasterEl = document.createElement('img');
  gasterEl.src = 'GB太1 (1).png'; // 左向き用画像
  gasterEl.classList.add('gaster');
  gasterEl.style.position = 'absolute';
  gasterEl.style.width = '150px';
  gasterEl.style.zIndex = 10;
  box.appendChild(gasterEl);

  const startX = -750; // 左から登場
  const centerX = box.clientWidth / 2 - 200;
  const centerY = box.clientHeight / 2 - 40;

  gasterEl.style.left = `${startX}px`;
  gasterEl.style.top = `${centerY}px`;
  gasterEl.style.transform = 'rotate(0deg)';
  gasterEl.style.transition = 'transform 1s ease-in-out, left 1s ease-in-out';

  requestAnimationFrame(() => {
    gasterEl.style.left = `${centerX}px`;
    gasterEl.style.transform = 'rotate(180deg)';
    playGasterChargeSound();
  });

  // 発射処理
  setTimeout(() => {
    playGasterFireSound();

    // 🔥 発射エフェクト（左向き）
    const gasterRect = gasterEl.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const effectX = gasterRect.left - boxRect.left; // 左端
    const effectY = gasterRect.top - boxRect.top + gasterEl.clientHeight / 2;
    showGasterFireEffect(effectX, effectY);

    // ---------------- ビーム生成 ----------------
    const beam = document.createElement('div');
    beam.classList.add('gaster-beam');
    beam.style.position = 'absolute';
    beam.style.width = '140px';
    beam.style.height = '40px';
    beam.style.backgroundColor = 'white';
    beam.style.transform = 'scaleX(1)'; // 左向き
    beam.style.transformOrigin = 'left center';
    beam.style.opacity = '1';
    beam.style.zIndex = '5';
    box.appendChild(beam);

    const beamLeft = gasterRect.left - boxRect.left - 140 + 220;
    const beamTop = gasterRect.top - boxRect.top + gasterEl.clientHeight / 2 - 20;
    beam.style.left = `${beamLeft}px`;
    beam.style.top = `${beamTop}px`;

    // アニメーション用フレーム切替
    let frame = 0;
    const frames = ['GB太3 (1).png', 'GB太5 (1).png'];
    const fireInterval = setInterval(() => {
      gasterEl.src = frames[frame % frames.length];
      frame++;
    }, 100);

    const maxBeamLength = 2000;
    let shieldHit = false;
    let shieldHitLength = null;

    // ---------------- ビーム衝突判定 ----------------
    const collisionInterval = setInterval(() => {
      if (!beam) return;

      const beamRect = beam.getBoundingClientRect();
      const shieldRect = shield.getBoundingClientRect();
      const blueShieldRect = blueShield.getBoundingClientRect();
      const soulRect = getSoulRect();

      const intersects = (r1, r2) =>
        !(r1.right < r2.left || r1.left > r2.right || r1.bottom < r2.top || r1.top > r2.bottom);

      if (!shieldHit && (intersects(beamRect, shieldRect) || intersects(beamRect, blueShieldRect))) {
        playShieldBlockSound();
        shieldHit = true;
        const targetRect = intersects(beamRect, shieldRect) ? shieldRect : blueShieldRect;
        const shieldCenterX = targetRect.left + targetRect.width / 2 - boxRect.left;
        shieldHitLength = shieldCenterX - beamLeft;
        beam.style.width = `${shieldHitLength}px`;
        return;
      }

      if (!shieldHit) beam.style.width = `${maxBeamLength}px`;

if (intersects(beamRect, soulRect)) {
  if (!currentDebugMode) {
    hp = Math.max(0, hp - 1);
    updateHPBar();
    if (hp === 0) {
      stopBGM();
      gameRunning = false;
      soulBreakEffect(() => {
        showResultScreen();
      });
    }
  }
}
    }, 50);

    // ---------------- 退場アニメーション ----------------
    setTimeout(() => {
      gasterEl.style.transition = 'left 1s ease-in-out';
      const offscreenX = -750;
      gasterEl.style.left = `${offscreenX}px`;

      if (shieldHit && shieldHitLength !== null) {
        beam.style.left = 'auto';
        beam.style.right = `${box.clientWidth - (beamLeft + shieldHitLength)}px`;
        beam.style.transformOrigin = 'right center';
        beam.style.transition = 'width 1s linear, opacity 0.4s ease-in-out';
        const extendDistance = 600;
        beam.style.width = `${shieldHitLength + extendDistance}px`;
        beam.style.opacity = '0';
      } else {
        beam.style.transition = 'left 1s ease-in-out, opacity 1s ease-in-out';
        beam.style.left = `${offscreenX}px`;
        beam.style.opacity = '0';
      }

      beam.classList.add('fade-out');
      setTimeout(() => {
        clearInterval(fireInterval);
        clearInterval(collisionInterval);
        gasterEl.remove();
        beam.remove();
      }, 1200);
    }, 100);
  }, 1000);
}

// --- 赤ソウルを箱の中央に完全リセットして、dodge用の変数も正しくセットする ---
function resetSoulForDodge() {
  const soul = document.getElementById('soul');

  // 念のため soul を box の子にしておく
  if (soul.parentElement !== box) box.appendChild(soul);

  // まず見た目上は中央に（% + translate）でセンタリング
  soul.style.position = 'absolute';
  soul.style.left = '50%';
  soul.style.top = '50%';
  soul.style.transform = 'translate(-50%, -50%)';

  // ここでレイアウトが反映されるのを待ってから
  // 実際のピクセル座標（soulX/soulY）を計算して、dodge移動で使うようにする
  requestAnimationFrame(() => {
    const boxRect = box.getBoundingClientRect();
    const soulRect = soul.getBoundingClientRect();

    // soulX/soulY は box 内の左上からのピクセル座標にする
    soulX = (boxRect.width - soulRect.width) / 2;
    soulY = (boxRect.height - soulRect.height) / 2;

    // pixel で制御するため transform を外して left/top を px に置き換える
    soul.style.transform = '';
    soul.style.left = `${soulX}px`;
    soul.style.top = `${soulY}px`;
  });
}
function switchToDodgeMode() {
  if (gameMode === 'dodge') return;
  gameMode = 'dodge';

  shield.style.display = 'none';
  blueShield.style.display = 'none';

  const soul = document.getElementById('soul');
  soul.src = 'red_soul.png';
  soul.style.position = 'absolute';
  soul.style.transform = ''; // transform リセット

  box.style.width = '250px';
  box.style.height = '250px';

  // ← 毎回中央にリセット
  soulX = (box.clientWidth - soul.clientWidth) / 2;
  soulY = (box.clientHeight - soul.clientHeight) / 2;
  soul.style.left = `${soulX}px`;
  soul.style.top = `${soulY}px`;

  cx = box.clientWidth / 2;
  cy = box.clientHeight / 2;
  calcPositions();

  // ↓ ここは削除
  // requestAnimationFrame(updateDodge);
}

function switchToShieldMode() {
  if (gameMode === 'shield') return;
  gameMode = 'shield';

  // dodge の押下フラグクリア
  input.up = input.down = input.left = input.right = false;

  box.style.width = BOX_SHIELD_SIZE + 'px';
  box.style.height = BOX_SHIELD_SIZE + 'px';

  if (shield.parentElement !== box) box.appendChild(shield);
  if (blueShield.parentElement !== box) box.appendChild(blueShield);

  const soul = document.getElementById('soul');
  soul.src = 'Soul.png'; // ← 緑ソウル
  soul.style.position = 'absolute';
  soul.style.left = '50%';
  soul.style.top = '50%';
  soul.style.transform = 'translate(-50%, -50%)';

  soulX = (box.clientWidth - soul.clientWidth) / 2;
  soulY = (box.clientHeight - soul.clientHeight) / 2;

  shield.style.display = 'block';
  blueShield.style.display = 'block';

  requestAnimationFrame(() => {
    calcPositions();
    setShieldPosition(shield, positionsRed, currentDirectionRed);
    setShieldPosition(blueShield, positionsBlue, currentDirectionBlue);
  });
}

function soulBreakEffect(callback) {
    const soul = document.getElementById('soul');
    const boxRect = box.getBoundingClientRect();
    const soulRect = soul.getBoundingClientRect();

    // 元のソウルを非表示
    soul.style.display = 'none';

    // 🔊 ソウル割れる音を再生
    const breakSound = new Audio("ソウル割れる音.wav");
    breakSound.play().catch(e => console.log("ソウル割れる音エラー:", e));

    // 「割れたソウル」を同じ位置・サイズで表示
    const brokenSoul = document.createElement('img');
    brokenSoul.src = 'ソウル割れた.png';
    brokenSoul.style.position = 'absolute';
    brokenSoul.style.left = `${soulRect.left - boxRect.left}px`;
    brokenSoul.style.top = `${soulRect.top - boxRect.top}px`;
    brokenSoul.style.width = `${soulRect.width}px`;
    brokenSoul.style.height = `${soulRect.height}px`;
    brokenSoul.style.zIndex = 20;
    box.appendChild(brokenSoul);

    // 少し時間を置いて破片演出に移行
    setTimeout(() => {
        brokenSoul.remove();

        // 🔊 破片飛散音を再生
        const vanishSound = new Audio("ソウル消滅する音.wav");
        vanishSound.play().catch(e => console.log("ソウル消滅音エラー:", e));

        const numPieces = 8;
        for (let i = 0; i < numPieces; i++) {
            const piece = document.createElement('div');
            piece.style.position = 'absolute';
            piece.style.width = `${soulRect.width / 4}px`;
            piece.style.height = `${soulRect.height / 4}px`;
            piece.style.backgroundImage = 'url(ソウル割れた.png)';
            piece.style.backgroundSize = 'cover';
            piece.style.left = `${soulRect.left - boxRect.left + soulRect.width / 2 - soulRect.width / 8}px`;
            piece.style.top = `${soulRect.top - boxRect.top + soulRect.height / 2 - soulRect.height / 8}px`;
            piece.style.zIndex = 25;
            piece.style.transition = 'transform 0.5s ease-out, opacity 0.5s ease-out';
            box.appendChild(piece);

            // 少し遅らせて transform を反映
            setTimeout(() => {
                const angle = Math.random() * 2 * Math.PI;
                const distance = 50 + Math.random() * 50;
                const targetX = Math.cos(angle) * distance;
                const targetY = Math.sin(angle) * distance;

                piece.style.transform = `translate(${targetX}px, ${targetY}px)`;
                piece.style.opacity = '0';
            }, 20);

            // 破片削除
            setTimeout(() => piece.remove(), 520);
        }

        // 破片演出が終わったら結果画面
        if (callback) setTimeout(() => callback(), 520);

    }, 2000); // 割れたソウル表示時間
}

// ==================== 結果画面表示 ====================
// ------------------ 強固な showResultScreen（差し替え用） ------------------
function showResultScreen(type = "gameover") {
  showCustomCursor();
  document.body.style.cursor = 'default';
  gameRunning = false;

  const resultScreen = document.getElementById("resultScreen");
  resultScreen.classList.remove("hidden");

  // スコア
  const scoreDigits = document.getElementById("scoreDigits");
  scoreDigits.innerHTML = '';
  String(score).split('').forEach(d => {
    const img = document.createElement('img');
    img.src = `${d}.png`;
    img.alt = d;
    scoreDigits.appendChild(img);
  });

  // コンボ
  const comboDigits = document.getElementById("comboDigits");
  comboDigits.innerHTML = '';
  String(maxCombo).split('').forEach(d => {
    const img = document.createElement('img');
    img.src = `${d}.png`;
    img.alt = d;
    comboDigits.appendChild(img);
  });

  const gameOverImage = document.getElementById("gameOverImage");
  const oldRetryButton = document.getElementById("retryButton");
  const retryImg = document.getElementById("retryImg");

  // --- 1) 古いイベントリスナーを確実に消す（cloneNodeでイベントを除去） ---
  let retryButton = oldRetryButton;
  if (oldRetryButton && oldRetryButton.parentNode) {
    const clone = oldRetryButton.cloneNode(true); // 子要素は複製するがイベントは複製されない
    oldRetryButton.parentNode.replaceChild(clone, oldRetryButton);
    retryButton = clone;
  }

  // --- 2) 念のため inline イベント属性／クラス／背景画像をクリア ---
  retryButton.onmouseover = null;
  retryButton.onmouseout  = null;
  retryButton.onclick     = null;
  retryButton.removeAttribute('onmouseover');
  retryButton.removeAttribute('onmouseout');
  retryButton.removeAttribute('onclick');
  retryButton.style.backgroundImage = 'none';
  retryButton.style.background = 'transparent';

  if (retryImg) {
    retryImg.removeAttribute('onmouseover');
    retryImg.removeAttribute('onmouseout');
    retryImg.style.backgroundImage = 'none';
    retryImg.style.zIndex = 9999; // 画像を前面にして被りを避ける
  }

  // --- 3) イベントを新たに（pointerenter/pointerleave を使う） ---
  // 余計な重複登録を避けるため addEventListener をここでは一度だけ設定する
  const clearHandlers = () => {
    retryButton.replaceWith(retryButton.cloneNode(true));
    // 再取得（置換により要素参照が変わるので再取得）
    retryButton = document.getElementById("retryButton");
  };

  // ヘルパー：クリア用のホバー動作
  const bindClear = () => {
    if (retryImg) retryImg.src = "UT__END.png";
    retryButton.addEventListener('pointerenter', () => {
      if (retryImg) retryImg.src = "UT__END2.png";
      console.log('hover -> END2 (gameclear)');
    }, { once: false });
    retryButton.addEventListener('pointerleave', () => {
      if (retryImg) retryImg.src = "UT__END.png";
    }, { once: false });
    retryButton.addEventListener('click', () => {
      console.log('click -> reload (gameclear)');
      window.location.reload();
    }, { once: true });
  };

  // ヘルパー：ゲームオーバー用のホバー動作
  const bindReset = () => {
    if (retryImg) retryImg.src = "UT__RESET.png";
    retryButton.addEventListener('pointerenter', () => {
      if (retryImg) retryImg.src = "UT__RESET3.png";
      console.log('hover -> RESET3 (gameover)');
    }, { once: false });
    retryButton.addEventListener('pointerleave', () => {
      if (retryImg) retryImg.src = "UT__RESET.png";
    }, { once: false });
    retryButton.addEventListener('click', () => {
      console.log('click -> resetGame (gameover)');
      resetGame();
    }, { once: true });
  };

  // --- 4) タイプに応じて設定 ---
  if (type === "gameclear") {
    gameOverImage.src = "GAMECLEAR.png";
    bindClear();
  } else {
    gameOverImage.src = "122103.png";
    bindReset();
  }

  // --- 5) デバッグ出力（確認用） ---
  console.log('showResultScreen(): type=', type, 'retryImg.src=', retryImg ? retryImg.src : '(no retryImg)', 'retryButton=', retryButton);
}

// ==================== 弾の移動と当たり判定（Δt対応版） ====================
function updateProjectiles(delta) {
  if (!gameRunning) return;

  // 経過時間（秒）
  const elapsed = (Date.now() - gameStartTime) / 1000;

  // 背景フラッシュスケジュールをチェック
  if (
    bgFlashIndex < BACKGROUND_FLASH_SCHEDULE.length &&
    elapsed * 1000 >= BACKGROUND_FLASH_SCHEDULE[bgFlashIndex].time
  ) {
    flashBackground();
    bgFlashIndex++;
  }

  if (
    bgLineIndex < BG_LINE_SCHEDULE.length &&
    elapsed * 1000 >= BG_LINE_SCHEDULE[bgLineIndex].time
  ) {
    spawnBgLine(BG_LINE_SCHEDULE[bgLineIndex]);
    bgLineIndex++;
  }

  const boxRect = box.getBoundingClientRect();
  const soulRect = getSoulRect();

  // 盾情報（shield mode の時のみ有効）
  const bluePos = positionsBlue[currentDirectionBlue];
  const redPos = positionsRed[currentDirectionRed];
  const blueShieldW = blueShield.clientWidth;
  const blueShieldH = blueShield.clientHeight;
  const redShieldW = shield.clientWidth;
  const redShieldH = shield.clientHeight;

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];

    // 🎯 フレームレート非依存の移動（60FPS基準）
    p.x += p.vx * delta * 60;
    p.y += p.vy * delta * 60;
    p.el.style.left = `${p.x}px`;
    p.el.style.top = `${p.y}px`;

    const projRect = {
      left: p.x + boxRect.left,
      right: p.x + boxRect.left + p.el.clientWidth,
      top: p.y + boxRect.top,
      bottom: p.y + boxRect.top + p.el.clientHeight,
    };

    // ---------- bone（回避モード用の弾） ----------
    if (p.type === "bone") {
      if (isOverlap(projRect, getSoulRect())) {
        if (!currentDebugMode) {
          hp = Math.max(0, hp - 1);
          updateHPBar();
        }

        combo = 0;
        updateComboDisplay();
        showJudgement("Miss");

        if (!currentDebugMode && hp === 0) {
          stopBGM();
          gameRunning = false;
          soulBreakEffect(() => {
            showResultScreen();
          });
        }
      }

      // 画面外に出たら削除
      if (
        p.x < -300 ||
        p.x > box.clientWidth + 300 ||
        p.y < -300 ||
        p.y > box.clientHeight + 300
      ) {
        p.el.remove();
        projectiles.splice(i, 1);
      }
      continue;
    }

    // ---------- それ以外（赤/青弾） ----------
    const shieldData =
      p.type === "blue"
        ? {
            pos: bluePos,
            w: blueShieldW,
            h: blueShieldH,
            dir: currentDirectionBlue,
            el: blueShield,
          }
        : {
            pos: redPos,
            w: redShieldW,
            h: redShieldH,
            dir: currentDirectionRed,
            el: shield,
          };

    const shieldRect = {
      left: shieldData.pos.left + boxRect.left,
      right: shieldData.pos.left + boxRect.left + shieldData.w,
      top: shieldData.pos.top + boxRect.top,
      bottom: shieldData.pos.top + boxRect.top + shieldData.h,
    };

    if (p.spawnSide === "left" || p.spawnSide === "right") {
      shieldRect.left += 30;
      shieldRect.right -= 30;
    }

    // 盾で弾を受け止めた場合
    if (isOverlap(projRect, shieldRect) && p.spawnSide === shieldData.dir) {
      if (!gameRunning) continue;
      playShieldBlockSound();

      score += 50;
      combo++;
      if (combo > maxCombo) maxCombo = combo;
      updateScoreDisplay();
      updateComboDisplay();
      showJudgement("Perfect");

      const shieldX = shieldData.pos.left + shieldData.w / 2;
      const shieldY = shieldData.pos.top + shieldData.h / 2;
      const shieldColor =
        shieldData.el.id === "blueShield" ? "blue" : "red";
      showShieldEffect(shieldX, shieldY, shieldColor);

      returnProjectileToPool(p.el);
      projectiles.splice(i, 1);
      continue;
    }

    // ソウル被弾処理
    if (isOverlap(projRect, soulRect)) {
      returnProjectileToPool(p.el);
      projectiles.splice(i, 1);

      if (!currentDebugMode) {
        hp = Math.max(0, hp - 1);
        updateHPBar();
      }

      combo = 0;
      updateComboDisplay();
      showJudgement("Miss");

      if (!currentDebugMode && hp === 0) {
        stopBGM();
        gameRunning = false;
        soulBreakEffect(() => {
          showResultScreen();
        });
      }
      continue;
    }

    // 画面外で削除
    if (
      p.x < -500 ||
      p.x > box.clientWidth + 500 ||
      p.y < -500 ||
      p.y > box.clientHeight + 500
    ) {
      returnProjectileToPool(p.el);
      projectiles.splice(i, 1);
    }
  } // for
}

function updateSoul() {
  if (gameMode !== 'dodge' || !box.classList.contains('active')) return;

  const soul = document.getElementById('soul');
  let dx = 0, dy = 0;

  if (input.up) dy -= soulSpeed;
  if (input.down) dy += soulSpeed;
  if (input.left) dx -= soulSpeed;
  if (input.right) dx += soulSpeed;

  // 対角移動を正規化
  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.sqrt(2);
    dx *= inv;
    dy *= inv;
  }
  soulX += dx;
  soulY += dy;

  // === ★ 補正用オフセット値 ===
  const offsetLeft   = 15;  // 左端にめり込むなら + にする
  const offsetTop    = 15;  // 上端にめり込むなら + にする
  const offsetRight  = -15;  // 右に隙間があるなら - にする
  const offsetBottom = -15;  // 下に隙間があるなら - にする

  // 枠内制限（補正を適用）
  const maxX = box.clientWidth - soul.clientWidth - offsetRight;
  const maxY = box.clientHeight - soul.clientHeight - offsetBottom;
  soulX = Math.max(0 + offsetLeft, Math.min(maxX, soulX));
  soulY = Math.max(0 + offsetTop, Math.min(maxY, soulY));

  soul.style.left = `${soulX}px`;
  soul.style.top = `${soulY}px`;

  soul.style.transform = ""; // 念のため常にリセット
}


// ======== フレームレート補正用の変数 ========
let lastFrameTime = performance.now();

function updateGameFrame(now = performance.now()) {
  if (!gameRunning) return;

  // 🎯 経過時間を秒で計算
  const delta = (now - lastFrameTime) / 1000;
  lastFrameTime = now;

  const elapsedSec = bgm ? bgm.currentTime : 0;

  // ==================== 画面ギミック ====================
  const effects = currentSong.screenEffects || [];
  for (let i = 0; i < effects.length; i++) {
    if (!screenEffectTriggered[i] && elapsedSec >= effects[i].time) {
      applyScreenEffect(effects[i].effect);
      screenEffectTriggered[i] = true;
    }
  }

  // ==================== 弾幕スケジュール処理 ====================
  while (
    scheduleIndex < barrageSchedule.length &&
    elapsedSec >= barrageSchedule[scheduleIndex].time
  ) {
    const currentTime = barrageSchedule[scheduleIndex].time;
    const events = [];
    while (
      scheduleIndex < barrageSchedule.length &&
      barrageSchedule[scheduleIndex].time === currentTime
    ) {
      events.push(barrageSchedule[scheduleIndex]);
      scheduleIndex++;
    }

    for (const b of events) {
      if (b.type === 'bone') {
        if (b.pattern) spawnBone(null, null, b.pattern);
        else spawnBone(b.boneType || 'normal', b.direction || 'up');
      } else if (b.type === 'gaster') {
        spawnScheduledProjectile(b.direction, 'gaster');
      } else if (b.type === 'switch') {
        if (b.mode === 'dodge') switchToDodgeMode();
        else if (b.mode === 'shield') switchToShieldMode();
      } else if (b.type === 'slash-warning') {
        const angle = (typeof b.angle !== 'undefined') ? b.angle : 0;
        spawnWarningMarkFollowSoul(angle);
      } else if (b.type === 'dark-flash') {
        darkFlash(b.duration || 0.2);
      } else {
        spawnScheduledProjectile(b.direction, b.type);
      }
    }
  }

  // 🎮 ソウルと弾を時間ベースで更新
  updateSoul(delta);
  updateProjectiles(delta);

  requestAnimationFrame(updateGameFrame);
}
  
  function startGame() {
    const blackScreen = document.getElementById('blackScreen');

    // 黒スクリーン表示
    blackScreen.style.display = 'block';

    // Now Loading を表示
    showNowLoading();

    // サンズアニメーション表示
    showSansLoadingAnimation();

    // 5秒後に黒スクリーンと Now Loading をフェードアウトしてゲーム開始
    setTimeout(() => {
        hideNowLoading();      
        hideSansLoadingAnimation(); // サンズも非表示
        blackScreen.style.display = 'none'; 
        startGameActual();     
    }, 5000);
}

// ==================== サンズアニメーション ====================
function showSansLoadingAnimation() {
    const sansContainer = document.getElementById('sansLoading');
    const sansImgs = ['sans1.png','sans2.png','sans3.png','sans4.png'];
    let index = 0;

    sansContainer.style.display = 'block';
    // 横幅は 100px、高さは自動、GIF との間隔を空けるため margin-left を追加
sansContainer.innerHTML = `<img src="${sansImgs[index]}" id="sansAnim" style="width:100px; height:auto; position: relative; left: 40px;">`;

    // 500ms ごとに顔を切り替え
    window.sansInterval = setInterval(() => {
        index = (index + 1) % sansImgs.length;
        document.getElementById('sansAnim').src = sansImgs[index];
    }, 100);
}

function hideSansLoadingAnimation() {
    const sansContainer = document.getElementById('sansLoading');
    sansContainer.style.display = 'none';
    clearInterval(window.sansInterval);
}

function showNowLoading() {
    const loading = document.getElementById('nowLoading');
    const bar = document.getElementById('loadingBar');

    loading.style.display = 'block';
    loading.style.opacity = 1;
    loading.style.transition = 'opacity 0.5s';

    // バーを 5秒で 100% にする
    bar.style.width = '0%'; // 初期化
    let startTime = Date.now();
    let duration = 5000; // 5秒
    function animateBar() {
        let elapsed = Date.now() - startTime;
        let percent = Math.min((elapsed / duration) * 100, 100);
        bar.style.width = percent + '%';
        if (percent < 100) requestAnimationFrame(animateBar);
    }
    requestAnimationFrame(animateBar);
}

function hideNowLoading() {
    const loading = document.getElementById('nowLoading');
    const bar = document.getElementById('loadingBar');
    loading.style.opacity = 0;
    setTimeout(() => {
        loading.style.display = 'none';
        bar.style.width = '0%'; // バーリセット
    }, 1000);
}

// ----------------- 実際のゲーム開始処理 -----------------
function startGameActual() {
    if (gameLoopRunning) return;
    gameLoopRunning = true;

    // プレイ開始時に HOME の debugMode を固定（プレイ中は切り替え無効にする）
    currentDebugMode = debugMode;
    debugLabel.style.display = "none";
    hideCustomCursor();

    // ✅ デバッグモード中なら DEBUG2.png を左上に表示
    if (currentDebugMode) {
        debugLabel.style.display = "block";
    }

    // 🔊 選択された曲を再生
    playBGM(currentSong.bgmFile);

    // 🎯 曲ごとの背景ギミックスケジュールをコピー
    BG_LINE_SCHEDULE = currentSong.bgLines ? [...currentSong.bgLines] : [];
    BACKGROUND_FLASH_SCHEDULE = currentSong.backgroundFlashes ? [...currentSong.backgroundFlashes] : [];
    screenEffectSchedule = currentSong.screenEffects ? [...currentSong.screenEffects] : [];

    // 光エフェクトのリセット
    gameStartTime = Date.now();
    effectIndex = 0;

    document.body.style.cursor = 'none';
    document.body.focus();

    const hpContainer = document.getElementById('hpContainer');
    const scoreDisplay = document.getElementById('scoreDisplay');
    const timeDisplay = document.getElementById('timeDisplay');
    timeDisplay.style.display = 'block';
    setInterval(updateTimeDisplay, 10);

    hpContainer.style.display = 'flex';
    scoreDisplay.style.display = 'block';

    box.classList.add('active');
    startButton.style.display = 'none';
    shield.style.display = 'block';
    blueShield.style.display = 'block';

    // startGame 内の初期サイズ設定
    box.style.width = BOX_SHIELD_SIZE + 'px';
    box.style.height = BOX_SHIELD_SIZE + 'px';

    setTimeout(() => {
        cx = box.clientWidth / 2;
        cy = box.clientHeight / 2;
        calcPositions();
        setShieldPosition(shield, positionsRed, currentDirectionRed);
        setShieldPosition(blueShield, positionsBlue, currentDirectionBlue);

        setTimeout(() => {
            box.style.width = '120px';
            box.style.height = '120px';

            setTimeout(() => {
                cx = box.clientWidth / 2;
                cy = box.clientHeight / 2;
                calcPositions();
                setShieldPosition(shield, positionsRed, currentDirectionRed);
                setShieldPosition(blueShield, positionsBlue, currentDirectionBlue);

                setInterval(() => {
                    score += 1;
                    updateScoreDisplay();
                }, 1000);

                requestAnimationFrame(updateGameFrame); // 弾幕スケジュール開始
            }, 1100);
        }, 100);
    }, 50);
}

// ----------------- ゲームリセット処理 -----------------
function resetGame() {
    // 状態をリセット
    hp = 99;
    score = 0;
    combo = 0;
    scheduleIndex = 0;
    bgFlashIndex = 0; 
    gameRunning = true;
    bgLineIndex = 0;

    // 背景線リセット
    bgLines.forEach(l => l.remove());
    bgLines.length = 0;

    // 🎯 曲ごとの背景ギミックスケジュールを再セット
    BG_LINE_SCHEDULE = currentSong.bgLines ? [...currentSong.bgLines] : [];
    BACKGROUND_FLASH_SCHEDULE = currentSong.backgroundFlashes ? [...currentSong.backgroundFlashes] : [];
    screenEffectSchedule = currentSong.screenEffects ? [...currentSong.screenEffects] : [];

    // ゲームスタート時間をリセット
    gameStartTime = Date.now();

    // HP・スコア・コンボを更新
    updateHPBar();
    updateScoreDisplay();
    updateComboDisplay();
    initMenuButtonSounds(); 

    // ソウルを復活
    const soul = document.getElementById('soul');
    soul.style.display = 'block';

    // 残っている弾を全削除
    projectiles.forEach(p => p.el.remove());
    projectiles.length = 0;
    projectilePool.length = 0; // プールもクリア

    // 残っているブラスター・ビームを削除
    document.querySelectorAll('.gaster, .gaster-beam').forEach(el => el.remove());

    // 残っている警告・斬撃を削除
    document.querySelectorAll('.warning-mark, .slash-attack').forEach(el => el.remove());

    // 結果画面を閉じる
    document.getElementById("resultScreen").classList.add("hidden");

    // カスタムカーソルを非表示、標準カーソルも非表示
    hideCustomCursor();
    document.body.style.cursor = 'none';

    // リセット時は盾モードに戻す
    input.up = input.down = input.left = input.right = false;
    switchToShieldMode();

    // タイマーをリセット
    gameStartTime = Date.now();

    // ✅ 画面ギミックのフラグもリセット
    for (let i = 0; i < screenEffectTriggered.length; i++) {
        screenEffectTriggered[i] = false;
    }

    // 元の状態に戻す（回転・拡大・反転リセット）
    gameWrapper.style.transform = 'scale(1) rotate(0deg)';

    // ゲームループ再開
    requestAnimationFrame(updateGameFrame);

    // 🎵 BGMを再生（リトライ時）
    playBGM(currentSong.bgmFile);
}

// ==================== 初期表示設定 ====================
updateScoreDisplay();
updateHPBar();
startButton.addEventListener('click', () => {
    startGame(); // 黒スクリーン＋Now Loading＋ゲーム開始の流れ
});

// ==================== キー操作（盾の向き変更） ====================
window.addEventListener('keydown', (e) => {
  if (!box.classList.contains('active')) return;

  // --- shield モード（既存の盾操作） ---
  if (gameMode === 'shield') {
    let redDir = null;
    switch (e.key) {
      case 'w': redDir = 'up'; break;
      case 'd': redDir = 'right'; break;
      case 's': redDir = 'down'; break;
      case 'a': redDir = 'left'; break;
    }
    if (redDir && redDir !== currentDirectionRed) {
      currentDirectionRed = redDir;
      setShieldPosition(shield, positionsRed, redDir);
    }

    let blueDir = null;
    switch (e.key) {
      case 'ArrowUp': blueDir = 'up'; break;
      case 'ArrowRight': blueDir = 'right'; break;
      case 'ArrowDown': blueDir = 'down'; break;
      case 'ArrowLeft': blueDir = 'left'; break;
    }
    if (blueDir && blueDir !== currentDirectionBlue) {
      currentDirectionBlue = blueDir;
      setShieldPosition(blueShield, positionsBlue, blueDir);
    }

    e.preventDefault();
    return;
  }

// --- dodge モード（赤ソウル滑らか移動） ---
if (gameMode === 'dodge') {
  // keydown では「押している」フラグを立てるだけにする
  switch (e.key) {
    case 'ArrowUp':
      input.up = true;
      break;
    case 'ArrowDown':
      input.down = true;
      break;
    case 'ArrowLeft':
      input.left = true;
      break;
    case 'ArrowRight':
      input.right = true;
      break;
  }

  e.preventDefault();
  return;
}
});

// ==================== カスタムカーソル ====================
const customCursor = document.getElementById("customCursor");
const offsetX = 10; // 左に5px補正
const offsetY = 10; // 下に10px補正

// マウス追従
document.addEventListener("mousemove", (e) => {
  customCursor.style.left = `${e.clientX + offsetX}px`;
  customCursor.style.top = `${e.clientY + offsetY}px`;
});

// カーソル表示切り替え関数
function showCustomCursor() {
  customCursor.style.display = "block";
}

function hideCustomCursor() {
  customCursor.style.display = "none";
}

// 波紋エフェクトを出す関数
function showShieldEffect(x, y, color = "red") {
  const effect = document.createElement("div");
  effect.className = color === "blue" ? "shield-effect-blue" : "shield-effect-red";
  effect.style.left = `${x - 20}px`;
  effect.style.top = `${y - 20}px`;

  box.appendChild(effect);

  setTimeout(() => {
    effect.remove();
  }, 500);
}

function darkFlash(duration = 0.2) {
  const flashDiv = document.createElement('div');
  flashDiv.classList.add('screen-dark-flash');
  flashDiv.style.animationDuration = duration + 's';

  document.body.appendChild(flashDiv);

  // 開始時に音
  playFlashSound();

  flashDiv.addEventListener('animationend', () => {
    // 終了時にも音
    playFlashSound();

    flashDiv.remove();
  });
}

// 🔥 Gaster Blaster 発射エフェクト
function showGasterFireEffect(x, y) {
  const numRings = 3; // リングの数
  for (let i = 0; i < numRings; i++) {
    const size = 150 + i * 40; // ← 初期値を大きくして、間隔も広めに
    const effect = document.createElement('div');
    effect.className = 'gaster-fire-effect';
    effect.style.position = 'absolute';
    effect.style.width = `${size}px`;
    effect.style.height = `${size}px`;
    effect.style.borderRadius = '50%';
    effect.style.border = `${8 + i*4}px solid rgba(255, ${200 - i*50}, 0, ${0.6 - i*0.15})`;
    effect.style.background = 'transparent';
    effect.style.left = `${x - size/2}px`;
    effect.style.top = `${y - size/2}px`;
    effect.style.zIndex = 15;
    effect.style.transform = 'scale(1)';
    effect.style.transition = 'transform 0.3s ease-in, opacity 0.3s ease-in';

    box.appendChild(effect);

    requestAnimationFrame(() => {
      effect.style.transform = 'scale(0)';
      effect.style.opacity = '0';
    });

    setTimeout(() => effect.remove(), 300);
  }
}

function spawnWarningMarkFollowSoul(angle = 0) {
  const soul = document.getElementById('soul');
  if (!soul) return;

  const soulRect = soul.getBoundingClientRect();
  const boxRect = box.getBoundingClientRect();

  const targetX = soulRect.left - boxRect.left + soulRect.width / 2;
  const targetY = soulRect.top - boxRect.top + soulRect.height / 2;

  // 警告マークを生成
  const markSize = 80;
  const mark = document.createElement('div');
  mark.classList.add('warning-mark');
  mark.style.position = 'absolute';
  mark.style.width = markSize + 'px';
  mark.style.height = markSize + 'px';
  mark.style.backgroundImage = "url('警告.png')";
  mark.style.backgroundSize = 'contain';
  mark.style.backgroundRepeat = 'no-repeat';
  mark.style.left = (targetX - markSize / 2) + 'px';
  mark.style.top  = (targetY - markSize / 2) + 'px';
  mark.style.zIndex = 60;
  mark.style.pointerEvents = 'none';
  mark.style.transformOrigin = 'center center';
  mark.style.transform = `rotate(${angle}deg)`;
  box.appendChild(mark);

  // 🔊 警告音を再生
  playWarningSound();

  // 軽いエフェクト
  mark.style.transition = 'transform 0.12s ease, opacity 0.12s ease';
  requestAnimationFrame(() => {
    mark.style.transform = `rotate(${angle}deg) scale(1.15)`;
    setTimeout(() => mark.style.transform = `rotate(${angle}deg) scale(1)`, 120);
  });

  setTimeout(() => {
    if (mark.parentElement) mark.remove();
    spawnSlash(targetX, targetY, angle);
  }, 500);
}

function spawnSlash(x, y, angle = 0) {
  const slash = document.createElement('div');
  slash.classList.add('slash-attack');
  slash.style.position = 'absolute';

  const slashWidth = 1500;
  const slashHeight = 30;
  slash.style.width = slashWidth + 'px';
  slash.style.height = slashHeight + 'px';

  slash.style.backgroundImage = "url('斬撃.png')";
  slash.style.backgroundSize = 'cover';
  slash.style.backgroundRepeat = 'no-repeat';

  slash.style.left = (x - slashWidth / 2) + 'px';
  slash.style.top  = (y - slashHeight / 2) + 'px';

  slash.style.zIndex = 55;
  slash.style.pointerEvents = 'none';
  slash.style.transformOrigin = 'center center';
  slash.style.transform = `rotate(${angle}deg) scale(0.6)`;
  slash.style.opacity = '0';
  slash.style.transition = 'transform 0.12s ease-out, opacity 0.12s ease-in';
  box.appendChild(slash);

  // 🔊 斬撃音を再生
  playSlashSound();

  // アニメーション開始
  requestAnimationFrame(() => {
    slash.style.opacity = '1';
    slash.style.transform = `rotate(${angle}deg) scale(1.2)`;
  });

  // 当たり判定ループ（短時間だけ）
  let hitDone = false;
  const checkHit = setInterval(() => {
    // getBoundingClientRect は viewport 座標なのでそのまま使える
    const slashRect = slash.getBoundingClientRect();
    const soulRect = getSoulRect();
    if (isOverlap(slashRect, soulRect) && !hitDone) {
  hitDone = true;

  if (!currentDebugMode) {
    hp = Math.max(0, hp - 3);
    updateHPBar();
  }

  combo = 0;
  updateComboDisplay();
  showJudgement("Miss");
}
  }, 30);

  // 斬撃は短時間で消える
  setTimeout(() => {
    clearInterval(checkHit);
    slash.style.opacity = '0';
    slash.style.transform = `rotate(${angle}deg) scale(0.6)`;
    setTimeout(() => {
      if (slash.parentElement) slash.remove();
    }, 140);
  }, 340); // 発生から消滅までの合計時間（調整可）
}
// ------------------- ここまで追加 -------------------

document.addEventListener("mousemove", e => {
  console.log("Mouse move:", e.clientX, e.clientY);
});

document.addEventListener("keydown", e => {
  console.log("Key down:", e.key);
});

// keyup: 押下フラグを下ろす（dodge 用）
window.addEventListener('keyup', (e) => {
  if (gameMode !== 'dodge') return; // dodge モードのときだけ有効

  switch (e.key) {
    case 'ArrowUp':
      input.up = false;
      break;
    case 'ArrowDown':
      input.down = false;
      break;
    case 'ArrowLeft':
      input.left = false;
      break;
    case 'ArrowRight':
      input.right = false;
      break;
  }
});
