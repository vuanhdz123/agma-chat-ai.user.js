// ==UserScript==
// @name         Lily Auto Coin - Agma.io Gold Block Aim
// @namespace    http://tampermonkey.net/
// @version      1.2
// @description  Lily Auto Coin - Khung aim vuông ghim Gold Block, tự nhận diện màu vàng/đen, tự Space khi đổi Gold và bắn W
// @author       Lily Auto Coin
// @match        *://agma.io/*
// @match        *://*.agma.io/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'lily_auto_coin_aim_boxes_v1';

    const cfg = {
        running: false,
        feedKey: '0',
        wInterval: 60,
        switchCooldown: 450,   // Nghỉ ngắn giữa 2 lần chuyển ô để tránh spam Space
        fallbackDelay: 5500,   // Dự phòng nếu canvas bị khóa CORS
        yellowThreshold: 0.14, // Tỷ lệ pixel vàng tối thiểu để coi là Gold còn vàng
        boxSize: 54,           // Kích thước mặc định khung aim vuông (px)
        opacity: 0.92,
        boxes: []              // [{ id, x, y, size, isYellow, ratio, lastSpaceAt }]
    };

    function defaultBoxes() {
        const cx = window.innerWidth * 0.5;
        const cy = window.innerHeight * 0.5;
        const offsets = [
            [-95, -55],
            [-30, -95],
            [35, -95],
            [100, -55]
        ];
        return offsets.map(([dx, dy], i) => ({
            id: i + 1,
            x: Math.round(cx + dx),
            y: Math.round(cy + dy),
            size: cfg.boxSize,
            isYellow: true,
            ratio: 0,
            lastSpaceAt: 0
        }));
    }

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) cfg.boxes = parsed;
        }
    } catch (e) {}
    if (!cfg.boxes.length) cfg.boxes = defaultBoxes();

    function saveBoxes() {
        try {
            const clean = cfg.boxes.map(b => ({ id: b.id, x: b.x, y: b.y, size: b.size }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
        } catch (e) {}
    }

    // --- STYLES ---
    const style = document.createElement('style');
    style.textContent = `
        #lac-panel {
            position: fixed; top: 76px; right: 18px; width: 282px;
            background: rgba(24, 26, 40, ${cfg.opacity});
            backdrop-filter: blur(8px);
            border: 1px solid rgba(140, 150, 255, 0.35);
            border-radius: 14px; color: #f0f2ff;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 13px; z-index: 99999; box-shadow: 0 8px 28px rgba(0,0,0,0.45);
            user-select: none; overflow: hidden;
        }
        #lac-header {
            display: flex; justify-content: space-between; align-items: center;
            padding: 10px 12px; background: rgba(45, 50, 82, 0.72);
            cursor: move; border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        #lac-title { font-weight: 700; font-size: 13px; color: #ffd166; }
        #lac-min-btn {
            background: none; border: none; color: #cbd5ff; font-size: 15px; cursor: pointer;
        }
        #lac-body { padding: 12px; }
        .lac-row-info {
            display: flex; justify-content: space-between; font-size: 12px;
            margin-bottom: 8px; color: #cbd5e1;
        }
        .lac-btn-main {
            width: 100%; padding: 8px 10px; border: none; border-radius: 8px;
            font-weight: 700; font-size: 13px; cursor: pointer;
            background: linear-gradient(90deg, #6366f1, #f472b6); color: #fff;
            display: flex; justify-content: center; align-items: center; gap: 8px;
            margin-bottom: 10px;
        }
        .lac-btn-main.running {
            background: linear-gradient(90deg, #14b8a6, #38bdf8); color: #0b1120;
        }
        .lac-key-pill {
            background: rgba(0,0,0,0.28); padding: 1px 6px; border-radius: 4px; font-size: 11px;
        }
        .lac-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; }
        .lac-btn-sub {
            padding: 6px; border-radius: 7px; border: 1px solid rgba(255,209,102,0.45);
            background: rgba(255,209,102,0.12); color: #ffd166; font-size: 12px;
            font-weight: 600; cursor: pointer;
        }
        .lac-btn-sub.active { background: rgba(250, 204, 21, 0.35); color: #fff; }
        .lac-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 7px; gap: 8px;
        }
        .lac-row label { color: #cbd5e1; font-size: 12px; }
        .lac-row input[type="number"], .lac-row input[type="text"] {
            background: rgba(15, 17, 30, 0.78); color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px;
            padding: 3px 6px; font-size: 12px; width: 104px; outline: none;
        }
        .lac-note { font-size: 11px; color: #94a3b8; line-height: 1.35; }

        /* Khung aim vuông ghim Gold Block */
        .lac-aim-box {
            position: fixed; z-index: 99990; box-sizing: border-box;
            border: 2px solid #ffd166; border-radius: 4px;
            background: rgba(255, 209, 102, 0.06);
            pointer-events: auto; cursor: move;
            box-shadow: 0 0 0 1px rgba(0,0,0,0.65);
        }
        .lac-aim-box.black {
            border-color: #64748b;
            background: rgba(15, 23, 42, 0.35);
            opacity: 0.72;
        }
        .lac-aim-box.active {
            border-color: #22d3ee;
            box-shadow: 0 0 12px rgba(34, 211, 238, 0.85);
        }
        .lac-aim-tag {
            position: absolute; top: -17px; left: -2px;
            font-size: 10px; font-weight: 700; padding: 1px 4px;
            border-radius: 3px; background: #ffd166; color: #0f172a;
            white-space: nowrap; pointer-events: none;
        }
        .lac-aim-box.black .lac-aim-tag { background: #475569; color: #e2e8f0; }
        .lac-aim-box.active .lac-aim-tag { background: #22d3ee; color: #042f2e; }
        .lac-aim-resize {
            position: absolute; right: -4px; bottom: -4px; width: 10px; height: 10px;
            background: #ffd166; border: 1px solid #0f172a; cursor: nwse-resize;
        }
        body.lac-hide-aim .lac-aim-box { display: none; }
    `;
    document.head.appendChild(style);

    // --- PANEL ---
    const panel = document.createElement('div');
    panel.id = 'lac-panel';
    panel.innerHTML = `
        <div id="lac-header">
            <span id="lac-title">Lily Auto Coin</span>
            <button id="lac-min-btn" title="Thu gọn">—</button>
        </div>
        <div id="lac-body">
            <div class="lac-row-info">
                <span id="lac-status">● Đã tắt</span>
                <span>Vàng: <b id="lac-yellow-cnt">0/4</b> | Aim: <b id="lac-active-id">-</b></span>
            </div>
            <button class="lac-btn-main" id="lac-toggle-btn">
                <span id="lac-toggle-text">▶ Bắt đầu</span>
                <span class="lac-key-pill" id="lac-key-pill">${cfg.feedKey}</span>
            </button>
            <div class="lac-grid-2">
                <button class="lac-btn-sub active" id="lac-show-aim-btn">Hiện aim vuông</button>
                <button class="lac-btn-sub" id="lac-add-box-btn">+ Thêm ô aim</button>
            </div>
            <div class="lac-grid-2">
                <button class="lac-btn-sub" id="lac-remove-box-btn">- Xóa ô cuối</button>
                <button class="lac-btn-sub" id="lac-reset-btn">Đặt lại 4 ô</button>
            </div>
            <div class="lac-row">
                <label>Nhịp W (ms)</label>
                <input type="number" id="lac-w-ms" value="${cfg.wInterval}" min="25" max="400">
            </div>
            <div class="lac-row">
                <label>Ngưỡng vàng</label>
                <input type="number" id="lac-thresh" value="${cfg.yellowThreshold}" min="0.03" max="0.6" step="0.02">
            </div>
            <div class="lac-row">
                <label>Dự phòng (ms)</label>
                <input type="number" id="lac-fallback" value="${cfg.fallbackDelay}" min="1500" max="20000" step="250">
            </div>
            <div class="lac-row">
                <label>Phím bật/tắt</label>
                <input type="text" id="lac-key-inp" value="${cfg.feedKey}" maxlength="1">
            </div>
            <div class="lac-note">
                Kéo khung vuông vào mặt Gold Block, kéo góc dưới-phải để chỉnh cỡ. Khung <b>xanh</b> = đang bắn (tự Space + W), khung <b>xám</b> = đã biến đen.
            </div>
        </div>
    `;
    document.body.appendChild(panel);

    // Kéo thả panel
    const hdr = document.getElementById('lac-header');
    let pDrag = false, pOffX = 0, pOffY = 0;
    hdr.addEventListener('mousedown', e => {
        if (e.target.tagName === 'BUTTON') return;
        pDrag = true; pOffX = e.clientX - panel.offsetLeft; pOffY = e.clientY - panel.offsetTop;
    });
    window.addEventListener('mousemove', e => {
        if (!pDrag) return;
        panel.style.left = (e.clientX - pOffX) + 'px';
        panel.style.top = (e.clientY - pOffY) + 'px';
        panel.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => pDrag = false);

    document.getElementById('lac-min-btn').addEventListener('click', () => {
        const b = document.getElementById('lac-body');
        b.style.display = b.style.display === 'none' ? 'block' : 'none';
    });

    // --- RENDER KHUNG AIM VUÔNG ---
    const aimLayer = document.createElement('div');
    aimLayer.id = 'lac-aim-layer';
    document.body.appendChild(aimLayer);

    let activeBoxId = null;
    let lastSwitchAt = 0;
    let corsBlocked = false;
    let lastFallbackAt = 0;

    function renderBoxes() {
        aimLayer.innerHTML = '';
        cfg.boxes.forEach((b, idx) => {
            b.id = idx + 1;
            const el = document.createElement('div');
            el.className = 'lac-aim-box' + (b.isYellow === false ? ' black' : '') + (cfg.running && activeBoxId === b.id ? ' active' : '');
            el.style.left = (b.x - b.size / 2) + 'px';
            el.style.top = (b.y - b.size / 2) + 'px';
            el.style.width = b.size + 'px';
            el.style.height = b.size + 'px';

            const tag = document.createElement('div');
            tag.className = 'lac-aim-tag';
            const pct = Math.round((b.ratio || 0) * 100);
            tag.textContent = `G${b.id} ${b.isYellow === false ? 'ĐEN' : 'VÀNG'} ${pct}%`;
            el.appendChild(tag);

            const rz = document.createElement('div');
            rz.className = 'lac-aim-resize';
            el.appendChild(rz);

            // Kéo ô aim
            el.addEventListener('mousedown', e => {
                if (e.target === rz) return;
                e.stopPropagation();
                const startX = e.clientX, startY = e.clientY;
                const origX = b.x, origY = b.y;
                const onMove = ev => {
                    b.x = Math.round(origX + (ev.clientX - startX));
                    b.y = Math.round(origY + (ev.clientY - startY));
                    el.style.left = (b.x - b.size / 2) + 'px';
                    el.style.top = (b.y - b.size / 2) + 'px';
                };
                const onUp = () => {
                    window.removeEventListener('mousemove', onMove);
                    window.removeEventListener('mouseup', onUp);
                    saveBoxes();
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
            });

            // Đổi kích thước ô vuông
            rz.addEventListener('mousedown', e => {
                e.stopPropagation();
                const startX = e.clientX, startY = e.clientY;
                const origSize = b.size;
                const onMove = ev => {
                    const delta = Math.max(ev.clientX - startX, ev.clientY - startY);
                    b.size = Math.max(26, Math.min(160, Math.round(origSize + delta)));
                    el.style.width = b.size + 'px';
                    el.style.height = b.size + 'px';
                    el.style.left = (b.x - b.size / 2) + 'px';
                    el.style.top = (b.y - b.size / 2) + 'px';
                };
                const onUp = () => {
                    window.removeEventListener('mousemove', onMove);
                    window.removeEventListener('mouseup', onUp);
                    saveBoxes();
                };
                window.addEventListener('mousemove', onMove);
                window.addEventListener('mouseup', onUp);
            });

            aimLayer.appendChild(el);
        });

        const yellowCount = cfg.boxes.filter(x => x.isYellow !== false).length;
        document.getElementById('lac-yellow-cnt').textContent = `${yellowCount}/${cfg.boxes.length}`;
        document.getElementById('lac-active-id').textContent = cfg.running && activeBoxId ? `G${activeBoxId}` : '-';
    }

    // --- NHẬN DIỆN MÀU VÀNG GOLD BLOCK ---
    function getGameCanvas() {
        return document.querySelector('#canvas') || document.querySelector('canvas');
    }

    function detectYellowBoxes() {
        const canvas = getGameCanvas();
        if (!canvas || corsBlocked) return;
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height || !canvas.width || !canvas.height) return;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        try {
            for (const b of cfg.boxes) {
                const left = Math.max(0, Math.floor((b.x - b.size / 2 - rect.left) * scaleX));
                const top = Math.max(0, Math.floor((b.y - b.size / 2 - rect.top) * scaleY));
                const w = Math.max(4, Math.min(canvas.width - left, Math.floor(b.size * scaleX)));
                const h = Math.max(4, Math.min(canvas.height - top, Math.floor(b.size * scaleY)));
                if (w <= 0 || h <= 0) continue;

                const data = ctx.getImageData(left, top, w, h).data;
                let yellowPx = 0;
                let totalPx = 0;
                const step = 4; // Lấy mẫu thưa để giữ FPS cao

                for (let i = 0; i < data.length; i += 4 * step) {
                    const r = data[i], g = data[i + 1], bl = data[i + 2];
                    totalPx++;
                    // Nhận diện sắc vàng/vàng cam của Gold Block, loại trừ nền tối/đen
                    if (r > 155 && g > 115 && bl < 110 && (r - bl) > 75) {
                        yellowPx++;
                    }
                }

                b.ratio = totalPx ? yellowPx / totalPx : 0;
                b.isYellow = b.ratio >= cfg.yellowThreshold;
            }
        } catch (e) {
            corsBlocked = true;
        }
    }

    // --- ĐIỀU KHIỂN CHUỘT & PHÍM ---
    function aimAt(x, y) {
        const canvas = getGameCanvas() || window;
        canvas.dispatchEvent(new MouseEvent('mousemove', {
            clientX: x, clientY: y, bubbles: true, cancelable: true, view: window
        }));
    }

    function sendKey(key, code, keyCode) {
        const target = document.activeElement && document.activeElement !== document.body
            ? document.activeElement
            : window;
        target.dispatchEvent(new KeyboardEvent('keydown', { key, code, keyCode, which: keyCode, bubbles: true }));
        setTimeout(() => {
            target.dispatchEvent(new KeyboardEvent('keyup', { key, code, keyCode, which: keyCode, bubbles: true }));
        }, 28);
    }

    function pickNextYellowBox(excludeId = null) {
        const candidates = cfg.boxes.filter(b => b.isYellow !== false);
        if (!candidates.length) return null;
        if (excludeId == null) return candidates[0];
        const idx = candidates.findIndex(b => b.id === excludeId);
        if (idx === -1) return candidates[0];
        return candidates[(idx + 1) % candidates.length];
    }

    function switchToBox(box, triggerSpace) {
        if (!box) return;
        const prevId = activeBoxId;
        activeBoxId = box.id;
        aimAt(box.x, box.y);

        const now = Date.now();
        if (triggerSpace && prevId !== box.id && (now - lastSwitchAt) >= cfg.switchCooldown) {
            lastSwitchAt = now;
            setTimeout(() => {
                if (cfg.running && activeBoxId === box.id) {
                    sendKey(' ', 'Space', 32);
                }
            }, 70);
        }
    }

    // --- VÒNG LẶP CHÍNH ---
    let detectTimer = null;
    let wTimer = null;

    function tickFarm() {
        if (!cfg.running || !cfg.boxes.length) return;
        detectYellowBoxes();

        const now = Date.now();
        let current = cfg.boxes.find(b => b.id === activeBoxId);

        if (corsBlocked) {
            if (!current || (now - lastFallbackAt) >= cfg.fallbackDelay) {
                lastFallbackAt = now;
                const curIdx = current ? cfg.boxes.findIndex(b => b.id === current.id) : -1;
                const next = cfg.boxes[(curIdx + 1) % cfg.boxes.length];
                switchToBox(next, true);
            }
        } else {
            if (!current || current.isYellow === false) {
                const next = pickNextYellowBox(current ? current.id : null);
                if (next) {
                    switchToBox(next, true);
                } else {
                    activeBoxId = null;
                }
            } else {
                aimAt(current.x, current.y);
            }
        }

        renderBoxes();
    }

    function setRunning(state) {
        cfg.running = state;
        const btn = document.getElementById('lac-toggle-btn');
        const txt = document.getElementById('lac-toggle-text');
        const st = document.getElementById('lac-status');

        clearInterval(detectTimer);
        clearInterval(wTimer);

        if (cfg.running) {
            btn.classList.add('running');
            txt.textContent = '■ Dừng';
            st.textContent = corsBlocked ? '● Đang farm (fallback)' : '● Đang farm';
            activeBoxId = null;
            lastFallbackAt = Date.now();

            detectYellowBoxes();
            const first = corsBlocked ? cfg.boxes[0] : pickNextYellowBox(null);
            if (first) switchToBox(first, true);
            renderBoxes();

            detectTimer = setInterval(tickFarm, 220);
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

    // --- CONTROLS ---
    document.getElementById('lac-toggle-btn').addEventListener('click', () => setRunning(!cfg.running));

    const showAimBtn = document.getElementById('lac-show-aim-btn');
    showAimBtn.addEventListener('click', () => {
        const hidden = document.body.classList.toggle('lac-hide-aim');
        showAimBtn.classList.toggle('active', !hidden);
        showAimBtn.textContent = hidden ? 'Ẩn aim vuông' : 'Hiện aim vuông';
    });

    document.getElementById('lac-add-box-btn').addEventListener('click', () => {
        const last = cfg.boxes[cfg.boxes.length - 1] || { x: window.innerWidth / 2, y: window.innerHeight / 2, size: cfg.boxSize };
        cfg.boxes.push({ id: cfg.boxes.length + 1, x: last.x + 40, y: last.y, size: last.size || cfg.boxSize, isYellow: true, ratio: 0 });
        saveBoxes();
        renderBoxes();
    });

    document.getElementById('lac-remove-box-btn').addEventListener('click', () => {
        if (cfg.boxes.length > 1) {
            cfg.boxes.pop();
            saveBoxes();
            renderBoxes();
        }
    });

    document.getElementById('lac-reset-btn').addEventListener('click', () => {
        cfg.boxes = defaultBoxes();
        saveBoxes();
        renderBoxes();
    });

    document.getElementById('lac-w-ms').addEventListener('change', e => cfg.wInterval = Math.max(25, Number(e.target.value) || 60));
    document.getElementById('lac-thresh').addEventListener('change', e => cfg.yellowThreshold = Math.max(0.03, Math.min(0.6, Number(e.target.value) || 0.14)));
    document.getElementById('lac-fallback').addEventListener('change', e => cfg.fallbackDelay = Math.max(1500, Number(e.target.value) || 5500));
    document.getElementById('lac-key-inp').addEventListener('input', e => {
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
