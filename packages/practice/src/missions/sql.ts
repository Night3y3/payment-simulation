/** Lets SQL follow the indentation of the code around it */
export const sql = (
  strings: TemplateStringsArray,
  ...values: (string | number)[]
) => {
  const text = String.raw(strings, ...values);
  const [indent = "\n"] = /^\n */.exec(text) ?? [];
  return text.replaceAll(indent, "\n").trim();
};

export const NOW = "now()::timestamp";
