import api from './auth';

export const getStoryClaims = (storyId, signal) => api.get('/stories/' + storyId + '/claims', { signal });
export const flagClaim = (claimId, reason) => api.post('/claims/' + claimId + '/flag', { reason });
export const setVerdict = (claimId, data) => api.post('/claims/' + claimId + '/verdict', data);
export const getReviewQueue = (page, signal) => api.get('/claim-review/queue', { params: { page }, signal });
export const decideComparison = (id, data) => api.post('/claim-review/comparisons/' + id, data);
