import axios, { type AxiosInstance, type AxiosRequestConfig, type AxiosResponse } from 'axios';

const NODE_API_URL = process.env.NEXT_PUBLIC_NODE_API_URL || 'http://localhost:3001/api';
const PYTHON_API_URL = process.env.NEXT_PUBLIC_PYTHON_API_URL || 'http://localhost:5001/api';

function createApiClient(baseURL: string): AxiosInstance {
  const client = axios.create({
    baseURL,
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  client.interceptors.request.use(
    (config) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error.response?.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('auth_token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
      }
      return Promise.reject(error);
    }
  );

  return client;
}

export const nodeApi = createApiClient(NODE_API_URL);
export const pythonApi = createApiClient(PYTHON_API_URL);

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: string[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function request<T>(
  client: AxiosInstance,
  config: AxiosRequestConfig
): Promise<ApiResponse<T>> {
  try {
    const response: AxiosResponse<ApiResponse<T>> = await client.request(config);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorMessage = error.response?.data?.message || error.message;
      return {
        success: false,
        message: errorMessage,
        errors: error.response?.data?.errors,
      };
    }
    return {
      success: false,
      message: '网络请求失败',
    };
  }
}

export const api = {
  auth: {
    login: (data: { email: string; password: string }) =>
      request(nodeApi, { method: 'POST', url: '/auth/login', data }),
    
    register: (data: { email: string; password: string; name: string; role: string }) =>
      request(nodeApi, { method: 'POST', url: '/auth/register', data }),
    
    logout: () =>
      request(nodeApi, { method: 'POST', url: '/auth/logout' }),
    
    me: () =>
      request(nodeApi, { method: 'GET', url: '/auth/me' }),
    
    refreshToken: () =>
      request(nodeApi, { method: 'POST', url: '/auth/refresh' }),
  },

  consultations: {
    list: (params?: { page?: number; limit?: number; status?: string; doctorId?: string; patientId?: string }) =>
      request(nodeApi, { method: 'GET', url: '/consultations', params }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/consultations/${id}` }),
    
    create: (data: { doctorId: string; type: string; chiefComplaint: string; symptoms: string[]; medicalRecords?: string[] }) =>
      request(nodeApi, { method: 'POST', url: '/consultations', data }),
    
    updateStatus: (id: string, data: { status: string }) =>
      request(nodeApi, { method: 'PUT', url: `/consultations/${id}/status`, data }),
    
    cancel: (id: string, data?: { reason: string }) =>
      request(nodeApi, { method: 'POST', url: `/consultations/${id}/cancel`, data }),
    
    refund: (id: string, data: { reason: string }) =>
      request(nodeApi, { method: 'POST', url: `/consultations/${id}/refund`, data }),
  },

  messages: {
    list: (consultationId: string, params?: { page?: number; limit?: number }) =>
      request(nodeApi, { method: 'GET', url: `/consultations/${consultationId}/messages`, params }),
    
    send: (consultationId: string, data: { type: string; content: string; attachments?: unknown[] }) =>
      request(nodeApi, { method: 'POST', url: `/consultations/${consultationId}/messages`, data }),
    
    markRead: (consultationId: string, messageIds: string[]) =>
      request(nodeApi, { method: 'POST', url: `/consultations/${consultationId}/messages/read`, data: { messageIds } }),
  },

  prescriptions: {
    list: (params?: { page?: number; limit?: number; status?: string; doctorId?: string; patientId?: string }) =>
      request(nodeApi, { method: 'GET', url: '/prescriptions', params }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/prescriptions/${id}` }),
    
    create: (data: { consultationId: string; items: unknown[]; diagnosis: string; notes?: string }) =>
      request(nodeApi, { method: 'POST', url: '/prescriptions', data }),
    
    update: (id: string, data: unknown) =>
      request(nodeApi, { method: 'PUT', url: `/prescriptions/${id}`, data }),
    
    submitForReview: (id: string) =>
      request(nodeApi, { method: 'POST', url: `/prescriptions/${id}/submit` }),
    
    review: (id: string, data: { approved: boolean; notes?: string }) =>
      request(nodeApi, { method: 'POST', url: `/prescriptions/${id}/review`, data }),
    
    dispense: (id: string) =>
      request(nodeApi, { method: 'POST', url: `/prescriptions/${id}/dispense` }),
    
    cancel: (id: string, data?: { reason: string }) =>
      request(nodeApi, { method: 'POST', url: `/prescriptions/${id}/cancel`, data }),
  },

  medicines: {
    list: (params?: { page?: number; limit?: number; search?: string; category?: string }) =>
      request(nodeApi, { method: 'GET', url: '/medicines', params }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/medicines/${id}` }),
    
    search: (query: string) =>
      request(nodeApi, { method: 'GET', url: '/medicines/search', params: { q: query } }),
  },

  medicalRecords: {
    list: (patientId: string, params?: { page?: number; limit?: number }) =>
      request(nodeApi, { method: 'GET', url: `/medical-records`, params: { patientId, ...params } }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/medical-records/${id}` }),
    
    create: (data: unknown) =>
      request(nodeApi, { method: 'POST', url: '/medical-records', data }),
    
    update: (id: string, data: unknown) =>
      request(nodeApi, { method: 'PUT', url: `/medical-records/${id}`, data }),
  },

  doctors: {
    list: (params?: { page?: number; limit?: number; department?: string; specialization?: string }) =>
      request(nodeApi, { method: 'GET', url: '/doctors', params }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/doctors/${id}` }),
    
    getAvailableSlots: (id: string, date?: string) =>
      request(nodeApi, { method: 'GET', url: `/doctors/${id}/slots`, params: { date } }),
  },

  departments: {
    list: () =>
      request(nodeApi, { method: 'GET', url: '/departments' }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/departments/${id}` }),
  },

  payments: {
    create: (data: { orderId: string; orderType: string; amount: number; paymentMethod: string }) =>
      request(nodeApi, { method: 'POST', url: '/payments', data }),
    
    get: (id: string) =>
      request(nodeApi, { method: 'GET', url: `/payments/${id}` }),
    
    list: (params?: { page?: number; limit?: number }) =>
      request(nodeApi, { method: 'GET', url: '/payments', params }),
  },

  triage: {
    analyze: (data: { symptoms: string[]; duration?: string; severity?: string }) =>
      request(pythonApi, { method: 'POST', url: '/triage/analyze', data }),
  },

  medicineRecommendation: {
    get: (data: { diagnosis: string; symptoms: string[]; patientAge?: number; patientGender?: string }) =>
      request(pythonApi, { method: 'POST', url: '/medicine/recommend', data }),
  },

  medicalRecordExtraction: {
    extract: (data: { text: string } | { file: File }) =>
      request(pythonApi, { method: 'POST', url: '/medical-records/extract', data }),
  },
};
