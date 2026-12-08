export type StageId = 'learn' | 'create' | 'poster';

export interface Point2D {
  x: number;
  y: number;
}

export interface StickSegment {
  id: string;
  a: Point2D;
  b: Point2D;
  /** 'anchor' = initial constant +c stick; 'growth' = repeating +d sticks */
  role?: 'anchor' | 'growth';
  /** Which figure step (1..n) introduced this stick */
  stepIndex?: number;
}

export interface PatternDefinition {
  id: 'triangles' | 'squares' | 'hexagons' | 'houses';
  name: string;
  singularName: string;
  subtitle: string;
  badgeColor: string;
  /** Sticks in 1 standalone shape */
  separateCount: number;
  /** Growth per step (d in M = d*n + c) */
  d: number;
  /** Anchor constant (c in M = d*n + c) */
  c: number;
  wordRuleHint: string;
  funFact: string;
  /** Returns segments for Figure n (1..10) */
  buildFigure: (n: number) => StickSegment[];
  /** Returns IDs of all shared edges between adjacent shapes for Figure n */
  getSharedEdgeIds: (n: number) => string[];
}

export interface CustomPatternSpec {
  id: string;
  title: string;
  creatorName: string;
  unitSegments: StickSegment[];
  stepOffset: Point2D;
  d: number;
  c: number;
}

export interface LessonProgress {
  exploredPatterns: Record<string, number>; // patternId -> highest n explored
  solvedRules: Record<string, {
    n4Guess?: number;
    n5Guess?: number;
    n6Guess?: number;
    n7Guess?: number;
    ruleCompleted: boolean;
  }>;
  customCreated: boolean;
  coopPartners: string[];
}
