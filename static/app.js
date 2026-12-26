document.addEventListener('DOMContentLoaded', () => {
    const characterImage = document.getElementById('character-image');
    const characterRing = document.getElementById('character-ring');
    const localCameraPreview = document.getElementById('local-camera-preview');
    const statusEl = document.getElementById('status');
    const rollingCaptionsEl = document.getElementById('rolling-captions');
    const liveBar = document.getElementById('live-bar');
    const liveStateText = document.getElementById('live-state-text');
    const liveHint = document.getElementById('live-hint');
    const micMeterFill = document.getElementById('mic-meter-fill');
    const voiceSelect = document.getElementById('voice-select');
    const callButton = document.getElementById('call-button');
    const callButtonLabel = document.getElementById('call-button-label');
    const muteButton = document.getElementById('mute-button');
    const muteIconOn = document.getElementById('mute-icon-on');
    const muteIconOff = document.getElementById('mute-icon-off');
    const cameraButton = document.getElementById('camera-button');
    const remoteAudio = document.getElementById('remote-audio');

    const OPEN_MOUTH_IMG = '/static/images/char-mouth-open.png';
    const CLOSED_MOUTH_IMG = '/static/images/char-mouth-closed.png';
    const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

    // 画像をプリロードして口パクのちらつきを防ぐ
    [OPEN_MOUTH_IMG, CLOSED_MOUTH_IMG].forEach((src) => {
        const img = new Image();
        img.src = src;
    });

    // === Rolling Captions (Gemini Live Duplex 1 推奨 3行ウィンドウ) ===
    const MAX_CAPTION_ROWS = 3;
    const SILENCE_SPLIT_MS = 900;
    const MAX_CHARS_PER_ROW = 38;

    function createRollingCaptions() {
        const openStreams = new Map(); // transcript_id -> { source }
        const lastUpdatedBySpeaker = new Map(); // source -> { rowId, timestamp }
        const rows = []; // [{ id, source, text }]
        let nextRowId = 1;

        function appendText(source, text, now = Date.now()) {
            const prev = lastUpdatedBySpeaker.get(source);
            const existingRow = prev && rows.find((r) => r.id === prev.rowId);
            const currentLen = existingRow ? existingRow.text.trim().length : 0;

            if (
                existingRow &&
                now - prev.timestamp < SILENCE_SPLIT_MS &&
                currentLen < MAX_CHARS_PER_ROW
            ) {
                existingRow.text += text;
                lastUpdatedBySpeaker.set(source, { rowId: existingRow.id, timestamp: now });
                return existingRow.id;
            }

            const row = { id: nextRowId++, source, text: text.trimStart() };
            rows.push(row);
            while (rows.length > MAX_CAPTION_ROWS) rows.shift();
            lastUpdatedBySpeaker.set(source, { rowId: row.id, timestamp: now });
            return row.id;
        }

        return {
            reset() {
                openStreams.clear();
                lastUpdatedBySpeaker.clear();
                rows.length = 0;
            },
            handleEvent(event) {
                if (event.event_type === 'output.transcript.start') {
                    openStreams.set(event.transcript_id, {
                        source: event.source || 'model',
                    });
                } else if (
                    event.event_type === 'output.transcript.delta' &&
                    event.transcription_type !== 'interim' &&
                    event.text
                ) {
                    const stream = openStreams.get(event.transcript_id);
                    const source = stream ? stream.source : (event.source || 'model');
                    appendText(source, event.text);
                } else if (event.event_type === 'output.transcript.stop') {
                    openStreams.delete(event.transcript_id);
                }
                return rows.map((r) => ({ ...r }));
            },
        };
    }

    const rollingCaptions = createRollingCaptions();

    function renderCaptions(rows) {
        if (!rows || rows.length === 0) {
            rollingCaptionsEl.classList.add('hidden');
            statusEl.classList.remove('hidden');
            return;
        }
        statusEl.classList.add('hidden');
        rollingCaptionsEl.classList.remove('hidden');
        rollingCaptionsEl.innerHTML = '';

        for (const row of rows) {
            const rowEl = document.createElement('div');
            const isUser = row.source === 'user';
            rowEl.className = `caption-row ${isUser ? 'user' : 'model'}`;

            const speakerEl = document.createElement('span');
            speakerEl.className = 'caption-speaker';
            speakerEl.textContent = isUser ? 'プロデューサーさん' : 'カノン';

            const textEl = document.createElement('span');
            textEl.className = 'caption-text';
            textEl.textContent = row.text;

            rowEl.appendChild(speakerEl);
            rowEl.appendChild(textEl);
            rollingCaptionsEl.appendChild(rowEl);
        }
    }

    // === 音声選択肢ロード ===
    async function loadVoices() {
        const fallbackVoices = [
            { id: 'Leda', label: 'Leda — 若々しく可憐 (Youthful・おすすめ)' },
            { id: 'Zephyr', label: 'Zephyr — 明るく軽やか (Bright)' },
            { id: 'Laomedeia', label: 'Laomedeia — 元気で弾む (Upbeat)' },
            { id: 'Autonoe', label: 'Autonoe — 華やかで明るい (Bright)' },
            { id: 'Aoede', label: 'Aoede — 爽やかで軽快 (Breezy)' },
            { id: 'Fola', label: 'Fola — Duplex標準 (Default)' },
        ];
        let voices = fallbackVoices;
        let defaultVoice = 'Leda';

        try {
            const res = await fetch('/api/voices');
            if (res.ok) {
                const data = await res.json();
                if (Array.isArray(data.voices) && data.voices.length > 0) {
                    voices = data.voices;
                }
                if (data.default_voice) {
                    defaultVoice = data.default_voice;
                }
            }
        } catch (err) {
            console.warn('Failed to fetch /api/voices, using defaults:', err);
        }

        voiceSelect.innerHTML = '';
        voices.forEach((v) => {
            const opt = document.createElement('option');
            opt.value = v.id;
            opt.textContent = v.label || v.id;
            if (v.id === defaultVoice) {
                opt.selected = true;
            }
            voiceSelect.appendChild(opt);
        });
    }

    loadVoices();

    // === WebRTC & 音声解析（リップシンク・マイクメーター）状態 ===
    let callState = 'idle'; // 'idle' | 'connecting' | 'active'
    const expression = new KanonExpression();
    let expressionTicket = null;
    let isMuted = false;
    let isCameraOn = false;
    let isReconnecting = false;

    let interactionId = null;
    let authToken = null;
    let pc = null;
    let eventsChannel = null;
    let micStream = null;
    let cameraStream = null;
    let cameraTimer = null;
    let cameraCanvas = null;
    let cameraCtx = null;

    let audioCtx = null;
    let micAnalyser = null;
    let micSourceNode = null;
    let remoteAnalyser = null;
    let remoteSourceNode = null;
    let rafId = null;

    // リップシンク制御用状態
    let opening = 0;
    let lastSample = 0;
    let lastVoiceActiveMs = -Infinity;
    let fallbackOpen = false;

    function displayMouth(value) {
        if (window.kanonAvatar) {
            window.kanonAvatar.setMouth(value);
        } else if (fallbackOpen !== (value > 0.24)) {
            fallbackOpen = value > 0.24;
            characterImage.src = fallbackOpen ? OPEN_MOUTH_IMG : CLOSED_MOUTH_IMG;
        }
    }

    function resetMouth() {
        opening = lastSample = 0;
        lastVoiceActiveMs = -Infinity;
        displayMouth(0);
        setSpeakingGlow(false);
    }

    function followRemoteVoice(rms, now) {
        const dt = lastSample ? Math.min(100, now - lastSample) : 16;
        lastSample = now;
        // Suppress background noise, compress strong syllables and release gently.
        const target = Math.min(1, Math.sqrt(Math.max(0, rms - 0.008) / 0.12));
        if (target > 0) lastVoiceActiveMs = now;
        const speaking = now - lastVoiceActiveMs < 150;
        const tau = target > opening ? 24 : 55;
        opening = speaking ? opening + (target - opening) * (1 - Math.exp(-dt / tau)) : 0;
        displayMouth(opening);
        setSpeakingGlow(speaking);
    }

    function setSpeakingGlow(speaking) {
        expression.remoteSpeaking(speaking);
        characterRing.classList.toggle('speaking', speaking);
    }

    function setUiState(state, message) {
        callState = state;
        callButton.classList.remove('connecting', 'active');
        liveBar.classList.remove('hidden', 'connecting', 'active', 'muted');

        if (state === 'idle') {
            callButton.disabled = false;
            callButtonLabel.textContent = 'ライブ開始';
            voiceSelect.disabled = false;
            muteButton.disabled = true;
            cameraButton.disabled = true;
            muteButton.classList.remove('muted');
            cameraButton.classList.remove('active');
            muteIconOn.classList.remove('hidden');
            muteIconOff.classList.add('hidden');
            liveBar.classList.add('hidden');
            micMeterFill.style.width = '0%';
            resetMouth();
            return;
        }

        voiceSelect.disabled = true;

        if (state === 'connecting') {
            callButton.disabled = true;
            callButton.classList.add('connecting');
            callButtonLabel.textContent = '接続中...';
            muteButton.disabled = true;
            cameraButton.disabled = true;
            liveBar.classList.add('connecting');
        } else if (state === 'active') {
            callButton.disabled = false;
            callButton.classList.add('active');
            callButtonLabel.textContent = '通話終了';
            muteButton.disabled = false;
            cameraButton.disabled = false;
            liveBar.classList.add(isMuted ? 'muted' : 'active');
        }

        if (message) {
            liveStateText.textContent = message;
        }
    }

    function ensureAudioContext() {
        if (!audioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioCtx();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume().catch(() => {});
        }
        return audioCtx;
    }

    function attachMicAnalyser(stream) {
        const ctx = ensureAudioContext();
        if (micSourceNode) {
            try { micSourceNode.disconnect(); } catch (_) {}
        }
        micSourceNode = ctx.createMediaStreamSource(stream);
        micAnalyser = ctx.createAnalyser();
        micAnalyser.fftSize = 256;
        micAnalyser.smoothingTimeConstant = 0.5;
        micSourceNode.connect(micAnalyser);
        startAudioAnalysisLoop();
    }

    function attachRemoteAnalyser(stream) {
        const ctx = ensureAudioContext();
        if (remoteSourceNode) {
            try { remoteSourceNode.disconnect(); } catch (_) {}
        }
        remoteSourceNode = ctx.createMediaStreamSource(stream);
        remoteAnalyser = ctx.createAnalyser();
        remoteAnalyser.fftSize = 512;
        remoteAnalyser.smoothingTimeConstant = 0.4;
        remoteSourceNode.connect(remoteAnalyser);
        startAudioAnalysisLoop();
    }

    function computeRms(analyser, buf) {
        analyser.getFloatTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) {
            sumSq += buf[i] * buf[i];
        }
        return Math.sqrt(sumSq / buf.length);
    }

    function startAudioAnalysisLoop() {
        if (rafId !== null) return;
        const micBuf = new Float32Array(256);
        const remoteBuf = new Float32Array(512);

        const tick = () => {
            rafId = requestAnimationFrame(tick);
            const now = performance.now();

            // 1) マイク入力レベルメーター
            if (micAnalyser && !isMuted) {
                const micRms = computeRms(micAnalyser, micBuf);
                const pct = Math.min(100, Math.round(micRms * 500));
                micMeterFill.style.width = `${pct}%`;
            } else {
                micMeterFill.style.width = '0%';
            }

            // 2) カノン音声（WebRTCリモートトラック）によるリアルタイム口パク
            if (remoteAnalyser && !remoteAudio.paused && !remoteAudio.muted && remoteAudio.volume > 0) {
                followRemoteVoice(computeRms(remoteAnalyser, remoteBuf), now);
            } else if (lastSample) {
                resetMouth();
            }
        };

        rafId = requestAnimationFrame(tick);
    }

    function stopAudioAnalysisLoop() {
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (micSourceNode) {
            try { micSourceNode.disconnect(); } catch (_) {}
            micSourceNode = null;
        }
        if (remoteSourceNode) {
            try { remoteSourceNode.disconnect(); } catch (_) {}
            remoteSourceNode = null;
        }
        micAnalyser = null;
        remoteAnalyser = null;
        resetMouth();
    }

    // === カメラ（1 FPS JPEG over "events" DataChannel） ===
    function stopCamera() {
        isCameraOn = false;
        cameraButton.classList.remove('active');
        if (cameraTimer !== null) {
            clearInterval(cameraTimer);
            cameraTimer = null;
        }
        if (cameraStream) {
            cameraStream.getTracks().forEach((t) => t.stop());
            cameraStream = null;
        }
        localCameraPreview.srcObject = null;
        localCameraPreview.classList.add('hidden');
        liveHint.textContent = '割り込み・相槌OK';
    }

    async function startCamera() {
        if (callState !== 'active') return;
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 640 },
                    height: { ideal: 360 },
                    frameRate: { ideal: 1, max: 5 },
                },
                audio: false,
            });
            localCameraPreview.srcObject = cameraStream;
            localCameraPreview.classList.remove('hidden');

            if (!cameraCanvas) {
                cameraCanvas = document.createElement('canvas');
                cameraCanvas.width = 640;
                cameraCanvas.height = 360;
                cameraCtx = cameraCanvas.getContext('2d');
            }

            isCameraOn = true;
            cameraButton.classList.add('active');
            liveHint.textContent = 'カメラ映像送信中 (1 FPS)';

            const sendFrame = () => {
                if (!isCameraOn || !eventsChannel || eventsChannel.readyState !== 'open') return;
                if (localCameraPreview.readyState < 2) return;
                cameraCtx.drawImage(localCameraPreview, 0, 0, 640, 360);
                // DataChannel の 64 KiB 制限内に収まる品質でエンコード
                const dataUrl = cameraCanvas.toDataURL('image/jpeg', 0.65);
                const base64 = dataUrl.split(',')[1];
                if (!base64 || base64.length > 58000) return;
                try {
                    eventsChannel.send(JSON.stringify({
                        event_type: 'input.video.append',
                        mime_type: 'image/jpeg',
                        data: base64,
                    }));
                } catch (err) {
                    console.warn('Video frame send skipped:', err);
                }
            };

            // 1秒ごとに1フレーム送信（1 FPS上限）
            cameraTimer = setInterval(sendFrame, 1000);
        } catch (err) {
            console.error('Camera start failed:', err);
            statusEl.textContent = `カメラを開始できませんでした: ${err.message}`;
            stopCamera();
        }
    }

    // === WebRTC 接続・イベント処理 ===
    function waitForIceGathering(peerConnection, timeoutMs = 2500) {
        if (peerConnection.iceGatheringState === 'complete') {
            return Promise.resolve();
        }
        return new Promise((resolve) => {
            let settled = false;
            const done = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                peerConnection.removeEventListener('icegatheringstatechange', onState);
                resolve();
            };
            const onState = () => {
                if (peerConnection.iceGatheringState === 'complete') {
                    done();
                }
            };
            const timer = setTimeout(done, timeoutMs);
            peerConnection.addEventListener('icegatheringstatechange', onState);
        });
    }

    function teardownPeerConnection() {
        expression.stop();
        if (remoteSourceNode) {
            try { remoteSourceNode.disconnect(); } catch (_) {}
            remoteSourceNode = null;
        }
        remoteAnalyser = null;

        if (eventsChannel) {
            eventsChannel.onopen = null;
            eventsChannel.onmessage = null;
            eventsChannel.onerror = null;
            eventsChannel.onclose = null;
            try { eventsChannel.close(); } catch (_) {}
            eventsChannel = null;
        }
        if (pc) {
            pc.ontrack = null;
            pc.onconnectionstatechange = null;
            try { pc.close(); } catch (_) {}
            pc = null;
        }
        remoteAudio.srcObject = null;
        resetMouth();
    }

    function handleServerEvent(event) {
        if (!event || !event.event_type) return;
        const type = event.event_type;

        if (type === 'interaction.connected') {
            isReconnecting = false;
            setUiState('active', isMuted ? 'ミュート中（カノンの声は聞こえます）' : 'ライブ接続中 — 話しかけてください');
        } else if (
            type === 'output.transcript.start' ||
            type === 'output.transcript.delta' ||
            type === 'output.transcript.stop'
        ) {
            const rows = rollingCaptions.handleEvent(event);
            renderCaptions(rows);
        } else if (type === 'interaction.requires_reconnection') {
            // サーバーメンテナンスによるドレイン通知 → 同じ interactionId に再接続
            if (!isReconnecting && callState === 'active') {
                isReconnecting = true;
                liveStateText.textContent = 'セッションをシームレスに再接続中...';
                reconnectWebRtcLeg();
            }
        } else if (type === 'interaction.completed' || type === 'interaction.cancelled') {
            if (!isReconnecting && callState !== 'idle') {
                stopCall({ sendComplete: false });
            }
        } else if (type === 'error') {
            const errMsg = event.error?.message || JSON.stringify(event.error || event);
            console.error('Duplex server error:', event);
            statusEl.textContent = `セッションエラー: ${errMsg}`;
            statusEl.classList.remove('hidden');
            stopCall({ sendComplete: false });
        }
        // step.start / step.delta / step.stop / interaction.status_update 等は安全に無視
    }

    async function connectWebRtcLeg() {
        const peer = new RTCPeerConnection({
            iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        pc = peer;

        // マイク音声トラックを追加
        for (const track of micStream.getAudioTracks()) {
            track.enabled = !isMuted;
            peer.addTrack(track, micStream);
        }

        // リモート音声トラック受信（カノンの声）
        peer.ontrack = (event) => {
            if (peer !== pc || event.track.kind !== 'audio') return;
            const remoteStream = event.streams[0] || new MediaStream([event.track]);
            resetMouth();
            remoteAudio.srcObject = remoteStream;
            const playPromise = remoteAudio.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch((err) => {
                    console.warn('Remote audio autoplay warning:', err);
                });
            }
            attachRemoteAnalyser(remoteStream);
        };

        peer.onconnectionstatechange = () => {
            if (peer !== pc) return;
            if (peer.connectionState === 'failed' && !isReconnecting && callState === 'active') {
                statusEl.textContent = 'WebRTC接続が切断されました。もう一度「ライブ開始」を押してください。';
                statusEl.classList.remove('hidden');
                stopCall({ sendComplete: false });
            }
        };

        // "events" DataChannel をオファー作成前に開く
        const dc = peer.createDataChannel('events');
        eventsChannel = dc;

        dc.onopen = () => {
            if (dc !== eventsChannel) return;
            isReconnecting = false;
            setUiState('active', isMuted ? 'ミュート中（カノンの声は聞こえます）' : 'ライブ接続中 — 話しかけてください');
        };

        dc.onmessage = (msgEvent) => {
            if (typeof msgEvent.data !== 'string') return;
            try {
                const parsed = JSON.parse(msgEvent.data);
                handleServerEvent(parsed);
            } catch (_) {
                // 非JSONペイロードは無視
            }
        };

        dc.onerror = (err) => {
            console.warn('DataChannel error:', err);
        };

        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        await waitForIceGathering(peer, 2500);

        const webrtcUrl =
            `${GEMINI_API_BASE}/interactions/${encodeURIComponent(interactionId)}:webrtc` +
            `?auth_token=${encodeURIComponent(authToken)}`;

        const res = await fetch(webrtcUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ offer_sdp: peer.localDescription.sdp }),
        });

        if (!res.ok) {
            const errText = await res.text().catch(() => '');
            throw new Error(`WebRTC シグナリング失敗 (HTTP ${res.status}): ${errText}`);
        }

        const data = await res.json();
        if (!data.answer_sdp) {
            throw new Error('サーバーから answer_sdp が返却されませんでした。');
        }

        await peer.setRemoteDescription({
            type: 'answer',
            sdp: data.answer_sdp,
        });
    }

    async function reconnectWebRtcLeg() {
        try {
            if (eventsChannel && eventsChannel.readyState === 'open') {
                try {
                    eventsChannel.send(JSON.stringify({ event_type: 'interaction.disconnect' }));
                } catch (_) {}
            }
            teardownPeerConnection();
            await connectWebRtcLeg();
            if (!isMuted && micSourceNode) expression.start(micSourceNode, expressionTicket);
        } catch (err) {
            console.error('Reconnection failed:', err);
            isReconnecting = false;
            statusEl.textContent = `再接続に失敗しました: ${err.message}`;
            statusEl.classList.remove('hidden');
            stopCall({ sendComplete: false });
        }
    }

    function revokeCurrentToken(id, token) {
        if (!id || !token) return;
        fetch('/api/duplex/revoke', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ interaction_id: id, auth_token: token }),
            keepalive: true,
        }).catch(() => {});
    }

    async function startCall() {
        if (callState !== 'idle') return;
        isMuted = false;
        isReconnecting = false;
        rollingCaptions.reset();
        renderCaptions([]);
        statusEl.textContent = 'カノンとのフルデュプレックス回線を準備しています...';
        statusEl.classList.remove('hidden');
        setUiState('connecting', 'マイクと Gemini Live Duplex 1 に接続中...');

        // ユーザー操作の同期コンテキストで AudioContext を起動
        ensureAudioContext();

        try {
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                throw new Error('このブラウザはマイク入力に対応していません。');
            }

            micStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    channelCount: 1,
                },
                video: false,
            });
            attachMicAnalyser(micStream);

            const selectedVoice = voiceSelect.value || 'Leda';
            const sessionRes = await fetch('/api/duplex/session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    voice: selectedVoice,
                    language: 'ja-JP',
                    thinking_level: 'medium',
                    enable_search: true,
                }),
            });

            if (!sessionRes.ok) {
                const errBody = await sessionRes.json().catch(() => ({}));
                throw new Error(errBody.detail || `セッション作成失敗 (HTTP ${sessionRes.status})`);
            }

            const sessionData = await sessionRes.json();
            interactionId = sessionData.interactionId;
            authToken = sessionData.authToken;
            expressionTicket = sessionData.expressionTicket;

            await connectWebRtcLeg();
            if (!isMuted && micSourceNode) expression.start(micSourceNode, expressionTicket);
            setUiState('active', 'ライブ接続中 — 話しかけてください');
        } catch (err) {
            console.error('Failed to start Duplex call:', err);
            statusEl.textContent = `接続できませんでした: ${err.message}`;
            statusEl.classList.remove('hidden');
            await stopCall({ sendComplete: false, keepStatus: true });
        }
    }

    async function stopCall({ sendComplete = true, keepStatus = false } = {}) {
        expressionTicket = null;
        expression.stop();
        const prevInteractionId = interactionId;
        const prevAuthToken = authToken;
        interactionId = null;
        authToken = null;
        isReconnecting = false;

        stopCamera();

        if (sendComplete && eventsChannel && eventsChannel.readyState === 'open') {
            try {
                eventsChannel.send(JSON.stringify({ event_type: 'interaction.complete' }));
            } catch (_) {}
            await new Promise((resolve) => setTimeout(resolve, 250));
        }

        teardownPeerConnection();
        stopAudioAnalysisLoop();

        if (micStream) {
            micStream.getTracks().forEach((track) => track.stop());
            micStream = null;
        }

        if (audioCtx) {
            audioCtx.close().catch(() => {});
            audioCtx = null;
        }

        isMuted = false;
        setUiState('idle');

        if (!keepStatus) {
            rollingCaptions.reset();
            rollingCaptionsEl.classList.add('hidden');
            statusEl.textContent = '「ライブ開始」を押して、プロデューサーさんからカノンに話しかけてください！';
            statusEl.classList.remove('hidden');
        }

        revokeCurrentToken(prevInteractionId, prevAuthToken);
    }

    // === UI イベント ===
    callButton.addEventListener('click', () => {
        if (callState === 'idle') {
            startCall();
        } else {
            stopCall();
        }
    });

    muteButton.addEventListener('click', () => {
        if (callState !== 'active' || !micStream) return;
        isMuted = !isMuted;
        if (isMuted) expression.stop();
        else expression.start(micSourceNode, expressionTicket);
        // Soft-mute: RTP 無音を流し続けて WebRTC 再ネゴシエーションを避ける
        for (const track of micStream.getAudioTracks()) {
            track.enabled = !isMuted;
        }
        muteButton.classList.toggle('muted', isMuted);
        muteIconOn.classList.toggle('hidden', isMuted);
        muteIconOff.classList.toggle('hidden', !isMuted);
        liveBar.classList.toggle('muted', isMuted);
        liveBar.classList.toggle('active', !isMuted);
        liveStateText.textContent = isMuted
            ? 'ミュート中（カノンの声は聞こえます）'
            : 'ライブ接続中 — 話しかけてください';
    });

    cameraButton.addEventListener('click', () => {
        if (callState !== 'active') return;
        if (isCameraOn) {
            stopCamera();
        } else {
            startCamera();
        }
    });

    window.addEventListener('beforeunload', () => {
        if (interactionId && authToken) {
            if (eventsChannel && eventsChannel.readyState === 'open') {
                try {
                    eventsChannel.send(JSON.stringify({ event_type: 'interaction.complete' }));
                } catch (_) {}
            }
            revokeCurrentToken(interactionId, authToken);
        }
    });
});
