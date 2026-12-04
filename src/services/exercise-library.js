// Built-in exercise library for the Exercises page (local data).
// Each row: [name, group, type, equipment, primary muscles, secondary muscles,
//            highlighted muscles, supporting muscles, description]
// Type: C = Compound, I = Isolation, S = Isometric.
// Muscle ids match the regions drawn in components/muscles.js:
//   chest upper-chest shoulders biceps triceps forearms abs obliques quads adductors calves
//   upper-back lats lower-back glutes hamstrings
// Bump LIBRARY_VERSION when rows are added so saved data picks them up once.
export const LIBRARY_VERSION = 1;
export const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core'];

const TYPES = { C: 'Compound', I: 'Isolation', S: 'Isometric' };

const rows = [
  // Chest
  ['Dumbbell bench press', 'Chest', 'C', 'Dumbbells and flat bench', 'Pectoralis major (chest)', 'Anterior deltoids, triceps', 'chest', 'shoulders triceps', 'A flat press with dumbbells that allows a longer, freer range of motion than a barbell.'],
  ['Incline barbell bench press', 'Chest', 'C', 'Barbell and incline bench', 'Upper pectoralis major', 'Anterior deltoids, triceps', 'upper-chest', 'shoulders triceps', 'An incline barbell press that shifts the work toward the upper chest.'],
  ['Decline bench press', 'Chest', 'C', 'Barbell and decline bench', 'Lower pectoralis major', 'Triceps, anterior deltoids', 'chest', 'triceps shoulders', 'A decline press that emphasizes the lower part of the chest.'],
  ['Smith machine bench press', 'Chest', 'C', 'Smith machine and flat bench', 'Pectoralis major (chest)', 'Anterior deltoids, triceps', 'chest', 'shoulders triceps', 'A guided bench press that lets you focus on pushing without balancing the bar.'],
  ['Machine chest press', 'Chest', 'C', 'Chest press machine', 'Pectoralis major (chest)', 'Anterior deltoids, triceps', 'chest', 'shoulders triceps', 'A seated machine press, useful for controlled high-rep chest work.'],
  ['Floor press', 'Chest', 'C', 'Barbell or dumbbells', 'Pectoralis major, triceps', 'Anterior deltoids', 'chest triceps', 'shoulders', 'A press from the floor that limits the range and builds lockout strength.'],
  ['Dumbbell fly', 'Chest', 'I', 'Dumbbells and flat bench', 'Pectoralis major (chest)', 'Anterior deltoids, biceps', 'chest', 'shoulders', 'A wide arc movement that stretches and squeezes the chest.'],
  ['Incline dumbbell fly', 'Chest', 'I', 'Dumbbells and incline bench', 'Upper pectoralis major', 'Anterior deltoids', 'upper-chest', 'shoulders', 'A fly on an incline bench to target the upper chest.'],
  ['Cable crossover', 'Chest', 'I', 'Cable machine', 'Pectoralis major (chest)', 'Anterior deltoids', 'chest', 'shoulders', 'A standing cable fly that keeps tension on the chest through the whole movement.'],
  ['Low-to-high cable fly', 'Chest', 'I', 'Cable machine', 'Upper pectoralis major', 'Anterior deltoids', 'upper-chest', 'shoulders', 'A cable fly from low to high that emphasizes the upper chest.'],
  ['Pec deck', 'Chest', 'I', 'Pec deck machine', 'Pectoralis major (chest)', 'Anterior deltoids', 'chest', 'shoulders', 'A seated machine fly for isolated chest work.'],
  ['Chest dip', 'Chest', 'C', 'Parallel bars', 'Lower pectoralis major', 'Triceps, anterior deltoids', 'chest', 'triceps shoulders', 'A dip with the torso leaned forward to bring the chest into the movement.'],
  ['Wide push-up', 'Chest', 'C', 'Body weight', 'Pectoralis major (chest)', 'Anterior deltoids, triceps, core', 'chest', 'shoulders triceps abs', 'A push-up with the hands wider than the shoulders for more chest work.'],
  ['Incline push-up', 'Chest', 'C', 'Body weight and bench', 'Lower pectoralis major', 'Triceps, anterior deltoids', 'chest', 'triceps shoulders abs', 'An easier push-up with the hands raised on a bench or box.'],
  ['Decline push-up', 'Chest', 'C', 'Body weight and bench', 'Upper pectoralis major', 'Anterior deltoids, triceps', 'upper-chest', 'shoulders triceps abs', 'A harder push-up with the feet raised that targets the upper chest.'],
  ['Landmine press', 'Chest', 'C', 'Barbell in a landmine', 'Upper pectoralis major, anterior deltoids', 'Triceps, core', 'upper-chest shoulders', 'triceps abs', 'An angled press with one end of a barbell anchored, easy on the shoulders.'],
  ['Svend press', 'Chest', 'I', 'Weight plates', 'Inner pectoralis major', 'Anterior deltoids', 'chest', 'shoulders', 'Squeeze plates together and press them forward to work the chest.'],
  ['Dumbbell pullover', 'Chest', 'C', 'Dumbbell and flat bench', 'Pectoralis major, latissimus dorsi', 'Triceps, serratus anterior', 'chest lats', 'triceps', 'An arc from behind the head to over the chest that works the chest and lats.'],

  // Back
  ['Deadlift', 'Back', 'C', 'Barbell', 'Spinal erectors, glutes, hamstrings', 'Lats, trapezius, quadriceps, forearms', 'lower-back glutes hamstrings', 'upper-back lats quads forearms', 'A full-body pull from the floor that builds the whole back chain.'],
  ['Chin-up', 'Back', 'C', 'Pull-up bar', 'Latissimus dorsi, biceps', 'Middle back, forearms', 'lats biceps', 'upper-back forearms', 'An underhand-grip pull-up with more biceps involvement.'],
  ['Assisted pull-up', 'Back', 'C', 'Assisted pull-up machine or band', 'Latissimus dorsi (lats)', 'Biceps, middle back', 'lats', 'biceps upper-back', 'A pull-up with support, to build up to full body-weight reps.'],
  ['Close-grip lat pulldown', 'Back', 'C', 'Cable pulldown machine', 'Latissimus dorsi (lats)', 'Biceps, middle back', 'lats', 'biceps upper-back', 'A pulldown with a narrow handle for a longer pull and more lat stretch.'],
  ['Straight-arm pulldown', 'Back', 'I', 'Cable machine', 'Latissimus dorsi (lats)', 'Triceps (long head), rear deltoids', 'lats', 'triceps shoulders', 'A cable movement with straight arms that isolates the lats.'],
  ['Seated cable row', 'Back', 'C', 'Cable row machine', 'Lats, rhomboids, middle trapezius', 'Biceps, rear deltoids', 'upper-back lats', 'biceps shoulders', 'A seated horizontal pull for the middle back.'],
  ['One-arm dumbbell row', 'Back', 'C', 'Dumbbell and flat bench', 'Latissimus dorsi, rhomboids', 'Biceps, rear deltoids', 'lats upper-back', 'biceps shoulders', 'A single-arm row supported on a bench, good for fixing side-to-side differences.'],
  ['T-bar row', 'Back', 'C', 'T-bar or landmine', 'Middle back, lats', 'Biceps, rear deltoids, spinal erectors', 'upper-back lats', 'biceps shoulders lower-back', 'A heavy row with a close grip for back thickness.'],
  ['Pendlay row', 'Back', 'C', 'Barbell', 'Lats, rhomboids, middle trapezius', 'Spinal erectors, biceps', 'upper-back lats', 'lower-back biceps', 'A strict row where the bar returns to the floor on every rep.'],
  ['Chest-supported row', 'Back', 'C', 'Dumbbells and incline bench', 'Rhomboids, middle trapezius, lats', 'Rear deltoids, biceps', 'upper-back lats', 'shoulders biceps', 'A row lying on an incline bench, so the lower back can rest.'],
  ['Machine row', 'Back', 'C', 'Row machine', 'Lats, rhomboids, middle trapezius', 'Biceps, rear deltoids', 'upper-back lats', 'biceps shoulders', 'A supported machine row for controlled back work.'],
  ['Meadows row', 'Back', 'C', 'Barbell in a landmine', 'Latissimus dorsi, upper back', 'Rear deltoids, biceps, forearms', 'lats upper-back', 'shoulders biceps forearms', 'A one-arm row holding the end of a landmine barbell.'],
  ['Inverted row', 'Back', 'C', 'Bar, Smith machine or rings', 'Rhomboids, middle trapezius, lats', 'Biceps, rear deltoids, core', 'upper-back lats', 'biceps shoulders abs', 'A body-weight row hanging under a bar with the body straight.'],
  ['Renegade row', 'Back', 'C', 'Dumbbells', 'Latissimus dorsi, upper back', 'Core, shoulders, triceps', 'lats upper-back', 'abs obliques shoulders', 'A row from a push-up position that also trains core stability.'],
  ['Rack pull', 'Back', 'C', 'Barbell and power rack', 'Spinal erectors, upper trapezius', 'Glutes, lats, forearms', 'lower-back upper-back', 'glutes lats forearms', 'A partial deadlift from knee height for upper-back and grip strength.'],
  ['Good morning', 'Back', 'C', 'Barbell', 'Hamstrings, spinal erectors', 'Glutes', 'hamstrings lower-back', 'glutes', 'A hip hinge with the bar on the back that trains the hamstrings and lower back.'],
  ['Back extension', 'Back', 'I', 'Back extension bench', 'Spinal erectors', 'Glutes, hamstrings', 'lower-back', 'glutes hamstrings', 'A hip extension on a bench that strengthens the lower back.'],
  ['Superman', 'Back', 'S', 'Body weight or mat', 'Spinal erectors', 'Glutes, rear deltoids', 'lower-back', 'glutes shoulders', 'Lie face down and lift the arms and legs to work the lower back.'],
  ['Barbell shrug', 'Back', 'I', 'Barbell', 'Upper trapezius', 'Forearms, levator scapulae', 'upper-back', 'forearms', 'Lift the shoulders straight up to train the upper traps.'],
  ['Dumbbell shrug', 'Back', 'I', 'Dumbbells', 'Upper trapezius', 'Forearms', 'upper-back', 'forearms', 'A shrug with dumbbells at the sides for a natural path.'],

  // Shoulders
  ['Overhead press', 'Shoulders', 'C', 'Barbell', 'Anterior and middle deltoids', 'Triceps, upper chest, core', 'shoulders', 'triceps upper-chest abs', 'A standing barbell press overhead for shoulder strength.'],
  ['Seated dumbbell press', 'Shoulders', 'C', 'Dumbbells and upright bench', 'Anterior and middle deltoids', 'Triceps', 'shoulders', 'triceps', 'A seated overhead press with dumbbells.'],
  ['Arnold press', 'Shoulders', 'C', 'Dumbbells', 'Anterior and middle deltoids', 'Triceps, upper chest', 'shoulders', 'triceps upper-chest', 'An overhead press that rotates the palms during the lift.'],
  ['Machine shoulder press', 'Shoulders', 'C', 'Shoulder press machine', 'Anterior and middle deltoids', 'Triceps', 'shoulders', 'triceps', 'A guided overhead press on a machine.'],
  ['Push press', 'Shoulders', 'C', 'Barbell', 'Deltoids, triceps', 'Quadriceps, glutes, core', 'shoulders triceps', 'quads glutes abs', 'An overhead press driven by a short leg dip, so heavier loads can be used.'],
  ['Z press', 'Shoulders', 'C', 'Barbell or dumbbells', 'Anterior and middle deltoids', 'Triceps, core', 'shoulders', 'triceps abs', 'An overhead press while sitting on the floor with the legs straight.'],
  ['Pike push-up', 'Shoulders', 'C', 'Body weight', 'Anterior deltoids', 'Triceps, upper chest', 'shoulders', 'triceps upper-chest', 'A push-up with the hips high to press at an overhead angle.'],
  ['Handstand push-up', 'Shoulders', 'C', 'Body weight and wall', 'Deltoids', 'Triceps, upper trapezius', 'shoulders', 'triceps upper-back', 'An advanced body-weight overhead press against a wall.'],
  ['Front raise', 'Shoulders', 'I', 'Dumbbells, plate or cable', 'Anterior deltoids', 'Upper chest', 'shoulders', 'upper-chest', 'Raise the weight forward to shoulder height to work the front of the shoulders.'],
  ['Cable lateral raise', 'Shoulders', 'I', 'Cable machine', 'Middle deltoids', 'Upper trapezius', 'shoulders', 'upper-back', 'A one-arm lateral raise with constant cable tension.'],
  ['Upright row', 'Shoulders', 'C', 'Barbell, EZ bar or cable', 'Middle deltoids, upper trapezius', 'Biceps', 'shoulders upper-back', 'biceps', 'Pull the bar up along the body to the chest.'],
  ['Rear delt fly', 'Shoulders', 'I', 'Dumbbells', 'Posterior deltoids', 'Rhomboids, middle trapezius', 'shoulders', 'upper-back', 'A bent-over fly for the back of the shoulders.'],
  ['Reverse pec deck', 'Shoulders', 'I', 'Pec deck machine', 'Posterior deltoids', 'Rhomboids, middle trapezius', 'shoulders', 'upper-back', 'A machine reverse fly for the rear shoulders.'],
  ['Face pull', 'Shoulders', 'I', 'Cable machine and rope', 'Posterior deltoids, rotator cuff', 'Middle trapezius, rhomboids', 'shoulders upper-back', '', 'Pull a rope to the face with elbows high, good for shoulder health.'],
  ['Y-raise', 'Shoulders', 'I', 'Light dumbbells and incline bench', 'Lower trapezius, posterior deltoids', 'Rotator cuff', 'shoulders upper-back', '', 'Raise the arms into a Y shape lying face down on an incline bench.'],
  ['External rotation', 'Shoulders', 'I', 'Cable or resistance band', 'Rotator cuff (infraspinatus, teres minor)', 'Posterior deltoids', 'shoulders', 'upper-back', 'Rotate the forearm outward with the elbow at the side to strengthen the rotator cuff.'],
  ['Cuban press', 'Shoulders', 'C', 'Light dumbbells or barbell', 'Rotator cuff, posterior deltoids', 'Middle deltoids, trapezius', 'shoulders', 'upper-back', 'An upright row, external rotation and press combined.'],

  // Arms
  ['Barbell curl', 'Arms', 'I', 'Barbell', 'Biceps brachii', 'Brachialis, forearms', 'biceps', 'forearms', 'A standing curl with a straight bar for heavy biceps work.'],
  ['EZ-bar curl', 'Arms', 'I', 'EZ bar', 'Biceps brachii', 'Brachialis, forearms', 'biceps', 'forearms', 'A curl with an angled bar that is easier on the wrists.'],
  ['Hammer curl', 'Arms', 'I', 'Dumbbells', 'Brachialis, brachioradialis', 'Biceps brachii', 'biceps forearms', '', 'A curl with palms facing each other for the outer arm and forearm.'],
  ['Preacher curl', 'Arms', 'I', 'EZ bar or dumbbell and preacher bench', 'Biceps brachii (short head)', 'Brachialis', 'biceps', 'forearms', 'A curl with the arms on a pad, so the shoulders cannot help.'],
  ['Incline dumbbell curl', 'Arms', 'I', 'Dumbbells and incline bench', 'Biceps brachii (long head)', 'Brachialis', 'biceps', 'forearms', 'A curl leaning back on an incline bench for a stronger stretch.'],
  ['Concentration curl', 'Arms', 'I', 'Dumbbell', 'Biceps brachii', 'Brachialis', 'biceps', 'forearms', 'A seated one-arm curl with the elbow braced on the thigh.'],
  ['Cable curl', 'Arms', 'I', 'Cable machine', 'Biceps brachii', 'Brachialis, forearms', 'biceps', 'forearms', 'A curl with constant cable tension.'],
  ['Spider curl', 'Arms', 'I', 'Dumbbells or EZ bar and incline bench', 'Biceps brachii (short head)', 'Brachialis', 'biceps', 'forearms', 'A curl lying chest-down on an incline bench, arms hanging straight.'],
  ['Reverse curl', 'Arms', 'I', 'Barbell or EZ bar', 'Brachioradialis, brachialis', 'Biceps brachii', 'forearms', 'biceps', 'An overhand-grip curl for the forearms and outer arm.'],
  ['Wrist curl', 'Arms', 'I', 'Dumbbell or barbell', 'Forearm flexors', '', 'forearms', '', 'Curl the wrist up with the forearm resting on a bench or the thigh.'],
  ['Reverse wrist curl', 'Arms', 'I', 'Dumbbell or barbell', 'Forearm extensors', '', 'forearms', '', 'An overhand wrist curl for the top of the forearm.'],
  ["Farmer's carry", 'Arms', 'C', 'Heavy dumbbells or carry handles', 'Forearms (grip), upper trapezius', 'Core, glutes, calves', 'forearms upper-back', 'abs obliques glutes calves', 'Walk while holding heavy weights at your sides to build grip and posture.'],
  ['Close-grip bench press', 'Arms', 'C', 'Barbell and flat bench', 'Triceps brachii', 'Pectoralis major, anterior deltoids', 'triceps', 'chest shoulders', 'A bench press with a narrower grip that shifts the work to the triceps.'],
  ['Skull crusher', 'Arms', 'I', 'EZ bar and flat bench', 'Triceps brachii', 'Forearms', 'triceps', 'forearms', 'Lying elbow extension that lowers the bar toward the forehead.'],
  ['Overhead triceps extension', 'Arms', 'I', 'Dumbbell, EZ bar or cable', 'Triceps brachii (long head)', 'Forearms', 'triceps', 'forearms', 'An elbow extension with the arms overhead for a deep triceps stretch.'],
  ['Triceps kickback', 'Arms', 'I', 'Dumbbell or cable', 'Triceps brachii', 'Rear deltoids', 'triceps', 'shoulders', 'Bent over, straighten the arm back behind the body.'],
  ['Triceps dip', 'Arms', 'C', 'Parallel bars', 'Triceps brachii', 'Pectoralis major, anterior deltoids', 'triceps', 'chest shoulders', 'A dip with the torso upright so the triceps do most of the work.'],
  ['Bench dip', 'Arms', 'C', 'Bench', 'Triceps brachii', 'Anterior deltoids, chest', 'triceps', 'shoulders chest', 'A dip with the hands on a bench behind you, feet on the floor.'],
  ['Diamond push-up', 'Arms', 'C', 'Body weight', 'Triceps brachii', 'Pectoralis major, anterior deltoids', 'triceps', 'chest shoulders abs', 'A push-up with the hands close together under the chest.'],

  // Legs
  ['Front squat', 'Legs', 'C', 'Barbell', 'Quadriceps', 'Glutes, core, upper back', 'quads', 'glutes abs upper-back', 'A squat with the bar on the front of the shoulders and an upright torso.'],
  ['Goblet squat', 'Legs', 'C', 'Dumbbell or kettlebell', 'Quadriceps, glutes', 'Adductors, core', 'quads glutes', 'adductors abs', 'A squat holding one weight at the chest, good for learning the pattern.'],
  ['Hack squat', 'Legs', 'C', 'Hack squat machine', 'Quadriceps', 'Glutes, adductors', 'quads', 'glutes adductors', 'A machine squat on an angled sled that focuses on the thighs.'],
  ['Pistol squat', 'Legs', 'C', 'Body weight', 'Quadriceps, glutes', 'Adductors, core, calves', 'quads glutes', 'adductors abs calves', 'A single-leg squat with the other leg held out in front.'],
  ['Bulgarian split squat', 'Legs', 'C', 'Dumbbells and bench', 'Quadriceps, glutes', 'Adductors, hamstrings', 'quads glutes', 'adductors hamstrings', 'A split squat with the back foot raised on a bench.'],
  ['Walking lunge', 'Legs', 'C', 'Body weight or dumbbells', 'Quadriceps, glutes', 'Hamstrings, adductors, calves', 'quads glutes', 'hamstrings adductors calves', 'Step forward into a lunge, alternating legs as you walk.'],
  ['Reverse lunge', 'Legs', 'C', 'Body weight or dumbbells', 'Glutes, quadriceps', 'Hamstrings, adductors', 'glutes quads', 'hamstrings adductors', 'Step backward into a lunge; easier on the knees than a forward lunge.'],
  ['Lateral lunge', 'Legs', 'C', 'Body weight or dumbbell', 'Adductors, quadriceps, glutes', 'Hamstrings', 'adductors quads glutes', 'hamstrings', 'A side step into a deep single-leg bend.'],
  ['Step-up', 'Legs', 'C', 'Box or bench and dumbbells', 'Quadriceps, glutes', 'Hamstrings, calves', 'quads glutes', 'hamstrings calves', 'Step onto a box, driving through the front leg.'],
  ['Romanian deadlift', 'Legs', 'C', 'Barbell or dumbbells', 'Hamstrings, glutes', 'Spinal erectors, forearms', 'hamstrings glutes', 'lower-back forearms', 'A hip hinge with slightly bent knees that stretches the hamstrings.'],
  ['Single-leg Romanian deadlift', 'Legs', 'C', 'Dumbbell or kettlebell', 'Hamstrings, glutes', 'Spinal erectors, core', 'hamstrings glutes', 'lower-back abs', 'A one-leg hip hinge that also trains balance.'],
  ['Sumo deadlift', 'Legs', 'C', 'Barbell', 'Glutes, quadriceps, adductors', 'Hamstrings, spinal erectors, trapezius', 'glutes quads adductors', 'hamstrings lower-back upper-back', 'A wide-stance deadlift with the hands inside the knees.'],
  ['Trap bar deadlift', 'Legs', 'C', 'Trap bar (hex bar)', 'Quadriceps, glutes', 'Hamstrings, spinal erectors, trapezius, forearms', 'quads glutes', 'hamstrings lower-back upper-back forearms', 'A deadlift standing inside a hex bar, easier on the lower back.'],
  ['Hip thrust', 'Legs', 'C', 'Barbell and bench', 'Gluteus maximus', 'Hamstrings, quadriceps', 'glutes', 'hamstrings quads', 'Drive the hips up with the upper back on a bench for strong glute work.'],
  ['Glute bridge', 'Legs', 'C', 'Body weight or barbell', 'Gluteus maximus', 'Hamstrings, core', 'glutes', 'hamstrings abs', 'Lie on your back and lift the hips to squeeze the glutes.'],
  ['Cable kickback', 'Legs', 'I', 'Cable machine and ankle strap', 'Gluteus maximus', 'Hamstrings', 'glutes', 'hamstrings', 'Kick one leg straight back against a cable.'],
  ['Hip abduction machine', 'Legs', 'I', 'Hip abduction machine', 'Gluteus medius and minimus', 'Tensor fasciae latae', 'glutes', '', 'Push the knees outward against the pads to train the side glutes.'],
  ['Hip adduction machine', 'Legs', 'I', 'Hip adduction machine', 'Adductors (inner thigh)', '', 'adductors', '', 'Squeeze the knees together against the pads to train the inner thighs.'],
  ['Leg extension', 'Legs', 'I', 'Leg extension machine', 'Quadriceps', '', 'quads', '', 'A seated knee extension that isolates the front of the thighs.'],
  ['Lying leg curl', 'Legs', 'I', 'Lying leg curl machine', 'Hamstrings', 'Calves', 'hamstrings', 'calves', 'A face-down knee curl that isolates the hamstrings.'],
  ['Seated leg curl', 'Legs', 'I', 'Seated leg curl machine', 'Hamstrings', 'Calves', 'hamstrings', 'calves', 'A seated knee curl with the hamstrings in a stretched position.'],
  ['Nordic hamstring curl', 'Legs', 'I', 'Body weight with feet anchored', 'Hamstrings', 'Glutes, calves', 'hamstrings', 'glutes calves', 'Lower the body forward slowly from the knees, resisting with the hamstrings.'],
  ['Standing calf raise', 'Legs', 'I', 'Calf raise machine or dumbbells', 'Gastrocnemius (calves)', 'Soleus', 'calves', '', 'Rise onto the toes with straight knees.'],
  ['Seated calf raise', 'Legs', 'I', 'Seated calf raise machine', 'Soleus (calves)', 'Gastrocnemius', 'calves', '', 'A calf raise with bent knees that targets the deeper calf muscle.'],
  ['Wall sit', 'Legs', 'S', 'Wall', 'Quadriceps', 'Glutes, adductors', 'quads', 'glutes adductors', 'Hold a seated position with your back against a wall.'],
  ['Box jump', 'Legs', 'C', 'Plyometric box', 'Quadriceps, glutes, calves', 'Hamstrings, core', 'quads glutes calves', 'hamstrings abs', 'An explosive jump onto a box to build power.'],
  ['Kettlebell swing', 'Legs', 'C', 'Kettlebell', 'Glutes, hamstrings', 'Spinal erectors, core, shoulders', 'glutes hamstrings', 'lower-back abs shoulders', 'A powerful hip hinge that swings the kettlebell to chest height.'],
  ['Sled push', 'Legs', 'C', 'Weighted sled', 'Quadriceps, glutes, calves', 'Hamstrings, core, shoulders', 'quads glutes calves', 'hamstrings abs shoulders', 'Drive a loaded sled forward for leg strength and conditioning.'],
  ['Burpee', 'Legs', 'C', 'Body weight', 'Quadriceps, chest, shoulders', 'Glutes, triceps, core', 'quads chest shoulders', 'glutes triceps abs', 'A squat, push-up and jump in one conditioning movement.'],

  // Core
  ['Crunch', 'Core', 'I', 'Body weight or mat', 'Rectus abdominis', 'Obliques', 'abs', 'obliques', 'Curl the shoulders off the floor to work the abs.'],
  ['Sit-up', 'Core', 'I', 'Body weight or mat', 'Rectus abdominis, hip flexors', 'Obliques', 'abs', 'obliques', 'Raise the whole torso from lying to sitting.'],
  ['Bicycle crunch', 'Core', 'I', 'Body weight or mat', 'Rectus abdominis, obliques', '', 'abs obliques', '', 'A crunch bringing the elbow toward the opposite knee in a pedaling motion.'],
  ['Reverse crunch', 'Core', 'I', 'Body weight or mat', 'Lower rectus abdominis', 'Obliques', 'abs', 'obliques', 'Roll the hips up toward the chest instead of lifting the shoulders.'],
  ['V-up', 'Core', 'I', 'Body weight or mat', 'Rectus abdominis', 'Hip flexors, obliques', 'abs', 'obliques', 'Lift the arms and legs together to touch above the hips.'],
  ['Cable crunch', 'Core', 'I', 'Cable machine and rope', 'Rectus abdominis', 'Obliques', 'abs', 'obliques', 'A kneeling crunch against a cable for weighted ab work.'],
  ['Lying leg raise', 'Core', 'I', 'Body weight or mat', 'Lower rectus abdominis, hip flexors', 'Obliques', 'abs', 'obliques quads', 'Raise straight legs while lying on your back.'],
  ['Hanging knee raise', 'Core', 'I', 'Pull-up bar', 'Rectus abdominis, hip flexors', 'Obliques, forearms', 'abs', 'obliques forearms', 'Hang from a bar and pull the knees toward the chest.'],
  ['Hanging leg raise', 'Core', 'I', 'Pull-up bar', 'Rectus abdominis, hip flexors', 'Obliques, forearms', 'abs', 'obliques forearms', 'Hang from a bar and lift straight legs to hip height or higher.'],
  ['Toes-to-bar', 'Core', 'C', 'Pull-up bar', 'Rectus abdominis, hip flexors', 'Lats, obliques, forearms', 'abs', 'lats obliques forearms', 'Hang from a bar and bring the feet all the way up to touch it.'],
  ['Flutter kicks', 'Core', 'I', 'Body weight or mat', 'Lower rectus abdominis, hip flexors', 'Quadriceps', 'abs', 'quads', 'Small, fast alternating leg kicks while lying on your back.'],
  ['Russian twist', 'Core', 'I', 'Body weight, plate or medicine ball', 'Obliques', 'Rectus abdominis', 'obliques', 'abs', 'Sit leaning back and rotate the torso from side to side.'],
  ['Woodchopper', 'Core', 'C', 'Cable machine or medicine ball', 'Obliques', 'Rectus abdominis, shoulders, glutes', 'obliques', 'abs shoulders glutes', 'A diagonal rotating pull across the body.'],
  ['Ab wheel rollout', 'Core', 'C', 'Ab wheel', 'Rectus abdominis', 'Lats, shoulders, obliques', 'abs', 'lats shoulders obliques', 'Roll the wheel forward and back while keeping the trunk rigid.'],
  ['Dragon flag', 'Core', 'C', 'Flat bench', 'Rectus abdominis', 'Obliques, lats', 'abs', 'obliques lats', 'An advanced move lowering the straight body while holding a bench behind the head.'],
  ['Mountain climber', 'Core', 'C', 'Body weight', 'Rectus abdominis, hip flexors', 'Shoulders, quadriceps, obliques', 'abs', 'shoulders quads obliques', 'Drive the knees in and out quickly from a push-up position.'],
  ['Side plank', 'Core', 'S', 'Body weight or mat', 'Obliques', 'Rectus abdominis, glutes, shoulders', 'obliques', 'abs glutes shoulders', 'Hold the body straight on one forearm and the side of the foot.'],
  ['Hollow body hold', 'Core', 'S', 'Body weight or mat', 'Rectus abdominis', 'Hip flexors, obliques', 'abs', 'obliques', 'Hold a shallow banana shape with the lower back pressed down.'],
  ['Dead bug', 'Core', 'S', 'Body weight or mat', 'Rectus abdominis, transverse abdominis', 'Obliques, hip flexors', 'abs', 'obliques', 'On your back, lower the opposite arm and leg while keeping the back flat.'],
  ['Bird dog', 'Core', 'S', 'Body weight or mat', 'Spinal erectors, transverse abdominis', 'Glutes, shoulders', 'lower-back abs', 'glutes shoulders', 'On hands and knees, reach out the opposite arm and leg and hold.'],
  ['Pallof press', 'Core', 'S', 'Cable machine or band', 'Obliques, transverse abdominis', 'Rectus abdominis, shoulders', 'obliques abs', 'shoulders', 'Press a cable straight out and resist it pulling you round.'],
  ['L-sit', 'Core', 'S', 'Parallel bars or parallettes', 'Rectus abdominis, hip flexors', 'Triceps, quadriceps', 'abs', 'triceps quads', 'Support the body on straight arms with the legs held out in front.'],
];

const words = (s) => (s ? s.split(' ') : []);
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Library exercises in the shape the Exercises page stores.
export const libraryExercises = rows.map(([name, group, type]) => ({
  id: `lib-${slug(name)}`, name, group, equipment: '', notes: '', description: '', secondary: '', type: TYPES[type],
}));

// Muscle-map details keyed by lower-case name (used by components/muscles.js).
export const libraryCatalog = Object.fromEntries(rows.map(([name, , type, equipment, primary, secondary, targets, assist, description]) => [
  name.toLowerCase(),
  { primary, secondary: secondary || 'None', equipment, targets: words(targets), assist: words(assist), description, type: TYPES[type] },
]));

// Order exercises by muscle group, keeping each group's existing order.
export function byGroup(list) {
  const rank = (e) => { const i = GROUPS.indexOf(e.group); return i < 0 ? GROUPS.length : i; };
  return list.map((e, i) => [e, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([e]) => e);
}

// Add library exercises the saved list does not have yet (matched by name).
export function withLibrary(exercises) {
  const have = new Set(exercises.map((e) => e.name.toLowerCase().trim()));
  const missing = libraryExercises.filter((e) => !have.has(e.name.toLowerCase()));
  return missing.length ? byGroup([...exercises, ...missing.map((e) => ({ ...e }))]) : exercises;
}
