import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('jwt_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Log request details
    const method = config.method?.toUpperCase();
    const url = config.url;
    const hasAuth = !!token;
    console.log(`[API] ${method} ${url}`, {
      authenticated: hasAuth,
      params: config.params,
      hasData: !!config.data && config.headers['Content-Type'] !== 'multipart/form-data'
    });
    
    return config;
  },
  (error) => {
    console.error('[API] Request error:', error);
    return Promise.reject(error);
  }
);

apiClient.interceptors.response.use(
  (response) => {
    const method = response.config.method?.toUpperCase();
    const url = response.config.url;
    const status = response.status;
    const dataSize = response.data ? JSON.stringify(response.data).length : 0;
    
    console.log(`[API] ${method} ${url} - ${status}`, {
      status,
      dataSize: dataSize > 1024 ? `${(dataSize / 1024).toFixed(2)} KB` : `${dataSize} bytes`,
      contentType: response.headers['content-type']
    });
    
    return response;
  },
  (error) => {
    if (error.response) {
      const method = error.config?.method?.toUpperCase();
      const url = error.config?.url;
      const status = error.response.status;
      const errorData = error.response.data;
      
      console.error(`[API] ${method} ${url} - ${status}`, {
        status,
        error: errorData?.message || errorData || 'Unknown error',
        details: errorData
      });
      
      if (status === 401) {
        console.warn('[API] Unauthorized - JWT expired or invalid, clearing auth and redirecting to login');
        localStorage.removeItem('jwt_token');
        localStorage.removeItem('user_email');
        
        // Clear auth store if available
        const authStore = (window as any).__authStore;
        if (authStore?.logout) {
          authStore.logout();
        }
        
        if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/signup')) {
          window.location.href = '/login';
        }
      }
    } else if (error.request) {
      console.error('[API] No response received:', {
        url: error.config?.url,
        method: error.config?.method?.toUpperCase(),
        message: error.message
      });
    } else {
      console.error('[API] Request setup error:', error.message);
    }
    
    return Promise.reject(error);
  }
);

export default apiClient;
