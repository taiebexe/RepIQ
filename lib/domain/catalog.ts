const MUSCLE_GROUP_MAP: Record<string, string> = {
  // Chest
  'Bench Press (Barbell)': 'Chest',
  'Bench Press (Dumbbell)': 'Chest',
  'Incline Bench Press (Barbell)': 'Chest',
  'Incline Bench Press (Dumbbell)': 'Chest',
  'Decline Bench Press (Barbell)': 'Chest',
  'Chest Fly (Dumbbell)': 'Chest',
  'Chest Fly (Cable)': 'Chest',
  'Cable Fly': 'Chest',
  'Push Up': 'Chest',
  'Chest Dip': 'Chest',
  'Pec Deck (Machine)': 'Chest',
  // Back
  'Deadlift (Barbell)': 'Back',
  'Pull Up': 'Back',
  'Chin Up': 'Back',
  'Barbell Row': 'Back',
  'Bent Over Row (Barbell)': 'Back',
  'Bent Over Row (Dumbbell)': 'Back',
  'Cable Row (Machine)': 'Back',
  'Lat Pulldown (Cable)': 'Back',
  'Lat Pulldown': 'Back',
  'T-Bar Row': 'Back',
  'Dumbbell Row': 'Back',
  'Seated Cable Row': 'Back',
  'Seated Row (Machine)': 'Back',
  'Cable Row': 'Back',
  // Legs
  'Squat (Barbell)': 'Legs',
  'Back Squat (Barbell)': 'Legs',
  'Front Squat (Barbell)': 'Legs',
  'Leg Press': 'Legs',
  'Leg Press (Machine)': 'Legs',
  'Romanian Deadlift (Barbell)': 'Legs',
  'Romanian Deadlift (Dumbbell)': 'Legs',
  'Romanian Deadlift': 'Legs',
  'Leg Curl (Machine)': 'Legs',
  'Leg Extension (Machine)': 'Legs',
  'Lunge (Dumbbell)': 'Legs',
  'Lunge (Barbell)': 'Legs',
  'Hack Squat': 'Legs',
  'Hack Squat (Machine)': 'Legs',
  'Bulgarian Split Squat': 'Legs',
  'Calf Raise': 'Legs',
  'Calf Raise (Machine)': 'Legs',
  'Standing Calf Raise': 'Legs',
  'Hip Thrust (Barbell)': 'Legs',
  // Shoulders
  'Overhead Press (Barbell)': 'Shoulders',
  'Overhead Press (Dumbbell)': 'Shoulders',
  'Shoulder Press (Dumbbell)': 'Shoulders',
  'Shoulder Press (Machine)': 'Shoulders',
  'Lateral Raise (Dumbbell)': 'Shoulders',
  'Lateral Raise (Cable)': 'Shoulders',
  'Face Pull': 'Shoulders',
  'Face Pull (Cable)': 'Shoulders',
  'Arnold Press (Dumbbell)': 'Shoulders',
  'Front Raise (Dumbbell)': 'Shoulders',
  'Rear Delt Fly (Dumbbell)': 'Shoulders',
  'Rear Delt Fly (Machine)': 'Shoulders',
  // Arms
  'Bicep Curl (Barbell)': 'Arms',
  'Bicep Curl (Dumbbell)': 'Arms',
  'Hammer Curl (Dumbbell)': 'Arms',
  'Tricep Pushdown (Cable)': 'Arms',
  'Tricep Pushdown': 'Arms',
  'Skull Crusher (Barbell)': 'Arms',
  'Tricep Dip': 'Arms',
  'Preacher Curl (Barbell)': 'Arms',
  'Preacher Curl (Dumbbell)': 'Arms',
  'Cable Bicep Curl': 'Arms',
  'Concentration Curl (Dumbbell)': 'Arms',
  'Tricep Extension (Cable)': 'Arms',
  'Tricep Extension (Dumbbell)': 'Arms',
  'Overhead Tricep Extension (Dumbbell)': 'Arms',
  'Overhead Tricep Extension (Cable)': 'Arms',
  // Core
  'Plank': 'Core',
  'Crunch': 'Core',
  'Ab Wheel': 'Core',
  'Hanging Leg Raise': 'Core',
  'Russian Twist': 'Core',
  'Cable Crunch': 'Core',
  'Sit Up': 'Core',
}

export function getMuscleGroup(exercise: { title: string; muscle_group?: string }): string {
  // Prefer the API-provided muscle group if available
  if (exercise.muscle_group) {
    const mg = exercise.muscle_group.toLowerCase()
    if (mg.includes('chest') || mg.includes('pec')) return 'Chest'
    if (mg.includes('back') || mg.includes('lat') || mg.includes('trap')) return 'Back'
    if (mg.includes('quad') || mg.includes('hamstring') || mg.includes('glute') || mg.includes('calf') || mg.includes('leg')) return 'Legs'
    if (mg.includes('shoulder') || mg.includes('delt')) return 'Shoulders'
    if (mg.includes('bicep') || mg.includes('tricep') || mg.includes('forearm') || mg.includes('arm')) return 'Arms'
    if (mg.includes('ab') || mg.includes('core') || mg.includes('oblique')) return 'Core'
  }
  // Fallback to title map
  if (MUSCLE_GROUP_MAP[exercise.title]) return MUSCLE_GROUP_MAP[exercise.title]
  // Fuzzy match: check if any key is contained in the title
  const titleLower = exercise.title.toLowerCase()
  for (const [key, group] of Object.entries(MUSCLE_GROUP_MAP)) {
    if (titleLower.includes(key.toLowerCase().split(' (')[0].toLowerCase())) {
      return group
    }
  }
  return 'Other'
}

