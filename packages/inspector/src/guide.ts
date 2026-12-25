export interface GuideKey {
  /** CSS selector of the control this key describes */
  target: string;
  label: string;
  does: string;
  /** When a control that is not always on the page appears */
  appears?: string;
}

export interface PageGuide {
  /** A segment that starts with a colon matches anything */
  path: string;
  title: string;
  purpose: string;
  keys: GuideKey[];
}

const segments = (path: string) => path.split("/").filter(Boolean);

export const matchesPath = (pattern: string, pathname: string) => {
  const expected = segments(pattern);
  const actual = segments(pathname);
  return (
    expected.length === actual.length &&
    expected.every(
      (segment, index) => segment.startsWith(":") || segment === actual[index],
    )
  );
};

export const findGuide = (guides: PageGuide[], pathname: string) =>
  guides.find(({ path }) => matchesPath(path, pathname));
