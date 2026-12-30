// Dedicated worker; no media is sent over the network.
export function enhanceLocal(bytes, strength, context) {
    return new Promise((resolve, reject) => {
        const signal = context.signal;
        if (signal?.aborted) return reject(new DOMException('Cancelled', 'AbortError'));
        let worker;
        try { worker = new Worker(new URL('./deepfilter.worker.js', import.meta.url), { type: 'module' }); }
        catch (error) { reject(error); return; }
        let settled = false;
        const finish = (error, result) => {
            if (settled) return;
            settled = true;
            signal?.removeEventListener('abort', abort);
            worker.terminate();
            error ? reject(error) : resolve(result);
        };
        const abort = () => finish(new DOMException('Cancelled', 'AbortError'));
        signal?.addEventListener('abort', abort, { once: true });
        worker.onerror = e => finish(new Error(e.message || 'Browser AI worker could not start.'));
        worker.onmessageerror = () => finish(new Error('Browser AI worker returned invalid data.'));
        worker.onmessage = ({ data }) => {
            if (data.type === 'progress') { context.stage('Enhancing speech on your device…'); context.progress?.(data.value); }
            else if (data.type === 'done') finish(null, new Uint8Array(data.buffer));
            else if (data.type === 'error') finish(new Error(data.message));
        };
        try {
            const buffer = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength ? bytes.buffer : bytes.slice().buffer;
            worker.postMessage({ buffer, strength }, [buffer]);
        } catch (error) { finish(error); }
    });
}
