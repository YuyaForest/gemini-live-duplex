// Input speech selects the expression. Only remote speech drives the mouth.
class KanonExpression {
    constructor() {
        this.reset();
    }

    show(choice) {
        window.kanonAvatar?.setExpression(choice);
    }

    reset() {
        this.request?.abort();
        this.request = null;
        clearTimeout(this.idle);
        clearTimeout(this.wink);
        this.frames = [];
        this.voiced = this.quiet = 0;
        this.responding = false;
        this.show('normal');
    }

    stop() {
        this.reset();
        this.ticket = null;
        if (this.node) {
            this.node.port.onmessage = null;
            this.node.disconnect();
            this.source.disconnect(this.node);
            this.node = null;
        }
    }

    async start(source, ticket) {
        this.stop();
        this.ticket = ticket;
        this.source = source;
        if (!ticket || !source.context.audioWorklet) return;
        try {
            await source.context.audioWorklet.addModule('/static/kanon-mic.js');
            if (this.source !== source || this.ticket !== ticket) return;
            this.node = new AudioWorkletNode(source.context, 'kanon-input', {numberOfOutputs: 0});
            this.node.port.onmessage = ({data}) => this.receive(data);
            source.connect(this.node);
        } catch {
            console.warn('KANON: 表情判定用の音声入力を開始できませんでした');
        }
    }

    receive(frame) {
        if (!this.ticket) return;
        let energy = 0;
        for (const sample of frame) energy += sample * sample;
        const loud = Math.sqrt(energy / frame.length) > 420;
        if (loud) {
            this.voiced++;
            this.quiet = 0;
        } else {
            this.quiet++;
        }
        // 20 ms frames, 200 ms pre-roll, minimum 160 ms speech, 360 ms pause.
        this.frames.push(frame);
        if (this.frames.length > 600 || (!this.voiced && this.frames.length > 10)) this.frames.shift();
        if (this.quiet < 18) return;
        if (this.voiced >= 8) {
            const pcm = new Int16Array(this.frames.length * frame.length);
            this.frames.forEach((block, i) => pcm.set(block, i * frame.length));
            const responding = this.responding;
            this.reset();
            this.responding = responding;
            this.decide(pcm);
        }
        this.voiced = 0;
        this.frames = this.frames.slice(-10);
    }

    async decide(pcm) {
        const pending = new AbortController();
        this.request = pending;
        const timer = setTimeout(() => pending.abort(), 5500);
        try {
            const result = await fetch('/api/duplex/expression', {
                method: 'POST', signal: pending.signal, body: pcm,
                headers: {'Content-Type': 'application/octet-stream', 'X-Kanon-Ticket': this.ticket}
            });
            if (!result.ok) throw new Error('Decision request failed');
            const {choice} = await result.json();
            if (this.request !== pending || pending.signal.aborted) return;
            this.show(choice);
            if (choice === 'wink') this.wink = setTimeout(() => this.show('normal'), 850);
            if (!this.responding) this.armIdle(3500);
        } catch {
            if (this.request === pending) this.show('normal');
        } finally {
            clearTimeout(timer);
            if (this.request === pending) this.request = null;
        }
    }

    armIdle(delay) {
        clearTimeout(this.idle);
        this.idle = setTimeout(() => {
            this.request?.abort();
            this.request = null;
            this.show('normal');
        }, delay);
    }

    remoteSpeaking(active) {
        if (active === this.responding) return;
        this.responding = active;
        if (active) clearTimeout(this.idle);
        else this.armIdle(1100);
    }
}
