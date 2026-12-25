const createFormatter = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-IN", options);
  return (date: Date | null) => {
    if (!date || Number.isNaN(date.getTime())) return "Unknown date";
    // Browsers and the server disagree on the case of AM and PM, which breaks hydration
    return formatter
      .format(date)
      .replace(/[ap]m$/, (period) => period.toUpperCase());
  };
};

export const formatDate = createFormatter({
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export const formatDateTime = createFormatter({
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
