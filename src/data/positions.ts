/**
 * Position profiles.
 *
 * Positions change the EMPHASIS of a shared programme; they never replace the
 * balanced foundation. Each profile states how strong the supporting evidence
 * is. Individual roles vary a lot — these are starting points, not rules.
 */
import type { Position, Sport } from '@/types';

export interface PositionProfile {
  line: string;
  /** What the role tends to demand, in plain English. */
  demands: string;
  /** What FORGE changes for this role. */
  emphasis: string;
  /** Multiplier on conditioning volume (reps/sets). 1 = standard. */
  conditioningVolume: number;
  /** Extra acceleration / max-speed reps. */
  extraSpeedReps: number;
  /** Adds deceleration and change-of-direction work to the speed block. */
  changeOfDirection: boolean;
  /** Adds lateral explosive work (bounds, push-offs). */
  lateral: boolean;
  /** Extra repeated-effort set in weeks 9–10. */
  repeatEffortEmphasis: boolean;
  /** Extra aerobic-interval rep in weeks 4–8. */
  aerobicEmphasis: boolean;
  /** Replace weeks 7–11 conditioning with explosive goalkeeper work. */
  goalkeeperConditioning: boolean;
  evidence: string[];
  evidenceNote: string;
}

const FOOTBALL: Record<Position, PositionProfile> = {
  goalkeeper: {
    line: 'Goalkeeper',
    demands: 'Short explosive actions, lateral movement, kick-outs and quick restarts; far less running than outfield players.',
    emphasis: 'About 40% less conditioning volume, explosive lateral work and short sprints instead of long repeated efforts.',
    conditioningVolume: 0.6,
    extraSpeedReps: 0,
    changeOfDirection: true,
    lateral: true,
    repeatEffortEmphasis: false,
    aerobicEmphasis: false,
    goalkeeperConditioning: true,
    evidence: ['no-gaa-goalkeeper-data'],
    evidenceNote: 'No GAA goalkeeper GPS research was found. These changes are coaching reasoning.',
  },
  'full-back-line': {
    line: 'Full-back line',
    demands: 'In elite data the full lines cover less total and high-speed distance than the middle three lines. Defending involves short accelerations, decelerations and contests.',
    emphasis: 'Slightly less conditioning volume; deceleration and change-of-direction work added to the speed block.',
    conditioningVolume: 0.9,
    extraSpeedReps: 0,
    changeOfDirection: true,
    lateral: false,
    repeatEffortEmphasis: false,
    aerobicEmphasis: false,
    goalkeeperConditioning: false,
    evidence: ['malone-2016-positional'],
    evidenceNote: 'Lower running volume: peer-reviewed. Deceleration emphasis: coaching reasoning.',
  },
  'half-back-line': {
    line: 'Half-back line',
    demands: 'Among the highest running and high-speed demands, with large second-half drops in elite data. Repeated attacking and recovery runs.',
    emphasis: 'Slightly more conditioning volume and an extra repeated-effort set in weeks 9–10.',
    conditioningVolume: 1.05,
    extraSpeedReps: 0,
    changeOfDirection: false,
    lateral: false,
    repeatEffortEmphasis: true,
    aerobicEmphasis: false,
    goalkeeperConditioning: false,
    evidence: ['malone-2016-positional'],
    evidenceNote: 'Running demands: peer-reviewed. Repeated-effort emphasis: coaching interpretation.',
  },
  midfield: {
    line: 'Midfield',
    demands: 'Midfielders covered the most total and high-speed distance in elite Gaelic football data.',
    emphasis: 'More conditioning volume and an extra aerobic interval in weeks 4–8.',
    conditioningVolume: 1.15,
    extraSpeedReps: 0,
    changeOfDirection: false,
    lateral: false,
    repeatEffortEmphasis: false,
    aerobicEmphasis: true,
    goalkeeperConditioning: false,
    evidence: ['malone-2016-positional'],
    evidenceNote: 'Peer-reviewed (elite intercounty data).',
  },
  'half-forward-line': {
    line: 'Half-forward line',
    demands: 'High running and high-speed demands with second-half decline in elite data; work-rate both in attack and in tracking back.',
    emphasis: 'Slightly more conditioning volume and an extra repeated-effort set in weeks 9–10.',
    conditioningVolume: 1.05,
    extraSpeedReps: 0,
    changeOfDirection: false,
    lateral: false,
    repeatEffortEmphasis: true,
    aerobicEmphasis: false,
    goalkeeperConditioning: false,
    evidence: ['malone-2016-positional'],
    evidenceNote: 'Running demands: peer-reviewed. Repeated-effort emphasis: coaching interpretation.',
  },
  'full-forward-line': {
    line: 'Full-forward line',
    demands: 'Less total distance than the middle lines in elite data; scoring roles reward winning the first few steps.',
    emphasis: 'Slightly less conditioning volume; an extra acceleration and top-speed rep each speed session.',
    conditioningVolume: 0.9,
    extraSpeedReps: 1,
    changeOfDirection: false,
    lateral: false,
    repeatEffortEmphasis: false,
    aerobicEmphasis: false,
    goalkeeperConditioning: false,
    evidence: ['malone-2016-positional'],
    evidenceNote: 'Lower running volume: peer-reviewed. Speed emphasis: coaching reasoning.',
  },
};

/**
 * Hurling uses the same lines with smaller differences: line-level evidence
 * exists (midfield and half lines run more), but role-level detail is thin.
 */
const HURLING: Record<Position, PositionProfile> = {
  goalkeeper: { ...FOOTBALL.goalkeeper, demands: 'Short reactive actions, puck-outs and restarts; far less running than outfield players.' },
  'full-back-line': {
    ...FOOTBALL['full-back-line'],
    conditioningVolume: 0.95,
    demands: 'Full lines covered the least distance in elite hurling data; close marking involves short accelerations and contests.',
    evidence: ['collins-2018-hurling', 'young-2019-hurling-metabolic'],
    evidenceNote: 'Line-level data only (peer-reviewed). Role details are coaching reasoning.',
  },
  'half-back-line': {
    ...FOOTBALL['half-back-line'],
    demands: 'Half lines and midfield showed higher metabolic power and second-half decline than full lines in elite hurling.',
    evidence: ['collins-2018-hurling', 'young-2019-hurling-metabolic'],
    evidenceNote: 'Line-level data only (peer-reviewed).',
  },
  midfield: {
    ...FOOTBALL.midfield,
    conditioningVolume: 1.1,
    demands: 'Midfielders covered the most distance in elite hurling data.',
    evidence: ['collins-2018-hurling', 'young-2019-hurling-metabolic'],
    evidenceNote: 'Line-level data only (peer-reviewed).',
  },
  'half-forward-line': {
    ...FOOTBALL['half-forward-line'],
    demands: 'Half lines and midfield showed the highest metabolic demands in elite hurling.',
    evidence: ['collins-2018-hurling', 'young-2019-hurling-metabolic'],
    evidenceNote: 'Line-level data only (peer-reviewed).',
  },
  'full-forward-line': {
    ...FOOTBALL['full-forward-line'],
    conditioningVolume: 0.95,
    demands: 'Full lines covered the least distance in elite hurling data; inside forwards rely on sharp first steps.',
    evidence: ['collins-2018-hurling'],
    evidenceNote: 'Line-level data only (peer-reviewed). Speed emphasis is coaching reasoning.',
  },
};

export function positionProfile(sport: Sport, position: Position): PositionProfile {
  return (sport === 'hurling' ? HURLING : FOOTBALL)[position];
}
