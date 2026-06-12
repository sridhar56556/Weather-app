import { useState, useEffect, useRef } from 'react'
import './App.css'

const WEATHER_CODES = {
  0: { label: 'Clear Sky', icon: '☀️' },
  1: { label: 'Mainly Clear', icon: '🌤️' },
  2: { label: 'Partly Cloudy', icon: '⛅' },
  3: { label: 'Overcast', icon: '☁️' },
  45: { label: 'Foggy', icon: '🌫️' },
  48: { label: 'Depositing Rime Fog', icon: '🌫️' },
  51: { label: 'Light Drizzle', icon: '🌦️' },
  53: { label: 'Moderate Drizzle', icon: '🌦️' },
  55: { label: 'Dense Drizzle', icon: '🌧️' },
  56: { label: 'Light Freezing Drizzle', icon: '🌧️' },
  57: { label: 'Dense Freezing Drizzle', icon: '🌧️' },
  61: { label: 'Slight Rain', icon: '🌦️' },
  63: { label: 'Moderate Rain', icon: '🌧️' },
  65: { label: 'Heavy Rain', icon: '🌧️' },
  66: { label: 'Light Freezing Rain', icon: '🌧️' },
  67: { label: 'Heavy Freezing Rain', icon: '🌧️' },
  71: { label: 'Slight Snow', icon: '🌨️' },
  73: { label: 'Moderate Snow', icon: '🌨️' },
  75: { label: 'Heavy Snow', icon: '❄️' },
  77: { label: 'Snow Grains', icon: '❄️' },
  80: { label: 'Slight Rain Showers', icon: '🌦️' },
  81: { label: 'Moderate Rain Showers', icon: '🌧️' },
  82: { label: 'Violent Rain Showers', icon: '🌧️' },
  85: { label: 'Slight Snow Showers', icon: '🌨️' },
  86: { label: 'Heavy Snow Showers', icon: '❄️' },
  95: { label: 'Thunderstorm', icon: '⛈️' },
  96: { label: 'Thunderstorm with Slight Hail', icon: '⛈️' },
  99: { label: 'Thunderstorm with Heavy Hail', icon: '⛈️' },
}

function getWeatherAnimation(code) {
  if (code === 0 || code === 1) return 'sunny'
  if (code === 2) return 'cloudy'
  if (code === 3 || (code >= 45 && code <= 48)) return 'overcast'
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rainy'
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return 'snowy'
  if (code >= 95) return 'stormy'
  return 'sunny'
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function formatTime(dateStr) {
  const d = new Date(dateStr)
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
}

function App() {
  const [city, setCity] = useState('')
  const [weather, setWeather] = useState(null)
  const [forecast, setForecast] = useState([])
  const [hourlyForecast, setHourlyForecast] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [darkMode, setDarkMode] = useState(false)
  const [unit, setUnit] = useState('C')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [recentSearches, setRecentSearches] = useState(() => {
    try { return JSON.parse(localStorage.getItem('recentCities') || '[]') } catch { return [] }
  })
  const searchRef = useRef(null)
  const debounceRef = useRef(null)

  useEffect(() => {
    document.body.className = darkMode ? 'dark' : ''
  }, [darkMode])

  useEffect(() => {
    localStorage.setItem('recentCities', JSON.stringify(recentSearches.slice(0, 6)))
  }, [recentSearches])

  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  function fetchSuggestions(query) {
    const q = query.toLowerCase().trim()
    if (!q) {
      setSuggestions(recentSearches)
      setShowSuggestions(recentSearches.length > 0)
      return
    }
    const filtered = recentSearches.filter(c =>
      c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
    )
    setSuggestions(filtered)
    setShowSuggestions(filtered.length > 0)
  }

  function handleInputChange(value) {
    setCity(value)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 300)
  }

  function selectSuggestion(s) {
    setCity(`${s.name}, ${s.country}`)
    setShowSuggestions(false)
    fetchWeatherByCoords(s.lat, s.lon, s.name, s.country)
  }

  async function fetchWeatherByCoords(lat, lon, name, country) {
    setLoading(true)
    setError('')
    try {
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
        `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,pressure_msl,visibility` +
        `&hourly=temperature_2m,weather_code,precipitation_probability` +
        `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
        `&timezone=auto`
      )
      const wd = await weatherRes.json()

      const wcode = wd.current.weather_code
      const wi = WEATHER_CODES[wcode] || { label: 'Unknown', icon: '❓' }

      setWeather({
        city: name,
        country,
        temp: Math.round(wd.current.temperature_2m),
        feelsLike: Math.round(wd.current.apparent_temperature),
        humidity: wd.current.relative_humidity_2m,
        wind: wd.current.wind_speed_10m,
        pressure: wd.current.pressure_msl,
        visibility: wd.current.visibility,
        code: wcode,
        label: wi.label,
        icon: wi.icon,
        animation: getWeatherAnimation(wcode),
        sunrise: wd.daily.sunrise?.[0],
        sunset: wd.daily.sunset?.[0],
      })

      const daily = wd.daily
      const f = daily.time.map((t, i) => ({
        day: i === 0 ? 'Today' : DAYS[new Date(t).getDay()],
        icon: WEATHER_CODES[daily.weather_code[i]]?.icon || '❓',
        high: Math.round(daily.temperature_2m_max[i]),
        low: Math.round(daily.temperature_2m_min[i]),
        precip: daily.precipitation_probability_max?.[i] ?? 0,
      }))
      setForecast(f)

      const now = new Date()
      const currentHour = now.getHours()
      const hourly = wd.hourly
      const hf = []
      for (let i = 0; i < 24; i++) {
        const index = currentHour + i
        if (index >= hourly.time.length) break
        hf.push({
          time: i === 0 ? 'Now' : formatTime(hourly.time[index]),
          icon: WEATHER_CODES[hourly.weather_code[index]]?.icon || '❓',
          temp: Math.round(hourly.temperature_2m[index]),
          precip: hourly.precipitation_probability?.[index] ?? 0,
        })
      }
      setHourlyForecast(hf)

      setRecentSearches(prev => {
        const filtered = prev.filter(r => r.name !== name || r.country !== country)
        return [{ name, country, lat, lon }, ...filtered].slice(0, 6)
      })
    } catch {
      setError('Failed to fetch weather data.')
    }
    setLoading(false)
  }

  async function searchWeather() {
    if (!city.trim()) return
    setLoading(true)
    setError('')
    try {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5&language=en&format=json`)
      const geoData = await geoRes.json()
      if (!geoData.results?.length) {
        setError('City not found. Try another name.')
        setLoading(false)
        return
      }
      const { latitude, longitude, name, country } = geoData.results[0]
      await fetchWeatherByCoords(latitude, longitude, name, country)
    } catch {
      setError('Failed to fetch weather data.')
      setLoading(false)
    }
  }

  function getLocation() {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }
    setLoading(true)
    setError('')
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json`)
        const data = await res.json()
        const addr = data.address
        const cityName = addr.city || addr.town || addr.village || addr.county || 'Unknown'
        const countryName = addr.country || ''
        await fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude, cityName, countryName)
        setCity(`${cityName}, ${countryName}`)
      } catch {
        setError('Could not determine your location.')
        setLoading(false)
      }
    }, () => {
      setError('Location access denied.')
      setLoading(false)
    })
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') searchWeather()
  }

  function toUnit(tempC) {
    if (unit === 'F') return Math.round(tempC * 9 / 5 + 32)
    return tempC
  }

  function unitSymbol() {
    return unit === 'F' ? '°F' : '°C'
  }

  const weatherAnims = {
    rainy: <RainDrops />,
    snowy: <SnowFlakes />,
    stormy: <StormEffect />,
    sunny: <SunRays />,
    cloudy: <DriftingClouds />,
    overcast: <DriftingClouds />,
  }

  return (
    <div className={`app ${weather ? `bg-${weather.animation}` : 'bg-default'}`}>
      <div className="animated-bg">
        {weather ? (weatherAnims[weather.animation] || <SunRays />) : <SunRays />}
      </div>

      <div className="top-bar">
        <button className="icon-btn" onClick={() => setDarkMode(!darkMode)} title="Toggle theme">
          {darkMode ? '☀️' : '🌙'}
        </button>
        <div className="unit-toggle">
          <button className={unit === 'C' ? 'active' : ''} onClick={() => setUnit('C')}>°C</button>
          <button className={unit === 'F' ? 'active' : ''} onClick={() => setUnit('F')}>°F</button>
        </div>
      </div>

      <div className="container">
        <h1 className="title">Weather<span className="title-dot">.</span></h1>
        <p className="subtitle">Real-time forecast for any city</p>

        <div className="search-wrapper" ref={searchRef}>
          <div className="search-box glass">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search city..."
              value={city}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => fetchSuggestions(city)}
            />
            <button className="geo-btn" onClick={getLocation} title="Use my location">📍</button>
            <button className="search-btn" onClick={searchWeather} disabled={loading}>
              {loading ? <span className="spinner" /> : 'Search'}
            </button>
          </div>

          {showSuggestions && suggestions.length > 0 && (
            <div className="suggestions glass">
              {suggestions.map((s, i) => (
                <div key={i} className="suggestion-item" onClick={() => selectSuggestion(s)}>
                  <span className="sugg-icon">🕐</span>
                  <div>
                    <span className="sugg-name">{s.name}</span>
                    <span className="sugg-country">{s.country}</span>
                  </div>
                </div>
              ))}
            </div>
          )}


        </div>

        {error && (
          <div className="error-toast">
            <span>⚠️</span> {error}
          </div>
        )}

        {loading && !weather && <LoadingSkeleton />}

        {weather && !loading && (
          <>
            <div className="main-grid">
              <CurrentWeatherCard weather={weather} toUnit={toUnit} unitSymbol={unitSymbol} />

              <div className="metrics-grid">
                <MetricCard icon="🌡️" label="Feels Like" value={`${toUnit(weather.feelsLike)}${unitSymbol()}`} />
                <MetricCard icon="💧" label="Humidity" value={`${weather.humidity}%`} />
                <MetricCard icon="💨" label="Wind Speed" value={`${weather.wind} km/h`} />
                <MetricCard icon="👁️" label="Visibility" value={`${(weather.visibility / 1000).toFixed(1)} km`} />
                <MetricCard icon="🔽" label="Pressure" value={`${weather.pressure} hPa`} />
                {weather.sunrise && (
                  <MetricCard icon="🌅" label="Sunrise" value={formatTime(weather.sunrise)} />
                )}
                {weather.sunset && (
                  <MetricCard icon="🌇" label="Sunset" value={formatTime(weather.sunset)} />
                )}
              </div>
            </div>

            {hourlyForecast.length > 0 && (
              <section className="section fade-in">
                <h3 className="section-title">Hourly Forecast</h3>
                <div className="hourly-scroll">
                  {hourlyForecast.map((h, i) => (
                    <div key={i} className="hourly-item glass" style={{ animationDelay: `${i * 0.03}s` }}>
                      <span className="hourly-time">{h.time}</span>
                      <span className="hourly-icon">{h.icon}</span>
                      <span className="hourly-temp">{toUnit(h.temp)}{unitSymbol()}</span>
                      {h.precip > 0 && <span className="hourly-precip">{h.precip}%</span>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {forecast.length > 0 && (
              <section className="section fade-in">
                <h3 className="section-title">7-Day Forecast</h3>
                <div className="forecast-grid">
                  {forecast.map((day, i) => (
                    <div key={i} className="forecast-day glass" style={{ animationDelay: `${i * 0.08}s` }}>
                      <span className="day-name">{day.day}</span>
                      <span className="forecast-icon">{day.icon}</span>
                      <div className="forecast-temps">
                        <span className="high">{toUnit(day.high)}°</span>
                        <div className="temp-bar">
                          <div className="temp-fill" />
                        </div>
                        <span className="low">{toUnit(day.low)}°</span>
                      </div>
                      {day.precip > 0 && (
                        <span className="precip-chance">💧 {day.precip}%</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {loading && weather && (
          <div className="loading-overlay">
            <div className="spinner" />
            <span>Updating...</span>
          </div>
        )}
      </div>
    </div>
  )
}

function CurrentWeatherCard({ weather, toUnit, unitSymbol }) {
  return (
    <div className="weather-card glass fade-in">
      <div className="weather-main">
        <span className="weather-icon float-anim">{weather.icon}</span>
        <div className="weather-temp-group">
          <span className="temperature">{toUnit(weather.temp)}{unitSymbol()}</span>
          <span className="weather-label">{weather.label}</span>
        </div>
      </div>
      <h2 className="city-name">{weather.city}</h2>
      <span className="country-name">{weather.country}</span>
    </div>
  )
}

function MetricCard({ icon, label, value }) {
  return (
    <div className="metric-card glass fade-in">
      <span className="metric-icon">{icon}</span>
      <div className="metric-info">
        <span className="metric-label">{label}</span>
        <span className="metric-value">{value}</span>
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <div className="skeleton-grid">
      <div className="skeleton-card glass" />
      <div className="skeleton-metrics">
        {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="skeleton-metric glass" />)}
      </div>
    </div>
  )
}

function RainDrops() {
  return (
    <div className="rain-container">
      {Array.from({ length: 50 }).map((_, i) => (
        <div key={i} className="raindrop" style={{
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 2}s`,
          animationDuration: `${0.5 + Math.random() * 0.5}s`,
        }} />
      ))}
    </div>
  )
}

function SnowFlakes() {
  return (
    <div className="snow-container">
      {Array.from({ length: 40 }).map((_, i) => (
        <div key={i} className="snowflake" style={{
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 5}s`,
          animationDuration: `${3 + Math.random() * 4}s`,
          fontSize: `${10 + Math.random() * 16}px`,
        }} />
      ))}
    </div>
  )
}

function StormEffect() {
  return (
    <>
      <RainDrops />
      <div className="lightning-container">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="lightning" style={{
            left: `${10 + Math.random() * 80}%`,
            animationDelay: `${Math.random() * 5}s`,
          }} />
        ))}
      </div>
    </>
  )
}

function SunRays() {
  return <div className="sun-rays" />
}

function DriftingClouds() {
  return (
    <div className="clouds-container">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="drifting-cloud" style={{
          top: `${5 + i * 15}%`,
          animationDelay: `${i * 4}s`,
          animationDuration: `${20 + i * 5}s`,
          opacity: 0.3 + i * 0.1,
          fontSize: `${60 + i * 20}px`,
        }}>☁️</div>
      ))}
    </div>
  )
}

export default App
