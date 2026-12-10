export function unlessStorageIsUnavailable(action: () => void): void {
  try {
    action();
  } catch {
    return;
  }
}
