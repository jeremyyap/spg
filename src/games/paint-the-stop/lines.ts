/** The lines in the order of the buttons on the phone. They are marked by code, because not everyone calls the Circle Line orange. */
export const LINES = ['NS', 'EW', 'CC', 'TE', 'DT', 'NE'] as const
export type Line = (typeof LINES)[number]

export const LINE_COLORS: Record<Line, { color: string; ink: string }> = {
  NS: { color: '#d42e12', ink: '#ffffff' },
  EW: { color: '#00833e', ink: '#ffffff' },
  CC: { color: '#fa9e0d', ink: '#1c1a1f' },
  TE: { color: '#8a4f20', ink: '#ffffff' },
  DT: { color: '#005ec4', ink: '#ffffff' },
  NE: { color: '#9016a0', ink: '#ffffff' },
}

export const isLine = (x: unknown): x is Line => LINES.includes(x as Line)
