/**
 * Weather Engine API & Data Normalizer
 * Handles real-time fetches from Open-Meteo API, Geocoding API, AQI API, and fallback mock dataset.
 */

class WeatherEngine {
  constructor() {
    this.fallbackCities = {
      "Tokyo": { name: "Tokyo", country: "Japan", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo" },
      "London": { name: "London", country: "United Kingdom", lat: 51.5074, lon: -0.1278, tz: "Europe/London" },
      "New York": { name: "New York", country: "United States", lat: 40.7128, lon: -74.0060, tz: "America/New_York" },
      "Paris": { name: "Paris", country: "France", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris" },
      "Sydney": { name: "Sydney", country: "Australia", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney" },
      "Mumbai": { name: "Mumbai", country: "India", lat: 19.0760, lon: 72.8777, tz: "Asia/Kolkata" },
      "Dubai": { name: "Dubai", country: "United Arab Emirates", lat: 25.2048, lon: 55.2708, tz: "Asia/Dubai" },
      "Singapore": { name: "Singapore", country: "Singapore", lat: 1.3521, lon: 103.8198, tz: "Asia/Singapore" },
      "Reykjavik": { name: "Reykjavik", country: "Iceland", lat: 64.1466, lon: -21.9426, tz: "Atlantic/Reykjavik" },
      "Cairo": { name: "Cairo", country: "Egypt", lat: 30.0444, lon: 31.2357, tz: "Africa/Cairo" },
      "Rio de Janeiro": { name: "Rio de Janeiro", country: "Brazil", lat: -22.9068, lon: -43.1729, tz: "America/Sao_Paulo" },
      "San Francisco": { name: "San Francisco", country: "United States", lat: 37.7749, lon: -122.4194, tz: "America/Los_Angeles" }
    };
  }

  // Map WMO Weather Codes to Human Text, Icon, Particle Theme, and Is-Raining Status
  parseWMOCode(code, isDay = 1) {
    // Return object: { label, icon, theme, isRaining, rainType, severity }
    switch (code) {
      case 0:
        return {
          label: isDay ? "Clear & Sunny" : "Clear Sky",
          icon: isDay ? "☀️" : "🌙",
          theme: isDay ? "sunny" : "night",
          isRaining: false,
          rainIntensity: 0,
          description: "Unobstructed sunshine with clear atmosphere."
        };
      case 1:
      case 2:
        return {
          label: isDay ? "Partly Cloudy" : "Partly Cloudy Night",
          icon: isDay ? "⛅" : "☁️",
          theme: isDay ? "cloudy" : "night",
          isRaining: false,
          rainIntensity: 0,
          description: "Scattered cloud formations with pleasant breeze."
        };
      case 3:
        return {
          label: "Overcast",
          icon: "☁️",
          theme: "cloudy",
          isRaining: false,
          rainIntensity: 0,
          description: "Dense cloud cover spanning the horizon."
        };
      case 45:
      case 48:
        return {
          label: "Foggy & Misty",
          icon: "🌫️",
          theme: "cloudy",
          isRaining: false,
          rainIntensity: 0,
          description: "Reduced visibility due to heavy atmospheric mist."
        };
      case 51:
      case 53:
      case 55:
        return {
          label: "Light Drizzle",
          icon: "🌦️",
          theme: "rainy",
          isRaining: true,
          rainIntensity: 0.8,
          description: "Gentle precipitation with light water droplets."
        };
      case 61:
      case 63:
        return {
          label: "Moderate Rain",
          icon: "🌧️",
          theme: "rainy",
          isRaining: true,
          rainIntensity: 3.5,
          description: "Steady rainfall over the area."
        };
      case 65:
        return {
          label: "Heavy Downpour",
          icon: "🌧️",
          theme: "rainy",
          isRaining: true,
          rainIntensity: 9.2,
          description: "Torrential heavy rain with standing water."
        };
      case 71:
      case 73:
      case 75:
      case 77:
        return {
          label: "Snowfall",
          icon: "❄️",
          theme: "snowy",
          isRaining: false,
          rainIntensity: 0,
          isSnowing: true,
          description: "Crisp falling snow with freezing temperature."
        };
      case 80:
      case 81:
      case 82:
        return {
          label: "Violent Rain Showers",
          icon: "🌧️",
          theme: "rainy",
          isRaining: true,
          rainIntensity: 12.0,
          description: "Intermittent intense rain showers."
        };
      case 95:
      case 96:
      case 99:
        return {
          label: "Thunderstorm Alert",
          icon: "🌩️",
          theme: "stormy",
          isRaining: true,
          rainIntensity: 15.0,
          description: "Severe lightning and heavy rain showers."
        };
      default:
        return {
          label: "Variable Weather",
          icon: "🌤️",
          theme: "cloudy",
          isRaining: false,
          rainIntensity: 0,
          description: "Atmospheric conditions shifting."
        };
    }
  }

  // Convert Celsius to Fahrenheit
  cToF(c) {
    return Math.round((c * 9 / 5) + 32);
  }

  // Search Global Cities, Towns & Villages via Multi-Source Geocoding (Open-Meteo + Nominatim)
  async searchCity(query) {
    if (!query || query.trim().length < 1) return [];
    const q = query.trim();

    try {
      // Primary search: Open-Meteo Geocoding API (Fast, top cities/towns)
      const openMeteoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=10&language=en&format=json`;
      const res = await fetch(openMeteoUrl);
      let list = [];

      if (res.ok) {
        const data = await res.json();
        if (data.results && data.results.length > 0) {
          list = data.results.map(item => ({
            name: item.name,
            country: item.country || "",
            admin1: item.admin1 || item.admin2 || "",
            type: item.feature_code && item.feature_code.includes('PPL') ? 'Village / Town' : 'City',
            lat: item.latitude,
            lon: item.longitude,
            tz: item.timezone || "auto"
          }));
        }
      }

      // If Open-Meteo yields fewer than 4 results, query OpenStreetMap Nominatim for exact villages & hamlets
      if (list.length < 4) {
        try {
          const nomUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=8`;
          const nomRes = await fetch(nomUrl, { headers: { 'User-Agent': 'AlokSkyPulseWeather/1.0' } });
          if (nomRes.ok) {
            const nomData = await nomRes.json();
            const nomList = nomData.map(item => {
              const addr = item.address || {};
              const villageName = item.name || addr.village || addr.town || addr.city || addr.suburb || q;
              const stateName = addr.state || addr.county || addr.region || "";
              const countryName = addr.country || "";
              const placeType = addr.village ? '🏡 Village' : addr.town ? '🏘️ Town' : addr.hamlet ? '🏡 Hamlet' : '📍 Location';
              return {
                name: villageName,
                country: countryName,
                admin1: stateName,
                type: placeType,
                lat: parseFloat(item.lat),
                lon: parseFloat(item.lon),
                tz: "auto"
              };
            });

            // Combine and filter duplicates
            const combined = [...list];
            nomList.forEach(nItem => {
              if (!combined.some(c => Math.abs(c.lat - nItem.lat) < 0.05 && Math.abs(c.lon - nItem.lon) < 0.05)) {
                combined.push(nItem);
              }
            });
            list = combined;
          }
        } catch (nomErr) {
          console.warn("Nominatim fallback warning:", nomErr);
        }
      }

      return list;
    } catch (err) {
      console.warn("Geocoding API error, using fallback filter:", err);
      const queryLower = q.toLowerCase();
      return Object.values(this.fallbackCities).filter(c =>
        c.name.toLowerCase().includes(queryLower) || c.country.toLowerCase().includes(queryLower)
      ).map(c => ({ ...c, type: 'City' }));
    }
  }

  // Fetch Full Live Weather Data
  async fetchWeatherData(lat, lon, locationName = "Current Location", country = "") {
    try {
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,showers,snowfall,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,weather_code,surface_pressure,wind_speed_10m,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;
      
      const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone,us_aqi,european_aqi`;

      const [weatherRes, aqiRes] = await Promise.allSettled([
        fetch(weatherUrl),
        fetch(aqiUrl)
      ]);

      if (weatherRes.status !== "fulfilled" || !weatherRes.value.ok) {
        throw new Error("Failed to fetch primary weather data");
      }

      const raw = await weatherRes.value.json();
      let aqiRaw = null;
      if (aqiRes.status === "fulfilled" && aqiRes.value.ok) {
        aqiRaw = await aqiRes.value.json();
      }

      return this.normalizeData(raw, aqiRaw, locationName, country, lat, lon);
    } catch (err) {
      console.warn("Using offline fallback generator for:", locationName, err);
      return this.generateMockWeatherData(locationName, country, lat, lon);
    }
  }

  // Normalize API data to clean schema
  normalizeData(raw, aqiRaw, locationName, country, lat, lon) {
    const cur = raw.current;
    const hourly = raw.hourly;
    const daily = raw.daily;

    const wmo = this.parseWMOCode(cur.weather_code, cur.is_day);

    // Current hour index in hourly arrays
    const nowIso = new Date().toISOString().substring(0, 13);
    let hourIdx = hourly.time.findIndex(t => t.startsWith(nowIso));
    if (hourIdx < 0) hourIdx = 0;

    const currentUv = hourly.uv_index[hourIdx] !== undefined ? hourly.uv_index[hourIdx] : 3.5;
    const currentDewPoint = hourly.dew_point_2m ? Math.round(hourly.dew_point_2m[hourIdx] || 12) : 12;

    // Is Raining verification
    const precipNow = cur.precipitation || cur.rain || (hourly.precipitation ? hourly.precipitation[hourIdx] : 0);
    const isRainingActual = wmo.isRaining || precipNow > 0.1;
    const rainIntensity = precipNow > 0 ? precipNow : (wmo.rainIntensity || 0);
    const precipProb = hourly.precipitation_probability ? hourly.precipitation_probability[hourIdx] : (isRainingActual ? 85 : 10);

    // AQI Parsing
    let usAqi = 32;
    if (aqiRaw && aqiRaw.current && aqiRaw.current.us_aqi) {
      usAqi = aqiRaw.current.us_aqi;
    }
    const aqiCategory = this.getAQICategory(usAqi);

    // Solar calculation
    const sunriseStr = daily.sunrise[0] ? daily.sunrise[0].split('T')[1] : "06:15";
    const sunsetStr = daily.sunset[0] ? daily.sunset[0].split('T')[1] : "18:45";
    const solarProgress = this.calculateSolarArc(daily.sunrise[0], daily.sunset[0]);

    // Build 24-Hour Forecast
    const hourlyList = [];
    const maxHours = Math.min(24, hourly.time.length - hourIdx);
    for (let i = 0; i < maxHours; i++) {
      const idx = hourIdx + i;
      const t = hourly.time[idx];
      const timeLabel = new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const hWmo = this.parseWMOCode(hourly.weather_code[idx], hourly.is_day ? hourly.is_day[idx] : 1);

      hourlyList.push({
        time: timeLabel,
        rawTime: t,
        tempC: Math.round(hourly.temperature_2m[idx]),
        tempF: this.cToF(hourly.temperature_2m[idx]),
        precipProb: hourly.precipitation_probability ? hourly.precipitation_probability[idx] : 0,
        precipMm: hourly.precipitation ? hourly.precipitation[idx] : 0,
        icon: hWmo.icon,
        label: hWmo.label
      });
    }

    // Build 7-Day Forecast
    const dailyList = [];
    for (let d = 0; d < daily.time.length; d++) {
      const dateObj = new Date(daily.time[d]);
      const dayName = d === 0 ? "Today" : dateObj.toLocaleDateString('en-US', { weekday: 'short' });
      const dWmo = this.parseWMOCode(daily.weather_code[d], 1);

      dailyList.push({
        dayName: dayName,
        dateStr: dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        maxTempC: Math.round(daily.temperature_2m_max[d]),
        maxTempF: this.cToF(daily.temperature_2m_max[d]),
        minTempC: Math.round(daily.temperature_2m_min[d]),
        minTempF: this.cToF(daily.temperature_2m_min[d]),
        icon: dWmo.icon,
        label: dWmo.label,
        precipSum: daily.precipitation_sum ? daily.precipitation_sum[d] : 0,
        precipProbMax: daily.precipitation_probability_max ? daily.precipitation_probability_max[d] : 0,
        uvMax: daily.uv_index_max ? daily.uv_index_max[d] : 5.0,
        windMax: daily.wind_speed_10m_max ? Math.round(daily.wind_speed_10m_max[d]) : 15
      });
    }

    return {
      location: {
        name: locationName,
        country: country,
        lat: lat,
        lon: lon
      },
      current: {
        tempC: Math.round(cur.temperature_2m),
        tempF: this.cToF(cur.temperature_2m),
        feelsLikeC: Math.round(cur.apparent_temperature),
        feelsLikeF: this.cToF(cur.apparent_temperature),
        tempMaxC: Math.round(daily.temperature_2m_max[0]),
        tempMaxF: this.cToF(daily.temperature_2m_max[0]),
        tempMinC: Math.round(daily.temperature_2m_min[0]),
        tempMinF: this.cToF(daily.temperature_2m_min[0]),
        isDay: cur.is_day === 1,
        condition: wmo.label,
        conditionIcon: wmo.icon,
        theme: isRainingActual ? (wmo.theme === 'stormy' ? 'stormy' : 'rainy') : wmo.theme,
        description: wmo.description,
        
        // Key Meteorological Attributes requested
        isRaining: isRainingActual,
        rainIntensity: rainIntensity, // mm/h
        precipProb: precipProb, // %
        cloudCover: cur.cloud_cover, // %
        humidity: cur.relative_humidity_2m, // %
        dewPointC: currentDewPoint,
        dewPointF: this.cToF(currentDewPoint),
        windSpeedKmh: Math.round(cur.wind_speed_10m),
        windSpeedMph: Math.round(cur.wind_speed_10m * 0.621371),
        windGustKmh: Math.round(cur.wind_gusts_10m || cur.wind_speed_10m * 1.3),
        windDirectionDeg: cur.wind_direction_10m,
        windCardinal: this.degToCardinal(cur.wind_direction_10m),
        uvIndex: currentUv,
        uvCategory: this.getUVCategory(currentUv),
        pressureHpa: Math.round(cur.pressure_msl || cur.surface_pressure),
        visibilityKm: 10.0, // Default crisp visibility
        aqi: usAqi,
        aqiCategory: aqiCategory,
        sunriseTime: sunriseStr,
        sunsetTime: sunsetStr,
        solarProgress: solarProgress
      },
      hourly: hourlyList,
      daily: dailyList
    };
  }

  // Calculate percentage of daylight solar arc
  calculateSolarArc(sunriseIso, sunsetIso) {
    if (!sunriseIso || !sunsetIso) return 50;
    const now = new Date().getTime();
    const rise = new Date(sunriseIso).getTime();
    const set = new Date(sunsetIso).getTime();
    if (now <= rise) return 0;
    if (now >= set) return 100;
    return Math.round(((now - rise) / (set - rise)) * 100);
  }

  getAQICategory(score) {
    if (score <= 50) return { label: "Good", color: "#10B981" };
    if (score <= 100) return { label: "Moderate", color: "#F59E0B" };
    if (score <= 150) return { label: "Unhealthy for Sensitive", color: "#F97316" };
    if (score <= 200) return { label: "Unhealthy", color: "#EF4444" };
    return { label: "Very Unhealthy", color: "#8B5CF6" };
  }

  getUVCategory(uv) {
    if (uv <= 2) return { label: "Low", color: "#10B981" };
    if (uv <= 5) return { label: "Moderate", color: "#F59E0B" };
    if (uv <= 7) return { label: "High", color: "#F97316" };
    if (uv <= 10) return { label: "Very High", color: "#EF4444" };
    return { label: "Extreme", color: "#A855F7" };
  }

  degToCardinal(deg) {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const idx = Math.round((deg % 360) / 45) % 8;
    return directions[idx];
  }

  // Fallback Mock Data Generator
  generateMockWeatherData(locationName = "London", country = "UK", lat = 51.5, lon = -0.12) {
    const baseC = locationName === "Tokyo" ? 22 : locationName === "Mumbai" ? 31 : locationName === "Reykjavik" ? 8 : 18;
    const isRain = locationName === "London" || locationName === "Seattle";
    const wmo = this.parseWMOCode(isRain ? 61 : 0, 1);

    const hourlyMock = [];
    for (let i = 0; i < 24; i++) {
      const hTemp = baseC + Math.sin(i / 3) * 4;
      hourlyMock.push({
        time: `${(i % 12 || 12)} ${i < 12 ? 'AM' : 'PM'}`,
        tempC: Math.round(hTemp),
        tempF: this.cToF(hTemp),
        precipProb: isRain ? (i % 2 === 0 ? 80 : 40) : 10,
        precipMm: isRain ? 2.4 : 0,
        icon: isRain ? "🌧️" : "☀️",
        label: isRain ? "Rain Showers" : "Clear Sky"
      });
    }

    const dailyMock = [];
    const days = ["Today", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    for (let d = 0; d < 7; d++) {
      const maxC = baseC + (d % 3);
      const minC = baseC - 5 - (d % 2);
      dailyMock.push({
        dayName: days[d],
        dateStr: `Jul ${28 + d}`,
        maxTempC: Math.round(maxC),
        maxTempF: this.cToF(maxC),
        minTempC: Math.round(minC),
        minTempF: this.cToF(minC),
        icon: (d % 2 === 0) ? "☀️" : "⛅",
        label: (d % 2 === 0) ? "Sunny" : "Partly Cloudy",
        precipSum: d === 1 ? 4.5 : 0,
        precipProbMax: d === 1 ? 75 : 15,
        uvMax: 6.2,
        windMax: 18
      });
    }

    return {
      location: { name: locationName, country: country, lat: lat, lon: lon },
      current: {
        tempC: baseC,
        tempF: this.cToF(baseC),
        feelsLikeC: baseC - 1,
        feelsLikeF: this.cToF(baseC - 1),
        tempMaxC: baseC + 4,
        tempMaxF: this.cToF(baseC + 4),
        tempMinC: baseC - 4,
        tempMinF: this.cToF(baseC - 4),
        isDay: true,
        condition: wmo.label,
        conditionIcon: wmo.icon,
        theme: wmo.theme,
        description: wmo.description,
        isRaining: isRain,
        rainIntensity: isRain ? 4.2 : 0,
        precipProb: isRain ? 85 : 10,
        cloudCover: isRain ? 85 : 20,
        humidity: isRain ? 82 : 55,
        dewPointC: 11,
        dewPointF: 52,
        windSpeedKmh: 16,
        windSpeedMph: 10,
        windGustKmh: 24,
        windDirectionDeg: 230,
        windCardinal: "SW",
        uvIndex: 5.4,
        uvCategory: this.getUVCategory(5.4),
        pressureHpa: 1014,
        visibilityKm: 10.0,
        aqi: 38,
        aqiCategory: { label: "Good", color: "#10B981" },
        sunriseTime: "05:45 AM",
        sunsetTime: "08:30 PM",
        solarProgress: 65
      },
      hourly: hourlyMock,
      daily: dailyMock
    };
  }
}

window.weatherEngine = new WeatherEngine();
