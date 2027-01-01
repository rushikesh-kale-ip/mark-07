const salesforceConfig = {
    domain: import.meta.env.VITE_SF_DOMAIN,
    clientId: import.meta.env.VITE_SF_CLIENT_ID,

    redirectUri: import.meta.env.DEV
        ? 'https://localhost:5173/'
        : 'https://rushikesh-kale-ip.github.io/mark-07/',

    apiVersion: 'v64.0',
    scope: 'api refresh_token openid',

    endpoints: {
        dashboard: '/services/apexrest/mark07/v1/dashboard',
        authorize: '/services/oauth2/authorize',
        token: '/services/oauth2/token',
        revoke: '/services/oauth2/revoke',
        data: '/services/data'
    }
};

export default salesforceConfig;