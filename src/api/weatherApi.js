const API_BASE_URL = 'https://api.weatherapi.com/v1';

// Read API key from Vite env. Make sure VITE_WEATHER_API_KEY is set in .env
const API_KEY = import.meta.env.VITE_WEATHER_API_KEY;

if (!API_KEY) {
  // In development we surface this via UI instead of console noise.
}

async function request(endpoint, params = {}) {
  const url = new URL(`${API_BASE_URL}/${endpoint}`);

  url.searchParams.set('key', API_KEY);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });

  const res = await fetch(url.toString());

  if (!res.ok) {
    let message = `Request failed with status ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        message = data.error.message;
      }
    } catch {
      // ignore JSON parse error, use generic message
    }
    throw new Error(message);
  }

  return res.json();
}

export function getCurrentWeather(location) {
  return request('current.json', { q: location, aqi: 'yes' });
}

export function getForecast(location, days = 3) {
  return request('forecast.json', {
    q: location,
    days,
    aqi: 'yes',
    alerts: 'yes',
  });
}

export function getHistory(location, date) {
  // date should be YYYY-MM-DD
  return request('history.json', { q: location, dt: date });
}

export function searchLocations(query) {
  return request('search.json', { q: query });
}

// Generic helper to call any WeatherAPI endpoint (for "all features" explorer)
export function callCustomEndpoint(path, params = {}) {
  // e.g. path = 'astronomy.json', 'timezone.json'
  return request(path, params);
}

