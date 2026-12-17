import axios from 'axios';

const config = { baseURL: import.meta.env.VITE_API_BASE_URL };
const publicApi = axios.create(config);
const api = axios.create(config);

export const SESSION_EXPIRED_EVENT = 'news-platform:session-expired';

api.interceptors.request.use((request) => {
  const token = localStorage.getItem('token');
  if (token) {
    request.headers.Authorization = 'Bearer ' + token;
  }
  return request;
});

api.interceptors.response.use(undefined, (error) => {
  const token = localStorage.getItem('token');
  const sentAuthorization = error.config?.headers?.get('Authorization');
  if (error.response?.status === 401 && token && sentAuthorization === 'Bearer ' + token) {
    localStorage.removeItem('token');
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});

export const signup = (name, email, password) =>
  publicApi.post('/auth/signup', { name, email, password });

export const login = (email, password) =>
  publicApi.post('/auth/login', { email, password });

export const getMe = (signal) => api.get('/auth/me', { signal });

export const findAccount = (email) => api.get('/auth/users/lookup', { params: { email } });
export const updateAccountRole = (id, role) => api.put('/auth/users/' + id + '/role', { role });

export default api;
