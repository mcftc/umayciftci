/** Lets the test scripts look inside a running game; does nothing in the published site. */
export function expose(name: string, value: unknown) {
  if (process.env.NODE_ENV !== "production") Object.assign(window, { [`__${name}`]: value });
}
