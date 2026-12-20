// Draft programmes for trainer review; zero load means no external weight
// has been prescribed. Trainers must adjust loads and volumes individually.
const row = (exercise_name, sets, reps, day_of_week, notes) => ({
  exercise_name, sets, reps, weight_lbs: 0, day_of_week, notes
});

export const WORKOUT_DAYS = [
  'Monday (Full Body)', 'Wednesday (Full Body)', 'Friday (Full Body)',
  'Monday (Push)', 'Wednesday (Pull)', 'Friday (Legs)',
  'Monday (Upper)', 'Tuesday (Lower)', 'Thursday (Upper)', 'Friday (Lower)',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  'General Conditioning'
];

export const WORKOUT_TEMPLATES = [
  {
    id: 'beginner', label: 'Beginner', name: 'Beginner Full Body',
    description: 'Three-day foundational programme with controlled repetitions and recovery days. Review technique and choose appropriate loads before assignment.',
    exercises: [
      row('Goblet Squat', 2, 10, 'Monday (Full Body)', 'Use comfortable range; review technique.'),
      row('Dumbbell Bench Press', 2, 10, 'Monday (Full Body)', 'Control each repetition.'),
      row('Seated Cable Row', 2, 12, 'Monday (Full Body)', 'Keep the movement controlled.'),
      row('Leg Press', 2, 10, 'Wednesday (Full Body)', 'Choose a comfortable range.'),
      row('Lat Pulldown', 2, 10, 'Wednesday (Full Body)', 'Avoid swinging.'),
      row('Dumbbell Shoulder Press', 2, 10, 'Wednesday (Full Body)', 'Use a manageable load.'),
      row('Bodyweight Squat', 2, 12, 'Friday (Full Body)', 'Keep movement balanced.'),
      row('Incline Push-Up', 2, 10, 'Friday (Full Body)', 'Choose an appropriate incline.'),
      row('Glute Bridge', 2, 12, 'Friday (Full Body)', 'Pause gently at the top.')
    ]
  },
  {
    id: 'strength', label: 'Strength', name: 'Strength Builder',
    description: 'Three-day strength-focused programme with compound lifts and accessory movements. Set loads after evaluating the member’s experience and technique.',
    exercises: [
      row('Barbell Bench Press', 3, 5, 'Monday (Push)', 'Confirm safe setup and spotting.'),
      row('Dumbbell Shoulder Press', 3, 8, 'Monday (Push)', 'Use controlled repetitions.'),
      row('Triceps Pushdown', 2, 10, 'Monday (Push)', 'Keep elbows steady.'),
      row('Deadlift', 3, 5, 'Wednesday (Pull)', 'Trainer to review lifting form.'),
      row('Lat Pulldown', 3, 8, 'Wednesday (Pull)', 'Avoid momentum.'),
      row('Seated Cable Row', 3, 8, 'Wednesday (Pull)', 'Control the return.'),
      row('Barbell Squat', 3, 5, 'Friday (Legs)', 'Use safeties and appropriate depth.'),
      row('Leg Press', 3, 8, 'Friday (Legs)', 'Set up the machine first.'),
      row('Standing Calf Raise', 2, 12, 'Friday (Legs)', 'Move smoothly.')
    ]
  },
  {
    id: 'hypertrophy', label: 'Muscle Building', name: 'Push Pull Legs – Muscle Building',
    description: 'Three-day resistance training draft organised by push, pull and leg muscle groups. Adjust exercise selection, load and recovery for the member.',
    exercises: [
      row('Dumbbell Bench Press', 3, 10, 'Monday (Push)', ''),
      row('Dumbbell Shoulder Press', 3, 10, 'Monday (Push)', ''),
      row('Dumbbell Lateral Raise', 2, 12, 'Monday (Push)', ''),
      row('Triceps Pushdown', 2, 12, 'Monday (Push)', ''),
      row('Lat Pulldown', 3, 10, 'Wednesday (Pull)', ''),
      row('Seated Cable Row', 3, 12, 'Wednesday (Pull)', ''),
      row('Dumbbell Biceps Curl', 2, 12, 'Wednesday (Pull)', ''),
      row('Goblet Squat', 3, 10, 'Friday (Legs)', ''),
      row('Leg Press', 3, 12, 'Friday (Legs)', ''),
      row('Leg Curl', 2, 12, 'Friday (Legs)', ''),
      row('Standing Calf Raise', 2, 12, 'Friday (Legs)', '')
    ]
  },
  {
    id: 'upper-lower', label: 'Upper / Lower', name: 'Upper and Lower Body Split',
    description: 'Four-day draft alternating upper and lower body sessions. Confirm the member’s training experience, recovery and appropriate weights.',
    exercises: [
      row('Dumbbell Bench Press', 3, 10, 'Monday (Upper)', ''),
      row('Seated Cable Row', 3, 10, 'Monday (Upper)', ''),
      row('Dumbbell Shoulder Press', 2, 10, 'Monday (Upper)', ''),
      row('Goblet Squat', 3, 10, 'Tuesday (Lower)', ''),
      row('Glute Bridge', 3, 12, 'Tuesday (Lower)', ''),
      row('Leg Curl', 2, 12, 'Tuesday (Lower)', ''),
      row('Lat Pulldown', 3, 10, 'Thursday (Upper)', ''),
      row('Incline Push-Up', 3, 10, 'Thursday (Upper)', ''),
      row('Dumbbell Biceps Curl', 2, 12, 'Thursday (Upper)', ''),
      row('Leg Press', 3, 10, 'Friday (Lower)', ''),
      row('Reverse Lunge', 2, 8, 'Friday (Lower)', ''),
      row('Standing Calf Raise', 2, 12, 'Friday (Lower)', '')
    ]
  },
  {
    id: 'conditioning', label: 'General Fitness', name: 'General Fitness & Conditioning',
    description: 'Three-day bodyweight and light resistance draft focused on movement quality and general fitness. Adapt repetitions and rest to the member.',
    exercises: [
      row('Bodyweight Squat', 2, 10, 'Monday (Full Body)', ''),
      row('Incline Push-Up', 2, 8, 'Monday (Full Body)', ''),
      row('Bird Dog', 2, 8, 'Monday (Full Body)', 'Reps per side.'),
      row('Reverse Lunge', 2, 8, 'Wednesday (Full Body)', 'Reps per side.'),
      row('Seated Cable Row', 2, 10, 'Wednesday (Full Body)', ''),
      row('Glute Bridge', 2, 12, 'Wednesday (Full Body)', ''),
      row('Step-Up', 2, 8, 'Friday (Full Body)', 'Reps per side; use a stable step.'),
      row('Incline Push-Up', 2, 8, 'Friday (Full Body)', ''),
      row('Dead Bug', 2, 8, 'Friday (Full Body)', 'Reps per side.')
    ]
  }
];

export const DEFAULT_WORKOUT = WORKOUT_TEMPLATES[0];
export const copyExercises = template => template.exercises.map(ex => ({ ...ex }));
