/**
 * Content for the About Bez Ambar page.
 * Extracted so page.tsx stays logic-only.
 */

export interface StatItem {
  number: string
  label: string
}

export const STATS: StatItem[] = [
  { number: '1979', label: 'Founded in Los Angeles' },
  { number: '3',    label: 'Proprietary Diamond Cuts' },
  { number: '47+',  label: 'Years of Innovation' },
  { number: '1980', label: 'Designer of the Princess Cut' },
]
