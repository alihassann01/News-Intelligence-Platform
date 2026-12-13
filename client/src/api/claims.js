import api from './auth';

export const getStoryClaims = (storyId) =>
  api.get(`/stories/${storyId}/claims`);

export const flagClaim = (claimId, reason) =>
  api.post(`/claims/${claimId}/flag`, { reason });

export const setVerdict = (claimId, verdict, notes = '') =>
  api.post(`/claims/${claimId}/verdict`, { verdict, ...(notes ? { notes } : {}) });
