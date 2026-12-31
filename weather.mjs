const ICONS = [[0, "sunny", "clear_night"], [2, "partly_cloudy_day", "partly_cloudy_night"], [3, "cloud"], [48, "foggy"], [67, "rainy"], [77, "weather_snowy"], [82, "rainy"], [86, "weather_snowy"], [99, "thunderstorm"]];
function iconFor(code, isDay) {
  const [, day, night] = ICONS.find(([max]) => code <= max) || ICONS[2];
  return isDay ? day : night || day;
}

export function weatherUrl({ latitude, longitude }, timezone) {
  return "https://api.open-meteo.com/v1/forecast?" + new URLSearchParams({
    latitude, longitude, timezone, temperature_unit: "fahrenheit", forecast_days: 2,
    current: "temperature_2m,weather_code,is_day",
    hourly: "temperature_2m,precipitation_probability",
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
  });
}

// Weather arrives in Fahrenheit. The advice uses that, and the numbers on screen use the chosen units.
export function shapeWeather(w, now, units) {
  const show = (f) => Math.round(units === "celsius" ? (f - 32) * 5 / 9 : f);
  const temps = w.hourly.temperature_2m.map(Math.round), rain = w.hourly.precipitation_probability.map((x) => x ?? 0);
  const mins = (iso) => +iso.slice(11, 13) * 60 + +iso.slice(14, 16);
  const day = (i) => ({
    temps: w.hourly.temperature_2m.slice(i * 24, i * 24 + 24).map(show), high: show(w.daily.temperature_2m_max[i]), low: show(w.daily.temperature_2m_min[i]),
    rain: w.daily.precipitation_probability_max[i] ?? 0,
  });
  // Advice covers the next four hours.
  const h = now.getHours(), low = Math.min(...temps.slice(h, h + 5)), high = Math.max(...temps.slice(h, h + 5));
  const tip = Math.max(...rain.slice(h, h + 5)) >= 50 ? "Rain is likely soon"
    : temps[h] >= 65 && low < 60 ? "Cooler later, bring a jacket" : low < 45 ? "Wear a warm jacket" : low < 60 ? "Wear a light jacket" : high >= 90 ? "It’s hot, bring water" : "No jacket needed";
  return {
    ...day(0), now: show(w.current.temperature_2m), icon: iconFor(w.current.weather_code, w.current.is_day),
    sunrise: mins(w.daily.sunrise[0]), sunset: mins(w.daily.sunset[0]), tip, tomorrow: day(1),
  };
}
