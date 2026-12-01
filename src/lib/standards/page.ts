export type PageSize = "A4" | "Letter";

export interface PageDimensions {
  width: number; // mm
  height: number; // mm
}

export const PAGE_SIZES: Record<PageSize, PageDimensions> = {
  A4: { width: 210, height: 297 },
  Letter: { width: 216, height: 279 },
};

export function pageDimensions({ pageSize }: { pageSize: PageSize }): PageDimensions {
  return PAGE_SIZES[pageSize];
}
