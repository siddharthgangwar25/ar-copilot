const currencies = new Set(Intl.supportedValuesOf("currency"));
const digits = new Map<string, number>();

export function fractionDigits(currency: string) {
  if (!currencies.has(currency))
    throw new Error("Choose a recognized currency code.");
  let value = digits.get(currency);
  if (value === undefined) {
    value =
      new Intl.NumberFormat("en", {
        style: "currency",
        currency,
      }).resolvedOptions().minimumFractionDigits ?? 0;
    digits.set(currency, value);
  }
  return value;
}

export function parseAmount(
  raw: string,
  currency: string,
  locale: "en" | "de",
): string {
  const scale = fractionDigits(currency);
  const decimal = locale === "de" ? "," : ".";
  const group = locale === "de" ? "." : ",";
  const parts = raw.trim().split(decimal);
  const whole = parts[0] ?? "";
  const fraction = parts[1] ?? "";
  const grouped =
    locale === "de" ? /^\d{1,3}(?:\.\d{3})+$/ : /^\d{1,3}(?:,\d{3})+$/;
  if (
    raw.length > 40 ||
    parts.length > 2 ||
    (!/^\d+$/.test(whole) && !grouped.test(whole)) ||
    (parts.length === 2 && !/^\d+$/.test(fraction)) ||
    fraction.length > scale
  ) {
    throw new Error(
      "Invalid amount for the selected number format and currency.",
    );
  }
  const minor = BigInt(
    whole.split(group).join("") + fraction.padEnd(scale, "0"),
  );
  if (minor > 9223372036854775807n)
    throw new Error("Amount exceeds the database limit.");
  return minor.toString();
}

export function money(minor: string | bigint, currency: string) {
  const value = BigInt(minor);
  if (!currencies.has(currency))
    return currency + " " + value.toString() + " minor units";
  const scale = fractionDigits(currency);
  const unit = 10n ** BigInt(scale);
  const fraction = scale
    ? "." + (value % unit).toString().padStart(scale, "0")
    : "";
  return currency + " " + (value / unit).toLocaleString("en-US") + fraction;
}
