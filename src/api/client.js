import { dispatchStaticRequest } from './staticStore';

let inMemoryToken = null;

export function setApiToken(token) {
  inMemoryToken = token;
}

export function getApiToken() {
  return inMemoryToken;
}

export const api = {
  get: (url, config) => dispatchStaticRequest('GET', url, undefined, config),
  post: (url, data, config) => dispatchStaticRequest('POST', url, data, config),
  put: (url, data, config) => dispatchStaticRequest('PUT', url, data, config),
  patch: (url, data, config) => dispatchStaticRequest('PATCH', url, data, config),
  delete: (url, config) => dispatchStaticRequest('DELETE', url, undefined, config),
};

export function getApiError(error, fallback = 'Something went wrong. Please try again.') {
  const serverMsg = error?.response?.data?.error;
  if (typeof serverMsg === 'string' && serverMsg.trim()) {
    return serverMsg;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
