export function toIso(value: Date | string): string {
  return new Date(value).toISOString();
}

export function toMoney(value: string | number): string {
  return Number(value).toFixed(2);
}

export function parsePositiveInt(value: string): number | null {
  if (!/^[0-9]+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}
