const DAY = 86_400_000

/** Dates travel as YYYY-MM-DD and are compared as whole UTC days, so time zones never shift them. */
export const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY)
export const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)
export const addDays = (iso: string, days: number) => fromDay(toDay(iso) + days)
export const isDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && fromDay(toDay(value)) === value

/** Today in Lima, wherever the server runs. */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())
