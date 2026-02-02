type EngineMessage = {
    data: string;
};

export default class Engine {
    private worker: Worker;
    private onMessage: (message: string) => void;

    constructor(onMessage: (message: string) => void) {
        this.onMessage = onMessage;
        // Using local file from /public/stockfish.js to avoid CORS/Worker Security errors
        this.worker = new Worker('/stockfish.js');

        this.worker.onmessage = (e: EngineMessage) => {
            this.onMessage(e.data);
        };
        this.worker.onerror = (e) => {
            console.error('Worker Error:', e);
        };

        this.init();
    }

    private init() {
        this.worker.postMessage('uci');
        this.worker.postMessage('isready');
    }

    evaluatePosition(fen: string, depth: number = 15) {
        this.worker.postMessage('stop'); // Stop any previous analysis
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth}`);
    }

    stop() {
        this.worker.postMessage('stop');
    }

    quit() {
        this.worker.postMessage('quit');
        this.worker.terminate();
    }
}
