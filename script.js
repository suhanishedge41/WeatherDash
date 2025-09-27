const API_KEY = "2b2618bc83e83e371417601d6b1b1ecb";

const userLocation = document.getElementById("userLocation"),
      converter = document.getElementById("converter"),
      weatherIcon = document.querySelector(".weatherIcon"),
      temperature = document.querySelector(".temperature"),
      feelslike = document.querySelector(".feelslike"),
      description = document.querySelector(".description"),
      date = document.querySelector(".date"),
      city = document.querySelector(".city"),

      HValue = document.getElementById("HValue"),
      WValue = document.getElementById("WValue"),
      SRValue = document.getElementById("SRValue"),
      SSValue = document.getElementById("SSValue"),
      CValue = document.getElementById("CValue"),
      PValue = document.getElementById("PValue"),
      forecast = document.querySelector(".forecast");

// internal state
let currentLat = 51.5085;
let currentLon = -0.1257;
let currentCityQuery = "London";

/* ---------- DARK MODE TOGGLE ---------- */
function createModeToggle() {
  // Check if toggle already exists
  if (document.getElementById("modeToggle")) return;

  const btn = document.createElement("button");
  btn.className = "mode-toggle";
  btn.id = "modeToggle"; // assign id for CSS & reference
  btn.innerText = "Dark Mode"; // default text
  document.body.appendChild(btn);

  // Load saved mode from localStorage
  if (localStorage.getItem("weatherAppMode") === "dark") {
    document.body.classList.add("dark-mode");
    btn.innerText = "Light Mode";
  }

  btn.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    const isDark = document.body.classList.contains("dark-mode");
    btn.innerText = isDark ? "Light Mode" : "Dark Mode";
    localStorage.setItem("weatherAppMode", isDark ? "dark" : "light");
  });
}

/* ---------- helpers ---------- */
function pad(n) { return n < 10 ? "0" + n : String(n); }

function fmtTime(unixSec, tzOffset = 0) {
  const d = new Date((unixSec + tzOffset) * 1000);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "UTC" });
}
function fmtDate(unixSec, tzOffset = 0) {
  const d = new Date((unixSec + tzOffset) * 1000);
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ""; }

/* ---------- build URLs ---------- */
function weatherByCityUrl(q, units = "metric") {
  return `https://api.openweathermap.org/data/2.5/weather?appid=${API_KEY}&units=${units}&q=${encodeURIComponent(q)}`;
}
function weatherByCoordsUrl(lat, lon, units = "metric") {
  return `https://api.openweathermap.org/data/2.5/weather?appid=${API_KEY}&units=${units}&lat=${lat}&lon=${lon}`;
}
function forecastByCoordsUrl(lat, lon, units = "metric") {
  return `https://api.openweathermap.org/data/2.5/forecast?appid=${API_KEY}&units=${units}&lat=${lat}&lon=${lon}`;
}

/* ---------- forecast grouping ---------- */
function localDateKey(unixSec, tzOffsetSeconds) {
  const d = new Date((unixSec + (tzOffsetSeconds || 0)) * 1000);
  const y = d.getUTCFullYear();
  const m = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  return `${y}-${m}-${day}`;
}

function groupDailyForecast(list, tzOffsetSeconds = 0) {
  if (!Array.isArray(list)) return [];
  const groups = Object.create(null);

  list.forEach(item => {
    const key = localDateKey(item.dt, tzOffsetSeconds);
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  });

  const keys = Object.keys(groups).sort();
  const picked = keys.map(key => {
    const arr = groups[key];
    const targetHour = 12;
    let best = arr[0];
    let bestDiff = Infinity;
    arr.forEach(it => {
      const d = new Date((it.dt + tzOffsetSeconds) * 1000);
      const hour = d.getUTCHours();
      const diff = Math.abs(hour - targetHour);
      if (diff < bestDiff) { best = it; bestDiff = diff; }
    });
    return best;
  });

  return picked.slice(0, 7);
}

/* ---------- populate current weather ---------- */
function populateCurrent(data, units = "metric") {
  if (!data) return;
  const unitSym = units === "metric" ? "°C" : "°F";
  const { main, weather, wind, sys, clouds, name, timezone } = data;

  if (temperature) temperature.innerHTML = `${Math.round(main.temp)}${unitSym}`;
  if (feelslike) feelslike.innerHTML = `Feels like: ${Math.round(main.feels_like)}${unitSym}`;
  if (description) description.innerHTML = cap(weather && weather[0] ? weather[0].description : "");
  if (date) date.innerHTML = fmtDate(data.dt, timezone || 0);
  if (city) city.innerHTML = `${name}${sys && sys.country ? ", " + sys.country : ""}`;

  if (weatherIcon && weather && weather[0]) {
    const iconCode = weather[0].icon;
    weatherIcon.style.backgroundImage = `url("https://openweathermap.org/img/wn/${iconCode}@2x.png")`;
    weatherIcon.innerHTML = "";
  }

  if (HValue) HValue.innerText = `${main.humidity}%`;
  if (WValue) WValue.innerText = `${wind.speed} ${units === "metric" ? "m/s" : "mph"}`;
  if (CValue) CValue.innerText = `${clouds.all}%`;
  if (PValue) PValue.innerText = `${main.pressure} hPa`;

  if (SRValue) SRValue.innerText = fmtTime(sys.sunrise, timezone || 0);
  if (SSValue) SSValue.innerText = fmtTime(sys.sunset, timezone || 0);
}

/* ---------- populate forecast ---------- */
function populateForecast(forecastData, units = "metric") {
  if (!forecast || !forecastData) return;
  forecast.innerHTML = "";

  const tz = forecastData.city && typeof forecastData.city.timezone === "number" ? forecastData.city.timezone : 0;
  const daily = groupDailyForecast(forecastData.list || [], tz);

  daily.forEach(item => {
    const dateStr = fmtDate(item.dt, tz);
    const temp = Math.round(item.main.temp);
    const desc = item.weather && item.weather[0] ? item.weather[0].main : "";
    const icon = item.weather && item.weather[0] ? item.weather[0].icon : "01d";

    const card = document.createElement("div");
    card.className = "forecast-card";
    card.innerHTML = `
      <div class="fc-date">${dateStr}</div>
      <div class="fc-icon"><img src="https://openweathermap.org/img/wn/${icon}.png" alt="${desc}" /></div>
      <div class="fc-temp">${temp}${units === "metric" ? "°C":"°F"}</div>
      <div class="fc-desc">${desc}</div>
    `;
    forecast.appendChild(card);
  });
}

/* ---------- central update function ---------- */
async function updateWeatherForQuery(queryOrCoords, units = "metric") {
  try {
    let weatherResp;
    if (typeof queryOrCoords === "string") {
      const url = weatherByCityUrl(queryOrCoords, units);
      const res = await fetch(url);
      if (!res.ok) throw res;
      weatherResp = await res.json();
      currentLat = weatherResp.coord.lat;
      currentLon = weatherResp.coord.lon;
      currentCityQuery = queryOrCoords;
    } else {
      const url = weatherByCoordsUrl(queryOrCoords.lat, queryOrCoords.lon, units);
      const res = await fetch(url);
      if (!res.ok) throw res;
      weatherResp = await res.json();
      currentLat = queryOrCoords.lat;
      currentLon = queryOrCoords.lon;
      currentCityQuery = weatherResp.name || currentCityQuery;
    }

    populateCurrent(weatherResp, units);

    const forecastUrl = forecastByCoordsUrl(currentLat, currentLon, units);
    const res2 = await fetch(forecastUrl);
    if (!res2.ok) throw res2;
    const forecastData = await res2.json();

    populateForecast(forecastData, units);

  } catch (err) {
    console.error("Error fetching weather:", err);
    alert("Failed to fetch weather data. Check console for details.");
  }
}

/* ---------- UI handlers ---------- */
window.findUserLocation = function () {
  const q = userLocation && userLocation.value && userLocation.value.trim();
  if (!q) { alert("Please enter a place."); return; }
  const units = converter && converter.value === "°C" ? "metric" : "imperial";
  updateWeatherForQuery(q, units);
};

if (userLocation) {
  userLocation.addEventListener("keydown", (e) => {
    if (e.key === "Enter") findUserLocation();
  });
}

if (converter) {
  converter.addEventListener("change", () => {
    const units = converter.value === "°C" ? "metric" : "imperial";
    if (currentCityQuery) updateWeatherForQuery(currentCityQuery, units);
    else updateWeatherForQuery({ lat: currentLat, lon: currentLon }, units);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  createModeToggle(); // add dark mode button

  const units = converter && converter.value === "°C" ? "metric" : "imperial";
  updateWeatherForQuery(currentCityQuery, units);
});
