import { inDemo } from '../demo/mode';
import axios from 'axios';

const api = axios.create({
    baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, ''),
    timeout: 30000,
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
    (config) => {
        if (inDemo) {
            config.adapter = async request => (await import('../demo/store.js')).demoRequest(request);
            return config;
        }
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

export default api;
