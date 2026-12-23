import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
/** Required baseline service. Native slot registration is feature-detected. */
export const inject = ['sessions'];
const PANEL_ID = 'dshelm-control-plane';
function currentSessionIdOf(snapshot) {
    if (snapshot.current !== undefined)
        return snapshot.current;
    const rows = snapshot.byId;
    if (rows === undefined)
        return undefined;
    for (const [id, summary] of Object.entries(rows)) {
        if ((summary?.retainedBy?.mainView ?? 0) > 0)
            return id;
    }
    return undefined;
}
function useControlPlane(sessions) {
    const [value, setValue] = useState(undefined);
    useEffect(() => {
        let unsubscribeProjection;
        const rebind = () => {
            unsubscribeProjection?.();
            unsubscribeProjection = undefined;
            const current = currentSessionIdOf(sessions.list.getSnapshot());
            const binding = current === undefined ? undefined : sessions.binding(current);
            const next = binding?.session.projections.faceOf('dshelm.controlPlane');
            if (next !== undefined) {
                const sync = () => setValue(next.getSnapshot());
                sync();
                unsubscribeProjection = next.subscribe(sync);
            }
            else {
                setValue(undefined);
            }
        };
        rebind();
        const unsubscribeList = sessions.list.subscribe(rebind);
        return () => {
            unsubscribeProjection?.();
            unsubscribeList();
        };
    }, [sessions]);
    return value;
}
const basePanelStyle = {
    overflow: 'auto',
    background: '#0f172a',
    color: '#e2e8f0',
    padding: '14px 16px',
    font: '12px/1.5 ui-sans-serif, system-ui, sans-serif',
    boxSizing: 'border-box',
};
const overlayPanelStyle = {
    ...basePanelStyle,
    position: 'fixed',
    right: '16px',
    bottom: '16px',
    zIndex: '2147483000',
    maxWidth: '420px',
    maxHeight: '60vh',
    border: '1px solid #334155',
    borderRadius: '12px',
    boxShadow: '0 8px 30px rgb(0 0 0 / 0.35)',
};
const nativePanelStyle = {
    ...basePanelStyle,
    width: '100%',
    minHeight: '100%',
};
const thStyle = {
    textAlign: 'left',
    padding: '4px 6px',
    color: '#94a3b8',
    fontSize: '10px',
    textTransform: 'uppercase',
};
const tdStyle = { borderTop: '1px solid #1e293b', padding: '5px 6px' };
function labels() {
    const language = document.documentElement.lang || navigator.language;
    if (language.toLowerCase().startsWith('zh')) {
        return {
            title: 'DSHelm 调度面板',
            waiting: '正在等待运行时数据...',
            empty: '当前会话还没有调度记录。',
            role: '角色',
            provider: '服务商',
            model: '模型',
            reasoning: '推理等级',
            inspector: '决策解释',
            knownRoles: { planner: '规划', worker: '执行', reviewer: '审核' },
        };
    }
    return {
        title: 'DSHelm Control Plane',
        waiting: 'Waiting for host projection...',
        empty: 'No delegations recorded yet.',
        role: 'Role',
        provider: 'Provider',
        model: 'Model',
        reasoning: 'Reasoning',
        inspector: 'Resolution Inspector',
        knownRoles: {},
    };
}
function RolesTable({ snapshot, copy }) {
    if (snapshot.roles.length === 0)
        return _jsx("p", { children: copy.empty });
    return (_jsxs("table", { style: { width: '100%', borderCollapse: 'collapse' }, children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: thStyle, children: copy.role }), _jsx("th", { style: thStyle, children: copy.provider }), _jsx("th", { style: thStyle, children: copy.model }), _jsx("th", { style: thStyle, children: copy.reasoning })] }) }), _jsx("tbody", { children: snapshot.roles.map((row, index) => (_jsxs("tr", { children: [_jsx("td", { style: tdStyle, children: copy.knownRoles[row.role] === undefined ? row.role : `${copy.knownRoles[row.role]} · ${row.role}` }), _jsx("td", { style: tdStyle, children: row.provider }), _jsx("td", { style: tdStyle, children: _jsx("code", { children: row.model }) }), _jsx("td", { style: tdStyle, children: row.reasoning ?? 'default' })] }, index))) })] }));
}
function Inspector({ snapshot, copy }) {
    return (_jsxs("details", { open: true, children: [_jsxs("summary", { children: [copy.inspector, " \u00B7 ", snapshot.inspector.request] }), _jsx("ol", { style: { margin: '8px 0 0', paddingLeft: '18px', color: '#94a3b8' }, children: snapshot.inspector.trace.fields.map((field, index) => (_jsxs("li", { children: [_jsx("strong", { style: { color: '#e2e8f0' }, children: field.field }), " = ", _jsx("code", { children: field.value }), " (", field.source, ")"] }, index))) })] }));
}
function ControlPlanePanel({ sessions, native = false }) {
    const snapshot = useControlPlane(sessions);
    const copy = labels();
    return (_jsxs("aside", { "data-dshelm-control-plane": true, "data-dshelm-panel-mode": native ? 'native' : 'overlay', style: native ? nativePanelStyle : overlayPanelStyle, children: [_jsx("h1", { style: { margin: '0 0 8px', fontSize: '13px' }, children: copy.title }), snapshot === undefined
                ? _jsx("p", { children: copy.waiting })
                : (_jsxs(_Fragment, { children: [_jsx(RolesTable, { snapshot: snapshot, copy: copy }), _jsx(Inspector, { snapshot: snapshot, copy: copy })] }))] }));
}
function NativePanelIcon() {
    return _jsx("span", { "aria-hidden": "true", style: { fontSize: '10px', fontWeight: '700' }, children: "DS" });
}
/** Register the 0.1.5 root-level panel contract when the slot service exists. */
function slotsOf(ctx) {
    try {
        if (typeof ctx.get === 'function')
            return ctx.get('slots');
        return ctx.slots;
    }
    catch {
        return undefined;
    }
}
export function registerNativeControlPlanePanel(ctx) {
    const slots = slotsOf(ctx);
    if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function')
        return false;
    slots.inject('main', () => slots.register({ name: 'main', key: PANEL_ID }, () => _jsx(ControlPlanePanel, { sessions: ctx.sessions, native: true })));
    slots.inject('sidebar.panellist', () => slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 70, label: 'DSHelm' }, NativePanelIcon));
    return true;
}
function mountOverlay(ctx) {
    if (typeof document === 'undefined')
        return undefined;
    const host = document.createElement('aside');
    document.body.appendChild(host);
    const root = createRoot(host);
    root.render(_jsx(ControlPlanePanel, { sessions: ctx.sessions }));
    return () => {
        root.unmount();
        host.remove();
    };
}
export function apply(ctx) {
    if (registerNativeControlPlanePanel(ctx))
        return;
    // Preserve the verified-host UI while waiting for a slot service that may
    // be composed later. Once current slots appear, remove the compatibility
    // overlay and hand ownership to DSH's native main/sidebar panel system.
    let disposeOverlay = mountOverlay(ctx);
    ctx.effect(() => () => {
        disposeOverlay?.();
        disposeOverlay = undefined;
    });
    ctx.inject(['slots'], (injected) => {
        const current = injected;
        if (!registerNativeControlPlanePanel(current))
            return;
        disposeOverlay?.();
        disposeOverlay = undefined;
    });
}
//# sourceMappingURL=index.js.map