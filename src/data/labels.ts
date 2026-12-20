/** Human-readable labels for profile options and session categories. */
import type { PlayerWant, RunningBase, Equipment, Experience, FitnessLevel, Goal, GymAccess, Limitation, Pathway, Position, SessionCategory, Sport } from '@/types';

export const SPORT_LABEL: Record<Sport, string> = { football: 'Gaelic football', hurling: 'Hurling' };

export const POSITION_LABEL: Record<Position, string> = {
  goalkeeper: 'Goalkeeper',
  'full-back-line': 'Full-back line',
  'half-back-line': 'Half-back line',
  midfield: 'Midfield',
  'half-forward-line': 'Half-forward line',
  'full-forward-line': 'Full-forward line',
};

export const EXPERIENCE: Record<Experience, { label: string; description: string }> = {
  novice: { label: 'Newer to the gym', description: 'Less than a year of structured strength training' },
  intermediate: { label: 'Some experience', description: '1–3 years; comfortable with the main lifts' },
  advanced: { label: 'Experienced', description: '3+ years of consistent strength & conditioning' },
};

export const FITNESS: Record<FitnessLevel, { label: string; description: string }> = {
  building: { label: 'Building', description: 'Coming off a break or not running regularly' },
  solid: { label: 'Solid', description: 'Training regularly; could finish a match well' },
  high: { label: 'High', description: 'Very fit; recent strong testing or a full season behind you' },
};

export const GOAL: Record<Goal, { label: string; description: string }> = {
  'all-round': { label: 'All-round', description: 'Balanced engine, speed and strength' },
  engine: { label: 'Engine', description: 'Running capacity and repeat efforts' },
  'speed-power': { label: 'Speed & power', description: 'Acceleration and explosiveness' },
  strength: { label: 'Strength', description: 'Robustness and strength in contact' },
  'body-composition': {
    label: 'Body composition',
    description: 'Training supports it; nutrition and overall energy balance drive it',
  },
};

export const RUNNING_BASE: Record<RunningBase, { label: string; description: string }> = {
  low: { label: 'Little or none', description: 'Fewer than 1 run a week over the last 4–6 weeks' },
  moderate: { label: 'Some', description: '1–2 runs or club sessions a week' },
  high: { label: 'Regular', description: '3+ runs or sessions a week, including some hard running' },
};

export const PATHWAY: Record<Pathway, { label: string; description: string }> = {
  club: {
    label: 'Club Development',
    description: 'Simpler lifts, conservative running volume and gradual progression.',
  },
  performance: {
    label: 'Performance',
    description: 'Higher volumes and more complex lifts for already-fit, experienced players.',
  },
};

export const GYM_ACCESS: Record<GymAccess, { label: string; description: string }> = {
  'full-gym': { label: 'Full gym', description: 'Racks, barbells, trap bar, cables, dumbbells' },
  'basic-gym': { label: 'Basic gym', description: 'Barbell, rack, bench and dumbbells' },
  home: { label: 'Home kit', description: 'Dumbbells or kettlebells and bands' },
  none: { label: 'No equipment', description: 'Bodyweight and a pitch only' },
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell',
  'squat-rack': 'Squat rack',
  bench: 'Bench',
  'trap-bar': 'Trap bar',
  dumbbells: 'Dumbbells',
  kettlebell: 'Kettlebell',
  'pull-up-bar': 'Pull-up bar',
  cable: 'Cable machine',
  bands: 'Resistance bands',
  box: 'Plyo box',
  'medicine-ball': 'Medicine ball',
  bike: 'Bike',
};

export const ALL_EQUIPMENT = Object.keys(EQUIPMENT_LABEL) as Equipment[];

export const LIMITATION_LABEL: Record<Limitation, string> = {
  hamstring: 'Hamstring',
  groin: 'Groin / adductor',
  knee: 'Knee',
  ankle: 'Ankle / calf',
  'lower-back': 'Lower back',
  shoulder: 'Shoulder',
};

export const CATEGORY_LABEL: Record<SessionCategory, string> = {
  'speed-strength': 'Speed + Strength',
  'strength-power': 'Strength & Power',
  aerobic: 'Aerobic',
  threshold: 'Aerobic intervals',
  conditioning: 'Conditioning',
  'repeated-effort': 'Repeated effort',
  recovery: 'Recovery',
  testing: 'Testing',
  speed: 'Speed',
  gym: 'Strength',
  plyometric: 'Plyometrics',
  primer: 'Primer',
  pitch: 'Pitch prep',
  interval: 'Interval running',
  tempo: 'Extensive tempo',
  'aerobic-capacity': 'Aerobic capacity',
  mobility: 'Mobility',
};

export const WANTS: Record<PlayerWant, { label: string; description: string }> = {
  speed: { label: 'Speed', description: 'Extra plyometric and sprint days' },
  engine: { label: 'Engine', description: 'Recommends 3 runs a week for more aerobic work' },
  strength: { label: 'Strength', description: 'Upper-body strength day kept in the week' },
  'injury-proofing': { label: 'Stay injury-free', description: 'Built in for everyone: hip mobility every Tue + Thu' },
  'short-sessions': { label: 'Shorter sessions', description: 'Sessions capped at about 35 minutes' },
};
