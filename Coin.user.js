// ==UserScript==
// @name         Lily Auto Coin - Agma.io Gold Block Aim
// @namespace    http://tampermonkey.net/
// @version      1.3
// @description  Lily Auto Coin - Menu kéo thả mượt, tự chọn 4 Gold Block nằm ngang liền kề, tự Space + W khi đổi Gold
// @author       Lily Auto Coin
// @match        *://agma.io/*
// @match        *://*.agma.io/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'lily_auto_coin_aim_v13';

    const cfg = {
        running: false,
        picking: false,
        targetCount: 4,
        feedKey: '0',
        wInterval: 60,
        switchCooldown: 450,
        fallbackDelay: 5500,
        yellowThreshold: 0.14,
        boxSize: 52,
        opacity: 0.92,
        boxes: [] // Trống mặc định - bạn tự chọn
    };

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) cfg.boxes = parsed;
        }
    } catch (e) {}

    function saveBoxes() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg.boxes.map(b => ({
                id: b.id, x: b.x, y: b.y, size: b.size
            }))));
        } catch (e) {}
    }

    const style = document.createElement('style');
    style.textContent = `
        #lac-panel {
            position: fixed; top: 76px; right: 18px; width: 276px;
            background: rgba(24, 26, 40, ${cfg.opacity});
            backdrop-filter: blur(8px);
            border: 1px solid rgba(140, 150, 255, 0.38);
            border-radius: 14px; color: #f0f2ff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px; z-index: 2147483647;
            box-shadow: 0 8px 28px rgba(0,0,0,0.5);
            user-select: none; overflow: hidden; pointer-events: auto;
        }
        #lac-header {
            display: flex; justify-content: space-between; align-items: center;
            padding: 10px 12px; background: rgba(45, 50, 82, 0.8);
            cursor: grab; touch-action: none;
            border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        #lac-header:active { cursor: grabbing; }
        #lac-title { font-weight: 700; font-size: 13px; color: #ffd166; }
        #lac-min-btn {
            background: rgba(255,255,255,0.1); border: none; color: #fff;
            border-radius: 6px; padding: 1px 7px; cursor: pointer;
        }
        #lac-body { padding: 12px; }
        .lac-info {
            display: flex; justify-content: space-between; font-size: 12px;
            margin-bottom: 8px; color: #cbd5e1;
        }
        #lac-toggle-btn {
            width: 100%; padding: 9px 10px; border: none; border-radius: 8px;
            font-weight: 700; font-size: 13px; cursor: pointer;
            background: linear-gradient(90deg, #6366f1, #f472b6); color: #fff;
            display: flex; justify-content: center; align-items: center; gap: 8px;
            margin-bottom: 8px;
        }
        #lac-toggle-btn.running {
            background: linear-gradient(90deg, #14b8a6, #38bdf8); color: #0b1120;
        }
        .lac-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
        .lac-sub {
            padding: 6px; border-radius: 7px; border: 1px solid rgba(255,209,102,0.45);
            background: rgba(255,209,102,0.12); color: #ffd166; font-size: 12px;
            font-weight: 600; cursor: pointer;
        }
        .lac-sub.active { background: rgba(250, 204, 21, 0.35); color: #fff; }
        .lac-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 7px; gap: 8px;
        }
        .lac-row label { color: #cbd5e1; font-size: 12px; }
        .lac-row input {
            background: rgba(15, 17, 30, 0.8); color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px;
            padding: 3px 6px; font-size: 12px; width: 100px; outline: none;
        }
        #lac-pick-overlay {
            position: fixed; inset: 0; z-index: 2147483640;
            display: none; cursor: crosshair; background: rgba(250, 204, 21, 0.04);
        }
        #lac-aim-layer {
            position: fixed; inset: 0; z-index: 2147483642; pointer-events: none;
        }
        .lac-box {
            position: fixed; box-sizing: border-box;
            border: 2px solid #ffd166; border-radius: 4px;
            background: rgba(255, 209, 102, 0.06);
            pointer-events: auto; cursor: move;
        }
        .lac-box.black { border-color: #64748b; background: rgba(15, 23, 42, 0.35); }
        .lac-box.active { border-color: #22d3ee; box-shadow: 0 0 12px rgba(34, 211, 238, 0.85); }
        .lac-tag {
            position: absolute; top: -17px; left: -2px;
            font-size: 10px; font-weight: 700; padding: 1px 4px;
            border-radius: 3px; background: #ffd166; color: #0f172a; white-space: nowrap;
        }
        .lac-box.black .lac-tag { background: #475569; color: #e2e8f0; }
        .lac-box.active .lac-tag { background: #22d3ee; color: #042f2e; }
        .lac-rz {
            position: absolute; right: -4px; bottom: -4px; width: 10px; height: 10px;
            background: #ffd166; border: 1px solid #0f172a; cursor: nwse-resize;
        }
        body.lac-hide-aim #lac-aim-layer { display: none; }
    `;
    document.head.appendChild(style);

    const pickOverlay = document.createElement('div');
    pickOverlay.id = 'lac-pick-overlay';
    document.body.appendChild(pickOverlay);

    const aimLayer = document.createElement('div');
    aimLayer.id = 'lac-aim-layer';
    document.body.appendChild(aimLayer);

    const panel = document.createElement('div');
    panel.id = 'lac-panel';
    panel.innerHTML = `
        <div id="lac-header">
            <span id="lac-title">Lily Auto Coin</span>
            <button type="button" id="lac-min-btn">—</button>
        </div>
        <div id="lac-body">
            <div class="lac-info">
                <span id="lac-status">● Đã tắt</span>
                <span>Aim: <b id="lac-cnt">0/4</b> | Active: <b id="lac-act">-</b></span>
            </div>
            <button type="button" id="lac-toggle-btn">
                <span id="lac-toggle-txt">▶ Bắt đầu</span>
                <span id="lac-key-pill" style="background:rgba(0,0,0,.28);padding:1px 6px;border-radius:4px;font-size:11px;">${cfg.feedKey}</span>
            </button>
            <div class="lac-grid">
                <button type="button" class="lac-sub" id="lac-pick-btn">Chọn 4 Gold</button>
                <button type="button" class="lac-sub" id="lac-clear-btn">Xóa aim</button>
            </div>
            <div class="lac-grid">
                <button type="button" class="lac-sub active" id="lac-hide-btn">Hiện aim</button>
                <button type="button" class="lac-sub" id="lac-align-btn">Xếp ngang</button>
            </div>
            <div class="lac-row">
                <label>Nhịp W (ms)</label>
                <input type="number" id="lac-w" value="${cfg.wInterval}" min="25" max="400">
            </div>
            <div class="lac-row">
                <label>Ngưỡng vàng</label>
                <input type="number" id="lac-th" value="${cfg.yellowThreshold}" min="0.03" max="0.6" step="0.02">
            </div>
            <div class="lac-row">
                <label>Phím bật/tắt</label>
                <input type="text" id="lac-key" value="${cfg.feedKey}" maxlength="1">
            </div>
        </div>
    `;
    document.body.appendChild(panel);

    // Kéo thả thanh menu mượt (Pointer Events)
    const hdr = document.getElementById('lac-header');
    let dragging = false, startX = 0, startY = 0, origL = 0, origT = 0;
    hdr.addEventListener('pointerdown', e => {
        if (e.target.id === 'lac-min-btn') return;
        dragging = true;
        hdr.setPointerCapture(e.pointerId);
        const r = panel.getBoundingClientRect();
        origL = r.left; origT = r.top;
        startX = e.clientX; startY = e.clientY;
        panel.style.right = 'auto';
    });
    hdr.addEventListener('pointermove', e => {
        if (!dragging) return;
        panel.style.left = Math.max(0, origL + (e.clientX - startX)) + 'px';
        panel.style.top = Math.max(0, origT + (e.clientY - startY)) + 'px';
    });
    hdr.addEventListener('pointerup', () => { dragging = false; });

    document.getElementById('lac-min-btn').addEventListener('click', e => {
        e.stopPropagation();
        const b = document.getElementById('lac-body');
        b.style.display = b.style.display === 'none' ? 'block' : 'none';
    });

    // Chọn 4 Gold Block nằm ngang liền kề
    const pickBtn = document.getElementById('lac-pick-btn');
    function stopPicking() {
        cfg.picking = false;
        pickOverlay.style.display = 'none';
        pickBtn.classList.remove('active');
        pickBtn.textContent = 'Chọn 4 Gold';
    }

    pickBtn.addEventListener('click', () => {
        if (cfg.picking) { stopPicking(); return; }
        cfg.boxes = [];
        cfg.picking = true;
        pickOverlay.style.display = 'block';
        pickBtn.classList.add('active');
        pickBtn.textContent = 'Click 4 Gold (0/4)';
        renderBoxes();
    });

    pickOverlay.addEventListener('click', e => {
        if (!cfg.picking) return;
        const size = cfg.boxSize;
        // Nếu đã có ô đầu tiên, tự căn theo trục ngang liền kề cho 3 ô sau nếu bạn muốn giữ thẳng hàng
        const baseY = cfg.boxes.length ? cfg.boxes[0].y : e.clientY;
        const y = Math.abs(e.clientY - baseY) < 28 ? baseY : e.clientY;
        cfg.boxes.push({
            id: cfg.boxes.length + 1,
            x: Math.round(e.clientX),
            y: Math.round(y),
            size,
            isYellow: true,
            ratio: 0
        });
        pickBtn.textContent = `Click 4 Gold (${cfg.boxes.length}/4)`;
        if (cfg.boxes.length >= cfg.targetCount) {
            saveBoxes();
            stopPicking();
        }
        renderBoxes();
    });

    // Xếp thẳng hàng ngang liền kề theo ô đầu tiên
    document.getElementById('lac-align-btn').addEventListener('click', () => {
        if (cfg.boxes.length < 2) return;
        const first = cfg.boxes[0];
        cfg.boxes.forEach((b, i) => {
            b.y = first.y;
            b.x = Math.round(first.x + i * (b.size + 4));
        });
        saveBoxes();
        renderBoxes();
    });

    document.getElementById('lac-clear-btn').addEventListener('click', () => {
        cfg.boxes = [];
        localStorage.removeItem(STORAGE_KEY);
        stopPicking();
        renderBoxes();
    });

    const hideBtn = document.getElementById('lac-hide-btn');
    hideBtn.addEventListener('click', () => {
        const hidden = document.body.classList.toggle('lac-hide-aim');
        hideBtn.classList.toggle('active', !hidden);
        hideBtn.textContent = hidden ? 'Ẩn aim' : 'Hiện aim';
    });

    let activeBoxId = null;
    let lastSwitchAt = 0;
    let corsBlocked = false;
    let lastFallbackAt = 0;

    function renderBoxes() {
        aimLayer.innerHTML = '';
        cfg.boxes.forEach((b, idx) => {
            b.id = idx + 1;
            const el = document.createElement('div');
            el.className = 'lac-box' + (b.isYellow === false ? ' black' : '') + (cfg.running && activeBoxId === b.id ? ' active' : '');
            el.style.left = (b.x - b.size / 2) + 'px';
            el.style.top = (b.y - b.size / 2) + 'px';
            el.style.width = b.size + 'px';
            el.style.height = b.size + 'px';

            const tag = document.createElement('div');
            tag.className = 'lac-tag';
            tag.textContent = `G${b.id} ${b.isYellow === false ? 'ĐEN' : 'VÀNG'} ${Math.round((b.ratio || 0) * 100)}%`;
            el.appendChild(tag);

            const rz = document.createElement('div');
            rz.className = 'lac-rz';
            el.appendChild(rz);

            el.addEventListener('pointerdown', e => {
                if (e.target === rz) return;
                e.stopPropagation();
                el.setPointerCapture(e.pointerId);
                const sx = e.clientX, sy = e.clientY, ox = b.x, oy = b.y;
                const move = ev => {
                    b.x = Math.round(ox + (ev.clientX - sx));
                    b.y = Math.round(oy + (ev.clientY - sy));
                    el.style.left = (b.x - b.size / 2) + 'px';
                    el.style.top = (b.y - b.size / 2) + 'px';
                };
                const up = () => {
                    el.removeEventListener('pointermove', move);
                    el.removeEventListener('pointerup', up);
                    saveBoxes();
                };
                el.addEventListener('pointermove', move);
                el.addEventListener('pointerup', up);
            });

            rz.addEventListener('pointerdown', e => {
                e.stopPropagation();
                rz.setPointerCapture(e.pointerId);
                const sx = e.clientX, sy = e.clientY, os = b.size;
                const move = ev => {
                    b.size = Math.max(24, Math.min(150, Math.round(os + Math.max(ev.clientX - sx, ev.clientY - sy))));
                    el.style.width = b.size + 'px'; el.style.height = b.size + 'px';
                    el.style.left = (b.x - b.size / 2) + 'px'; el.style.top = (b.y - b.size / 2) + 'px';
                };
                const up = () => {
                    rz.removeEventListener('pointermove', move);
                    rz.removeEventListener('pointerup', up);
                    saveBoxes();
                };
                rz.addEventListener('pointermove', move);
                rz.addEventListener('pointerup', up);
            });

            aimLayer.appendChild(el);
        });

        document.getElementById('lac-cnt').textContent = `${cfg.boxes.length}/${cfg.targetCount}`;
        document.getElementById('lac-act').textContent = cfg.running && activeBoxId ? `G${activeBoxId}` : '-';
    }

    function getCanvas() {
        return document.querySelector('#canvas') || document.querySelector('canvas');
    }

    function detectYellow() {
        const canvas = getCanvas();
        if (!canvas || corsBlocked || !cfg.boxes.length) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height || !canvas.width || !canvas.height) return;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        const sx = canvas.width / rect.width, sy = canvas.height / rect.height;
        try {
            for (const b of cfg.boxes) {
                const left = Math.max(0, Math.floor((b.x - b.size / 2 - rect.left) * sx));
                const top = Math.max(0, Math.floor((b.y - b.size / 2 - rect.top) * sy));
                const w = Math.max(4, Math.min(canvas.width - left, Math.floor(b.size * sx)));
                const h = Math.max(4, Math.min(canvas.height - top, Math.floor(b.size * sy)));
                if (w <= 0 || h <= 0) continue;
                const data = ctx.getImageData(left, top, w, h).data;
                let yPx = 0, tPx = 0;
                for (let i = 0; i < data.length; i += 16) {
                    const r = data[i], g = data[i + 1], bl = data[i + 2];
                    tPx++;
                    if (r > 155 && g > 115 && bl < 110 && (r - bl) > 75) yPx++;
                }
                b.ratio = tPx ? yPx / tPx : 0;
                b.isYellow = b.ratio >= cfg.yellowThreshold;
            }
        } catch (e) { corsBlocked = true; }
    }

    function aimAt(x, y) {
        const c = getCanvas() || window;
        c.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true, cancelable: true, view: window }));
    }

    function sendKey(key, code, keyCode) {
        const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : window;
        t.dispatchEvent(new KeyboardEvent('keydown', { key, code, keyCode, which: keyCode, bubbles: true }));
        setTimeout(() => t.dispatchEvent(new KeyboardEvent('keyup', { key, code, keyCode, which: keyCode, bubbles: true })), 28);
    }

    function pickNextYellow(excludeId) {
        const list = cfg.boxes.filter(b => b.isYellow !== false);
        if (!list.length) return null;
        if (excludeId == null) return list[0];
        const i = list.findIndex(b => b.id === excludeId);
        return list[(i + 1) % list.length] || list[0];
    }

    function switchToBox(box) {
        if (!box) return;
        const prev = activeBoxId;
        activeBoxId = box.id;
        aimAt(box.x, box.y);
        const now = Date.now();
        if (prev !== box.id && (now - lastSwitchAt) >= cfg.switchCooldown) {
            lastSwitchAt = now;
            setTimeout(() => { if (cfg.running && activeBoxId === box.id) sendKey(' ', 'Space', 32); }, 65);
        }
    }

    let detectTimer = null, wTimer = null;

    function tick() {
        if (!cfg.running || !cfg.boxes.length) return;
        detectYellow();
        const now = Date.now();
        const cur = cfg.boxes.find(b => b.id === activeBoxId);

        if (corsBlocked) {
            if (!cur || (now - lastFallbackAt) >= cfg.fallbackDelay) {
                lastFallbackAt = now;
                const idx = cur ? cfg.boxes.findIndex(b => b.id === cur.id) : -1;
                switchToBox(cfg.boxes[(idx + 1) % cfg.boxes.length]);
            }
        } else if (!cur || cur.isYellow === false) {
            const next = pickNextYellow(cur ? cur.id : null);
            if (next) switchToBox(next);
            else activeBoxId = null;
        } else {
            aimAt(cur.x, cur.y);
        }
        renderBoxes();
    }

    function setRunning(state) {
        clearInterval(detectTimer);
        clearInterval(wTimer);

        const btn = document.getElementById('lac-toggle-btn');
        const txt = document.getElementById('lac-toggle-txt');
        const st = document.getElementById('lac-status');

        if (state && !cfg.boxes.length) {
            st.textContent = '● Hãy bấm Chọn 4 Gold';
            return;
        }

        cfg.running = state;
        if (cfg.running) {
            stopPicking();
            btn.classList.add('running');
            txt.textContent = '■ Dừng';
            st.textContent = corsBlocked ? '● Đang farm (fallback)' : '● Đang farm';
            activeBoxId = null;
            lastFallbackAt = Date.now();

            detectYellow();
            const first = corsBlocked ? cfg.boxes[0] : pickNextYellow(null);
            if (first) switchToBox(first);
            renderBoxes();

            detectTimer = setInterval(tick, 220);
            wTimer = setInterval(() => {
                if (!cfg.running || !activeBoxId) return;
                const cur = cfg.boxes.find(b => b.id === activeBoxId);
                if (cur) aimAt(cur.x, cur.y);
                sendKey('w', 'KeyW', 87);
            }, cfg.wInterval);
        } else {
            btn.classList.remove('running');
            txt.textContent = '▶ Bắt đầu';
            st.textContent = '● Đã tắt';
            activeBoxId = null;
            renderBoxes();
        }
    }

    document.getElementById('lac-toggle-btn').addEventListener('click', e => {
        e.stopPropagation();
        setRunning(!cfg.running);
    });

    document.getElementById('lac-w').addEventListener('change', e => cfg.wInterval = Math.max(25, Number(e.target.value) || 60));
    document.getElementById('lac-th').addEventListener('change', e => cfg.yellowThreshold = Math.max(0.03, Math.min(0.6, Number(e.target.value) || 0.14)));
    document.getElementById('lac-key').addEventListener('input', e => {
        cfg.feedKey = (e.target.value || '0').toUpperCase();
        document.getElementById('lac-key-pill').textContent = cfg.feedKey;
    });

    window.addEventListener('keydown', e => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.key.toUpperCase() === cfg.feedKey.toUpperCase()) {
            e.preventDefault();
            setRunning(!cfg.running);
        }
    });

    renderBoxes();
})();
