const weatherCodes = {
  0: ["Clear", "☀"],
  1: ["Mostly clear", "◐"],
  2: ["Partly cloudy", "◒"],
  3: ["Cloudy", "☁"],
  45: ["Fog", "≋"],
  48: ["Rime fog", "≋"],
  51: ["Light drizzle", "•"],
  53: ["Drizzle", "•"],
  55: ["Dense drizzle", "•"],
  61: ["Light rain", "↧"],
  63: ["Rain", "↧"],
  65: ["Heavy rain", "↧"],
  71: ["Light snow", "✦"],
  73: ["Snow", "✦"],
  75: ["Heavy snow", "✦"],
  80: ["Rain showers", "↧"],
  81: ["Showers", "↧"],
  82: ["Heavy showers", "↧"],
  95: ["Thunderstorm", "⚡"],
  96: ["Thunderstorm", "⚡"],
  99: ["Severe storm", "⚡"],
};

const state = {
  unit: "celsius",
  place: "Colombo",
  latitude: 6.9271,
  longitude: 79.8612,
  country: "Sri Lanka",
};

const els = {
  form: document.querySelector("#searchForm"),
  input: document.querySelector("#cityInput"),
  unitButton: document.querySelector("#unitButton"),
  unitLabel: document.querySelector("#unitLabel"),
  currentUnit: document.querySelector("#currentUnit"),
  placeName: document.querySelector("#placeName"),
  updatedLabel: document.querySelector("#updatedLabel"),
  currentTemp: document.querySelector("#currentTemp"),
  conditionText: document.querySelector("#conditionText"),
  windMetric: document.querySelector("#windMetric"),
  humidityMetric: document.querySelector("#humidityMetric"),
  rainMetric: document.querySelector("#rainMetric"),
  todayRange: document.querySelector("#todayRange"),
  hourlyList: document.querySelector("#hourlyList"),
  dailyGrid: document.querySelector("#dailyGrid"),
  locationButton: document.querySelector("#locationButton"),
  hourTemplate: document.querySelector("#hourTemplate"),
  dayTemplate: document.querySelector("#dayTemplate"),
};

function formatTemp(value) {
  return `${Math.round(value)}°`;
}

function codeDetails(code) {
  return weatherCodes[code] ?? ["Variable", "◌"];
}

function unitParams() {
  return state.unit === "fahrenheit" ? "&temperature_unit=fahrenheit&wind_speed_unit=mph" : "";
}

function unitName() {
  return state.unit === "fahrenheit" ? "°F" : "°C";
}

function setLoading(label = "Loading weather") {
  els.updatedLabel.textContent = label;
  els.updatedLabel.classList.remove("is-error");
}

function setError(message) {
  els.updatedLabel.textContent = message;
  els.updatedLabel.classList.add("is-error");
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json();
}

async function geocodeCity(city) {
  const params = new URLSearchParams({
    name: city,
    count: "1",
    language: "en",
    format: "json",
  });
  const data = await fetchJson(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  const result = data.results?.[0];

  if (!result) {
    throw new Error("City not found");
  }

  return {
    place: result.name,
    latitude: result.latitude,
    longitude: result.longitude,
    country: result.country,
  };
}

async function loadWeather() {
  setLoading("Refreshing weather");
  const url =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${state.latitude}&longitude=${state.longitude}` +
    "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation" +
    "&hourly=temperature_2m,weather_code" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
    "&forecast_days=7&timezone=auto" +
    unitParams();

  const data = await fetchJson(url);
  renderWeather(data);
}

function renderWeather(data) {
  const current = data.current;
  const [condition, icon] = codeDetails(current.weather_code);
  const updated = new Date(current.time);
  const localeTime = updated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const windUnit = state.unit === "fahrenheit" ? "mph" : "km/h";

  els.placeName.textContent = `${state.place}`;
  els.currentTemp.textContent = Math.round(current.temperature_2m);
  els.currentUnit.textContent = unitName();
  els.unitLabel.textContent = unitName();
  els.conditionText.textContent = `${icon} ${condition} in ${state.country}`;
  els.windMetric.textContent = `${Math.round(current.wind_speed_10m)} ${windUnit}`;
  els.humidityMetric.textContent = `${current.relative_humidity_2m}%`;
  els.rainMetric.textContent = `${current.precipitation} mm`;
  els.updatedLabel.textContent = `Updated ${localeTime}`;
  els.updatedLabel.classList.remove("is-error");

  const high = data.daily.temperature_2m_max[0];
  const low = data.daily.temperature_2m_min[0];
  els.todayRange.textContent = `${formatTemp(high)} / ${formatTemp(low)}`;

  renderHourly(data);
  renderDaily(data);
}

function renderHourly(data) {
  els.hourlyList.replaceChildren();
  const now = new Date(data.current.time).getTime();
  const upcoming = data.hourly.time
    .map((time, index) => ({ time, index, stamp: new Date(time).getTime() }))
    .filter((hour) => hour.stamp >= now)
    .slice(0, 6);

  upcoming.forEach(({ time, index }) => {
    const node = els.hourTemplate.content.cloneNode(true);
    const [condition, icon] = codeDetails(data.hourly.weather_code[index]);
    node.querySelector(".hour-card__time").textContent = new Date(time).toLocaleTimeString([], {
      hour: "numeric",
    });
    node.querySelector(".weather-icon").textContent = icon;
    node.querySelector(".weather-icon").title = condition;
    node.querySelector(".hour-card__temp").textContent = formatTemp(data.hourly.temperature_2m[index]);
    els.hourlyList.append(node);
  });
}

function renderDaily(data) {
  els.dailyGrid.replaceChildren();

  data.daily.time.forEach((time, index) => {
    const node = els.dayTemplate.content.cloneNode(true);
    const [condition, icon] = codeDetails(data.daily.weather_code[index]);
    const date = new Date(`${time}T12:00:00`);
    node.querySelector(".day-card__date").textContent = date.toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
    node.querySelector(".day-card__condition").textContent = condition;
    node.querySelector(".weather-icon").textContent = icon;
    node.querySelector(".day-card__temp").textContent =
      `${formatTemp(data.daily.temperature_2m_max[index])} / ${formatTemp(data.daily.temperature_2m_min[index])}`;
    els.dailyGrid.append(node);
  });
}

els.form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = els.input.value.trim();
  if (!city) return;

  try {
    setLoading("Finding city");
    Object.assign(state, await geocodeCity(city));
    await loadWeather();
  } catch (error) {
    setError(error.message === "City not found" ? "City not found" : "Weather unavailable");
  }
});

els.unitButton.addEventListener("click", async () => {
  state.unit = state.unit === "celsius" ? "fahrenheit" : "celsius";
  await loadWeather();
});

els.locationButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    setError("Location is not available");
    return;
  }

  setLoading("Finding your location");
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      state.latitude = position.coords.latitude;
      state.longitude = position.coords.longitude;
      state.place = "Your location";
      state.country = "Nearby";
      els.input.value = "";
      await loadWeather();
    },
    () => setError("Location permission was not granted"),
    { enableHighAccuracy: true, timeout: 8000 },
  );
});

loadWeather().catch(() => setError("Weather unavailable"));
