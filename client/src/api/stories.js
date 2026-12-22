import api from './auth';

export const getStories = (page = 1, search = '', topic = '', signal, discovery = {}) =>
  api.get('/stories', {
    params: { page, limit: 20, search: search || undefined, topic: topic || undefined, ...discovery },
    signal,
  });

export const getExplainer = (id, signal) => api.get('/stories/' + id + '/explainer', { signal });
export const saveExplainer = (id, sections) => api.put('/stories/' + id + '/explainer', { sections });
export const researchExplainer = (id) => api.post('/stories/' + id + '/explainer/research');
export const publishExplainer = (id, version) => api.post('/stories/' + id + '/explainer/publish', { version });

export const getStory = (id, signal) => api.get('/stories/' + id, { signal });
export const previewStoryImpact = (id) => api.post('/stories/' + id + '/impact/preview');
export const assessStoryImpact = (id, fields) => api.put('/stories/' + id + '/impact', fields);
export const clearStoryImpact = (id) => api.delete('/stories/' + id + '/impact');
