// ==UserScript==
// @name         Lily Auto Coin - Agma.io Gold Block
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Lily Auto Coin - Auto farm 4 Gold Block ở góc A1 (Space + W xoay vòng 1->2->3->4->1)
// @author       Lily Auto Coin
// @match        *://agma.io/*
// @match        *://*.agma.io/*
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'lily_auto_coin_blocks';

    const cfg = {
        running: false,
        activeTab: 'feed',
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
        cycleDelay: 5500,
        currentBlockIdx: 0,
        blocks: []
    };

    let isPickingBlocks = false;
    const savedBlocks = localStorage.getItem(STORAGE_KEY);
    if (savedBlocks) {
        try { cfg.blocks = JSON.parse(savedBlocks); } catch (e) {}
    }

    const style = document.createElement('style');
    style.textContent = `
        #lac-panel {
            position: fixed; top: 80px; right: 20px; width: 280px;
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
            padding: 10px 12px; background: rgba(45, 50, 82, 0.65);
            cursor: move; border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        #lac-title { font-weight: 700; font-size: 13px; color: #ffd166; letter-spacing: 0.2px; }
        #lac-hdr-btns button {
            background: none; border: none; color: #cbd5ff; font-size: 15px;
            cursor: pointer; margin-left: 6px; padding: 0 4px;
        }
        #lac-body { padding: 12px; }
        .lac-status-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 8px; font-size: 12px;
        }
        .lac-badge {
            background: rgba(56, 189, 248, 0.2); color: #7dd3fc;
            padding: 2px 8px; border-radius: 99px; font-weight: 600;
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
            background: rgba(0,0,0,0.28); padding: 1px 6px; border-radius: 4px;
            font-size: 11px; font-weight: 700;
        }
        .lac-tabs {
            display: flex; gap: 6px; margin-bottom: 10px;
            background: rgba(0,0,0,0.25); padding: 3px; border-radius: 8px;
        }
        .lac-tab {
            flex: 1; text-align: center; padding: 5px 0; border-radius: 6px;
            cursor: pointer; font-weight: 600; font-size: 12px; color: #a5b4fc;
        }
        .lac-tab.active {
            background: rgba(129, 140, 248, 0.35); color: #fff;
            border: 1px solid rgba(165, 180, 252, 0.45);
        }
        .lac-row {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 8px; gap: 8px;
        }
        .lac-row label { color: #cbd5e1; font-size: 12px; }
        .lac-row select, .lac-row input[type="number"], .lac-row input[type="text"] {
            background: rgba(15, 17, 30, 0.75); color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 6px;
            padding: 3px 6px; font-size: 12px; width: 115px; outline: none;
        }
        .lac-btn-sub {
            width: 100%; padding: 6px; border-radius: 6px; border: 1px solid rgba(255,209,102,0.5);
            background: rgba(255,209,102,0.12); color: #ffd166; font-size: 12px;
            font-weight: 600; cursor: pointer; margin-bottom: 8px;
        }
        .lac-note { font-size: 11px; color: #94a3b8; line-height: 1.35; margin-top: 6px; }
    `;
    document.head.appendChild(style);

    const panel = document.createElement('div');
    panel.id = 'lac-panel';
    panel.innerHTML = `
        <div id="lac-header">
            <span id="lac-title">Lily Auto Coin</span>
            <div id="lac-hdr-btns">
                <button id="lac-min-btn" title="Thu gọn">—</button>
            </div>
        </div>
        <div id="lac-body">
            <div class="lac-status-row">
                <span id="lac-status-dot">● Đã tắt</span>
                <span class="lac-badge" id="lac-server-badge">Gigantic</span>
            </div>
            <div class="lac-status-row">
                <span>Gold block: <b id="lac-block-count">${cfg.blocks.length}/4</b></span>
                <span style="color:#38bdf8;">Block hiện tại: <b id="lac-cur-idx">-</b></span>
            </div>
            <button class="lac-btn-main" id="lac-toggle-btn">
                <span id="lac-toggle-text">▶ Bắt đầu</span>
                <span class="lac-key-pill" id="lac-key-badge">${cfg.feedKey}</span>
            </button>

            <div class="lac-tabs">
                <div class="lac-tab active" data-tab="feed">Feed</div>
                <div class="lac-tab" data-tab="scan">Quét block</div>
            </div>

            <div id="lac-tab-feed">
                <button class="lac-btn-sub" id="lac-pick-btn">📍 Chấm 4 vị trí Gold Block (0/4)</button>
                <div class="lac-row">
                    <label>Kiểu feed</label>
                    <select id="lac-feed-mode">
                        <option value="Space + W" selected>Space + W</option>
                        <option value="W ×1">W ×1</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Nhịp W (ms)</label>
                    <input type="number" id="lac-w-interval" value="${cfg.wInterval}" min="20" max="500">
                </div>
                <div class="lac-row">
                    <label>Đổi block sau (ms)</label>
                    <input type="number" id="lac-cycle-delay" value="${cfg.cycleDelay}" min="1000" max="15000" step="200">
                </div>
                <div class="lac-row">
                    <label>Phím bật/tắt</label>
                    <input type="text" id="lac-feed-key" value="${cfg.feedKey}" maxlength="1">
                </div>
                <div class="lac-row">
                    <label>Độ trong nền</label>
                    <input type="range" id="lac-opacity" min="0.4" max="1" step="0.05" value="${cfg.opacity}" style="width:115px;">
                </div>
            </div>

            <div id="lac-tab-scan" style="display:none;">
                <div class="lac-row">
                    <label>Thứ tự block</label>
                    <select id="lac-scan-order">
                        <option value="Phải → trái">Phải → trái</option>
                        <option value="Trái → phải">Trái → phải</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Đuổi mục tiêu</label>
                    <select id="lac-chase">
                        <option value="Virus">Virus</option>
                        <option value="Tắt">Tắt</option>
                    </select>
                </div>
                <div class="lac-row">
                    <label>Virus (thường)</label>
                    <select id="lac-virus-mode">
                        <option value="Cả khi feed">Cả khi feed</option>
                        <option value="Chỉ khi rảnh">Chỉ khi rảnh</option>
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
                <b>Lily Auto Coin</b>: Chấm 4 vị trí Gold Block ở góc A1, nhấn <b>${cfg.feedKey}</b> để chạy vòng lặp 1→2→3→4→1.
            </div>
        </div>
    `;
    document.body.appendChild(panel);

    const hdr = document.getElementById('lac-header');
    let dragging = false, offX = 0, offY = 0;
    hdr.addEventListener('mousedown', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        dragging = true;
        offX = e.clientX - panel.offsetLeft;
        offY = e.clientY - panel.offsetTop;
    });
    window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        panel.style.left = (e.clientX - offX) + 'px';
        panel.style.top = (e.clientY - offY) + 'px';
        panel.style.right = 'auto';
    });
    window.addEventListener('mouseup', () => dragging = false);

    const bodyEl = document.getElementById('lac-body');
    document.getElementById('lac-min-btn').addEventListener('click', () => {
        bodyEl.style.display = bodyEl.style.display === 'none' ? 'block' : 'none';
    });

    panel.querySelectorAll('.lac-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            panel.querySelectorAll('.lac-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const name = tab.dataset.tab;
            document.getElementById('lac-tab-feed').style.display = name === 'feed' ? 'block' : 'none';
            document.getElementById('lac-tab-scan').style.display = name === 'scan' ? 'block' : 'none';
        });
    });

    const pickBtn = document.getElementById('lac-pick-btn');
    const blockCountEl = document.getElementById('lac-block-count');
    function updateBlockUI() {
        blockCountEl.textContent = `${cfg.blocks.length}/4`;
        pickBtn.textContent = isPickingBlocks
            ? `Đang chọn... click vào Gold (${cfg.blocks.length}/4)`
            : `📍 Chấm 4 vị trí Gold Block (${cfg.blocks.length}/4)`;
    }
    updateBlockUI();

    document.getElementById('lac-feed-mode').addEventListener('change', e => cfg.feedMode = e.target.value);
    document.getElementById('lac-w-interval').addEventListener('change', e => cfg.wInterval = Math.max(20, Number(e.target.value) || 60));
    document.getElementById('lac-cycle-delay').addEventListener('change', e => cfg.cycleDelay = Math.max(1000, Number(e.target.value) || 5500));
    document.getElementById('lac-feed-key').addEventListener('input', e => {
        cfg.feedKey = e.target.value.toUpperCase() || '0';
        document.getElementById('lac-key-badge').textContent = cfg.feedKey;
    });
    document.getElementById('lac-scan-key').addEventListener('input', e => cfg.scanKey = e.target.value.toUpperCase() || 'L');
    document.getElementById('lac-opacity').addEventListener('input', e => {
        cfg.opacity = Number(e.target.value);
        panel.style.background = `rgba(24, 26, 40, ${cfg.opacity})`;
    });
    document.getElementById('lac-scan-order').addEventListener('change', e => cfg.scanOrder = e.target.value);

    pickBtn.addEventListener('click', () => {
        cfg.blocks = [];
        isPickingBlocks = true;
        updateBlockUI();
    });

    document.addEventListener('click', (e) => {
        if (!isPickingBlocks) return;
        if (panel.contains(e.target)) return;
        cfg.blocks.push({ x: e.clientX, y: e.clientY });
        if (cfg.blocks.length >= 4) {
            isPickingBlocks = false;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg.blocks));
        }
        updateBlockUI();
    }, true);

    function getCanvas() {
        return document.querySelector('#canvas') || document.querySelector('canvas');
    }

    function moveMouseTo(x, y) {
        const canvas = getCanvas();
        if (!canvas) return;
        canvas.dispatchEvent(new MouseEvent('mousemove', {
            clientX: x, clientY: y, bubbles: true, cancelable: true, view: window
        }));
    }

    function pressKey(key, keyCode) {
        const target = document.activeElement || window;
        const code = key === ' ' ? 'Space' : 'KeyW';
        target.dispatchEvent(new KeyboardEvent('keydown', { key, code, keyCode, which: keyCode, bubbles: true }));
        setTimeout(() => {
            target.dispatchEvent(new KeyboardEvent('keyup', { key, code, keyCode, which: keyCode, bubbles: true }));
        }, 25);
    }

    let wTimer = null;
    let switchTimer = null;

    function focusCurrentBlock() {
        if (cfg.blocks.length === 0) return;
        const idx = cfg.scanOrder === 'Trái → phải'
            ? cfg.currentBlockIdx
            : (cfg.blocks.length - 1 - cfg.currentBlockIdx);
        const pt = cfg.blocks[idx];
        moveMouseTo(pt.x, pt.y);
        document.getElementById('lac-cur-idx').textContent = `#${idx + 1}`;
        if (cfg.feedMode === 'Space + W') {
            pressKey(' ', 32);
        }
    }

    function toggleRun() {
        cfg.running = !cfg.running;
        const btn = document.getElementById('lac-toggle-btn');
        const txt = document.getElementById('lac-toggle-text');
        const dot = document.getElementById('lac-status-dot');

        if (cfg.running) {
            dot.textContent = cfg.blocks.length < 4 ? `● Chờ ${4 - cfg.blocks.length} block` : '● Đang farm';
            btn.classList.add('running');
            txt.textContent = '■ Dừng';

            cfg.currentBlockIdx = 0;
            focusCurrentBlock();

            wTimer = setInterval(() => {
                if (!cfg.running) return;
                pressKey('w', 87);
            }, cfg.wInterval);

            switchTimer = setInterval(() => {
                if (!cfg.running || cfg.blocks.length === 0) return;
                cfg.currentBlockIdx = (cfg.currentBlockIdx + 1) % cfg.blocks.length;
                focusCurrentBlock();
            }, cfg.cycleDelay);
        } else {
            btn.classList.remove('running');
            txt.textContent = '▶ Bắt đầu';
            dot.textContent = '● Đã tắt';
            document.getElementById('lac-cur-idx').textContent = '-';
            clearInterval(wTimer);
            clearInterval(switchTimer);
        }
    }

    document.getElementById('lac-toggle-btn').addEventListener('click', toggleRun);

    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
        if (e.key.toUpperCase() === cfg.feedKey.toUpperCase()) {
            e.preventDefault();
            toggleRun();
        }
    });
})();
