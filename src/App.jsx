import { useEffect, useMemo, useState } from 'react';
import './App.css';
import {
  getCurrentWeather,
  getForecast,
  getHistory,
  callCustomEndpoint,
} from './api/weatherApi';

const TABS = {
  CURRENT: 'current',
  HISTORY: 'history',
  FEATURES: 'features',
};

const DEFAULT_LOCATION = 'Bengaluru';

function formatTemperature(c) {
  if (typeof c !== 'number') return '—';
  return Math.round(c);
}

function formatTime(dateString, locale = undefined, options = {}) {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    return date.toLocaleString(locale, {
      hour: '2-digit',
      minute: '2-digit',
      ...options,
    });
  } catch {
    return dateString;
  }
}

function formatDate(dateString, locale = undefined) {
  if (!dateString) return '—';
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateString;
  }
}

function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

function App() {
  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [query, setQuery] = useState(DEFAULT_LOCATION);
  const [activeTab, setActiveTab] = useState(TABS.CURRENT);

  const [currentData, setCurrentData] = useState(null);
  const [forecastData, setForecastData] = useState(null);
  const [historyDate, setHistoryDate] = useState(getTodayISO());
  const [historyData, setHistoryData] = useState(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const [explorerEndpoint, setExplorerEndpoint] = useState('astronomy.json');
  const [explorerParams, setExplorerParams] = useState({
    q: DEFAULT_LOCATION,
    dt: getTodayISO(),
  });
  const [explorerResponse, setExplorerResponse] = useState(null);
  const [explorerLoading, setExplorerLoading] = useState(false);
  const [explorerError, setExplorerError] = useState('');

  const hasWeatherData = !!currentData || !!forecastData;

  useEffect(() => {
    // Initial load with default city
    handleSearch(DEFAULT_LOCATION);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearch(nextLocation) {
    const q = nextLocation ?? query;
    if (!q?.trim()) return;

    setIsLoading(true);
    setError('');

    try {
      const [current, forecast] = await Promise.all([
        getCurrentWeather(q.trim()),
        getForecast(q.trim(), 5),
      ]);

      setLocation(q.trim());
      setCurrentData(current);
      setForecastData(forecast);

      // Update explorer params to stay in sync
      setExplorerParams((prev) => ({
        ...prev,
        q: q.trim(),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch weather.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleFetchHistory() {
    if (!location?.trim() || !historyDate) return;

    setIsLoading(true);
    setError('');
    try {
      const history = await getHistory(location.trim(), historyDate);
      setHistoryData(history);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to fetch historical weather.',
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleExplorerCall() {
    setExplorerLoading(true);
    setExplorerError('');
    try {
      const cleanParams = Object.fromEntries(
        Object.entries(explorerParams).filter(
          ([, value]) => value !== undefined && value !== null && value !== '',
        ),
      );
      const data = await callCustomEndpoint(explorerEndpoint, cleanParams);
      setExplorerResponse(data);
    } catch (err) {
      setExplorerError(
        err instanceof Error
          ? err.message
          : 'Failed to call WeatherAPI endpoint.',
      );
    } finally {
      setExplorerLoading(false);
    }
  }

  const currentConditions = useMemo(() => {
    if (!currentData) return null;
    const c = currentData.current;
    const l = currentData.location;
    if (!c || !l) return null;

    return {
      tempC: c.temp_c,
      feelsLikeC: c.feelslike_c,
      conditionText: c.condition?.text,
      icon: c.condition?.icon,
      humidity: c.humidity,
      windKph: c.wind_kph,
      windDir: c.wind_dir,
      uv: c.uv,
      cloud: c.cloud,
      pressureMb: c.pressure_mb,
      precipMm: c.precip_mm,
      lastUpdated: c.last_updated,
      locationName: `${l.name}, ${l.region || l.country}`,
      localtime: l.localtime,
      tzId: l.tz_id,
      isDay: !!c.is_day,
    };
  }, [currentData]);

  const todayForecast = useMemo(() => {
    if (!forecastData?.forecast?.forecastday?.length) return null;
    return forecastData.forecast.forecastday[0];
  }, [forecastData]);

  const hourlyTimeline = useMemo(() => {
    if (!todayForecast?.hour) return [];
    return todayForecast.hour.slice(6, 21); // 6 AM → 8 PM
  }, [todayForecast]);

  const historySummary = useMemo(() => {
    if (!historyData?.forecast?.forecastday?.[0]) return null;
    const day = historyData.forecast.forecastday[0];
    return {
      date: day.date,
      maxTempC: day.day?.maxtemp_c,
      minTempC: day.day?.mintemp_c,
      avgTempC: day.day?.avgtemp_c,
      condition: day.day?.condition?.text,
      rainMm: day.day?.totalprecip_mm,
      humidity: day.day?.avghumidity,
    };
  }, [historyData]);

  const apiKeyConfigured = Boolean(import.meta.env.VITE_WEATHER_API_KEY);

  return (
    <div className="app-shell">
      <div className="glass-layout">
        {/* Left: Main Weather Views */}
        <main className="glass-main">
          <header className="glass-header">
            <div className="brand">
              <div className="pill">
                <span className="pill-dot" />
                Live weather intelligence
              </div>
              <h1 className="brand-title">Aurora Weather Studio</h1>
              <p className="brand-subtitle">
                Explore real-time, historical, and advanced WeatherAPI data in
                a single glassmorphic workspace.
              </p>
            </div>

            <div>
              <div className="tabs" role="tablist" aria-label="Weather views">
                <button
                  type="button"
                  className={`tab ${
                    activeTab === TABS.CURRENT ? 'tab-active' : ''
                  }`}
                  onClick={() => setActiveTab(TABS.CURRENT)}
                  role="tab"
                  aria-selected={activeTab === TABS.CURRENT}
                >
                  <span>Current</span>
                  <span className="tab-badge">
                    {currentConditions?.isDay ? 'Daylight' : 'Night'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`tab ${
                    activeTab === TABS.HISTORY ? 'tab-active' : ''
                  }`}
                  onClick={() => setActiveTab(TABS.HISTORY)}
                  role="tab"
                  aria-selected={activeTab === TABS.HISTORY}
                >
                  <span>History</span>
                  <span className="tab-badge">Since 2010</span>
                </button>
                <button
                  type="button"
                  className={`tab ${
                    activeTab === TABS.FEATURES ? 'tab-active' : ''
                  }`}
                  onClick={() => setActiveTab(TABS.FEATURES)}
                  role="tab"
                  aria-selected={activeTab === TABS.FEATURES}
                >
                  <span>API Explorer</span>
                  <span className="tab-badge">All features</span>
                </button>
              </div>
            </div>
          </header>

          {/* Search + primary card */}
          <section aria-label="Location search" className="search-section">
            <div className="search-card">
              <span aria-hidden="true">🔍</span>
              <input
                className="search-input"
                placeholder="Search by city, coordinates, ZIP, or IP (e.g. London, 37.77,-122.41, 94040, auto:ip)…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearch();
                  }
                }}
              />
              <button
                type="button"
                className="search-button"
                onClick={() => handleSearch()}
              >
                <span>Update weather</span>
              </button>
            </div>
          </section>

          {/* Main tab content */}
          <section className="content-card" aria-live="polite">
            {/* Status + helper */}
            <div className="status-row">
              <div className="status-pill">
                <span
                  className={`status-dot ${
                    isLoading ? 'warning' : error ? 'error' : ''
                  }`}
                />
                {isLoading
                  ? 'Fetching from WeatherAPI…'
                  : error
                    ? 'WeatherAPI error'
                    : 'Connected to WeatherAPI'}
              </div>
              <span className="helper-text">
                Powered by WeatherAPI.com •{' '}
                <a
                  href="https://www.weatherapi.com/docs/"
                  target="_blank"
                  rel="noreferrer"
                  className="link"
                >
                  view docs
                </a>
              </span>
            </div>

            {error && (
              <div className="status-pill error" role="alert">
                {error}
              </div>
            )}

            {!apiKeyConfigured && (
              <p className="helper-text">
                API key not detected. Ensure{' '}
                <code>VITE_WEATHER_API_KEY</code> is set in your <code>.env</code>{' '}
                and restart the dev server.
              </p>
            )}

            {!hasWeatherData && !isLoading && !error && (
              <p className="empty-state">
                Start by searching for a location above to view live weather,
                history, and advanced API features.
              </p>
            )}

            {activeTab === TABS.CURRENT && currentConditions && (
              <CurrentWeatherView
                current={currentConditions}
                forecast={todayForecast}
                hourly={hourlyTimeline}
              />
            )}

            {activeTab === TABS.HISTORY && (
              <HistoryView
                location={currentConditions?.locationName || location}
                historyDate={historyDate}
                onHistoryDateChange={setHistoryDate}
                onFetchHistory={handleFetchHistory}
                summary={historySummary}
                raw={historyData}
              />
            )}

            {activeTab === TABS.FEATURES && (
              <FeaturesView
                endpoint={explorerEndpoint}
                setEndpoint={setExplorerEndpoint}
                params={explorerParams}
                setParams={setExplorerParams}
                loading={explorerLoading}
                error={explorerError}
                response={explorerResponse}
                onCall={handleExplorerCall}
              />
            )}
          </section>
        </main>

        {/* Right: Highlights + API Explorer helper */}
        <aside className="sidebar">
          <section className="sidebar-card">
            <h2 className="sidebar-title">WeatherAPI feature map</h2>
            <p className="sidebar-subtitle">
              Quickly jump between the most important WeatherAPI capabilities.
            </p>
            <ul className="sidebar-list">
              <li>
                <span className="badge-pill">Current</span> – Real-time
                conditions, air quality, and alerts.
              </li>
              <li>
                <span className="badge-pill">Forecast</span> – Up to 14 days
                ahead via <code>/forecast.json</code>.
              </li>
              <li>
                <span className="badge-pill">History</span> – Daily history
                since 2010 via <code>/history.json</code>.
              </li>
              <li>
                <span className="badge-pill">Astronomy / Timezone</span> – Sun,
                moon, and time zone insights.
              </li>
            </ul>
          </section>

          <section className="sidebar-card secondary">
            <h2 className="sidebar-title">Quick API explorer</h2>
            <p className="sidebar-subtitle">
              Try other WeatherAPI endpoints without leaving the dashboard.
            </p>

            <div className="api-explorer">
              <div className="api-row">
                <select
                  className="api-select"
                  value={explorerEndpoint}
                  onChange={(e) => setExplorerEndpoint(e.target.value)}
                >
                  <option value="astronomy.json">Astronomy</option>
                  <option value="timezone.json">Time zone</option>
                  <option value="sports.json">Sports</option>
                  <option value="forecast.json">Forecast</option>
                  <option value="current.json">Current</option>
                  <option value="history.json">History</option>
                  <option value="search.json">Search / autocomplete</option>
                  <option value="ip.json">IP lookup</option>
                </select>
              </div>

              <div className="api-chip-row">
                <button
                  type="button"
                  className="api-chip"
                  onClick={() =>
                    setExplorerParams((prev) => ({
                      ...prev,
                      q: location || DEFAULT_LOCATION,
                    }))
                  }
                >
                  Use current location
                </button>
                <button
                  type="button"
                  className="api-chip"
                  onClick={() =>
                    setExplorerParams({
                      q: 'auto:ip',
                      dt: getTodayISO(),
                    })
                  }
                >
                  Auto-detect by IP
                </button>
              </div>

              <div className="api-row">
                <input
                  className="api-input"
                  placeholder="q parameter (e.g. London, 37.77,-122.41, auto:ip)…"
                  value={explorerParams.q ?? ''}
                  onChange={(e) =>
                    setExplorerParams((prev) => ({
                      ...prev,
                      q: e.target.value,
                    }))
                  }
                />
              </div>

              {(explorerEndpoint === 'history.json' ||
                explorerEndpoint === 'astronomy.json' ||
                explorerEndpoint === 'forecast.json') && (
                <div className="api-row">
                  <input
                    className="api-input"
                    type="date"
                    value={explorerParams.dt ?? getTodayISO()}
                    max={getTodayISO()}
                    onChange={(e) =>
                      setExplorerParams((prev) => ({
                        ...prev,
                        dt: e.target.value,
                      }))
                    }
                  />
                </div>
              )}

              {explorerEndpoint === 'forecast.json' && (
                <div className="api-row">
                  <input
                    className="api-input"
                    type="number"
                    min={1}
                    max={14}
                    placeholder="days (1–14)"
                    value={explorerParams.days ?? ''}
                    onChange={(e) =>
                      setExplorerParams((prev) => ({
                        ...prev,
                        days: e.target.value || undefined,
                      }))
                    }
                  />
                </div>
              )}

              <div className="api-row">
                <button
                  type="button"
                  className="search-button"
                  onClick={handleExplorerCall}
                  disabled={explorerLoading}
                >
                  {explorerLoading ? 'Calling WeatherAPI…' : 'Call endpoint'}
                </button>
              </div>

              <div className="status-row">
                <span className="helper-text">
                  GET /{explorerEndpoint}?key=•••&amp;q={explorerParams.q || '…'}
                </span>
              </div>

              {explorerError && (
                <div className="status-pill error" role="alert">
                  {explorerError}
                </div>
              )}

              {explorerResponse && (
                <div className="json-viewer" aria-label="Raw WeatherAPI JSON">
                  <pre>{JSON.stringify(explorerResponse, null, 2)}</pre>
                </div>
              )}

              {!explorerResponse && !explorerError && (
                <p className="empty-state">
                  Choose an endpoint, tune parameters, and hit{' '}
                  <strong>Call endpoint</strong> to inspect the raw JSON
                  response.
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function CurrentWeatherView({ current, hourly }) {
  return (
    <>
      <div className="content-header">
        <div>
          <div className="location-name">{current.locationName}</div>
          <div className="location-meta">
            {formatDate(current.localtime)} • Local time{' '}
            {formatTime(current.localtime)}
          </div>
        </div>
        <div className="chip-row">
          {current.conditionText && (
            <span className="chip">{current.conditionText}</span>
          )}
          <span className="chip">AQI &amp; UV</span>
          <span className="chip">Wind &amp; humidity</span>
        </div>
      </div>

      <div className="two-column">
        <div>
          <div className="primary-value">
            {formatTemperature(current.tempC)}
            <span className="primary-unit">°C</span>
          </div>
          <div className="primary-label">
            Feels like {formatTemperature(current.feelsLikeC)}
            <span className="primary-unit">°C</span>
          </div>
          <div className="divider" />
          <p className="helper-text">
            Last updated {formatTime(current.lastUpdated)} • Time zone{' '}
            {current.tzId}
          </p>
        </div>

        <div className="two-column">
          <div className="metric-card">
            <div className="metric-label">Wind</div>
            <div className="metric-value">
              {Math.round(current.windKph ?? 0)} km/h{' '}
              <span className="muted">{current.windDir}</span>
            </div>
            <div className="metric-meta">Surface level winds</div>
          </div>

          <div className="metric-card">
            <div className="metric-label">Humidity &amp; clouds</div>
            <div className="metric-value">
              {current.humidity ?? '—'}% • {current.cloud ?? '—'}% clouds
            </div>
            <div className="metric-meta">
              Human comfort &amp; sky coverage
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label">UV index</div>
            <div className="metric-value">{current.uv ?? '—'}</div>
            <div className="metric-meta">Exposure risk index</div>
          </div>

          <div className="metric-card">
            <div className="metric-label">Pressure &amp; rain</div>
            <div className="metric-value">
              {Math.round(current.pressureMb ?? 0)} mb •{' '}
              {current.precipMm ?? 0} mm
            </div>
            <div className="metric-meta">Sea-level pressure &amp; rain</div>
          </div>
        </div>
      </div>

      {hourly?.length ? (
        <div>
          <div className="content-subtitle">Today&apos;s hourly timeline</div>
          <div className="timeline" aria-label="Hourly forecast">
            {hourly.map((h) => (
              <div key={h.time_epoch} className="timeline-chip">
                <span>{h.time.split(' ')[1]}</span>
                <span>{formatTemperature(h.temp_c)}°</span>
                <span>{h.condition?.text}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="helper-text">
          Hourly breakdown will appear here when forecast data is available.
        </p>
      )}
    </>
  );
}

function HistoryView({
  location,
  historyDate,
  onHistoryDateChange,
  onFetchHistory,
  summary,
  raw,
}) {
  return (
    <>
      <div className="content-header">
        <div>
          <div className="content-title">Historical weather</div>
          <div className="content-subtitle">
            Daily archive from January 1st, 2010 onwards.
          </div>
        </div>
        <div className="chip-row">
          <span className="chip">
            {location || 'Set a location above'}
          </span>
        </div>
      </div>

      <div className="two-column">
        <div>
          <label className="metric-label" htmlFor="history-date">
            Pick a historical date
          </label>
          <div className="api-row">
            <input
              id="history-date"
              type="date"
              className="api-input"
              value={historyDate}
              max={getTodayISO()}
              onChange={(e) => onHistoryDateChange(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="search-button"
            style={{ marginTop: '0.6rem' }}
            onClick={onFetchHistory}
          >
            Fetch history
          </button>
          <p className="helper-text">
            Uses <code>/history.json</code> with <code>q</code> and{' '}
            <code>dt</code> parameters.
          </p>
        </div>

        <div>
          {summary ? (
            <>
              <div className="primary-value">
                {formatTemperature(summary.avgTempC)}
                <span className="primary-unit">°C</span>
              </div>
              <div className="primary-label">
                {formatDate(summary.date)} • {summary.condition || '—'}
              </div>
              <div className="divider" />
              <div className="two-column">
                <div className="metric-card">
                  <div className="metric-label">High / Low</div>
                  <div className="metric-value">
                    {formatTemperature(summary.maxTempC)}° /{' '}
                    {formatTemperature(summary.minTempC)}°
                  </div>
                </div>
                <div className="metric-card">
                  <div className="metric-label">Rain &amp; humidity</div>
                  <div className="metric-value">
                    {summary.rainMm ?? 0} mm • {summary.humidity ?? '—'}%
                  </div>
                </div>
              </div>
            </>
          ) : (
            <p className="empty-state">
              Pick a date and fetch history to see archived conditions for this
              location.
            </p>
          )}
        </div>
      </div>

      {raw && (
        <div>
          <div className="content-subtitle">Raw history JSON</div>
          <div className="json-viewer">
            <pre>{JSON.stringify(raw, null, 2)}</pre>
          </div>
        </div>
      )}
    </>
  );
}

function FeaturesView({
  endpoint,
  setEndpoint,
  params,
  setParams,
  loading,
  error,
  response,
  onCall,
}) {
  return (
    <>
      <div className="content-header">
        <div>
          <div className="content-title">Full WeatherAPI feature surface</div>
          <div className="content-subtitle">
            Experiment with astronomy, time zone, sports, IP lookup, and more.
          </div>
        </div>
        <div className="chip-row">
          <span className="chip">Safe JSON viewer</span>
          <span className="chip">Perfect for prototyping</span>
        </div>
      </div>

      <p className="helper-text">
        Select an endpoint, configure its parameters, and run the request.
        You&apos;ll see the raw JSON response exactly as returned by
        WeatherAPI.com.
      </p>

      <div className="api-row">
        <select
          className="api-select"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
        >
          <option value="astronomy.json">Astronomy</option>
          <option value="timezone.json">Time zone</option>
          <option value="sports.json">Sports</option>
          <option value="forecast.json">Forecast</option>
          <option value="current.json">Current</option>
          <option value="history.json">History</option>
          <option value="search.json">Search / autocomplete</option>
          <option value="ip.json">IP lookup</option>
        </select>
      </div>

      <div className="api-row">
        <input
          className="api-input"
          placeholder="q parameter (e.g. London, 37.77,-122.41, auto:ip)…"
          value={params.q ?? ''}
          onChange={(e) =>
            setParams((prev) => ({
              ...prev,
              q: e.target.value,
            }))
          }
        />
      </div>

      {(endpoint === 'history.json' ||
        endpoint === 'astronomy.json' ||
        endpoint === 'forecast.json') && (
        <div className="api-row">
          <input
            className="api-input"
            type="date"
            value={params.dt ?? getTodayISO()}
            max={getTodayISO()}
            onChange={(e) =>
              setParams((prev) => ({
                ...prev,
                dt: e.target.value,
              }))
            }
          />
        </div>
      )}

      {endpoint === 'forecast.json' && (
        <div className="api-row">
          <input
            className="api-input"
            type="number"
            min={1}
            max={14}
            placeholder="days (1–14)"
            value={params.days ?? ''}
            onChange={(e) =>
              setParams((prev) => ({
                ...prev,
                days: e.target.value || undefined,
              }))
            }
          />
        </div>
      )}

      <div className="api-row">
        <button
          type="button"
          className="search-button"
          onClick={onCall}
          disabled={loading}
        >
          {loading ? 'Calling WeatherAPI…' : 'Call endpoint'}
        </button>
      </div>

      <div className="status-row">
        <span className="helper-text">
          GET /{endpoint}?key=•••&amp;q={params.q || '…'}
        </span>
      </div>

      {error && (
        <div className="status-pill error" role="alert">
          {error}
        </div>
      )}

      {response && (
        <div className="json-viewer" aria-label="Raw WeatherAPI JSON">
          <pre>{JSON.stringify(response, null, 2)}</pre>
        </div>
      )}

      {!response && !error && (
        <p className="empty-state">
          The explorer supports all documented WeatherAPI endpoints that only
          need query parameters. For advanced use-cases (bulk, ranges, etc.),
          consult the WeatherAPI docs.
        </p>
      )}
    </>
  );
}

export default App;
