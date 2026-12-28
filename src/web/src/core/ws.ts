export const wsUrl = (port?: number) => {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const conversation = new URL(location.href).searchParams.get("conversation");
  const query = conversation ? `?conversation=${encodeURIComponent(conversation)}` : "";
  return `${protocol}//${location.hostname}${port ? `:${port}` : location.port ? `:${location.port}` : ""}/ws${query}`;
};
