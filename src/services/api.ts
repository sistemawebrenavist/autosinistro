import axios, { AxiosError } from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '';

export const api = axios.create({
  baseURL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const AUTH_TOKEN_KEY = 'autosinistros_token';

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const status = error.response?.status;
    if (status === 401) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

/**
 * Converte erros de API em mensagens claras e amigáveis em português.
 */
export function getFriendlyErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação agora. Tente novamente em instantes.'): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = (error.response?.data as { message?: string } | undefined)?.message;
    if (serverMessage) return serverMessage;
    const status = error.response?.status;
    if (status === 401) return 'Sua sessão expirou. Entre novamente para continuar.';
    if (status === 403) return 'Você não tem permissão para acessar esta área.';
    if (status === 404) return 'Não encontramos o registro solicitado.';
    if (status === 422 || status === 400) return 'Revise os dados informados antes de continuar.';
    if (!error.response) return 'Não conseguimos conexão com o servidor. Verifique sua internet e tente novamente.';
  }
  return fallback;
}
