import config from '../config/salesforce.config.js';
import {sessionLock,readRefresh,saveRefresh,clearRefresh,vaultSupported} from './sessionVault.js';

// Convert binary data into URL-safe Base64
function base64UrlEncode(buffer) {
    return btoa(String.fromCharCode(...new Uint8Array(buffer)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
}

// Generate a cryptographically secure random string
function generateRandomString() {
    const randomBytes = crypto.getRandomValues(new Uint8Array(32));
    return base64UrlEncode(randomBytes);
}

// Generate PKCE challenge using SHA-256
async function generateCodeChallenge(verifier) {
    const encoder = new TextEncoder();
    const data = encoder.encode(verifier);

    const hash = await crypto.subtle.digest('SHA-256', data);

    return base64UrlEncode(hash);
}

const resumePreference = 'mark07:resume-preference';
function rememberLogin(yes) {
    try { if (yes) localStorage.setItem(resumePreference,'1'); else localStorage.removeItem(resumePreference); } catch {}
}
export function wantsResume() {
    try { return localStorage.getItem(resumePreference)==='1'; } catch { return false; }
}
export async function login(silent=false) {
    // Consume the non-secret preference before redirect; only successful auth restores it.
    if(silent)rememberLogin(false);

    const codeVerifier = generateRandomString();
    const codeChallenge = await generateCodeChallenge(codeVerifier);
    const state = generateRandomString();

    sessionStorage.setItem('mark07_code_verifier', codeVerifier);
    sessionStorage.setItem('mark07_oauth_state', state);

    const params = new URLSearchParams({
        response_type: 'code',
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        scope: config.scope,
        state: state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
    });

    params.set('prompt',silent?'none':'login');
    const authorizationUrl =
        `${config.domain}${config.endpoints.authorize}?${params}`;


    window.location.assign(authorizationUrl);
}

let accessToken = null;
let refreshToken = null;
let renewal;
let generation=0;
const binding=config.domain+'|'+config.clientId;
window.addEventListener('storage',event=>{
    if(event.key===resumePreference && event.newValue===null){
        generation++; accessToken=null; refreshToken=null;
        window.dispatchEvent(new Event('mark07:session-ended'));
    }
});
async function renew(rejectedToken){
    if(rejectedToken && accessToken && accessToken!==rejectedToken)return true;
    if(renewal)return renewal;
    const epoch=generation;
    renewal=sessionLock(async()=>{
        if(epoch!==generation || !wantsResume())return false;
        const stored=await readRefresh(binding);
        const token=stored||refreshToken;
        if(!token)return false;
        const response=await fetch(config.domain+config.endpoints.token,{
            method:'POST',redirect:'error',credentials:'omit',cache:'no-store',
            signal:AbortSignal.timeout(20000),
            headers:{'Content-Type':'application/x-www-form-urlencoded'},
            body:new URLSearchParams({grant_type:'refresh_token',client_id:config.clientId,refresh_token:token})
        });
        const data=await response.json().catch(()=>null);
        if(response.status===400 && data?.error==='invalid_grant'){
            accessToken=null;refreshToken=null;rememberLogin(false);
            sessionStorage.removeItem(handoffKey);
            await clearRefresh();
            return false;
        }
        if(!response.ok||!data?.access_token)throw new Error('Session renewal unavailable. Retry when connected.');
        const next=data.refresh_token||token;
        if(epoch!==generation||!wantsResume()){
            await revokeOAuth(next);await revokeOAuth(data.access_token);return false;
        }
        refreshToken=next;accessToken=data.access_token;
        if(vaultSupported())await saveRefresh(binding,next);
        return true;
    }).finally(()=>{renewal=null});
    return renewal;
}
// Only for the configured, owner-verified AI gateway; callers must not persist it.
export async function getSessionToken(rejectedToken){
    if(rejectedToken||!accessToken){if(!await renew(rejectedToken))throw new Error('SESSION_EXPIRED');}
    return accessToken;
}

export async function handleCallback() {

    const params = new URLSearchParams(window.location.search);

    const code = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    if (!code && !error) {
        if(!wantsResume())return false;
        if(await renew())return true;
        return wantsResume()?resumeAfterReload():false;
    }

    const savedState =
        sessionStorage.getItem('mark07_oauth_state');

    const codeVerifier =
        sessionStorage.getItem('mark07_code_verifier');

    // Remove OAuth parameters from browser URL
    window.history.replaceState(
        {},
        document.title,
        window.location.pathname
    );

    // Validate OAuth state
    if (!savedState || state !== savedState || !codeVerifier) {
        throw new Error('Invalid OAuth state');
    }

    // Remove temporary authentication data
    sessionStorage.removeItem('mark07_oauth_state');
    sessionStorage.removeItem('mark07_code_verifier');

    if (error) {
        rememberLogin(false);
        return false;
    }

    const response = await fetch(
        `${config.domain}${config.endpoints.token}`,
        {
            method: 'POST',
            signal: AbortSignal.timeout(20000),
            // Keep the code and verifier on the configured token endpoint.
            redirect: 'error',
            credentials: 'omit',
            cache: 'no-store',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded'
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: config.clientId,
                redirect_uri: config.redirectUri,
                code: code,
                code_verifier: codeVerifier
            })
        }
    );

    if (!response.ok) {
        throw new Error(`Token exchange failed: ${response.status}`);
    }

    const data = await response.json();

    if (!data.access_token) {
        throw new Error('Access token missing');
    }

    accessToken = data.access_token;
    refreshToken = data.refresh_token || null;
    await sessionLock(async()=>{
        if(vaultSupported()){
            await clearRefresh();
            if(refreshToken)await saveRefresh(binding,refreshToken);
        }
        rememberLogin(true);
    });

    return true;
}

const handoffKey = 'mark07:handoff';

let worker;

if ('serviceWorker' in navigator) {

    const register = import.meta.env.DEV
        ? navigator.serviceWorker.register('./session-bridge.js')
        : Promise.resolve();

    register
        .then(() => navigator.serviceWorker.ready)
        .then(reg => {
            if (reg.scope === new URL('./', location.href).href) {
                worker = reg.active;
            }
        })
        .catch(() => {});
}

// Temporarily transfer token before page reload
window.addEventListener('pagehide', event => {

    if (!accessToken || (refreshToken && vaultSupported()) || event.persisted || !worker) return;

    try {
        const key = generateRandomString();

        sessionStorage.setItem(handoffKey, key);

        worker.postMessage({
            type: 'mark07:leave',
            key,
            token: accessToken
        });

    } catch {
        // Fall back to normal OAuth authentication
    }
});

// Restore session after refresh
async function resumeAfterReload() {

    const key = sessionStorage.getItem(handoffKey);

    sessionStorage.removeItem(handoffKey);

    if (
        !key ||
        !('serviceWorker' in navigator) ||
        performance.getEntriesByType('navigation')[0]?.type !== 'reload'
    ) {
        return false;
    }

    const token = await new Promise(resolve => {

        const channel = new MessageChannel();

        const finish = value => {
            clearTimeout(timeout);
            channel.port1.close();
            resolve(value);
        };

        const timeout = setTimeout(() => finish(null), 1200);

        channel.port1.onmessage = event => finish(event.data);

        navigator.serviceWorker.getRegistration('./')
            .then(reg => {

                if (
                    !reg?.active ||
                    reg.scope !== new URL('./', location.href).href
                ) {
                    return finish(null);
                }

                reg.active.postMessage(
                    {
                        type: 'mark07:resume',
                        key
                    },
                    [channel.port2]
                );
            })
            .catch(() => finish(null));
    });

    if (!token) return false;

    // Validate existing token with Salesforce
    const url =
        `${config.domain}${config.endpoints.data}/${config.apiVersion}/`;

    const response = await fetch(url, {
        headers: {
            Authorization: `Bearer ${token}`
        },
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(12000)
    });

    if (response.status === 401) return false;

    if (!response.ok) {
        throw new Error(
            `Salesforce session check failed: ${response.status}`
        );
    }

    const resources = await response.json();

    if (!resources.sobjects) {
        throw new Error('Unexpected Salesforce response');
    }

    accessToken = token;
    rememberLogin(true);

    return true;
}

// Keep the bearer token in memory and limit requests to the configured Salesforce origin.
const methods = {
    notepad: ['GET','POST','PATCH','DELETE'],
    plans: ['GET','POST','PATCH','DELETE'], notifications: ['GET','PUT','POST','DELETE'], logout: ['POST'],
    actions: ['GET', 'POST', 'PATCH', 'DELETE'], dashboard: ['GET'], daily: ['GET', 'PUT'], tasks: ['GET', 'POST', 'PATCH', 'DELETE'],
    skills: ['GET', 'POST', 'PATCH'], config: ['GET', 'PATCH'],
    knowledge: ['GET', 'POST', 'PATCH', 'DELETE'], calendar: ['GET'], progress: ['GET'],
    rewards: ['GET'], profile: ['GET', 'PATCH'],
    phases: ['GET', 'POST', 'PATCH'], backup: ['GET', 'POST']
};

const v2Methods = {
    studio:['GET','PUT','POST'],
    daily: ['GET','PUT'], history:['GET'], calendar:['GET'], progress:['GET'],
    finance:['GET'], dashboard:['GET'], rewards:['GET'], profile:['GET','PUT'],
    schema:['GET'], backup:['GET'], tasks:['POST']
};

export async function requestMark07(module, { method = 'GET', segments = [], query, body, signal, version = 1 } = {}) {
    const allowed = version === 2 ? v2Methods : version === 1 ? methods : {};
    if (!Object.hasOwn(allowed, module) || !allowed[module].includes(method)
        || segments.length > 2 || segments.some(s => !s || !/^[a-zA-Z0-9_-]+$/.test(s))) {
        throw new Error('Invalid MARK 07 request');
    }
    await getSessionToken();
    // Salesforce requires / before the wildcard. Dashboard is the only exact mapping.
    if (version === 2 && !(
        module === 'backup' ? segments.length === 1 && segments[0] === 'history' :
        module === 'tasks' ? segments.length === 2 && ['complete','delete'].includes(segments[1]) : segments.length === 0
    )) throw new Error('Invalid V2 endpoint');
    const path = '/services/apexrest/mark07/v' + version + '/' + module +
        (version === 2 ? (segments.length ? '/' + segments.map(encodeURIComponent).join('/') : '') :
            (module === 'dashboard' ? '' : '/' + segments.map(encodeURIComponent).join('/')));
    const url = new URL(path, config.domain);
    for (const [key, value] of Object.entries(query || {})) {
        if (value != null && value !== '') url.searchParams.set(key, String(value));
    }
    const headers = { Authorization: 'Bearer ' + accessToken, Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const timeout = AbortSignal.timeout(module==='studio' && query?.op==='generate' ? 120000 : 30000);
    const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const send = () => fetch(url, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: requestSignal
    });
    let response=await send();
    if(response.status===401){
        const unauthorized=await response.clone().json().catch(()=>null);
        if(method!=='GET' && !(Array.isArray(unauthorized)&&unauthorized.some(e=>e.errorCode==='INVALID_SESSION_ID')))
            throw new Error('SESSION_EXPIRED');
        const rejected=headers.Authorization.slice(7);
        if(!await renew(rejected))throw new Error('SESSION_EXPIRED');
        headers.Authorization='Bearer '+accessToken;
        response=await send();
        if(response.status===401)throw new Error('SESSION_EXPIRED');
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ok !== true || !Object.hasOwn(result, 'data')) {
        const code = typeof result?.error === 'string' ? result.error : 'HTTP ' + response.status;
        const error = new Error(response.status === 403 ? 'CHECK_READ_ACCESS' : code);
        error.status = response.status;
        throw error;
    }
    return result.data;
}

export async function getDashboard(signal) {
    const data = await requestMark07('dashboard', { signal });
    if (!data?.profile) throw new Error('Unexpected dashboard response');
    return data;
}

// Clear the local session synchronously before attempting remote revocation.
export async function logout() {
    generation++;
    rememberLogin(false);
    const token = accessToken;
    let refresh = refreshToken;
    accessToken = null;
    refreshToken = null;
    try {
        const key = sessionStorage.getItem(handoffKey);
        if (key && worker) worker.postMessage({type:'mark07:forget',key});
        for (const key of ['mark07_logged_in','mark07_oauth_state','mark07_code_verifier','mark07:returnPath',handoffKey]) {
            sessionStorage.removeItem(key);
        }
    } catch { /* In-memory access is already cleared. */ }
    window.history.replaceState(null,'',window.location.pathname);
    let cleared=true;
    try{await sessionLock(async()=>{try{refresh=await readRefresh(binding)||refresh;}finally{await clearRefresh();}});}catch{cleared=false;}
    if (!token && !refresh) return cleared;
    // Revoke refresh authorization first if issued. Then terminate this access session.
    let refreshRevoked = !refresh;
    if (refresh) {
        refreshRevoked = await revokeOAuth(refresh);
    }
    if (token) {
        try {
            await fetch(config.domain+'/services/apexrest/mark07/v1/logout/',{
                method:'POST',cache:'no-store',credentials:'omit',redirect:'error',
                headers:{Authorization:'Bearer '+token,Accept:'application/json'},
                signal:AbortSignal.timeout(6500)
            });
        } catch {}
        // Apex may be unavailable; direct revocation is always attempted.
        await revokeOAuth(token);
        // Confirm the old token is actually rejected, rather than trusting a 200 logout response.
        try {
            const response=await fetch(config.domain+config.endpoints.data+'/'+config.apiVersion+'/',{
                headers:{Authorization:'Bearer '+token},credentials:'omit',redirect:'error',
                cache:'no-store',signal:AbortSignal.timeout(8000)
            });
            return cleared && refreshRevoked && response.status===401;
        } catch {return false;}
    }
    return cleared && refreshRevoked;
}

async function revokeOAuth(token) {
    try {
        const response=await fetch(config.domain+config.endpoints.revoke,{
            method:'POST',cache:'no-store',credentials:'omit',
            headers:{'Content-Type':'application/x-www-form-urlencoded'},
            body:new URLSearchParams({token}),redirect:'error',signal:AbortSignal.timeout(8000)
        });
        return response.ok && !response.redirected;
    } catch {return false;}
}

// Front-channel Salesforce browser logout; no OAuth token appears in the URL.
// Salesforce may require its configured Logout URL to return to this application.
export function logoutBrowser() {
    const url=new URL('/secur/logout.jsp',config.domain);
    url.searchParams.set('retUrl',config.redirectUri);
    window.location.replace(url.href);
}
