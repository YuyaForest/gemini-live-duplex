// Average samples into mono 16 kHz PCM. No microphone audio goes to speakers.
class KanonInput extends AudioWorkletProcessor {
    constructor() {
        super();
        this.frame = new Int16Array(320);
        this.phase = this.total = this.count = this.pos = 0;
    }
    process(inputs) {
        const input = inputs[0][0];
        if (!input) return true;
        for (const value of input) {
            this.total += value;
            this.count++;
            this.phase += 16000;
            if (this.phase >= sampleRate) {
                this.phase -= sampleRate;
                this.frame[this.pos++] = Math.round(32767 * Math.max(-1, Math.min(1, this.total / this.count)));
                this.count = this.total = 0;
                if (this.pos === this.frame.length) {
                    this.port.postMessage(this.frame);
                    this.pos = 0;
                }
            }
        }
        return true;
    }
}
registerProcessor('kanon-input', KanonInput);
