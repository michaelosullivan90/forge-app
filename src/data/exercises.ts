/**
 * Exercise library.
 *
 * Each exercise lists the equipment it needs and an ordered list of
 * alternatives. When a player lacks the equipment, FORGE walks down the
 * alternatives until it finds one they can do. Every chain ends in an
 * option that needs no equipment, so a session can always be built.
 *
 * DEMONSTRATION CONTENT — cues and selections should be reviewed by a
 * qualified GAA strength & conditioning coach before real-world use.
 */
import type { Equipment, Limitation } from '@/types';

export interface Exercise {
  id: string;
  name: string;
  /** All of these are required. */
  requiresAll?: Equipment[];
  /** At least one of these is required. */
  requiresAny?: Equipment[];
  alternatives: string[];
  cues: string[];
  progression: string;
  regression: string;
  bodyAreas: Limitation[];
}

const list: Exercise[] = [
  // ---- Squat pattern ----
  {
    id: 'back-squat',
    name: 'Back Squat',
    requiresAll: ['barbell', 'squat-rack'],
    alternatives: ['goblet-squat', 'rfess'],
    cues: [
      'Brace before you descend — big breath into your belly',
      'Knees track over toes; keep the whole foot planted',
      'Drive up hard; same bar path every rep',
    ],
    progression: 'Add 2.5–5 kg when every rep is at or below the target effort.',
    regression: 'Goblet squat, or squat to a box at a consistent depth.',
    bodyAreas: ['knee', 'lower-back'],
  },
  {
    id: 'goblet-squat',
    name: 'Goblet Squat',
    requiresAny: ['dumbbells', 'kettlebell'],
    alternatives: ['rfess'],
    cues: [
      'Hold the weight tight to your chest, elbows down',
      'Sit between your hips; chest stays proud',
      'Pause briefly at the bottom, then stand tall',
    ],
    progression: 'Use a heavier dumbbell or add a 2-second pause at the bottom.',
    regression: 'Bodyweight squat to a box or bench.',
    bodyAreas: ['knee'],
  },
  {
    id: 'rfess',
    name: 'Rear-Foot-Elevated Split Squat',
    alternatives: [],
    cues: [
      'Back foot laces-down on a bench or chair',
      'Drop the back knee straight down; front shin stays fairly vertical',
      'Push through the whole front foot to stand',
    ],
    progression: 'Hold dumbbells or a backpack; slow the lowering to 3 seconds.',
    regression: 'Split squat with the back foot on the floor.',
    bodyAreas: ['knee'],
  },
  {
    id: 'split-squat',
    name: 'Split Squat',
    alternatives: [],
    cues: [
      'Long stance, hips square',
      'Lower until the back knee nearly touches the floor',
      'Control the descent; drive up through the front foot',
    ],
    progression: 'Elevate the rear foot (RFESS) or add load.',
    regression: 'Hold a support for balance and reduce depth.',
    bodyAreas: ['knee'],
  },
  {
    id: 'step-up',
    name: 'Step-Up',
    requiresAny: ['box', 'bench'],
    alternatives: ['reverse-lunge'],
    cues: [
      'Box at roughly knee height',
      'Whole foot on the box; drive through the heel',
      'Do not push off the back leg',
    ],
    progression: 'Hold dumbbells or increase box height slightly.',
    regression: 'Lower step height.',
    bodyAreas: ['knee'],
  },
  {
    id: 'reverse-lunge',
    name: 'Reverse Lunge',
    alternatives: [],
    cues: ['Step back long', 'Front knee stable over the foot', 'Stand up through the front leg'],
    progression: 'Add load or a deficit.',
    regression: 'Shorter range; hold a support.',
    bodyAreas: ['knee'],
  },

  // ---- Hinge pattern ----
  {
    id: 'trap-bar-deadlift',
    name: 'Trap-Bar Deadlift',
    requiresAll: ['trap-bar'],
    alternatives: ['rdl', 'db-rdl', 'single-leg-rdl'],
    cues: [
      'Hips back, chest up, flat back',
      'Push the floor away — legs and hips together',
      'Stand tall; do not lean back at the top',
    ],
    progression: 'Add 5 kg when all reps are at or below the target effort.',
    regression: 'Raise the handles or use the high handles.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'rdl',
    name: 'Romanian Deadlift',
    requiresAll: ['barbell'],
    alternatives: ['db-rdl', 'single-leg-rdl'],
    cues: [
      'Soft knees; push the hips back',
      'Bar stays close to the legs',
      'Stop when you feel a strong hamstring stretch, back flat',
    ],
    progression: 'Add load in small steps; keep the 2–3 s lowering.',
    regression: 'Dumbbell RDL with reduced range.',
    bodyAreas: ['hamstring', 'lower-back'],
  },
  {
    id: 'db-rdl',
    name: 'Dumbbell Romanian Deadlift',
    requiresAny: ['dumbbells', 'kettlebell'],
    alternatives: ['single-leg-rdl'],
    cues: ['Hips back, flat back', 'Weights slide down the thighs', 'Squeeze the glutes to stand'],
    progression: 'Heavier dumbbells or single-leg version.',
    regression: 'Reduce range to just below the knee.',
    bodyAreas: ['hamstring', 'lower-back'],
  },
  {
    id: 'single-leg-rdl',
    name: 'Single-Leg RDL',
    alternatives: [],
    cues: [
      'Hips stay square to the floor',
      'Reach the back leg long as the chest lowers',
      'Slight bend in the standing knee',
    ],
    progression: 'Hold a weight in the opposite hand.',
    regression: 'Hold a support or keep the back toe lightly on the floor.',
    bodyAreas: ['hamstring'],
  },
  {
    id: 'hip-thrust',
    name: 'Barbell Hip Thrust',
    requiresAll: ['barbell', 'bench'],
    alternatives: ['db-hip-thrust', 'single-leg-glute-bridge'],
    cues: ['Upper back on the bench', 'Chin tucked; ribs down', 'Lock out with the glutes, pause 1 s'],
    progression: 'Add load; keep the pause at the top.',
    regression: 'Glute bridge from the floor.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'db-hip-thrust',
    name: 'Dumbbell Hip Thrust',
    requiresAny: ['dumbbells', 'kettlebell'],
    alternatives: ['single-leg-glute-bridge'],
    cues: ['Weight on the hips', 'Drive through the heels', 'Pause at the top'],
    progression: 'Heavier weight or single-leg.',
    regression: 'Bodyweight glute bridge.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'single-leg-glute-bridge',
    name: 'Single-Leg Glute Bridge',
    alternatives: [],
    cues: ['Heel close to the hips', 'Keep the pelvis level', 'Pause 2 s at the top'],
    progression: 'Shoulders elevated on a bench or chair.',
    regression: 'Two-leg glute bridge.',
    bodyAreas: [],
  },

  // ---- Injury-risk reduction ----
  {
    id: 'nordic',
    name: 'Nordic Hamstring Curl',
    alternatives: [],
    cues: [
      'Partner holds your ankles, or anchor under something heavy',
      'Straight line from knees to head; lower as slowly as you can',
      'Catch yourself with your hands; use your arms to push back up',
    ],
    progression: 'Lower more slowly and further before catching yourself.',
    regression: 'Reduce range, or use a band around the chest for assistance.',
    bodyAreas: ['hamstring', 'knee'],
  },
  {
    id: 'copenhagen',
    name: 'Copenhagen Plank',
    alternatives: [],
    cues: [
      'Top leg on a bench (knee for short lever, ankle for long lever)',
      'Lift the hips into a straight line',
      'Breathe steadily; stop if you feel sharp groin pain',
    ],
    progression: 'Move support from the knee to the ankle (long lever).',
    regression: 'Short lever (knee on bench) and shorter holds.',
    bodyAreas: ['groin'],
  },
  {
    id: 'soleus-raise',
    name: 'Bent-Knee Calf Raise',
    alternatives: [],
    cues: ['Knees bent, full range', 'Pause at the top', '2–3 s lowering'],
    progression: 'Hold a dumbbell or go single-leg.',
    regression: 'Two legs, bodyweight, partial range.',
    bodyAreas: ['ankle'],
  },
  {
    id: 'calf-raise',
    name: 'Single-Leg Calf Raise',
    alternatives: [],
    cues: ['Straight knee, full range', 'Pause at the top', 'Control down'],
    progression: 'Hold a dumbbell.',
    regression: 'Two legs.',
    bodyAreas: ['ankle'],
  },

  // ---- Power & plyometrics ----
  {
    id: 'box-jump',
    name: 'Box Jump',
    requiresAll: ['box'],
    alternatives: ['cmj'],
    cues: ['Quick dip and explode', 'Land softly, hips back', 'Step down — never jump down'],
    progression: 'Add a pause before take-off or progress to single-leg landings.',
    regression: 'Lower box; focus on the landing.',
    bodyAreas: ['knee', 'ankle'],
  },
  {
    id: 'cmj',
    name: 'Countermovement Jump',
    alternatives: [],
    cues: ['Fast dip, explode up', 'Arms drive hard', 'Stick a quiet landing for 2 s'],
    progression: 'Continuous jumps with minimal ground contact.',
    regression: 'Snap-downs and landing holds only.',
    bodyAreas: ['knee', 'ankle'],
  },
  {
    id: 'trap-bar-jump',
    name: 'Trap-Bar Jump',
    requiresAll: ['trap-bar'],
    alternatives: ['kb-swing', 'cmj'],
    cues: ['Light load (about 20–30% of your deadlift)', 'Jump as high as you can', 'Absorb the landing, reset each rep'],
    progression: 'Small load increases only if jump height is maintained.',
    regression: 'Bodyweight countermovement jump.',
    bodyAreas: ['knee', 'lower-back'],
  },
  {
    id: 'kb-swing',
    name: 'Kettlebell Swing',
    requiresAny: ['kettlebell', 'dumbbells'],
    alternatives: ['cmj'],
    cues: ['Hinge, do not squat', 'Snap the hips — arms just guide the bell', 'Bell floats to chest height'],
    progression: 'Heavier bell; keep the snap.',
    regression: 'Hip hinge drill with a dowel.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'broad-jump',
    name: 'Broad Jump',
    alternatives: [],
    cues: ['Swing the arms and jump forward', 'Land balanced and hold', 'Walk back; full reset each rep'],
    progression: 'Add a lateral (skater) bound variation.',
    regression: 'Shorter jumps focusing on the landing.',
    bodyAreas: ['knee', 'ankle'],
  },
  {
    id: 'pogo',
    name: 'Pogo Hops',
    alternatives: [],
    cues: ['Stiff ankles, quick contacts', 'Stay tall', 'Bounce off the balls of the feet'],
    progression: 'Single-leg pogos.',
    regression: 'Low, slower hops.',
    bodyAreas: ['ankle'],
  },
  {
    id: 'snap-down',
    name: 'Snap-Down Landing',
    alternatives: [],
    cues: ['Rise on toes with arms up', 'Snap into an athletic landing', 'Hold 2 s — knees over toes'],
    progression: 'Drop landing from a low box.',
    regression: 'Slow descent into the landing position.',
    bodyAreas: ['knee'],
  },
  {
    id: 'mb-rotational-throw',
    name: 'Med-Ball Rotational Throw',
    requiresAll: ['medicine-ball'],
    alternatives: ['cable-woodchop', 'band-woodchop', 'side-plank-rotation'],
    cues: ['Side-on to a wall', 'Load the back hip, then rotate hard', 'Throw through the ball; both sides'],
    progression: 'Step-in throw for more speed.',
    regression: 'Half-kneeling throw.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'mb-chest-pass',
    name: 'Med-Ball Chest Pass',
    requiresAll: ['medicine-ball'],
    alternatives: ['plyo-push-up'],
    cues: ['Explosive push from the chest', 'Step in as you throw', 'Catch, reset, repeat'],
    progression: 'Heavier ball or standing split stance.',
    regression: 'Lighter ball, kneeling.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'push-press',
    name: 'Push Press',
    requiresAll: ['barbell', 'squat-rack'],
    alternatives: ['db-push-press', 'plyo-push-up'],
    cues: ['Short, quick dip', 'Drive with the legs, finish with the arms', 'Lock out overhead, ribs down'],
    progression: 'Add load while keeping the bar speed fast.',
    regression: 'Strict press with a lighter load.',
    bodyAreas: ['shoulder', 'lower-back'],
  },
  {
    id: 'db-push-press',
    name: 'Dumbbell Push Press',
    requiresAny: ['dumbbells', 'kettlebell'],
    alternatives: ['plyo-push-up'],
    cues: ['Dumbbells at the shoulders', 'Dip and drive', 'Finish with arms locked'],
    progression: 'Heavier dumbbells.',
    regression: 'Seated dumbbell press.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'plyo-push-up',
    name: 'Explosive Push-Up',
    alternatives: [],
    cues: ['Lower under control', 'Push so the hands leave the floor', 'Land softly'],
    progression: 'Clap push-up.',
    regression: 'Hands elevated on a bench.',
    bodyAreas: ['shoulder'],
  },

  // ---- Upper body ----
  {
    id: 'bench-press',
    name: 'Bench Press',
    requiresAll: ['barbell', 'bench', 'squat-rack'],
    alternatives: ['db-bench', 'push-up'],
    cues: ['Shoulder blades back and down', 'Bar to lower chest, forearms vertical', 'Feet planted; press up and slightly back'],
    progression: 'Add 2.5 kg when all reps are at or below the target effort.',
    regression: 'Dumbbell bench press or floor press.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'db-bench',
    name: 'Dumbbell Bench Press',
    requiresAll: ['dumbbells'],
    alternatives: ['push-up'],
    cues: ['Elbows about 45° from the body', 'Lower to chest level', 'Press together at the top'],
    progression: 'Heavier dumbbells.',
    regression: 'Floor press.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'push-up',
    name: 'Push-Up',
    alternatives: [],
    cues: ['Rigid plank from head to heels', 'Chest to fist height from the floor', 'Elbows angled back'],
    progression: 'Feet elevated or add a backpack.',
    regression: 'Hands on a bench.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'chin-up',
    name: 'Chin-Up',
    requiresAll: ['pull-up-bar'],
    alternatives: ['db-row', 'inverted-row'],
    cues: ['Start from a dead hang', 'Pull your chest to the bar', 'Lower for 2–3 s'],
    progression: 'Add weight with a belt or backpack.',
    regression: 'Band-assisted chin-up or slow negatives.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'db-row',
    name: 'Single-Arm Dumbbell Row',
    requiresAny: ['dumbbells', 'kettlebell'],
    alternatives: ['inverted-row'],
    cues: ['Hand and knee on a bench, flat back', 'Pull the elbow to the hip', 'Pause, then lower'],
    progression: 'Heavier dumbbell.',
    regression: 'Lighter dumbbell, supported chest.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'inverted-row',
    name: 'Inverted Row',
    alternatives: [],
    cues: ['Under a sturdy bar or table edge', 'Body straight, pull chest up', 'Squeeze shoulder blades together'],
    progression: 'Feet elevated.',
    regression: 'Bend the knees or raise the bar height.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'band-external-rotation',
    name: 'Band External Rotation',
    requiresAny: ['bands', 'cable'],
    alternatives: ['prone-ytw'],
    cues: ['Elbow tucked at your side', 'Rotate out slowly', 'Control the return'],
    progression: 'Heavier band or 90/90 position.',
    regression: 'Lighter band.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'prone-ytw',
    name: 'Prone Y-T-W Raises',
    alternatives: [],
    cues: ['Lie face down, thumbs up', 'Lift arms into Y, T then W shapes', 'Squeeze shoulder blades'],
    progression: 'Hold light plates.',
    regression: 'Smaller range.',
    bodyAreas: ['shoulder'],
  },

  // ---- Trunk ----
  {
    id: 'pallof-press',
    name: 'Pallof Press',
    requiresAny: ['cable', 'bands'],
    alternatives: ['dead-bug'],
    cues: ['Side-on to the anchor', 'Press straight out — resist rotation', 'Hold 2 s at arm’s length'],
    progression: 'Half-kneeling or heavier band.',
    regression: 'Shorter hold, lighter band.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'cable-woodchop',
    name: 'Cable Woodchop',
    requiresAll: ['cable'],
    alternatives: ['band-woodchop', 'side-plank-rotation'],
    cues: ['Rotate through the hips and trunk', 'Arms stay long', 'Fast out, controlled back'],
    progression: 'Increase speed or load.',
    regression: 'Half-kneeling, slower.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'band-woodchop',
    name: 'Band Woodchop',
    requiresAll: ['bands'],
    alternatives: ['side-plank-rotation'],
    cues: ['Rotate through the hips', 'Arms long', 'Control the return'],
    progression: 'Heavier band.',
    regression: 'Lighter band, smaller range.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'side-plank-rotation',
    name: 'Side Plank with Rotation',
    alternatives: [],
    cues: ['Straight line head to heels', 'Thread the top arm under, then open up', 'Hips stay high'],
    progression: 'Hold a light weight.',
    regression: 'Knees down.',
    bodyAreas: ['shoulder'],
  },
  {
    id: 'dead-bug',
    name: 'Dead Bug',
    alternatives: [],
    cues: ['Lower back pressed to the floor', 'Extend opposite arm and leg slowly', 'Exhale fully on each rep'],
    progression: 'Hold a light weight or band.',
    regression: 'Legs only.',
    bodyAreas: [],
  },
  {
    id: 'side-plank',
    name: 'Side Plank',
    alternatives: [],
    cues: ['Elbow under the shoulder', 'Hips high, body straight', 'Breathe'],
    progression: 'Top leg raised.',
    regression: 'Knees down.',
    bodyAreas: [],
  },

  // ---- Plyometric progressions ----
  {
    id: 'lateral-hop-stick',
    name: 'Lateral Hop & Stick',
    alternatives: [],
    cues: ['Small hop sideways onto one leg', 'Stick the landing for 2 s — knee over toes', 'Quiet, controlled landing'],
    progression: 'Increase hop distance, then move to lateral bounds.',
    regression: 'Two-footed lateral hops.',
    bodyAreas: ['knee', 'ankle', 'groin'],
  },
  {
    id: 'lateral-bound',
    name: 'Lateral Bound',
    alternatives: [],
    cues: ['Push hard off the outside leg', 'Land on the opposite leg and stick', 'Hips stay level'],
    progression: 'Continuous bounds with a short stick.',
    regression: 'Lateral hop & stick.',
    bodyAreas: ['knee', 'ankle', 'groin'],
  },
  {
    id: 'hurdle-hop',
    name: 'Low Hurdle Hops',
    alternatives: [],
    cues: ['Low hurdles or cones (15–30 cm)', 'Short, stiff ground contacts', 'Stay tall; arms drive'],
    progression: 'Slightly higher hurdles or more hurdles per rep.',
    regression: 'Pogo hops over a line.',
    bodyAreas: ['ankle', 'knee'],
  },
  {
    id: 'drop-jump',
    name: 'Drop Jump (low box)',
    requiresAll: ['box'],
    alternatives: ['hurdle-hop'],
    cues: ['Step off a 20–30 cm box', 'Land and rebound as quickly as possible', 'Full reset between reps'],
    progression: 'Only for experienced athletes: keep box low, focus on short contacts.',
    regression: 'Pogo hops or low hurdle hops.',
    bodyAreas: ['knee', 'ankle'],
  },
  {
    id: 'single-leg-bound',
    name: 'Single-Leg Bound',
    alternatives: [],
    cues: ['Hop forward on one leg, stick the landing', 'Drive the free knee', 'Same leg 3 times, then switch'],
    progression: 'Continuous bounds with minimal pause.',
    regression: 'Single-leg hop & stick in place.',
    bodyAreas: ['knee', 'ankle', 'hamstring'],
  },

  // ---- Additional strength ----
  {
    id: 'single-leg-hamstring-bridge',
    name: 'Single-Leg Hamstring Bridge',
    alternatives: [],
    cues: ['Heel on a bench or step, knee slightly bent', 'Drive the hips up through the heel', 'Lower slowly'],
    progression: 'Straighter knee or longer pause at the top.',
    regression: 'Both legs on the bench.',
    bodyAreas: ['hamstring'],
  },
  {
    id: 'farmer-carry',
    name: 'Farmer’s Carry',
    requiresAny: ['dumbbells', 'kettlebell', 'trap-bar'],
    alternatives: ['side-plank'],
    cues: ['Heavy weights at your sides', 'Tall posture, short quick steps', 'Grip hard — don’t let the weights swing'],
    progression: 'Heavier load or a longer distance.',
    regression: 'Lighter load, shorter carry.',
    bodyAreas: ['lower-back'],
  },
  {
    id: 'lateral-lunge',
    name: 'Lateral Lunge',
    alternatives: [],
    cues: ['Step wide, sit back into one hip', 'Other leg straight, foot flat', 'Push back to the start'],
    progression: 'Hold a dumbbell at your chest.',
    regression: 'Shorter step, reduced depth.',
    bodyAreas: ['groin', 'knee'],
  },

  // ---- Recovery ----
  {
    id: 'easy-bike',
    name: 'Easy Bike or Walk',
    alternatives: [],
    cues: ['Very easy — nose breathing', 'Loosen up the legs', 'Brisk walk if no bike is available'],
    progression: 'Not required — keep it easy.',
    regression: 'Shorter duration.',
    bodyAreas: [],
  },
  {
    id: 'mobility-flow',
    name: 'Mobility Flow',
    alternatives: [],
    cues: ['90/90 hip switches, couch stretch, thoracic rotations', 'Slow, controlled breathing', 'Never force a stretch into pain'],
    progression: 'Longer holds.',
    regression: 'Fewer positions.',
    bodyAreas: [],
  },
];

export const EXERCISES: Record<string, Exercise> = Object.fromEntries(list.map((e) => [e.id, e]));

export function canPerform(exercise: Exercise, equipment: readonly Equipment[]): boolean {
  const all = exercise.requiresAll ?? [];
  const any = exercise.requiresAny ?? [];
  return all.every((e) => equipment.includes(e)) && (any.length === 0 || any.some((e) => equipment.includes(e)));
}

/**
 * Returns the preferred exercise if possible, otherwise the first viable
 * alternative. Always returns something because chains end in bodyweight.
 */
export function resolveExercise(
  id: string,
  equipment: readonly Equipment[],
): { exercise: Exercise; substituted: boolean } {
  const preferred = EXERCISES[id];
  if (!preferred) throw new Error(`Unknown exercise: ${id}`);
  if (canPerform(preferred, equipment)) return { exercise: preferred, substituted: false };
  for (const altId of preferred.alternatives) {
    const alt = EXERCISES[altId];
    if (alt && canPerform(alt, equipment)) return { exercise: alt, substituted: true };
  }
  throw new Error(`No viable alternative for ${id}`);
}

export function equipmentNeeded(exercise: Exercise, available: readonly Equipment[]): Equipment[] {
  const any = exercise.requiresAny ?? [];
  const chosenAny = any.find((e) => available.includes(e));
  return [...(exercise.requiresAll ?? []), ...(chosenAny ? [chosenAny] : [])];
}
