// Built-in exercises available to every trainer (stored with created_by = NULL).
// Seeded at startup by ensureTrainingSupport(); entries are matched by name, so
// adding a new entry here is enough to make it appear for everyone.
module.exports = [
  // Lower body
  { name: "Back Squat", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Bar on upper back, sit hips down and back to depth, drive up through mid-foot." },
  { name: "Front Squat", category: "Lower Body", equipment: "Barbell", difficulty: "advanced", description: "Bar in front rack, elbows high, torso upright through the squat." },
  { name: "Goblet Squat", category: "Lower Body", equipment: "Dumbbell", difficulty: "beginner", description: "Hold a dumbbell at the chest and squat between the knees." },
  { name: "Deadlift", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Hinge to grip the bar over mid-foot, brace, and stand tall by driving the floor away." },
  { name: "Romanian Deadlift", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Soft knees, push hips back until hamstrings load, then return to standing." },
  { name: "Walking Lunge", category: "Lower Body", equipment: "Dumbbell", difficulty: "beginner", description: "Step forward into a lunge, alternate legs while travelling." },
  { name: "Bulgarian Split Squat", category: "Lower Body", equipment: "Dumbbell", difficulty: "intermediate", description: "Rear foot elevated on a bench, lower the back knee toward the floor." },
  { name: "Leg Press", category: "Lower Body", equipment: "Machine", difficulty: "beginner", description: "Press the sled away without locking the knees at the top." },
  { name: "Hip Thrust", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Upper back on a bench, drive hips up and squeeze glutes at the top." },
  { name: "Leg Curl", category: "Lower Body", equipment: "Machine", difficulty: "beginner", description: "Curl the pad toward the glutes with control." },
  { name: "Leg Extension", category: "Lower Body", equipment: "Machine", difficulty: "beginner", description: "Extend the knees fully and lower slowly." },
  { name: "Standing Calf Raise", category: "Lower Body", equipment: "Machine", difficulty: "beginner", description: "Rise onto the balls of the feet, pause, and lower to a full stretch." },

  // Upper body – push
  { name: "Bench Press", category: "Upper Body Push", equipment: "Barbell", difficulty: "intermediate", description: "Lower the bar to mid-chest with control and press to lockout." },
  { name: "Incline Dumbbell Press", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "beginner", description: "Press dumbbells from upper chest on a 30–45° bench." },
  { name: "Overhead Press", category: "Upper Body Push", equipment: "Barbell", difficulty: "intermediate", description: "Press the bar from the front rack to overhead, ribs down." },
  { name: "Dumbbell Shoulder Press", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "beginner", description: "Seated or standing, press dumbbells overhead." },
  { name: "Push-Up", category: "Upper Body Push", equipment: "Bodyweight", difficulty: "beginner", description: "Hands under shoulders, body in a straight line, chest to the floor." },
  { name: "Dips", category: "Upper Body Push", equipment: "Bodyweight", difficulty: "intermediate", description: "Lower until shoulders are just below elbows, then press up." },
  { name: "Lateral Raise", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "beginner", description: "Raise dumbbells out to the side to shoulder height." },
  { name: "Triceps Pushdown", category: "Upper Body Push", equipment: "Cable", difficulty: "beginner", description: "Elbows pinned to sides, extend the arms fully." },

  // Upper body – pull
  { name: "Pull-Up", category: "Upper Body Pull", equipment: "Bodyweight", difficulty: "intermediate", description: "From a dead hang, pull until the chin clears the bar." },
  { name: "Lat Pulldown", category: "Upper Body Pull", equipment: "Cable", difficulty: "beginner", description: "Pull the bar to upper chest, leading with the elbows." },
  { name: "Barbell Row", category: "Upper Body Pull", equipment: "Barbell", difficulty: "intermediate", description: "Hinged torso, row the bar to the lower ribs." },
  { name: "Seated Cable Row", category: "Upper Body Pull", equipment: "Cable", difficulty: "beginner", description: "Row the handle to the stomach, squeezing shoulder blades together." },
  { name: "Single-Arm Dumbbell Row", category: "Upper Body Pull", equipment: "Dumbbell", difficulty: "beginner", description: "Support on a bench and row the dumbbell to the hip." },
  { name: "Face Pull", category: "Upper Body Pull", equipment: "Cable", difficulty: "beginner", description: "Pull the rope toward the face, elbows high, rotating hands out." },
  { name: "Dumbbell Biceps Curl", category: "Upper Body Pull", equipment: "Dumbbell", difficulty: "beginner", description: "Curl with elbows fixed at the sides, lower slowly." },

  // Core
  { name: "Plank", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Forearms and toes, hold a straight line from head to heels." },
  { name: "Hanging Knee Raise", category: "Core", equipment: "Bodyweight", difficulty: "intermediate", description: "Hang from a bar and raise knees toward the chest." },
  { name: "Russian Twist", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Seated, lean back slightly and rotate side to side." },
  { name: "Cable Woodchop", category: "Core", equipment: "Cable", difficulty: "intermediate", description: "Rotate through the torso pulling the cable diagonally across the body." },

  // Conditioning
  { name: "Kettlebell Swing", category: "Conditioning", equipment: "Kettlebell", difficulty: "intermediate", description: "Hinge and snap the hips to swing the bell to chest height." },
  { name: "Burpee", category: "Conditioning", equipment: "Bodyweight", difficulty: "intermediate", description: "Squat, kick back to a plank, return and jump." },
  { name: "Rowing Machine", category: "Conditioning", equipment: "Machine", difficulty: "beginner", description: "Legs, then hips, then arms on the drive; reverse on the recovery." },
  { name: "Jump Rope", category: "Conditioning", equipment: "Jump Rope", difficulty: "beginner", description: "Light, quick bounces on the balls of the feet." },
];
