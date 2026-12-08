import type { Point2D, StickSegment, PatternDefinition } from '../types/homework';

const H = Math.sqrt(3) / 2;

export function roundCoord(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function pointKey(p: Point2D): string {
  return `${roundCoord(p.x)},${roundCoord(p.y)}`;
}

export function makeSegmentId(a: Point2D, b: Point2D): string {
  const ka = pointKey(a);
  const kb = pointKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}

export function seg(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  role: 'anchor' | 'growth' = 'growth',
  stepIndex = 1
): StickSegment {
  const a = { x: roundCoord(x1), y: roundCoord(y1) };
  const b = { x: roundCoord(x2), y: roundCoord(y2) };
  return { id: makeSegmentId(a, b), a, b, role, stepIndex };
}

function dedupeSegments(list: StickSegment[]): StickSegment[] {
  const map = new Map<string, StickSegment>();
  for (const s of list) {
    if (!map.has(s.id)) {
      map.set(s.id, s);
    }
  }
  return Array.from(map.values());
}

export const PATTERNS: PatternDefinition[] = [
  {
    id: 'triangles',
    name: 'Triangles',
    singularName: 'triangle',
    subtitle: 'Add 2 sticks each time',
    badgeColor: '#D9483B',
    separateCount: 3,
    d: 2,
    c: 1,
    wordRuleHint: 'Start with 1 anchor stick, then add 2 new sticks for every triangle.',
    funFact:
      'John Walker invented the first friction matchstick by accident in 1826 when he scraped a chemical-coated stick across his hearth and it burst into flames!',
    buildFigure: (n: number) => {
      const list: StickSegment[] = [seg(0, 0, 0.5, H, 'anchor', 1)];
      for (let i = 1; i <= n; i++) {
        if (i % 2 === 1) {
          const x0 = (i - 1) * 0.5;
          list.push(seg(x0, 0, x0 + 1, 0, 'growth', i));
          list.push(seg(x0 + 0.5, H, x0 + 1, 0, 'growth', i));
        } else {
          const x0 = i * 0.5 - 0.5;
          list.push(seg(x0, H, x0 + 1, H, 'growth', i));
          list.push(seg(x0 + 0.5, 0, x0 + 1, H, 'growth', i));
        }
      }
      return dedupeSegments(list);
    },
    getSharedEdgeIds: (n: number) => {
      const shared: string[] = [];
      for (let i = 1; i < n; i++) {
        if (i % 2 === 1) {
          const x0 = (i - 1) * 0.5;
          shared.push(makeSegmentId({ x: roundCoord(x0 + 0.5), y: roundCoord(H) }, { x: roundCoord(x0 + 1), y: 0 }));
        } else {
          const x0 = i * 0.5 - 0.5;
          shared.push(makeSegmentId({ x: roundCoord(x0 + 0.5), y: 0 }, { x: roundCoord(x0 + 1), y: roundCoord(H) }));
        }
      }
      return shared;
    },
  },
  {
    id: 'squares',
    name: 'Squares',
    singularName: 'square',
    subtitle: 'Add 3 sticks each time',
    badgeColor: '#0D948A',
    separateCount: 4,
    d: 3,
    c: 1,
    wordRuleHint: 'Start with 1 left wall stick, then add 3 sticks (top, bottom, right) for every square.',
    funFact:
      'Why are matchboxes rectangular? Because early matchmakers needed a sliding cardboard sleeve with a rough striker strip only on the outside!',
    buildFigure: (n: number) => {
      const list: StickSegment[] = [seg(0, 0, 0, 1, 'anchor', 1)];
      for (let i = 1; i <= n; i++) {
        const x = i - 1;
        list.push(seg(x, 1, x + 1, 1, 'growth', i));
        list.push(seg(x, 0, x + 1, 0, 'growth', i));
        list.push(seg(x + 1, 0, x + 1, 1, 'growth', i));
      }
      return dedupeSegments(list);
    },
    getSharedEdgeIds: (n: number) => {
      const shared: string[] = [];
      for (let i = 1; i < n; i++) {
        shared.push(makeSegmentId({ x: i, y: 0 }, { x: i, y: 1 }));
      }
      return shared;
    },
  },
  {
    id: 'hexagons',
    name: 'Hexagons',
    singularName: 'hexagon',
    subtitle: 'Add 5 sticks each time',
    badgeColor: '#D97706',
    separateCount: 6,
    d: 5,
    c: 1,
    wordRuleHint: 'Start with 1 outer left edge, then add 5 sticks per hexagon.',
    funFact:
      'Bees naturally build honeycomb cells as hexagons because hexagons share walls efficiently—giving maximum honey storage using the minimum wax!',
    buildFigure: (n: number) => {
      const list: StickSegment[] = [];
      for (let i = 1; i <= n; i++) {
        const cx = 1 + (i - 1) * 1.5;
        const cy = i % 2 === 1 ? H : 0;
        const v = [
          { x: cx + 1, y: cy },
          { x: cx + 0.5, y: cy + H },
          { x: cx - 0.5, y: cy + H },
          { x: cx - 1, y: cy },
          { x: cx - 0.5, y: cy - H },
          { x: cx + 0.5, y: cy - H },
        ];
        if (i === 1) {
          list.push(seg(v[2].x, v[2].y, v[3].x, v[3].y, 'anchor', 1));
          list.push(seg(v[1].x, v[1].y, v[2].x, v[2].y, 'growth', 1));
          list.push(seg(v[0].x, v[0].y, v[1].x, v[1].y, 'growth', 1));
          list.push(seg(v[5].x, v[5].y, v[0].x, v[0].y, 'growth', 1));
          list.push(seg(v[4].x, v[4].y, v[5].x, v[5].y, 'growth', 1));
          list.push(seg(v[3].x, v[3].y, v[4].x, v[4].y, 'growth', 1));
        } else {
          for (let e = 0; e < 6; e++) {
            const p1 = v[e];
            const p2 = v[(e + 1) % 6];
            list.push(seg(p1.x, p1.y, p2.x, p2.y, 'growth', i));
          }
        }
      }
      return dedupeSegments(list);
    },
    getSharedEdgeIds: (n: number) => {
      const shared: string[] = [];
      for (let i = 1; i < n; i++) {
        const cx = 1 + (i - 1) * 1.5;
        const cy = i % 2 === 1 ? H : 0;
        if (i % 2 === 1) {
          shared.push(
            makeSegmentId({ x: roundCoord(cx + 1), y: roundCoord(cy) }, { x: roundCoord(cx + 0.5), y: roundCoord(cy - H) })
          );
        } else {
          shared.push(
            makeSegmentId({ x: roundCoord(cx + 1), y: roundCoord(cy) }, { x: roundCoord(cx + 0.5), y: roundCoord(cy + H) })
          );
        }
      }
      return shared;
    },
  },
  {
    id: 'houses',
    name: 'Houses',
    singularName: 'house',
    subtitle: 'Add 5 sticks each time',
    badgeColor: '#7C3AED',
    separateCount: 6,
    d: 5,
    c: 1,
    wordRuleHint: 'Start with 1 left house wall, then add 5 sticks (floor, ceiling, right wall, 2 roof slopes) per house.',
    funFact:
      'A single house looks like a 4-stick square plus a 3-stick triangle—7 sticks! Because they share the ceiling stick, 1 house takes only 6 sticks!',
    buildFigure: (n: number) => {
      const list: StickSegment[] = [seg(0, 0, 0, 1, 'anchor', 1)];
      for (let i = 1; i <= n; i++) {
        const x = i - 1;
        list.push(seg(x, 0, x + 1, 0, 'growth', i));
        list.push(seg(x, 1, x + 1, 1, 'growth', i));
        list.push(seg(x + 1, 0, x + 1, 1, 'growth', i));
        list.push(seg(x, 1, x + 0.5, 1 + H, 'growth', i));
        list.push(seg(x + 0.5, 1 + H, x + 1, 1, 'growth', i));
      }
      return dedupeSegments(list);
    },
    getSharedEdgeIds: (n: number) => {
      const shared: string[] = [];
      for (let i = 1; i < n; i++) {
        shared.push(makeSegmentId({ x: i, y: 0 }, { x: i, y: 1 }));
      }
      return shared;
    },
  },
];

export function getPatternById(id: PatternDefinition['id']): PatternDefinition {
  return PATTERNS.find((p) => p.id === id) ?? PATTERNS[0];
}
