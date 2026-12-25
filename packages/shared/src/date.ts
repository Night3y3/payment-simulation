const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type Parts = Partial<Record<Intl.DateTimeFormatPartTypes, string>>;

/**
 * Browsers and the server word dates differently ("Sept" and "Sep", "at" and a
 * comma, "pm" and "PM"), which breaks hydration. So Intl only supplies the numbers
 * and AM or PM, which is put in capitals. Every date is the day it was in India
 */
const createFormatter = (
  options: Intl.DateTimeFormatOptions,
  write: (parts: Parts) => string,
) => {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    month: "numeric",
    year: "numeric",
    timeZone: "Asia/Kolkata",
    ...options,
  });
  return (date: Date | null) => {
    if (!date || Number.isNaN(date.getTime())) return "Unknown date";
    return write(
      Object.fromEntries(
        formatter.formatToParts(date).map(({ type, value }) => [type, value]),
      ),
    );
  };
};

const writeDate = ({ day, month, year }: Parts) =>
  `${day} ${MONTHS[Number(month) - 1]} ${year}`;

export const formatDate = createFormatter({ day: "2-digit" }, writeDate);

export const formatDateTime = createFormatter(
  {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h12",
  },
  (parts) =>
    `${writeDate(parts)}, ${parts.hour}:${parts.minute} ${parts.dayPeriod?.toUpperCase()}`,
);
