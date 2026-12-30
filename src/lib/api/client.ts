import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios';

// Platform backend — the default when a tenant has not configured its own domain.
// NEVER hardcode an individual tenant host (e.g. masterspace) as the fallback.
const PLATFORM_API_BASE = 'https://erpapi.codevertexafrica.com';

/**
 * Resolve the erp-api base URL.
 *
 * Order of precedence:
 *  1. Browser host derivation — map the UI host's leading `erp.` label to `erpapi.`
 *     (e.g. `erp.codevertexafrica.com` → `erpapi.codevertexafrica.com`, a
 *     tenant on `erp.acme.com` → `erpapi.acme.com`). Wins over the baked env so a stale
 *     CI value can never point one tenant at another tenant's backend.
 *  2. `NEXT_PUBLIC_API_URL` — explicit localhost/dev/SSR override (e.g. http://localhost:8000).
 *  3. Platform default (`erpapi.codevertexafrica.com`).
 */
export function resolveApiBaseUrl(): string {
    // In the browser, ALWAYS derive from the current host when it follows the `erp.`
    // convention. This takes precedence over any build-time `NEXT_PUBLIC_API_URL` baked
    // into the bundle (which may be a stale, tenant-specific value from CI secrets) so a
    // tenant on `erp.<domain>` always reaches `erpapi.<domain>`, never another tenant's host.
    if (typeof window !== 'undefined' && window.location?.host) {
        const { protocol, host } = window.location;
        if (/^erp[.-]/i.test(host)) {
            return `${protocol}//${host.replace(/^erp([.-])/i, 'erpapi$1')}`;
        }
    }

    // Localhost/dev/SSR override (e.g. http://localhost:8000) or non-`erp.` hosts.
    const explicit = process.env.NEXT_PUBLIC_API_URL;
    if (explicit) return explicit;

    // Default to the platform backend when nothing else applies.
    return PLATFORM_API_BASE;
}

// erp-api base. The Vue app appended `/api/v1` to VITE_API_URL; we do the same so
// callers pass DRF paths like `/hrm/employees/`.
const apiBaseUrl = `${resolveApiBaseUrl().replace(/\/$/, '')}/api/v1`;

/** Per-request options. `signal` aborts the request when a newer search replaces it. */
export interface RequestOptions {
    signal?: AbortSignal;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Extracts the filename from a Content-Disposition header value, if present. */
function parseContentDispositionFilename(header?: string): string {
    if (!header) return '';
    const match = header.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    return match?.[1] ? decodeURIComponent(match[1].trim()) : '';
}

/**
 * Singleton HTTP client for erp-api.
 *
 * Sends `Authorization: Bearer`, plus tenant scoping headers:
 *  - tenant users    → `X-Tenant-Slug` + `X-Tenant-ID` (UUID-validated)
 *  - platform owners → `?tenantId=<uuid>` query param (cross-tenant drill-in),
 *    omitting tenant headers (see docs/integrations.md §1.1).
 * `X-Outlet-ID` is sent whenever an outlet is selected.
 *
 * Response interceptor handles 401 (one refresh + retry) and 403
 * `subscription_inactive` (toast, no logout).
 */
class ApiClient {
    private instance: AxiosInstance;
    private accessToken: string | null = null;
    private tenantId: string | null = null;
    private tenantSlug: string | null = null;
    private platformOwner = false;
    private outletId: string | null = null;
    /** Tenant a platform owner has drilled into (sent as ?tenantId=). */
    private platformTenantId: string | null = null;

    constructor() {
        this.instance = axios.create({
            baseURL: apiBaseUrl,
            headers: { 'Content-Type': 'application/json' },
            timeout: 20000
        });
        this.instance.interceptors.request.use(this.handleRequest);
        this.instance.interceptors.response.use((r) => r, this.handleError);
    }

    private handleRequest = (config: InternalAxiosRequestConfig) => {
        if (this.accessToken) {
            config.headers.Authorization = `Bearer ${this.accessToken}`;
        }

        // erp-api uses `limit` for page size (shared pagination lib), but much of the
        // UI still passes the legacy DRF `page_size`. Translate it centrally so every
        // list call honours the requested size instead of falling back to the server
        // default. An explicit `limit` always wins.
        if (config.params && typeof config.params === 'object') {
            const p = config.params as Record<string, unknown>;
            if (p.page_size != null && p.limit == null) {
                p.limit = p.page_size;
            }
            delete p.page_size;
        }

        // FormData → let the browser set the multipart boundary.
        if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
            delete config.headers['Content-Type'];
        }

        const scope = this.scopeFor();
        for (const [k, v] of Object.entries(scope.headers)) config.headers[k] = v;
        if (scope.params) config.params = { ...(config.params || {}), ...scope.params };
        return config;
    };

    /**
     * Tenant and outlet scoping for a request: tenant users send `X-Tenant-Slug` + `X-Tenant-ID`;
     * platform owners scope cross-tenant via `?tenantId=`, never tenant headers.
     */
    private scopeFor(): { headers: Record<string, string>; params?: Record<string, string> } {
        const headers: Record<string, string> = {};
        let params: Record<string, string> | undefined;
        if (this.platformOwner) {
            if (this.platformTenantId && UUID_REGEX.test(this.platformTenantId)) {
                params = { tenantId: this.platformTenantId };
            }
        } else {
            if (this.tenantSlug) headers['X-Tenant-Slug'] = this.tenantSlug;
            if (this.tenantId && UUID_REGEX.test(this.tenantId)) headers['X-Tenant-ID'] = this.tenantId;
        }
        if (this.outletId) headers['X-Outlet-ID'] = this.outletId;
        return { headers, params };
    }

    /**
     * Reads a Server-Sent Events stream with the same auth and tenant scoping as every other call
     * (the browser EventSource cannot send an Authorization header). `onEvent` gets each event's
     * name and data. Resolves when the server ends the stream; one 401 refreshes and retries.
     */
    public async stream(url: string, onEvent: (event: string, data: string) => void, signal?: AbortSignal): Promise<void> {
        const open = async () => {
            const scope = this.scopeFor();
            const target = new URL(`${apiBaseUrl}${url}`);
            for (const [k, v] of Object.entries(scope.params ?? {})) target.searchParams.set(k, v);
            const headers: Record<string, string> = { Accept: 'text/event-stream', ...scope.headers };
            if (this.accessToken) headers.Authorization = `Bearer ${this.accessToken}`;
            return fetch(target.toString(), { headers, signal, cache: 'no-store' });
        };
        let res = await open();
        if (res.status === 401 && this.accessToken) {
            const { refreshAccessToken } = await import('@/lib/auth/token-refresh');
            const newToken = await refreshAccessToken(this.accessToken);
            if (!newToken) {
                this.on401Callback?.();
                throw Object.assign(new Error('unauthorized'), { status: 401 });
            }
            this.accessToken = newToken;
            res = await open();
        }
        if (!res.ok || !res.body) {
            throw Object.assign(new Error(`stream failed (${res.status})`), { status: res.status });
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let sep = buffer.indexOf('\n\n');
            while (sep >= 0) {
                const block = buffer.slice(0, sep);
                buffer = buffer.slice(sep + 2);
                let event = 'message';
                const data: string[] = [];
                for (const line of block.split('\n')) {
                    if (line.startsWith('event:')) event = line.slice(6).trim();
                    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
                }
                if (data.length) onEvent(event, data.join('\n'));
                sep = buffer.indexOf('\n\n');
            }
        }
    }

    public setTenantContext(tenantId: string | null, tenantSlug: string | null) {
        this.tenantId = tenantId;
        this.tenantSlug = tenantSlug;
    }

    public setPlatformOwner(isPlatformOwner: boolean) {
        this.platformOwner = isPlatformOwner;
    }

    /** Tenant a platform owner is drilling into (sent as ?tenantId=). null = all. */
    public setPlatformTenant(tenantId: string | null) {
        this.platformTenantId = tenantId;
    }

    public setOutletID(outletId: string | null) {
        this.outletId = outletId;
    }

    public setAccessToken(token: string | null) {
        this.accessToken = token;
    }

    private on401Callback: (() => void) | null = null;
    private onSubscription403Callback: ((data: unknown) => void) | null = null;

    /** Runs after a 401 whose refresh already failed (e.g. clear session). */
    public setOn401(callback: (() => void) | null) {
        this.on401Callback = callback;
    }

    /** Runs on a 403 with code=subscription_inactive / upgrade=true. */
    public setOnSubscription403(callback: ((data: unknown) => void) | null) {
        this.onSubscription403Callback = callback;
    }

    private handleError = async (error: {
        response?: {
            status?: number;
            data?: { code?: string; upgrade?: boolean; error?: string; service_tag?: string };
        };
        config?: InternalAxiosRequestConfig & { _retried?: boolean };
    }) => {
        const status = error.response?.status;

        // A refused file request carries its reason as a blob; read it, so the message can be shown.
        const body: unknown = error.response?.data;
        if (error.response && body instanceof Blob) {
            try {
                error.response.data = JSON.parse(await body.text());
            } catch {
                error.response.data = undefined;
            }
        }

        if (status === 401) {
            // Token already cleared (explicit logout) — bail.
            if (!this.accessToken) return Promise.reject(error);

            const url = error.config?.url ?? '';
            if (!url.includes('/auth/me') && error.config && !error.config._retried) {
                const sent = String(error.config.headers?.Authorization ?? '').replace(/^Bearer\s+/i, '');
                const { refreshAccessToken } = await import('@/lib/auth/token-refresh');
                const newToken = await refreshAccessToken(sent || this.accessToken);
                if (newToken) {
                    this.accessToken = newToken;
                    error.config._retried = true;
                    error.config.headers.Authorization = `Bearer ${newToken}`;
                    return this.instance.request(error.config);
                }
                this.on401Callback?.();
            } else if (error.config?._retried) {
                // Even a freshly renewed token was refused: the session is unusable, so send the person
                // to sign in instead of leaving a page where every save fails.
                this.on401Callback?.();
            }
        }

        if (status === 403 && this.onSubscription403Callback) {
            const data = error.response?.data;
            if (data?.code === 'subscription_inactive' || data?.upgrade === true) {
                this.onSubscription403Callback(data);
            }
        }

        return Promise.reject(error);
    };

    /**
     * GET a JSON payload. Pass `opts.signal` (react-query's queryFn signal, or a search
     * callback's signal) so a superseded search is cancelled instead of running to the end.
     */
    public get<T>(url: string, params?: unknown, opts?: RequestOptions): Promise<T> {
        return this.instance.get<T>(url, { params, signal: opts?.signal }).then((res: AxiosResponse<T>) => res.data);
    }

    /** Fetches a binary response (e.g. PDF/CSV export) through the shared client. */
    public getBlob(url: string, fallbackFileName: string, params?: unknown): Promise<{ blob: Blob; fileName: string }> {
        return this.file({ method: 'GET', url, params }, fallbackFileName);
    }

    /** Sends JSON and gets a file back (e.g. a print-out). */
    public postBlob(url: string, fallbackFileName: string, data: unknown): Promise<{ blob: Blob; fileName: string }> {
        return this.file({ method: 'POST', url, data, timeout: 60000 }, fallbackFileName);
    }

    private async file(config: AxiosRequestConfig, fallbackFileName: string): Promise<{ blob: Blob; fileName: string }> {
        const res = await this.instance.request<Blob>({ ...config, responseType: 'blob' });
        return {
            blob: res.data,
            fileName: parseContentDispositionFilename(res.headers?.['content-disposition']) || fallbackFileName
        };
    }

    public post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
        return this.instance.post<T>(url, data, config).then((res: AxiosResponse<T>) => res.data);
    }

    public put<T>(url: string, data?: unknown): Promise<T> {
        return this.instance.put<T>(url, data).then((res: AxiosResponse<T>) => res.data);
    }

    public patch<T>(url: string, data?: unknown): Promise<T> {
        return this.instance.patch<T>(url, data).then((res: AxiosResponse<T>) => res.data);
    }

    public delete<T>(url: string): Promise<T> {
        return this.instance.delete<T>(url).then((res: AxiosResponse<T>) => res.data);
    }
}

export const apiClient = new ApiClient();
