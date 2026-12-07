const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/health'),
  getModelInfo: () => request('/model-info'),
  getDataset: () => request('/dataset'),
  getAnalytics: () => request('/analytics'),
  predictSms: (message) =>
    request('/predict', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
};
