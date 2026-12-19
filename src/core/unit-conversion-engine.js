const UNITS = {
  m: { dimension: "length", factor: 1, label: "meter" },
  km: { dimension: "length", factor: 1000, label: "kilometer" },
  cm: { dimension: "length", factor: 0.01, label: "centimeter" },
  mm: { dimension: "length", factor: 0.001, label: "millimeter" },
  mi: { dimension: "length", factor: 1609.344, label: "mile" },
  ft: { dimension: "length", factor: 0.3048, label: "foot" },
  in: { dimension: "length", factor: 0.0254, label: "inch" },
  kg: { dimension: "mass", factor: 1, label: "kilogram" },
  g: { dimension: "mass", factor: 0.001, label: "gram" },
  mg: { dimension: "mass", factor: 0.000001, label: "milligram" },
  lb: { dimension: "mass", factor: 0.45359237, label: "pound" },
  s: { dimension: "time", factor: 1, label: "second" },
  sec: { dimension: "time", factor: 1, label: "second" },
  min: { dimension: "time", factor: 60, label: "minute" },
  h: { dimension: "time", factor: 3600, label: "hour" },
  hr: { dimension: "time", factor: 3600, label: "hour" },
  ml: { dimension: "volume", factor: 0.001, label: "milliliter" },
  l: { dimension: "volume", factor: 1, label: "liter" }
};

function convertTemperature(value, from, to) {
  const source = from.toLowerCase(), target = to.toLowerCase();
  let celsius;
  if (source === "c") celsius = value;
  else if (source === "f") celsius = (value - 32) * 5 / 9;
  else if (source === "k") celsius = value - 273.15;
  else return null;
  if (target === "c") return celsius;
  if (target === "f") return celsius * 9 / 5 + 32;
  if (target === "k") return celsius + 273.15;
  return null;
}

export function convertUnit({ value, from, to } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || typeof from !== "string" || typeof to !== "string") {
    return { status: "invalid_input" };
  }
  const source = from.toLowerCase(), target = to.toLowerCase();
  let converted;
  let dimension;
  if (["c", "f", "k"].includes(source) || ["c", "f", "k"].includes(target)) {
    if (!["c", "f", "k"].includes(source) || !["c", "f", "k"].includes(target)) {
      return { status: "incompatible_units" };
    }
    converted = convertTemperature(amount, source, target);
    dimension = "temperature";
  } else {
    const a = UNITS[source], b = UNITS[target];
    if (!a || !b || a.dimension !== b.dimension) return { status: "incompatible_units" };
    converted = amount * a.factor / b.factor;
    dimension = a.dimension;
  }
  if (!Number.isFinite(converted)) return { status: "out_of_range" };
  return { status: "completed", value: Number(converted.toPrecision(12)), from: source, to: target, dimension };
}

export function parseUnitConversion(message = "") {
  if (typeof message !== "string") return null;
  const match = message.trim().match(/^(?:convert(?:kan)?|ubah|konversi)\s+(-?\d+(?:[.,]\d+)?)\s*([a-zA-Z]+)\s+(?:to|ke|menjadi)\s+([a-zA-Z]+)\s*[?.!]*$/i);
  if (!match) return null;
  const value = Number(match[1].replace(",", "."));
  const result = convertUnit({ value, from: match[2], to: match[3] });
  if (result.status !== "completed") return { handled: false, status: result.status };
  return {
    handled: true,
    status: "completed",
    capability: "unit_conversion",
    result,
    response: value + " " + result.from + " = " + result.value + " " + result.to
  };
}
