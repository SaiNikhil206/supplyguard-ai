/**
 * Card rows with no orphan and no fixed minimum width: 1 -> 2 -> 3 per row, and whatever is left on
 * the last row grows to fill it.
 */
export const FLOW_GRID = 'flex flex-wrap gap-5';
export const FLOW_CELL = 'min-w-0 grow basis-full md:basis-[calc(50%-0.625rem)] xl:basis-[calc(33.333%-0.834rem)]';
