import api from './auth';

export const getStories = (page = 1, search = '') =>
  api.get('/stories', { params: { page, limit: 20, ...(search ? { search } : {}) } });

export const getStory = (id) =>
  api.get(`/stories/${id}`);
