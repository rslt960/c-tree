/**
 * 单指滑动旋转圣诞树。
 *
 * 目标手感：像转动一个 360° 展示台 —— 手指按住左右滑，树就绕竖直轴跟着转，
 * 上下滑轻微俯仰；松手后带着惯性继续转一小段再慢慢停下，即「丝滑」的感觉。
 *
 * 用 Pointer Events 统一鼠标和触摸：只有第一根手指（或鼠标左键）才驱动旋转，
 * 第二根手指落下的双指捏合仍交给 OrbitControls 做缩放，两者互不干扰。
 */
import { CONFIG, STATE } from './config.js';
import { renderer } from './scene.js';

// 速度估计的平滑系数：直接取本帧瞬时速度会抖，松手后惯性会忽快忽慢
const VELOCITY_SMOOTH = 0.6;

let pointerId = null;   // 正在拖动的那根手指
let lastX = 0;
let lastY = 0;
let lastTime = 0;
let velX = 0;           // 内部维护的瞬时速度（弧度/秒）
let velY = 0;

export function initDrag() {
    const el = renderer.domElement;
    // 让浏览器把手势交给我们，而不是拿去滚动 / 缩放整个页面
    el.style.touchAction = 'none';

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
}

function onDown(e) {
    // 只认第一根手指 / 鼠标左键；再来一根就是双指缩放，不参与旋转
    if (pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    pointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    lastTime = performance.now();
    velX = 0;
    velY = 0;

    STATE.drag.active = true;
    STATE.rotationVel.x = 0;
    STATE.rotationVel.y = 0;
}

function onMove(e) {
    if (e.pointerId !== pointerId) return;

    const now = performance.now();
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    // 至少按 240fps 的间隔算，避免极端情况下 dt≈0 除出无穷大
    const dt = Math.max((now - lastTime) / 1000, 1 / 240);

    lastX = e.clientX;
    lastY = e.clientY;
    lastTime = now;

    // 左右滑动 → 绕竖直轴旋转；上下 → 轻微俯仰（限制角度，别把树放倒）
    STATE.rotation.y += dx * CONFIG.drag.rotateYFactor;
    STATE.rotation.x = clamp(
        STATE.rotation.x + dy * CONFIG.drag.rotateXFactor,
        -CONFIG.drag.maxTilt,
        CONFIG.drag.maxTilt
    );

    // 用本帧位移估算瞬时速度，再和上一帧平滑，保证松手后的惯性不发飘
    velY = lerp(velY, (dx * CONFIG.drag.rotateYFactor) / dt, VELOCITY_SMOOTH);
    velX = lerp(velX, (dy * CONFIG.drag.rotateXFactor) / dt, VELOCITY_SMOOTH);

    // 按住拖动期间，自转交给手指，速度先清零（松手时才交给惯性）
    STATE.rotationVel.x = 0;
    STATE.rotationVel.y = 0;
}

function onUp(e) {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    STATE.drag.active = false;

    // 松手：把手感到的速度交给惯性，之后由 updateRotation 逐帧衰减
    STATE.rotationVel.y = velY;
    STATE.rotationVel.x = velX;
    velX = 0;
    velY = 0;
}

function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
    return a + (b - a) * t;
}
