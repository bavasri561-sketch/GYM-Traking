// Built-in selection catalogue; coaching instructions remain trainer-authored.
const entry = (name, muscle_group, equipment, difficulty = 'Beginner') => ({
  name, muscle_group, equipment, difficulty, instructions: ''
});

export const EXERCISE_CATALOG = [
  entry('Bodyweight Squat', 'Legs', 'Bodyweight'),
  entry('Goblet Squat', 'Legs', 'Dumbbells'),
  entry('Barbell Squat', 'Legs', 'Barbell', 'Intermediate'),
  entry('Leg Press', 'Legs', 'Leg Press Machine'),
  entry('Leg Curl', 'Hamstrings', 'Leg Curl Machine'),
  entry('Leg Extension', 'Quadriceps', 'Leg Extension Machine'),
  entry('Walking Lunge', 'Legs', 'Bodyweight'),
  entry('Bulgarian Split Squat', 'Legs', 'Dumbbells', 'Intermediate'),
  entry('Reverse Lunge', 'Legs', 'Bodyweight'),
  entry('Step-Up', 'Legs', 'Step / Bench'),
  entry('Glute Bridge', 'Glutes', 'Bodyweight'),
  entry('Standing Calf Raise', 'Calves', 'Bodyweight'),
  entry('Dumbbell Bench Press', 'Chest', 'Dumbbells'),
  entry('Barbell Bench Press', 'Chest', 'Barbell', 'Intermediate'),
  entry('Incline Push-Up', 'Chest', 'Step / Bench'),
  entry('Push-Up', 'Chest', 'Bodyweight'),
  entry('Dumbbell Fly', 'Chest', 'Dumbbells', 'Intermediate'),
  entry('Lat Pulldown', 'Back', 'Cable Machine'),
  entry('Seated Cable Row', 'Back', 'Cable Machine'),
  entry('One-Arm Dumbbell Row', 'Back', 'Dumbbells'),
  entry('Deadlift', 'Back / Posterior Chain', 'Barbell', 'Advanced'),
  entry('Dumbbell Shoulder Press', 'Shoulders', 'Dumbbells'),
  entry('Dumbbell Lateral Raise', 'Shoulders', 'Dumbbells'),
  entry('Dumbbell Biceps Curl', 'Biceps', 'Dumbbells'),
  entry('Hammer Curl', 'Biceps', 'Dumbbells'),
  entry('Triceps Pushdown', 'Triceps', 'Cable Machine'),
  entry('Overhead Triceps Extension', 'Triceps', 'Dumbbells'),
  entry('Bird Dog', 'Core', 'Exercise Mat'),
  entry('Dead Bug', 'Core', 'Exercise Mat'),
  entry('Plank', 'Core', 'Exercise Mat'),
  entry('Kettlebell Swing', 'Full Body', 'Kettlebell', 'Intermediate'),
  entry('Resistance Band Row', 'Back', 'Resistance Bands'),
  entry('Stationary Bike', 'Cardio', 'Exercise Bike'),
  entry('Treadmill Walk', 'Cardio', 'Treadmill')
];
