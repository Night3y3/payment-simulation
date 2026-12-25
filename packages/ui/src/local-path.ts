/** Turns a path from the address bar into one that cannot leave this app */
export const localPath = (target: string | null | undefined) => {
  const { origin } = window.location;
  try {
    const url = new URL(target ?? "/", origin);
    return url.origin === origin ? `${url.pathname}${url.search}` : "/";
  } catch {
    return "/";
  }
};
