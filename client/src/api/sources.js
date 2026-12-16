import api from './auth';

export const getSources = (signal) => api.get('/sources', { signal });
export const createSource = (source) => api.post('/sources', source);
export const updateSource = (id, settings) => api.patch('/sources/' + id, settings);
export const ingestSource = (id) => api.post('/sources/' + id + '/ingest');
export const getImportSources = (signal) => api.get('/articles/import-sources', { signal });
export const importArticle = (article) => api.post('/articles/import', article);
export const getIngestionRuns = (page, signal) => api.get('/ingestion-runs', { params: { page }, signal });
export const getSecurityEvents = (page, signal) => api.get('/security-events', { params: { page }, signal });
