export function createPageShowRefreshHandler(refresh) {
  return (event) => {
    if (event?.persisted) {
      refresh();
    }
  };
}

export function registerPageShowRefresh(target, refresh) {
  if (!target?.addEventListener || !target?.removeEventListener) {
    return () => {};
  }

  const handler = createPageShowRefreshHandler(refresh);
  target.addEventListener("pageshow", handler);

  return () => {
    target.removeEventListener("pageshow", handler);
  };
}
