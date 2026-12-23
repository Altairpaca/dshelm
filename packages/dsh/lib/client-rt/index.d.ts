/**
 * DSHelm control-plane panel — DSH Web client plugin.
 *
 * Consumes the canonical host projection (dshelm.controlPlane) through the
 * session projection face. On current DSH hosts it registers a root-level
 * `main` panel plus the matching `sidebar.panellist` entry. Older verified
 * hosts retain the body overlay as a compatibility fallback until the package
 * graph itself is promoted.
 *
 * The client source intentionally depends only on Cordis plus a narrow local
 * structural face for sessions/slots. The removed 0.1.5
 * `@deepseek-ai/dsh-client-runtime/client` package is not a source dependency.
 */
import type { Context } from '@deepseek-ai/cordis';
import { type ReactNode } from 'react';
/** Required baseline service. Native slot registration is feature-detected. */
export declare const inject: readonly ["sessions"];
type ProjectionFace = {
    getSnapshot(): unknown;
    subscribe(fn: () => void): () => void;
};
type SessionsListSnapshot = {
    readonly current?: unknown;
    readonly byId?: Readonly<Record<string, {
        readonly retainedBy?: Readonly<Record<string, number>>;
    }>>;
};
type SessionsFace = {
    readonly list: {
        getSnapshot(): SessionsListSnapshot;
        subscribe(fn: () => void): () => void;
    };
    binding(id: unknown): {
        readonly session: {
            readonly projections: {
                faceOf(key: string): ProjectionFace | undefined;
            };
        };
    } | undefined;
};
type SlotRegistryFace = {
    inject(name: string, register: () => unknown): unknown;
    register(options: Readonly<Record<string, unknown>>, component: (props?: unknown) => ReactNode): unknown;
};
type ClientContext = Context & {
    readonly sessions: SessionsFace;
    readonly slots?: SlotRegistryFace;
};
export declare function registerNativeControlPlanePanel(ctx: ClientContext): boolean;
export declare function apply(ctx: ClientContext): void;
export {};
//# sourceMappingURL=index.d.ts.map