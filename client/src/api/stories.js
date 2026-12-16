import api from './auth';

export const getStories = (page = 1, search = '', topic = '', signal) =>
  api.get('/stories', {
    params: { page, limit: 20, search: search || undefined, topic: topic || undefined },
    signal,
  });

export const getStory = (id, signal) => api.get('/stories/' + id, { signal });
