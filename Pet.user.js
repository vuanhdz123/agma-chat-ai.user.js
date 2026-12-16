// ==UserScript==
// @name         Agma Pellet Radar A1-E5 (Live Tracker)
// @namespace    http://tampermonkey.net/
// @version      4.0
// @description  Radar 2D chia lưới A1-E5 theo dõi vị trí pellet và tự xóa khi bị ăn
// @match        *://agma.io/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
    'use strict';

    // =========================================================
    // 1. BỘ QUẢN LÝ DỮ LIỆU PELLET & BẢN ĐỒ
    // =========================================================
    const MAP_SIZE = 14142; // Kích thước chuẩn phổ biến của map kiểu Agar/Agma (có thể tự cập nhật từ gói tin border)
    const ROWS = ['A', 'B', 'C', 'D', 'E'];
    const COLS = ['1', '2', '3', '4', '5'];

    // Lưu trữ các hạt pellet đang tồn tại: key = entityId, value = { x, y, sector, updatedAt }
    const activePellets = new Map();
    let mapBounds = { minX: 0, minY: 0, maxX: MAP_SIZE, maxY: MAP_SIZE };
    let isRadarOn = false;
    let isRadarHidden = false;
    let selectedSector = 'ALL';

    // Quy đổi tọa độ (x, y) trên map sang mã ô A1 -> E5
    function getSectorCode(x, y) {
        const normX = Math.max(0, Math.min(0.9999, (x - mapBounds.minX) / (mapBounds.maxX - mapBounds.minX)));
        const normY = Math.max(0, Math.min(0.9999, (y - mapBounds.minY) / (mapBounds.maxY - mapBounds.minY)));
        const col = Math.floor(normX * 5);
        const row = Math.floor(normY * 5);
        return `${ROWS[row]}${COLS[col]}`;
    }

    // Thêm hoặc cập nhật vị trí hạt pellet
    function upsertPellet(id, x, y) {
        activePellets.set(id, {
            id,
            x,
            y,
            sector: getSectorCode(x, y),
            updatedAt: Date.now()
        });
    }

    // Xóa hạt ngay khi nhận tín hiệu bị người chơi/ghost khác ăn hoặc biến mất
    function removePellet(id) {
        if (activePellets.has(id)) {
            activePellets.delete(id);
        }
    }

    // =========================================================
    // 2. HOOK WEBSOCKET ĐỂ BẮT DỮ LIỆU THỰC THỂ TỪ SERVER
    // =========================================================
    const NativeWebSocket = window.WebSocket;
    window.WebSocket = function (url, protocols) {
        const ws = protocols ? new NativeWebSocket(url, protocols) : new NativeWebSocket(url);

        ws.addEventListener('message', function (event) {
            if (!isRadarOn) return;
            if (event.data instanceof ArrayBuffer) {
                decodeServerPacket(event.data);
            }
        });

        return ws;
    };
    window.WebSocket.prototype = NativeWebSocket.prototype;

    /**
     * Hàm giải mã gói tin nhị phân từ server Agma.io
     * Lưu ý: Agma.io dùng giao thức nhị phân tùy biến (có thể XOR/obfuscate theo từng phiên bản).
     * Khi bạn xác định được opcode thêm/xóa thực thể của bản cập nhật hiện tại,
     * chỉ cần gọi upsertPellet(id, x, y) và removePellet(id) tại đây.
     */
    function decodeServerPacket(buffer) {
        try {
            const view = new DataView(buffer);
            if (view.byteLength < 2) return;

            const opcode = view.getUint8(0);

            // Ví dụ cấu trúc khung chuẩn (cần đối chiếu opcode thực tế của bản Agma hiện hành):
            // 1. Cập nhật kích thước biên bản đồ (Border packet)
            if (opcode === 64 && view.byteLength >= 33) {
                mapBounds.minX = view.getFloat64(1, true);
                mapBounds.minY = view.getFloat64(9, true);
                mapBounds.maxX = view.getFloat64(17, true);
                mapBounds.maxY = view.getFloat64(25, true);
            }

            // 2. Xóa thực thể khi bị ăn (Eat / Despawn packet)
            // Khi có gói báo ID bị ăn -> gọi removePellet(eatenId) để chấm trên radar biến mất ngay
            if (opcode === 18 && view.byteLength >= 9) {
                const eatenId = view.getUint32(5, true);
                removePellet(eatenId);
            }
        } catch (err) {
            // Bỏ qua các gói tin không phải dữ liệu bản đồ để tránh giật lag
        }
    }

    // =========================================================
    // 3. GIAO DIỆN RADAR 2D A1-E5 SIÊU NHẸ (KHÔNG GÂY LAG)
    // =========================================================
    window.addEventListener('DOMContentLoaded', () => {
        // Cụm nút bật/tắt góc trên bên phải
        const controlBar = document.createElement('div');
        Object.assign(controlBar.style, {
            position: 'fixed',
            top: '12px',
            right: '12px',
            zIndex: '100002',
            display: 'flex',
            gap: '6px'
        });

        const btnMain = document.createElement('button');
        btnMain.textContent = 'Radar Pellet: OFF';
        Object.assign(btnMain.style, {
            padding: '6px 12px',
            borderRadius: '6px',
            border: 'none',
            fontWeight: 'bold',
            fontSize: '12px',
            cursor: 'pointer',
            backgroundColor: '#d9534f',
            color: '#fff'
        });

        const btnHide = document.createElement('button');
        btnHide.textContent = 'Ẩn Radar';
        Object.assign(btnHide.style, {
            padding: '6px 10px',
            borderRadius: '6px',
            border: '1px solid #555',
            fontSize: '12px',
            cursor: 'pointer',
            backgroundColor: '#222',
            color: '#00ffcc',
            display: 'none'
        });

        controlBar.appendChild(btnHide);
        controlBar.appendChild(btnMain);

        // Khung chứa Radar + Bộ lọc ô A1-E5
        const radarPanel = document.createElement('div');
        Object.assign(radarPanel.style, {
            position: 'fixed',
            bottom: '12px',
            right: '12px',
            zIndex: '100000',
            backgroundColor: 'rgba(12, 16, 22, 0.92)',
            border: '2px solid #00ffcc',
            borderRadius: '8px',
            padding: '8px',
            display: 'none',
            flexDirection: 'column',
            gap: '6px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.75)',
            userSelect: 'none'
        });

        // Thanh thông tin số lượng hạt còn lại trên map
        const infoBar = document.createElement('div');
        Object.assign(infoBar.style, {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            color: '#00ffcc',
            fontSize: '11px',
            fontWeight: 'bold'
        });
        const countLabel = document.createElement('span');
        countLabel.textContent = 'Pellet còn lại: 0';

        const filterSelect = document.createElement('select');
        Object.assign(filterSelect.style, {
            backgroundColor: '#1f2630',
            color: '#fff',
            border: '1px solid #444',
            borderRadius: '4px',
            fontSize: '11px',
            padding: '2px 4px'
        });
        const allOpt = document.createElement('option');
        allOpt.value = 'ALL';
        allOpt.textContent = 'Lọc: Toàn map';
        filterSelect.appendChild(allOpt);

        ROWS.forEach((r) => {
            COLS.forEach((c) => {
                const opt = document.createElement('option');
                opt.value = `${r}${c}`;
                opt.textContent = `Ô ${r}${c}`;
                filterSelect.appendChild(opt);
            });
        });

        filterSelect.addEventListener('change', (e) => {
            selectedSector = e.target.value;
        });

        infoBar.appendChild(countLabel);
        infoBar.appendChild(filterSelect);

        // Canvas vẽ bản đồ 250x250 chia 25 ô A1 -> E5
        const canvas = document.createElement('canvas');
        canvas.width = 250;
        canvas.height = 250;
        Object.assign(canvas.style, {
            border: '1px solid #334',
            borderRadius: '4px',
            backgroundColor: '#090c10'
        });
        const ctx = canvas.getContext('2d');

        radarPanel.appendChild(infoBar);
        radarPanel.appendChild(canvas);

        document.body.appendChild(controlBar);
        document.body.appendChild(radarPanel);

        // Vòng lặp vẽ Radar tối ưu 10 FPS (100ms/lần) để không làm lag game chính
        setInterval(() => {
            if (!isRadarOn || isRadarHidden) return;

            const w = canvas.width;
            const h = canvas.height;
            const cellW = w / 5;
            const cellH = h / 5;

            ctx.clearRect(0, 0, w, h);

            // 1. Vẽ lưới 5x5 và nhãn A1 -> E5
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.lineWidth = 1;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            for (let r = 0; r < 5; r++) {
                for (let c = 0; c < 5; c++) {
                    const code = `${ROWS[r]}${COLS[c]}`;
                    const x0 = c * cellW;
                    const y0 = r * cellH;

                    if (selectedSector === code) {
                        ctx.fillStyle = 'rgba(0, 255, 204, 0.15)';
                        ctx.fillRect(x0, y0, cellW, cellH);
                    }

                    ctx.strokeRect(x0, y0, cellW, cellH);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
                    ctx.fillText(code, x0 + cellW / 2, y0 + cellH / 2);
                }
            }

            // 2. Vẽ các hạt pellet đang tồn tại (những hạt bị ăn đã bị xóa khỏi activePellets)
            let visibleCount = 0;
            activePellets.forEach((pellet) => {
                if (selectedSector !== 'ALL' && pellet.sector !== selectedSector) return;
                visibleCount++;

                const px = ((pellet.x - mapBounds.minX) / (mapBounds.maxX - mapBounds.minX)) * w;
                const py = ((pellet.y - mapBounds.minY) / (mapBounds.maxY - mapBounds.minY)) * h;

                // Vẽ chấm sáng phát hiện pellet
                ctx.beginPath();
                ctx.arc(px, py, 3.5, 0, Math.PI * 2);
                ctx.fillStyle = '#00ff66';
                ctx.fill();
            });

            countLabel.textContent = `Pellet còn lại: ${visibleCount}`;
        }, 100);

        // Xử lý nút Bật / Tắt hoàn toàn
        btnMain.addEventListener('click', () => {
            isRadarOn = !isRadarOn;
            if (isRadarOn) {
                isRadarHidden = false;
                radarPanel.style.display = 'flex';
                btnMain.textContent = 'Radar Pellet: ON';
                btnMain.style.backgroundColor = '#28a745';
                btnHide.style.display = 'inline-block';
                btnHide.textContent = 'Ẩn Radar';
            } else {
                activePellets.clear();
                radarPanel.style.display = 'none';
                btnMain.textContent = 'Radar Pellet: OFF';
                btnMain.style.backgroundColor = '#d9534f';
                btnHide.style.display = 'none';
            }
        });

        // Xử lý nút Ẩn nhanh (vẫn nhận dữ liệu pellet ngầm nhưng dừng vẽ canvas)
        btnHide.addEventListener('click', () => {
            isRadarHidden = !isRadarHidden;
            radarPanel.style.display = isRadarHidden ? 'none' : 'flex';
            btnHide.textContent = isRadarHidden ? 'Hiện Radar' : 'Ẩn Radar';
        });
    });
})();
