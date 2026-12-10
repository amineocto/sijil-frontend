export function narrowScreen(below: number) {
  const spy = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => {
    const max = /max-width: (\d+)px/.exec(query)?.[1];
    return {
      matches: max !== undefined && Number(max) >= below,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList;
  });
  return () => {
    spy.mockRestore();
  };
}
