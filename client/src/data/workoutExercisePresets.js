import { WORKOUT_TEMPLATES, WORKOUT_DAYS } from './workoutTemplates.js';

// These are editable administrative starting values, not individualized prescriptions.
// A zero load means the trainer has not prescribed an external weight.
const preset = (name, group, sets, reps, notes) => ({ name, group, sets, reps, notes });
export const ROUTINE_PRESETS = [
  preset('Bodyweight Squat', 'Legs', 2, 12, 'Keep movement balanced.'),
  preset('Goblet Squat', 'Legs', 2, 10, 'Use comfortable range; review technique.'),
  preset('Barbell Squat', 'Legs', 3, 5, 'Use safeties and review technique.'),
  preset('Leg Press', 'Legs', 2, 10, 'Set up the machine first.'),
  preset('Leg Curl', 'Legs', 2, 12, 'Control the return.'),
  preset('Leg Extension', 'Legs', 2, 12, 'Use a comfortable range.'),
  preset('Walking Lunge', 'Legs', 2, 8, 'Reps per side.'),
  preset('Bulgarian Split Squat', 'Legs', 2, 8, 'Reps per side; check balance.'),
  preset('Reverse Lunge', 'Legs', 2, 8, 'Reps per side.'),
  preset('Step-Up', 'Legs', 2, 8, 'Reps per side; use a stable step.'),
  preset('Glute Bridge', 'Legs', 2, 12, 'Control each repetition.'),
  preset('Standing Calf Raise', 'Legs', 2, 12, 'Move smoothly.'),
  preset('Dumbbell Bench Press', 'Chest', 2, 10, 'Control each repetition.'),
  preset('Barbell Bench Press', 'Chest', 3, 5, 'Confirm safe setup and spotting.'),
  preset('Incline Push-Up', 'Chest', 2, 10, 'Choose an appropriate incline.'),
  preset('Push-Up', 'Chest', 2, 8, 'Review technique before assignment.'),
  preset('Dumbbell Fly', 'Chest', 2, 10, 'Use a comfortable range.'),
  preset('Lat Pulldown', 'Back', 2, 10, 'Avoid swinging.'),
  preset('Seated Cable Row', 'Back', 2, 12, 'Control the return.'),
  preset('One-Arm Dumbbell Row', 'Back', 2, 10, 'Reps per side.'),
  preset('Deadlift', 'Back', 3, 5, 'Trainer to review lifting form.'),
  preset('Dumbbell Shoulder Press', 'Shoulders', 2, 10, 'Review suitable load.'),
  preset('Dumbbell Lateral Raise', 'Shoulders', 2, 12, 'Avoid momentum.'),
  preset('Dumbbell Biceps Curl', 'Biceps', 2, 12, 'Control each repetition.'),
  preset('Hammer Curl', 'Biceps', 2, 12, 'Control each repetition.'),
  preset('Triceps Pushdown', 'Triceps', 2, 12, 'Keep elbows steady.'),
  preset('Overhead Triceps Extension', 'Triceps', 2, 10, 'Use a comfortable range.'),
  preset('Bird Dog', 'Core', 2, 8, 'Reps per side.'),
  preset('Dead Bug', 'Core', 2, 8, 'Reps per side.'),
  preset('Plank', 'Core', 2, 1, 'Trainer to specify hold duration.'),
  preset('Kettlebell Swing', 'Full Body', 2, 10, 'Trainer to review lifting form.'),
  preset('Resistance Band Row', 'Back', 2, 12, 'Review suitable resistance.'),
  preset('Stationary Bike', 'Cardio', 1, 1, 'Trainer to specify duration and pace.'),
  preset('Treadmill Walk', 'Cardio', 1, 1, 'Trainer to specify duration and pace.')
];

const key = value => String(value ?? '').trim().toLowerCase();

export function getExerciseOptions(library = []) {
  // Preserve the built-in set offline and merge catalogue entries without duplicates.
  const entries = new Map(ROUTINE_PRESETS.map(item => [key(item.name), { ...item }]));
  for (const item of Array.isArray(library) ? library : []) {
    const name = String(item?.name ?? '').trim();
    if (!name) continue;
    const existing = entries.get(key(name));
    entries.set(key(name), {
      ...(existing || {}),
      name: existing?.name || name,
      group: existing?.group || String(item.muscle_group || 'Other'),
      instructions: String(item.instructions || existing?.instructions || '')
    });
  }
  // Include any future programme additions even if not yet in the library.
  for (const template of WORKOUT_TEMPLATES) {
    for (const row of template.exercises) {
      if (!entries.has(key(row.exercise_name))) {
        entries.set(key(row.exercise_name), { name: row.exercise_name, group: 'Other' });
      }
    }
  }
  return [...entries.values()].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

function getDefaultDay(group, templateId) {
  const lower = /legs|hamstrings|quadriceps|glutes|calves|lower/i.test(group);
  const pulling = /back|biceps|pull/i.test(group);
  const pushing = /chest|shoulders|triceps|push/i.test(group);
  if (templateId === 'strength' || templateId === 'hypertrophy') {
    return lower ? 'Friday (Legs)' : pulling ? 'Wednesday (Pull)' : pushing ? 'Monday (Push)' : 'General Conditioning';
  }
  if (templateId === 'upper-lower') {
    return lower ? 'Tuesday (Lower)' : pulling || pushing ? 'Monday (Upper)' : 'General Conditioning';
  }
  return group === 'Cardio' ? 'General Conditioning' : 'Monday (Full Body)';
}

export function getRoutineDefaults(name, templateId, options = getExerciseOptions()) {
  const exercise = options.find(item => key(item.name) === key(name));
  const template = WORKOUT_TEMPLATES.find(item => item.id === templateId);
  const match = template?.exercises.find(row => key(row.exercise_name) === key(name));
  return {
    exercise_name: exercise?.name || String(name || '').trim(),
    sets: match?.sets ?? exercise?.sets ?? 2,
    reps: match?.reps ?? exercise?.reps ?? 10,
    weight_lbs: match?.weight_lbs ?? 0,
    day_of_week: match?.day_of_week ?? getDefaultDay(exercise?.group || 'Other', templateId),
    notes: exercise?.instructions || match?.notes || exercise?.notes || 'Review technique and individual settings before assigning.'
  };
}

export const SET_OPTIONS = Array.from({ length: 10 }, (_, index) => index + 1);
export const REP_OPTIONS = Array.from({ length: 30 }, (_, index) => index + 1);
export const WEIGHT_OPTIONS = [0, 1, 2, 3, 4, 5, ...Array.from({ length: 59 }, (_, index) => (index + 2) * 5)];
export const DAY_OPTIONS = [...WORKOUT_DAYS];
export const NOTE_OPTIONS = [...new Set([
  '',
  'Review technique before assignment.',
  'Control each repetition.',
  'Use a comfortable range.',
  'Review suitable load.',
  'Reps per side.',
  'Confirm safe setup and spotting.',
  'Trainer to review lifting form.',
  'Trainer to specify hold duration.',
  'Trainer to specify duration and pace.',
  'Review technique and individual settings before assigning.',
  ...ROUTINE_PRESETS.map(exercise => exercise.notes),
  ...WORKOUT_TEMPLATES.flatMap(template => template.exercises.map(exercise => exercise.notes))
])];

export function serializeRoutineRows(rows) {
  return rows.map(ex => ({
    exercise_name: String(ex.exercise_name || '').trim(),
    sets: Number(ex.sets),
    reps: Number(ex.reps),
    weight_lbs: Number(ex.weight_lbs || 0),
    day_of_week: ex.day_of_week,
    notes: String(ex.notes || '').trim()
  }));
}
