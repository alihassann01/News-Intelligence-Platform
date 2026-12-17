import api from './auth';

export const getFollows = (signal) => api.get('/follows', { signal });
export const follow = (kind, target) => api.put('/follows/' + kind + '/' + target);
export const unfollow = (kind, target) => api.delete('/follows/' + kind + '/' + target);
export const getNotifications = (page, signal, editorial) => api.get('/notifications', { params: { page, editorial }, signal });
export const getUnreadCount = (signal) => api.get('/notifications/unread-count', { signal });
export const markNotificationRead = (id) => api.patch('/notifications/' + id + '/read');
export const markAllNotificationsRead = () => api.patch('/notifications/read-all');
