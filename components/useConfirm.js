'use client';
import useBackClose from '../lib/useBackClose';
import { useRef, useState, useEffect } from 'react';
export default function useConfirm() {
    const [request, setRequest] = useState(null); const ref = useRef(null); const pending = useRef(null);
    const ask = (message, action = 'Confirm') => new Promise(resolve => { if (pending.current) { resolve(false); return; } pending.current = resolve; setRequest({ message, action }); });
    const finish = value => { const resolve = pending.current; pending.current = null; setRequest(null); resolve?.(value); };
    useBackClose(!!request, () => finish(false));
    useEffect(() => { if (request && ref.current && !ref.current.open) ref.current.showModal(); }, [request]);
    useEffect(() => () => { pending.current?.(false); pending.current = null; }, []);
    const dialog = request && <dialog ref={ref} className="cf-word-dialog cf-confirm-dialog" aria-label="Confirm action" onCancel={e => { e.preventDefault(); finish(false); }}><div className="cf-word-dialog-body"><div className="cf-word-dialog-header"><h3>Confirm action</h3><button type="button" className="btn ghost sm" aria-label="Close confirmation" onClick={() => finish(false)}>× Close</button></div><p>{request.message}</p><div className="cf-word-save-actions"><button type="button" className="btn ghost sm" autoFocus onClick={() => finish(false)}>Cancel</button><button type="button" className="btn sm" onClick={() => finish(true)}>{request.action}</button></div></div></dialog>;
    return [ask, dialog];
}
