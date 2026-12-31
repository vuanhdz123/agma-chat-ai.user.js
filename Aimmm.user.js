// ==UserScript==
// @name         Lily Auto Coin - Agma.io Gold Block Full
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  Lily Auto Coin - Full giao diện 2 tab Feed/Quét block, 1 ô vuông aim trắng basic, tự Space + W, chạy nền khi đổi tab
// @author       Lily Auto Coin
// @match        *://agma.io/*
// @match        *://*.agma.io/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'lily_auto_coin_v15_state';

    const cfg = {
        running: false,
        picking: false,
        bgMode: true,
        activeTab: 'feed',
        targetCount: 4,
        server: 'Gigantic',
        feedMode: 'Space + W',
        wInterval: 60,
        minMass: 100,
        autoRespawn: false,
        feedKey: '0',
        scanKey: 'L',
        opacity: 0.92,
        scanOrder: 'Phải → trái',
        chaseTarget: 'Virus',
        virusMode: 'Cả khi feed',
        scanRadius: 2000,
        switchCooldown: 450,
        fallbackDelay: 5500,
        yellowThreshold: 0.14,
        boxSize: 48,
        boxes: []
    };

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                if (Array.isArray(parsed.boxes)) cfg.boxes = parsed.boxes;
                if (parsed.feedKey) cfg.feedKey = parsed.feedKey;
                if (parsed.scanKey) cfg.scanKey = parsed.scanKey;
                if (typeof parsed.wInterval === 'number') cfg.wInterval = parsed.wInterval;
                if (typeof parsed.opacity === 'number') cfg.opacity = parsed.opacity;
                if (parsed.scanOrder) cfg.scanOrder = parsed.scanOrder;
                if (parsed.feedMode) cfg.feedMode = parsed.feedMode;
                if (typeof parsed.scanRadius === 'number') cfg.scanRadius = parsed.scanRadius;
                if (typeof parsed.yellowThreshold === 'number') cfg.yellowThreshold = parsed.yellowThreshold;
                if (typeof parsed.bgMode === 'boolean') cfg.bgMode = parsed.bgMode;
            }
        }
    } catch (e) {}

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                boxes: cfg.boxes.map(b => ({ id: b.id, x: b.x, y: b.y, size: b.size })),
                feedKey: cfg.feedKey,
                scanKey: cfg.scanKey,
                wInterval: cfg.wInterval,
                opacity: cfg.opacity,
                scanOrder: cfg.scanOrder,
                feedMode: cfg.feedMode,
                scanRadius: cfg.scanRadius,
                yellowThreshold: cfg.yellowThreshold,
                bgMode: cfg.bgMode
            }));
        } catch (e) {}
    }

    const style = document.createElement('style');
    style.textContent = `
        #lac-panel {
            position: fixed; top: 76px; right: 18px; width: 286px;
            background: rgba(24, 26, 40, ${cfg.opacity});
            backdrop-filter: blur(8px);
            border: 1px solid rgba(140, 150, 255, 0.38);
            border-radius: 14px; color: #f0f2ff;
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px; z-index: 2147483647;
            box-shadow: 0 8px 28px rgba(0,0,0,0.5);
            user-select: none; overflow: hidden; pointer-events: auto;
        }
        #lac-header {
            display: flex; justify-content: space-between; align-items: center;
            padding: 10px 12px; background: rgba(45, 50, 82, 0.82);
            cursor: grab; touch-action: none;
            border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        #lac-header:active { cursor: grabbing; }
        #lac-title { font-weight: 700; font-size: 13px; color: #ffd166; }
        #lac-hdr-btns { display: flex; gap: 6px; }
        #lac-hdr-btns button {
            background: rgba(255,255,255,0.12); border: none; color: #fff;
            border-radius: 6px; padding: 1px 7px; cursor: pointer; font-size: 13px;
        }
        #lac-body { padding: 12px; }
        .lac-status-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 8px; font-size: 12px; color: #cbd5e1;
        }
        .lac-badge {
            background: rgba(56, 189, 248, 0.2); color: #7dd3fc;
            padding: 2px 8px; border-radius: 99px; font-weight: 600;
        }
        #lac-toggle-btn {
            width: 100%; padding: 9px 10px; border: none; border-radius: 8px;
            font-weight: 700; font-size: 13px; cursor: pointer;
            background: linear-gradient(90deg, #6366f1, #f472b6); color: #fff;
            display: flex; justify-content: center; align-items: center; gap: 8px;
            margin-bottom: 10px;
        }
        #lac-toggle-btn.running {
            background: linear-gradient(90deg, #14b8a6, #38bdf8); color: #0b1120;
        }
        .lac-key-pill {
            background: rgba(0,0,0,0.28); padding: 1px 6px; border-radius: 4px; font-size: 11px;
        }
        .lac-tabs {
            display: flex; gap: 6px; margin-bottom: 10px;
            background: rgba(0,0,0,0.28); padding: 3px; border-radius: 8px;
        }
        .lac-tab {
            flex: 1; text-align: center; padding: 5px 0; border-radius: 6px;
            cursor: pointer; font-weight: 600; font-size: 12px; color: #a5b4fc;
        }
        .lac-tab.active {
            background: rgba(129, 140, 248, 0.35); color: #fff;
            border: 1px solid rgba(165, 180, 252, 0.45);
        }
        .lac-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
        .lac-sub {
            padding: 6px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.22);
            background: rgba(255,255,255,0.08); color: #e2e8f0; font-size: 12px;
            font-weight: 600; cursor: pointer;
        }
        .lac-sub.active { border-color: #ffffff; background: rgba(255,255,255,0.22); color: #fff; }
        .lac-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 7px; gap: 8px;
        }
        .lac-row label { color: #cbd5e1; font-size: 12px; }
        .lac-row select, .lac-row input[type="number"], .lac-row input[type="text"] {
            background: rgba(15, 17, 30, 0.82); color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px;
            padding: 3px 6px; font-size: 12px; width: 116px; outline: none;
        }
        .lac-note { font-size: 11px; color: #94a3b8; line-height: 1.35; margin-top: 4px; }

        #lac-pick-overlay {
            position: fixed; inset: 0; z-index: 2147483640;
            display: none; cursor: crosshair;
        }
        #lac-aim-layer {
            position: fixed; inset: 0; z-index: 2147483642; pointer-events: none;
        }
        /* Ô vuông aim trắng basic */
        .lac-box {
            position: fixed; box-sizing: border-box;
            border: 1.5px solid #ffffff;
            background: transparent;
            pointer-events: auto; cursor: move;
        }
        .lac-box.black { opacity: 0.35; }
        .lac-box.active { border-width: 2.5px; }
        .lac-rz {
            position: absolute; right: -4px; bottom: -4px; width: 8px; height: 8px;
            background: #ffffff; cursor: nwse-resize;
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
            <div id="lac-hdr-btns">
                <button type="button" id="lac-min-btn" title="Thu gọn">—</button>
            </div>
        </div>
        <div id="lac-body">
            <div class="lac-status-row">
                <span id="lac-status">● Đã tắt</span>
                <span class="lac-badge" id="lac-server-badge">${cfg.server}</span>
            </div>
            <div class="lac-status-row">
                <span>Aim: <b id="lac-cnt">0/4</b> | Vàng: <b id="lac-yellow">0/4</b></span>
                <span style="color:#38bdf8;">Block: <b id="lac-act">-</b></span>
            </div>
            <button type="button" id="lac-toggle-btn">
                <span id="lac-toggle-txt">▶ Bắt đầu</span>
                <span class="lac-key-pill" id="lac-key-pill">${cfg.feedKey}</span>
            </button>

            <div class="lac-tabs">
                <div class="lac-tab active" data-tab="feed">Feed</div>
                <div class="lac-tab" data-tab="scan">Quét block</div>
            </div>

            <div id="lac-tab-feed">
                <div class="lac-grid">
                    <button type="button" class="lac-sub" id="lac-pick-btn">Chọn 4 Gold</button>
                    <button type="button" class="lac-sub" id="lac-clear-btn">Xóa aim</button>
                </div>
                <div class="lac-grid">
                    <button type="button" class="lac-sub active" id="lac-hide-btn">Hiện aim</button>
                    <button type="button" class="lac-sub" id="lac-align-btn">Xếp ngang</button>
                </div>
                <div class="lac-row">
                    <label>Máy chủ</label>
                    <select id="lac-server">
                        <option value="Gigantic" selected>Gigantic</option>
                        <option value="Supersonic">Supersonic</option>
                        <option value="Selffeed">Selffeed</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Kiểu feed</label>
                    <select id="lac-feed-mode">
                        <option value="Space + W" ${cfg.feedMode === 'Space + W' ? 'selected' : ''}>Space + W</option>
                        <option value="W ×1" ${cfg.feedMode === 'W ×1' ? 'selected' : ''}>W ×1</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Nhịp W (ms)</label>
                    <input type="number" id="lac-w" value="${cfg.wInterval}" min="25" max="400">
                </div>
                <div class="lac-row">
                    <label>Mass tối thiểu</label>
                    <input type="number" id="lac-min-mass" value="${cfg.minMass}" min="0" max="100000">
                </div>
                <div class="lac-row">
                    <label>Ngưỡng vàng</label>
                    <input type="number" id="lac-th" value="${cfg.yellowThreshold}" min="0.03" max="0.6" step="0.02">
                </div>
                <div class="lac-row">
                    <label>Dự phòng (ms)</label>
                    <input type="number" id="lac-fallback" value="${cfg.fallbackDelay}" min="1500" max="20000" step="250">
                </div>
                <div class="lac-row">
                    <label>Tự hồi sinh</label>
                    <input type="checkbox" id="lac-respawn" ${cfg.autoRespawn ? 'checked' : ''}>
                </div>
                <div class="lac-row">
                    <label>Chạy nền đổi tab</label>
                    <input type="checkbox" id="lac-bg" ${cfg.bgMode ? 'checked' : ''}>
                </div>
                <div class="lac-row">
                    <label>Phím bật/tắt</label>
                    <input type="text" id="lac-key" value="${cfg.feedKey}" maxlength="1">
                </div>
                <div class="lac-row">
                    <label>Độ trong nền</label>
                    <input type="range" id="lac-opacity" min="0.4" max="1" step="0.05" value="${cfg.opacity}" style="width:116px;">
                </div>
            </div>

            <div id="lac-tab-scan" style="display:none;">
                <div class="lac-row">
                    <label>Thứ tự block</label>
                    <select id="lac-order">
                        <option value="Phải → trái" ${cfg.scanOrder === 'Phải → trái' ? 'selected' : ''}>Phải → trái</option>
                        <option value="Trái → phải" ${cfg.scanOrder === 'Trái → phải' ? 'selected' : ''}>Trái → phải</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Đuổi mục tiêu</label>
                    <select id="lac-chase">
                        <option value="Virus" ${cfg.chaseTarget === 'Virus' ? 'selected' : ''}>Virus</option>
                        <option value="Tắt" ${cfg.chaseTarget === 'Tắt' ? 'selected' : ''}>Tắt</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Virus (thường)</label>
                    <select id="lac-virus-mode">
                        <option value="Cả khi feed" ${cfg.virusMode === 'Cả khi feed' ? 'selected' : ''}>Cả khi feed</option>
                        <option value="Chỉ khi rảnh" ${cfg.virusMode === 'Chỉ khi rảnh' ? 'selected' : ''}>Chỉ khi rảnh</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Bán kính quét</label>
                    <input type="number" id="lac-radius" value="${cfg.scanRadius}" min="500" max="5000" step="100">
                </div>
                <div class="lac-row">
                    <label>Phím bật/tắt</label>
                    <input type="text" id="lac-scan-key" value="${cfg.scanKey}" maxlength="1">
                </div>
            </div>

            <div class="lac-note">
                Kéo thanh tiêu đề để di chuyển. Chọn 4 Gold nằm ngang, bật <b>Chạy nền đổi tab</b> để giữ vòng lặp khi chuyển tab.
            </div>
        </div>
    `;
    document.body.appendChild(panel);

    // Kéo thả thanh menu
    const hdr = document.getElementById('lac-header');
    let dragging = false, startX = 0, startY = 0, origL = 0, origT = 0;
    hdr.addEventListener('pointerdown', e => {
        if (e.target.closest('button')) return;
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

    // Chuyển tab Feed / Quét block
    panel.querySelectorAll('.lac-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            panel.querySelectorAll('.lac-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            cfg.activeTab = tab.dataset.tab;
            document.getElementById('lac-tab-feed').style.display = cfg.activeTab === 'feed' ? 'block' : 'none';
            document.getElementById('lac-tab-scan').style.display = cfg.activeTab === 'scan' ? 'block' : 'none';
        });
    });

    // Chọn 4 Gold nằm ngang liền kề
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
        const baseY = cfg.boxes.length ? cfg.boxes[0].y : e.clientY;
        const y = Math.abs(e.clientY - baseY) < 28 ? baseY : e.clientY;
        cfg.boxes.push({
            id: cfg.boxes.length + 1,
            x: Math.round(e.clientX),
            y: Math.round(y),
            size: cfg.boxSize,
            isYellow: true,
            ratio: 0
        });
        pickBtn.textContent = `Click 4 Gold (${cfg.boxes.length}/4)`;
        if (cfg.boxes.length >= cfg.targetCount) {
            saveState();
            stopPicking();
        }
        renderBoxes();
    });

    document.getElementById('lac-align-btn').addEventListener('click', () => {
        if (cfg.boxes.length < 2) return;
        const first = cfg.boxes[0];
        cfg.boxes.forEach((b, i) => {
            b.y = first.y;
            b.x = Math.round(first.x + i * (b.size + 4));
        });
        saveState();
        renderBoxes();
    });

    document.getElementById('lac-clear-btn').addEventListener('click', () => {
        cfg.boxes = [];
        saveState();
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
    let lastTickAt = 0;

    function getOrderedBoxes() {
        const list = cfg.boxes.slice();
        if (cfg.scanOrder === 'Trái → phải') {
            return list.sort((a, b) => a.x - b.x);
        }
        return list.sort((a, b) => b.x - a.x);
    }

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
                    saveState();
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
                    saveState();
                };
                rz.addEventListener('pointermove', move);
                rz.addEventListener('pointerup', up);
            });

            aimLayer.appendChild(el);
        });

        const yellowCount = cfg.boxes.filter(x => x.isYellow !== false).length;
        document.getElementById('lac-cnt').textContent = `${cfg.boxes.length}/${cfg.targetCount}`;
        document.getElementById('lac-yellow').textContent = `${yellowCount}/${cfg.boxes.length}`;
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
        const ordered = getOrderedBoxes();
        const list = ordered.filter(b => b.isYellow !== false);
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
        if (cfg.feedMode === 'Space + W' && prev !== box.id && (now - lastSwitchAt) >= cfg.switchCooldown) {
            lastSwitchAt = now;
            setTimeout(() => { if (cfg.running && activeBoxId === box.id) sendKey(' ', 'Space', 32); }, 65);
        }
    }

    let detectTimer = null, wTimer = null, rafId = null;

    function tick() {
        if (!cfg.running || !cfg.boxes.length) return;
        if (document.hidden && !cfg.bgMode) return;

        const now = Date.now();
        lastTickAt = now;
        detectYellow();
        const ordered = getOrderedBoxes();
        const cur = cfg.boxes.find(b => b.id === activeBoxId);

        if (corsBlocked) {
            if (!cur || (now - lastFallbackAt) >= cfg.fallbackDelay) {
                lastFallbackAt = now;
                const idx = cur ? ordered.findIndex(b => b.id === cur.id) : -1;
                switchToBox(ordered[(idx + 1) % ordered.length]);
            }
        } else if (!cur || cur.isYellow === false) {
            const next = pickNextYellow(cur ? cur.id : null);
            if (next) switchToBox(next);
            else activeBoxId = null;
        } else {
            aimAt(cur.x, cur.y);
        }
        if (!document.hidden) renderBoxes();
    }

    function bgLoop() {
        if (!cfg.running) return;
        if (cfg.bgMode && (Date.now() - lastTickAt) >= 300) {
            tick();
        }
        rafId = requestAnimationFrame(bgLoop);
    }

    function setRunning(state) {
        clearInterval(detectTimer);
        clearInterval(wTimer);
        cancelAnimationFrame(rafId);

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
            const first = corsBlocked ? getOrderedBoxes()[0] : pickNextYellow(null);
            if (first) switchToBox(first);
            renderBoxes();

            detectTimer = setInterval(tick, 220);
            wTimer = setInterval(() => {
                if (!cfg.running || !activeBoxId) return;
                if (document.hidden && !cfg.bgMode) return;
                const cur = cfg.boxes.find(b => b.id === activeBoxId);
                if (cur) aimAt(cur.x, cur.y);
                sendKey('w', 'KeyW', 87);
            }, cfg.wInterval);

            if (cfg.bgMode) rafId = requestAnimationFrame(bgLoop);
        } else {
            btn.classList.remove('running');
            txt.textContent = '▶ Bắt đầu';
            st.textContent = '● Đã tắt';
            activeBoxId = null;
            renderBoxes();
        }
    }

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && cfg.running) {
            tick();
            const cur = cfg.boxes.find(b => b.id === activeBoxId);
            if (cur) {
                aimAt(cur.x, cur.y);
                if (cfg.feedMode === 'Space + W') sendKey(' ', 'Space', 32);
            }
        }
    });

    document.getElementById('lac-toggle-btn').addEventListener('click', e => {
        e.stopPropagation();
        setRunning(!cfg.running);
    });

    document.getElementById('lac-server').addEventListener('change', e => {
        cfg.server = e.target.value;
        document.getElementById('lac-server-badge').textContent = cfg.server;
    });
    document.getElementById('lac-feed-mode').addEventListener('change', e => { cfg.feedMode = e.target.value; saveState(); });
    document.getElementById('lac-w').addEventListener('change', e => { cfg.wInterval = Math.max(25, Number(e.target.value) || 60); saveState(); });
    document.getElementById('lac-min-mass').addEventListener('change', e => { cfg.minMass = Math.max(0, Number(e.target.value) || 0); });
    document.getElementById('lac-th').addEventListener('change', e => { cfg.yellowThreshold = Math.max(0.03, Math.min(0.6, Number(e.target.value) || 0.14)); saveState(); });
    document.getElementById('lac-fallback').addEventListener('change', e => { cfg.fallbackDelay = Math.max(1500, Number(e.target.value) || 5500); });
    document.getElementById('lac-respawn').addEventListener('change', e => { cfg.autoRespawn = e.target.checked; });
    document.getElementById('lac-bg').addEventListener('change', e => {
        cfg.bgMode = e.target.checked;
        saveState();
        if (cfg.running && cfg.bgMode) rafId = requestAnimationFrame(bgLoop);
    });
    document.getElementById('lac-key').addEventListener('input', e => {
        cfg.feedKey = (e.target.value || '0').toUpperCase();
        document.getElementById('lac-key-pill').textContent = cfg.feedKey;
        saveState();
    });
    document.getElementById('lac-opacity').addEventListener('input', e => {
        cfg.opacity = Number(e.target.value);
        panel.style.background = `rgba(24, 26, 40, ${cfg.opacity})`;
        saveState();
    });

    document.getElementById('lac-order').addEventListener('change', e => { cfg.scanOrder = e.target.value; saveState(); });
    document.getElementById('lac-chase').addEventListener('change', e => { cfg.chaseTarget = e.target.value; });
    document.getElementById('lac-virus-mode').addEventListener('change', e => { cfg.virusMode = e.target.value; });
    document.getElementById('lac-radius').addEventListener('change', e => { cfg.scanRadius = Math.max(500, Number(e.target.value) || 2000); saveState(); });
    document.getElementById('lac-scan-key').addEventListener('input', e => {
        cfg.scanKey = (e.target.value || 'L').toUpperCase();
        saveState();
    });

    window.addEventListener('keydown', e => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        const k = e.key.toUpperCase();
        if (k === cfg.feedKey.toUpperCase()) {
            e.preventDefault();
            setRunning(!cfg.running);
        }
    });

    renderBoxes();
})();
