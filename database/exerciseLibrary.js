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

  // Additional lower body
  { name: "Sumo Deadlift", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Wide stance deadlift with toes turned out and the bar close to the body." },
  { name: "Trap Bar Deadlift", category: "Lower Body", equipment: "Trap Bar", difficulty: "beginner", description: "Stand inside the bar, brace, and drive through the floor." },
  { name: "Good Morning", category: "Lower Body", equipment: "Barbell", difficulty: "intermediate", description: "Hinge at the hips with a braced spine and return by driving the hips forward." },
  { name: "Step-Up", category: "Lower Body", equipment: "Dumbbell", difficulty: "beginner", description: "Drive through the elevated foot to stand on a box or bench." },
  { name: "Reverse Lunge", category: "Lower Body", equipment: "Dumbbell", difficulty: "beginner", description: "Step back softly, lower under control, and drive through the front foot." },
  { name: "Curtsy Lunge", category: "Lower Body", equipment: "Bodyweight", difficulty: "beginner", description: "Step one leg diagonally behind the other and lower with control." },
  { name: "Cossack Squat", category: "Lower Body", equipment: "Bodyweight", difficulty: "intermediate", description: "Shift into one leg while extending the opposite leg to the side." },
  { name: "Sissy Squat", category: "Lower Body", equipment: "Bodyweight", difficulty: "advanced", description: "Lean back slightly and bend the knees while keeping the hips extended." },
  { name: "Glute Bridge", category: "Lower Body", equipment: "Bodyweight", difficulty: "beginner", description: "Drive the hips upward from the floor and squeeze the glutes." },
  { name: "Cable Pull-Through", category: "Lower Body", equipment: "Cable", difficulty: "beginner", description: "Hinge back from a low cable and finish by squeezing the glutes." },
  { name: "Seated Calf Raise", category: "Lower Body", equipment: "Machine", difficulty: "beginner", description: "Raise the heels through a full range with knees bent." },
  { name: "Tibialis Raise", category: "Lower Body", equipment: "Bodyweight", difficulty: "beginner", description: "Lift the toes toward the shins while keeping the heels grounded." },

  // Additional upper body push
  { name: "Close-Grip Bench Press", category: "Upper Body Push", equipment: "Barbell", difficulty: "intermediate", description: "Use a narrower grip and press while keeping the elbows controlled." },
  { name: "Dumbbell Chest Fly", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "beginner", description: "Open the arms with a soft elbow bend and squeeze the chest to return." },
  { name: "Cable Chest Fly", category: "Upper Body Push", equipment: "Cable", difficulty: "beginner", description: "Bring the cable handles together in front of the chest." },
  { name: "Arnold Press", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "intermediate", description: "Rotate dumbbells from a front-rack position to an overhead press." },
  { name: "Push Press", category: "Upper Body Push", equipment: "Barbell", difficulty: "intermediate", description: "Use a shallow leg drive to press the bar overhead." },
  { name: "Pike Push-Up", category: "Upper Body Push", equipment: "Bodyweight", difficulty: "intermediate", description: "From an inverted V position, lower the head toward the floor and press up." },
  { name: "Handstand Push-Up", category: "Upper Body Push", equipment: "Bodyweight", difficulty: "advanced", description: "Press from an inverted position while maintaining a controlled range." },
  { name: "Overhead Triceps Extension", category: "Upper Body Push", equipment: "Dumbbell", difficulty: "beginner", description: "Lower the weight behind the head and extend the elbows overhead." },
  { name: "Skull Crusher", category: "Upper Body Push", equipment: "Barbell", difficulty: "intermediate", description: "Bend the elbows to lower the bar toward the forehead, then extend." },

  // Additional upper body pull
  { name: "Chin-Up", category: "Upper Body Pull", equipment: "Bodyweight", difficulty: "intermediate", description: "Use an underhand grip and pull the chest toward the bar." },
  { name: "Inverted Row", category: "Upper Body Pull", equipment: "Bodyweight", difficulty: "beginner", description: "Pull the chest to a bar while keeping the body in a straight line." },
  { name: "Chest-Supported Row", category: "Upper Body Pull", equipment: "Dumbbell", difficulty: "beginner", description: "Row from a supported chest position without swinging." },
  { name: "Pendlay Row", category: "Upper Body Pull", equipment: "Barbell", difficulty: "advanced", description: "Pull the bar from the floor to the lower chest with a flat back." },
  { name: "Straight-Arm Pulldown", category: "Upper Body Pull", equipment: "Cable", difficulty: "beginner", description: "Keep the arms nearly straight and pull the bar toward the thighs." },
  { name: "Reverse Fly", category: "Upper Body Pull", equipment: "Dumbbell", difficulty: "beginner", description: "Hinge forward and raise the arms out to target the rear shoulders." },
  { name: "Barbell Biceps Curl", category: "Upper Body Pull", equipment: "Barbell", difficulty: "beginner", description: "Curl the bar without swinging and lower under control." },
  { name: "Hammer Curl", category: "Upper Body Pull", equipment: "Dumbbell", difficulty: "beginner", description: "Curl with a neutral grip and keep the elbows close to the sides." },

  // Additional core and mobility
  { name: "Side Plank", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Support on one forearm and the side of one foot while keeping the hips lifted." },
  { name: "Dead Bug", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Move opposite arm and leg away from the floor while bracing the core." },
  { name: "Bird Dog", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Extend opposite arm and leg while keeping the hips level." },
  { name: "Ab Wheel Rollout", category: "Core", equipment: "Ab Wheel", difficulty: "advanced", description: "Roll forward under control while keeping the ribs down and core braced." },
  { name: "Reverse Crunch", category: "Core", equipment: "Bodyweight", difficulty: "beginner", description: "Curl the hips off the floor without swinging the legs." },
  { name: "Pallof Press", category: "Core", equipment: "Cable", difficulty: "beginner", description: "Resist rotation while pressing the cable straight ahead." },
  { name: "Mountain Climber", category: "Conditioning", equipment: "Bodyweight", difficulty: "beginner", description: "From a plank, alternate driving the knees toward the chest." },
  { name: "Box Jump", category: "Conditioning", equipment: "Plyo Box", difficulty: "intermediate", description: "Jump onto a stable box and land softly with control." },
  { name: "Sled Push", category: "Conditioning", equipment: "Sled", difficulty: "intermediate", description: "Drive a weighted sled forward with short, powerful steps." },
  { name: "Assault Bike", category: "Conditioning", equipment: "Machine", difficulty: "beginner", description: "Pedal and push-pull the handles at a sustainable or interval pace." },
  { name: "Run", category: "Conditioning", equipment: "None", difficulty: "beginner", description: "Run at an assigned pace or distance while maintaining relaxed form." },
  { name: "Cycling", category: "Conditioning", equipment: "Bike", difficulty: "beginner", description: "Ride at a steady cadence or follow an interval prescription." },
];
