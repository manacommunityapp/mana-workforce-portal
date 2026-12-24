import { createApiClient, createWorkforceApi } from '@manacommunityapp/api-sdk';

export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || '/api',
  portal: 'workforce',
});

export const workforceApi = createWorkforceApi(api);
