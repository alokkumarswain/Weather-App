/**
 * SkyPulse Weather Application Main Controller & Particle Engine
 */

class WeatherApp {
  constructor() {
    this.unit = 'C'; // 'C' or 'F'
    this.currentData = null;
    this.favorites = JSON.parse(localStorage.getItem('skypulse_favorites')) || ['London', 'Tokyo', 'New York'];
    
    // Canvas Engines
    this.canvas = document.getElementById('weather-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.animFrame = null;
    
    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas ? this.radarCanvas.getContext('2d') : null;
    this.radarAngle = 0;

    this.searchDebounceTimer = null;
  }

  async init() {
    this.setupCanvas();
    this.setupEventListeners();
    this.setupRadarCanvas();
    this.renderFavoritesDrawer();

    // Initial weather load (default London or geolocation)
    await this.loadWeatherForCity('London');

    // Start background canvas animations
    this.loopParticles();
    this.loopRadar();
  }

  // Canvas Setup & Resize Handler
  setupCanvas() {
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resizeCanvas(), 200));

    // Global touch unlock for mobile Web Audio API policies
    const unlockAudio = () => {
      if (window.weatherSoundscapes) {
        window.weatherSoundscapes.ensureAudioContext();
      }
      document.removeEventListener('touchstart', unlockAudio);
      document.removeEventListener('click', unlockAudio);
    };
    document.addEventListener('touchstart', unlockAudio, { passive: true });
    document.addEventListener('click', unlockAudio, { passive: true });
  }

  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    if (this.radarCanvas && this.radarCanvas.parentElement) {
      this.radarCanvas.width = this.radarCanvas.parentElement.clientWidth || 300;
    }
  }

  // Particle Canvas Animation Loop (Rain, Snow, Clouds, Sunbeams)
  loopParticles() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    const cur = this.currentData ? this.currentData.current : null;
    const theme = cur ? cur.theme : 'sunny';
    const isRaining = cur ? (cur.isRaining || cur.rainIntensity > 0 || theme === 'rainy' || theme === 'stormy') : false;
    
    if (isRaining) {
      // Create new multi-layer raindrops with splash physics
      if (this.particles.length < 180) {
        this.particles.push({
          x: Math.random() * (this.canvas.width + 100),
          y: -30,
          length: 20 + Math.random() * 30,
          speed: 14 + Math.random() * 12,
          opacity: 0.4 + Math.random() * 0.55,
          splash: false
        });
      }

      this.ctx.lineWidth = 1.6;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        
        // Draw falling raindrop line
        this.ctx.beginPath();
        this.ctx.moveTo(p.x, p.y);
        this.ctx.lineTo(p.x - p.speed * 0.25, p.y + p.length);
        this.ctx.strokeStyle = `rgba(56, 189, 248, ${p.opacity})`;
        this.ctx.stroke();

        p.y += p.speed;
        p.x -= p.speed * 0.25;

        // Bottom of screen splash ripples
        if (p.y >= this.canvas.height - 10) {
          // Draw splash ripple
          this.ctx.beginPath();
          this.ctx.ellipse(p.x, this.canvas.height - 6, 8, 3, 0, 0, Math.PI * 2);
          this.ctx.strokeStyle = `rgba(186, 230, 253, ${p.opacity * 0.7})`;
          this.ctx.stroke();

          // Reset raindrop
          p.y = -30;
          p.x = Math.random() * (this.canvas.width + 100);
        }
      }
    } else if (theme === 'snowy') {
      if (this.particles.length < 90) {
        this.particles.push({
          x: Math.random() * this.canvas.width,
          y: -10,
          radius: 2 + Math.random() * 3,
          speed: 1 + Math.random() * 2,
          sway: Math.random() * 2,
          opacity: 0.5 + Math.random() * 0.5
        });
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        this.ctx.beginPath();
        this.ctx.arc(p.x + Math.sin(p.sway) * 15, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
        this.ctx.fill();

        p.y += p.speed;
        p.sway += 0.02;

        if (p.y > this.canvas.height) {
          p.y = -10;
          p.x = Math.random() * this.canvas.width;
        }
      }
    } else if (theme === 'sunny') {
      // Soft ambient sun glow particle rays
      const sunX = this.canvas.width * 0.8;
      const sunY = this.canvas.height * 0.2;

      const grad = this.ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 450);
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
      grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.08)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      this.ctx.fillStyle = grad;
      this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    requestAnimationFrame(() => this.loopParticles());
  }

  // Radar Canvas Loop
  setupRadarCanvas() {
    if (!this.radarCanvas) return;
    this.radarCanvas.width = this.radarCanvas.parentElement.clientWidth || 300;
    this.radarCanvas.height = 240;
  }

  loopRadar() {
    if (!this.radarCtx) return;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(cx, cy) - 15;

    this.radarCtx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    this.radarCtx.fillRect(0, 0, w, h);

    // Draw grid concentric circles
    this.radarCtx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    this.radarCtx.lineWidth = 1;
    for (let r = 1; r <= 3; r++) {
      this.radarCtx.beginPath();
      this.radarCtx.arc(cx, cy, (maxR / 3) * r, 0, Math.PI * 2);
      this.radarCtx.stroke();
    }

    // Crosshairs
    this.radarCtx.beginPath();
    this.radarCtx.moveTo(cx - maxR, cy);
    this.radarCtx.lineTo(cx + maxR, cy);
    this.radarCtx.moveTo(cx, cy - maxR);
    this.radarCtx.lineTo(cx, cy + maxR);
    this.radarCtx.stroke();

    // Radar Sweep Beam
    const sx = cx + Math.cos(this.radarAngle) * maxR;
    const sy = cy + Math.sin(this.radarAngle) * maxR;

    const sweepGrad = this.radarCtx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
    sweepGrad.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    sweepGrad.addColorStop(1, 'rgba(56, 189, 248, 0.05)');

    this.radarCtx.beginPath();
    this.radarCtx.moveTo(cx, cy);
    this.radarCtx.arc(cx, cy, maxR, this.radarAngle - 0.4, this.radarAngle);
    this.radarCtx.closePath();
    this.radarCtx.fillStyle = sweepGrad;
    this.radarCtx.fill();

    // Simulated Echo Blobs
    if (this.currentData && this.currentData.current.isRaining) {
      this.radarCtx.fillStyle = 'rgba(14, 165, 233, 0.6)';
      this.radarCtx.beginPath();
      this.radarCtx.arc(cx + 25, cy - 30, 14, 0, Math.PI * 2);
      this.radarCtx.fill();

      this.radarCtx.fillStyle = 'rgba(239, 68, 68, 0.7)';
      this.radarCtx.beginPath();
      this.radarCtx.arc(cx - 45, cy + 20, 10, 0, Math.PI * 2);
      this.radarCtx.fill();
    }

    this.radarAngle += 0.03;
    requestAnimationFrame(() => this.loopRadar());
  }

  // Load & Fetch Weather
  async loadWeatherForCity(cityName) {
    this.showLoading(true);
    const results = await window.weatherEngine.searchCity(cityName);
    if (results.length > 0) {
      const loc = results[0];
      const data = await window.weatherEngine.fetchWeatherData(loc.lat, loc.lon, loc.name, loc.country);
      this.currentData = data;
      this.render();
    } else {
      const fallbackData = window.weatherEngine.generateMockWeatherData(cityName, "World");
      this.currentData = fallbackData;
      this.render();
    }
    this.showLoading(false);
  }

  async loadWeatherForCoords(lat, lon, customName = "Your Location", country = "") {
    this.showLoading(true);
    const data = await window.weatherEngine.fetchWeatherData(lat, lon, customName, country);
    this.currentData = data;
    this.render();
    this.showLoading(false);
  }

  showLoading(isLoading) {
    const refreshIcon = document.getElementById('refresh-icon');
    if (refreshIcon) {
      if (isLoading) refreshIcon.classList.add('spin');
      else refreshIcon.classList.remove('spin');
    }
  }

  // Render All UI Elements
  render() {
    if (!this.currentData) return;
    const cur = this.currentData.current;
    const loc = this.currentData.location;

    // Apply Background Theme Gradient
    document.body.style.background = `var(--bg-gradient-${cur.theme})`;
    this.particles = []; // Reset particle buffer for new weather theme

    // Header & Hero Information (Displays exact searched city / village name)
    const brandIconEl = document.getElementById('header-brand-icon');
    if (brandIconEl) brandIconEl.textContent = cur.conditionIcon;
    
    // Replace location header title with exact searched place name
    const displayLocation = `${loc.name}${loc.country && loc.country !== 'Local' ? ', ' + loc.country : ''}`;
    document.getElementById('loc-name').textContent = displayLocation;
    
    // Date & Time
    const now = new Date();
    document.getElementById('loc-date-time').textContent = now.toLocaleDateString('en-US', {
      weekday: 'long', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    // Prominent "Is Raining" Status Badge
    const rainBadge = document.getElementById('rain-status-badge');
    const rainBadgeIcon = document.getElementById('rain-badge-icon');
    const rainBadgeText = document.getElementById('rain-badge-text');

    if (cur.isRaining) {
      rainBadge.className = 'rain-badge is-raining';
      rainBadgeIcon.textContent = '🌧️';
      rainBadgeText.textContent = `RAINING NOW (${cur.rainIntensity} mm/h)`;
    } else {
      rainBadge.className = 'rain-badge not-raining';
      rainBadgeIcon.textContent = '☀️';
      rainBadgeText.textContent = 'NOT RAINING';
    }

    // Hero Temperature Values according to °C or °F
    const isC = this.unit === 'C';
    document.getElementById('hero-temp').textContent = isC ? cur.tempC : cur.tempF;
    document.getElementById('hero-unit').textContent = isC ? '°C' : '°F';
    document.getElementById('hero-icon').textContent = cur.conditionIcon;
    document.getElementById('hero-condition').textContent = cur.condition;
    document.getElementById('hero-feels').textContent = `${isC ? cur.feelsLikeC : cur.feelsLikeF}°${this.unit}`;
    document.getElementById('hero-max').textContent = `${isC ? cur.tempMaxC : cur.tempMaxF}°${this.unit}`;
    document.getElementById('hero-min').textContent = `${isC ? cur.tempMinC : cur.tempMinF}°${this.unit}`;

    // Hero Quick Strip
    document.getElementById('strip-rain-vol').textContent = `${cur.rainIntensity} mm/h`;
    document.getElementById('strip-rain-prob').textContent = `${cur.precipProb}%`;
    document.getElementById('strip-cloud').textContent = `${cur.cloudCover}%`;

    // Metrics Cards
    // 1. Humidity
    document.getElementById('metric-humidity').textContent = `${cur.humidity}%`;
    document.getElementById('humidity-bar').style.width = `${cur.humidity}%`;
    document.getElementById('metric-dewpoint').textContent = `Dew point is ${isC ? cur.dewPointC : cur.dewPointF}°${this.unit}`;

    // 2. Wind & Compass Arrow
    const speedStr = isC ? `${cur.windSpeedKmh} km/h` : `${cur.windSpeedMph} mph`;
    const gustStr = isC ? `${cur.windGustKmh} km/h` : `${Math.round(cur.windGustKmh * 0.621)} mph`;
    document.getElementById('metric-wind-speed').textContent = `${speedStr} ${cur.windCardinal}`;
    document.getElementById('metric-wind-gust').textContent = `Gusts up to ${gustStr}`;
    document.getElementById('compass-arrow').style.transform = `rotate(${cur.windDirectionDeg}deg)`;

    // 3. UV Index
    document.getElementById('metric-uv-score').textContent = cur.uvIndex;
    document.getElementById('uv-bar').style.width = `${Math.min(100, cur.uvIndex * 10)}%`;
    document.getElementById('metric-uv-status').textContent = `${cur.uvCategory.label} UV risk`;

    // 4. AQI
    document.getElementById('metric-aqi-score').textContent = cur.aqi;
    const aqiBar = document.getElementById('aqi-bar');
    aqiBar.style.width = `${Math.min(100, (cur.aqi / 200) * 100)}%`;
    aqiBar.style.background = cur.aqiCategory.color;
    document.getElementById('metric-aqi-status').textContent = `${cur.aqiCategory.label} • Index score ${cur.aqi}`;

    // 5. Visibility & Pressure
    document.getElementById('metric-visibility').textContent = `${cur.visibilityKm} km`;
    document.getElementById('metric-pressure').textContent = `Barometric: ${cur.pressureHpa} hPa`;

    // 6. Solar Cycle
    document.getElementById('metric-sunrise').textContent = cur.sunriseTime;
    document.getElementById('metric-sunset').textContent = cur.sunsetTime;
    document.getElementById('solar-bar').style.width = `${cur.solarProgress}%`;
    document.getElementById('metric-daylight-status').textContent = `Solar Arc: ${cur.solarProgress}% day completed`;

    // Render Hourly Carousel & 7-Day Forecast
    this.renderHourlyForecast();
    this.renderDailyForecast();
  }

  // Render Hourly 24-Hour Slider
  renderHourlyForecast() {
    const container = document.getElementById('hourly-scroll-container');
    if (!container || !this.currentData) return;

    const isC = this.unit === 'C';
    container.innerHTML = this.currentData.hourly.map(h => `
      <div class="hourly-card">
        <span class="hourly-time">${h.time}</span>
        <span class="hourly-icon">${h.icon}</span>
        <span class="hourly-temp">${isC ? h.tempC : h.tempF}°</span>
        <span class="hourly-rain">${h.precipProb > 0 ? `💧 ${h.precipProb}%` : ''}</span>
      </div>
    `).join('');
  }

  // Render 7-Day Extended Forecast Grid
  renderDailyForecast() {
    const container = document.getElementById('daily-grid-container');
    if (!container || !this.currentData) return;

    const isC = this.unit === 'C';
    container.innerHTML = this.currentData.daily.map((d, idx) => `
      <div class="daily-card" data-idx="${idx}">
        <span class="daily-day">${d.dayName}</span>
        <span class="daily-date">${d.dateStr}</span>
        <span class="daily-icon">${d.icon}</span>
        <div class="daily-range">
          <span class="temp-max">${isC ? d.maxTempC : d.maxTempF}°</span>
          <span class="temp-min">${isC ? d.minTempC : d.minTempF}°</span>
        </div>
        <span style="font-size: 0.72rem; color: var(--primary-accent); font-weight: 600;">
          ${d.precipProbMax > 20 ? `💧 ${d.precipProbMax}%` : d.label}
        </span>
      </div>
    `).join('');
  }

  // Event Listeners for All Interactive Controls
  setupEventListeners() {
    // 1. Search Bar Input Auto-Suggest
    const searchInput = document.getElementById('city-input');
    const searchBtn = document.getElementById('search-btn');
    const suggestDropdown = document.getElementById('suggest-dropdown');

    // 1. Real-time City & Village Search Auto-Suggest Below Searchbar
    const triggerSearchSuggest = (query) => {
      const val = query.trim();
      clearTimeout(this.searchDebounceTimer);
      if (val.length < 1) {
        suggestDropdown.classList.remove('active');
        return;
      }

      // Show searching indicator below search bar
      suggestDropdown.innerHTML = `
        <div style="padding: 12px 18px; color: var(--text-muted); font-size: 0.88rem; display: flex; align-items: center; gap: 8px;">
          <span class="spin">🔄</span>
          <span>Searching cities, towns & villages for "<strong>${val}</strong>"...</span>
        </div>
      `;
      suggestDropdown.classList.add('active');

      this.searchDebounceTimer = setTimeout(async () => {
        const results = await window.weatherEngine.searchCity(val);
        if (results.length > 0) {
          suggestDropdown.innerHTML = results.map(r => `
            <div class="suggest-item" data-name="${r.name}" data-country="${r.country}" data-lat="${r.lat}" data-lon="${r.lon}">
              <div style="display: flex; flex-direction: column; gap: 2px;">
                <span style="font-size: 0.95rem; font-weight: 700; color: #fff;">
                  ${r.name} ${r.admin1 ? `<span style="font-weight: 500; opacity: 0.8; font-size: 0.85rem;">, ${r.admin1}</span>` : ''}
                </span>
                <span style="font-size: 0.78rem; color: var(--text-muted);">
                  ${r.country ? r.country : 'Worldwide'}
                </span>
              </div>
              <span class="suggest-type-badge">${r.type || '📍 Place'}</span>
            </div>
          `).join('');
          suggestDropdown.classList.add('active');
        } else {
          suggestDropdown.innerHTML = `
            <div style="padding: 12px 18px; color: var(--text-muted); font-size: 0.88rem;">
              No matching cities or villages found for "${val}".
            </div>
          `;
          suggestDropdown.classList.add('active');
        }
      }, 250);
    };

    searchInput.addEventListener('input', (e) => triggerSearchSuggest(e.target.value));
    searchInput.addEventListener('focus', (e) => {
      if (e.target.value.trim().length >= 1) triggerSearchSuggest(e.target.value);
    });

    suggestDropdown.addEventListener('click', async (e) => {
      const item = e.target.closest('.suggest-item');
      if (item) {
        const name = item.dataset.name;
        const country = item.dataset.country;
        const lat = parseFloat(item.dataset.lat);
        const lon = parseFloat(item.dataset.lon);
        searchInput.value = `${name}${country ? ', ' + country : ''}`;
        suggestDropdown.classList.remove('active');
        await this.loadWeatherForCoords(lat, lon, name, country);
      }
    });

    searchBtn.addEventListener('click', () => {
      const query = searchInput.value.trim();
      if (query) this.loadWeatherForCity(query);
    });

    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        const query = searchInput.value.trim();
        if (query) this.loadWeatherForCity(query);
      }
    });

    // Hide dropdown on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-container')) {
        suggestDropdown.classList.remove('active');
      }
    });

    // 2. GPS Location Button
    document.getElementById('gps-btn').addEventListener('click', () => {
      if (navigator.geolocation) {
        this.showLoading(true);
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            await this.loadWeatherForCoords(pos.coords.latitude, pos.coords.longitude);
          },
          (err) => {
            alert('Location access denied or unavailable. Loading fallback location.');
            this.loadWeatherForCity('London');
          }
        );
      } else {
        alert('Geolocation is not supported by your browser.');
      }
    });

    // 3. °C / °F Unit Toggle Buttons
    const btnC = document.getElementById('unit-c');
    const btnF = document.getElementById('unit-f');

    btnC.addEventListener('click', () => {
      if (this.unit !== 'C') {
        this.unit = 'C';
        btnC.classList.add('active');
        btnF.classList.remove('active');
        this.render();
      }
    });

    btnF.addEventListener('click', () => {
      if (this.unit !== 'F') {
        this.unit = 'F';
        btnF.classList.add('active');
        btnC.classList.remove('active');
        this.render();
      }
    });

    // 4. Refresh Button
    document.getElementById('refresh-btn').addEventListener('click', () => {
      if (this.currentData) {
        const loc = this.currentData.location;
        this.loadWeatherForCoords(loc.lat, loc.lon);
      }
    });

    // 5. Soundscapes Audio Controls
    const sounds = window.weatherSoundscapes;
    
    document.getElementById('btn-sound-rain').addEventListener('click', (e) => {
      const isPlaying = sounds.states.rain;
      sounds.toggleRain(!isPlaying);
      e.target.textContent = !isPlaying ? '⏸' : '▶';
      document.getElementById('sound-card-rain').classList.toggle('active', !isPlaying);
    });

    document.getElementById('btn-sound-wind').addEventListener('click', (e) => {
      const isPlaying = sounds.states.wind;
      sounds.toggleWind(!isPlaying);
      e.target.textContent = !isPlaying ? '⏸' : '▶';
      document.getElementById('sound-card-wind').classList.toggle('active', !isPlaying);
    });

    document.getElementById('btn-sound-thunder').addEventListener('click', () => {
      sounds.triggerThunder();
    });

    document.getElementById('btn-sound-birds').addEventListener('click', (e) => {
      const isPlaying = sounds.states.birds;
      sounds.toggleBirds(!isPlaying);
      e.target.textContent = !isPlaying ? '⏸' : '▶';
      document.getElementById('sound-card-birds').classList.toggle('active', !isPlaying);
    });

    // 6. Favorites Drawer Events
    const favDrawerBtn = document.getElementById('fav-drawer-btn');
    const closeDrawerBtn = document.getElementById('close-drawer-btn');
    const drawerBackdrop = document.getElementById('drawer-backdrop');
    const drawer = document.getElementById('favorites-drawer');
    const addFavBtn = document.getElementById('add-current-fav-btn');

    const toggleDrawer = (open) => {
      drawer.classList.toggle('open', open);
      drawerBackdrop.classList.toggle('open', open);
    };

    favDrawerBtn.addEventListener('click', () => toggleDrawer(true));
    closeDrawerBtn.addEventListener('click', () => toggleDrawer(false));
    drawerBackdrop.addEventListener('click', () => toggleDrawer(false));

    addFavBtn.addEventListener('click', () => {
      if (this.currentData) {
        const name = this.currentData.location.name;
        if (!this.favorites.includes(name)) {
          this.favorites.push(name);
          localStorage.setItem('skypulse_favorites', JSON.stringify(this.favorites));
          this.renderFavoritesDrawer();
        }
      }
    });
  }

  // Render Saved Favorites List
  renderFavoritesDrawer() {
    const container = document.getElementById('fav-list-container');
    if (!container) return;

    if (this.favorites.length === 0) {
      container.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem;">No saved cities yet.</p>`;
      return;
    }

    container.innerHTML = this.favorites.map(city => `
      <div class="fav-item">
        <span class="fav-city-name" data-city="${city}">📍 <strong>${city}</strong></span>
        <button class="remove-fav-btn" data-city="${city}">🗑️</button>
      </div>
    `).join('');

    // Handle clicks inside drawer
    container.querySelectorAll('.fav-city-name').forEach(el => {
      el.addEventListener('click', () => {
        this.loadWeatherForCity(el.dataset.city);
        document.getElementById('favorites-drawer').classList.remove('open');
        document.getElementById('drawer-backdrop').classList.remove('open');
      });
    });

    container.querySelectorAll('.remove-fav-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetCity = btn.dataset.city;
        this.favorites = this.favorites.filter(c => c !== targetCity);
        localStorage.setItem('skypulse_favorites', JSON.stringify(this.favorites));
        this.renderFavoritesDrawer();
      });
    });
  }
}

// Initialize Weather Application on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  window.skyPulseApp = new WeatherApp();
  window.skyPulseApp.init();
});
