export type StageId = 'lab' | 'proof' | 'create' | 'poster';

export interface Point2D {
  x: number;
  y: number;
}

export interface StickSegment {
  id: string;
  a: Point2D;
  b: Point2D;
  /** 'anchor' = initial constant +c sticks; 'growth' = repeating +d sticks */
  role?: 'anchor' | 'growth';
  /** Which figure index (1..n) introduced this stick */
  stepIndex?: number;
}

export interface PatternDefinition {
  id: 'triangles' | 'squares' | 'hexagons' | 'houses';
  name: string;
  subtitle: string;
  badgeColor: string;
  /** Growth per step (d in M = d*n + c) */
  d: number;
  /** Anchor constant (c in M = d*n + c) */
  c: number;
  wordRuleHint: string;
  funFact: string;
  /** Returns segments for Figure n (1..7) */
  buildFigure: (n: number) => StickSegment[];
  /** Returns the shared-edge IDs that naive multiplication double-counts in Figure 3 */
  sharedTrapIdsForFig3: () => string[];
}

export interface CustomPatternSpec {
  id: string;
  title: string;
  creatorName: string;
  /** Base unit segments (Figure 1) on an integer/grid lattice */
  unitSegments: StickSegment[];
  /** Translation offset between Figure 1 and Figure 2 (dx, dy) */
  stepOffset: Point2D;
  /** Computed or verified d and c */
  d: number;
  c: number;
}

export interface CraftReceipt {
  labBuiltFigures: Record<string, number[]>; // patternId -> [1, 2, 3] completed
  trapsCleared: Record<string, boolean>; // patternId -> true
  clustersTagged: Record<string, boolean>; // patternId -> true
  rulesProven: Record<string, {
    wordRule: string;
    n6Answer: number;
    n7Answer: number;
    diffChecked: boolean;
  }>;
  customCreated: boolean;
  coopPartners: string[];
  totalSnaps: number;
  startedAt: string;
}
