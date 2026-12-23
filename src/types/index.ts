export type GoalType = "cut" | "bulk" | "recomp" | "maintenance" | "custom";

/**
 * @deprecated Use NutritionStatusType instead.
 * Kept for backward-compat with existing localStorage data.
 */
export type MealComplianceType =
  | "full"
  | "minor_deviation"
  | "major_deviation"
  | "off_plan"
  | "full_tracking"
  | "fully_followed"
  | "not_followed"
  | "tracked_in_calorie_tracker"
  | "calorie_tracker_used"
  | "meal_plan_followed"
  | "no_exact_info";

export type NutritionStatusType = "calorie_tracker_used" | "meal_plan_followed" | "no_exact_info" | "plan_followed_freemeal";

// ─── Calorie Tracker ─────────────────────────────────────────────────────────

export interface CalorieTrackerEntry {
  id: string;
  name: string;
  /** Internal scaling value. For "100 g" items: actual grams. For "1 Stück" items: pieces × 100. */
  amountG: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  salt: number;
  foodItemId?: string;
  /** FoodItem.servingLabel snapshot — used for display ("100 g" → show g, "1 Stück" → show Stück). */
  servingLabel?: string;
}

export interface CalorieTrackerMeal {
  id: string;
  name: string;
  entries: CalorieTrackerEntry[];
}

export interface CalorieTrackerDay {
  id: string;
  athleteId: string;
  date: string; // ISO yyyy-mm-dd
  meals: CalorieTrackerMeal[];
}

export type TrainingPlanMode = "weekday" | "flexible";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced" | "elite";

export type TrackingDevice =
  | "apple_watch"
  | "garmin"
  | "fitbit"
  | "whoop"
  | "oura"
  | "none"
  | "other";

export interface CustomCheckField {
  id: string;
  label: string;
  type: "scale_1_5" | "number" | "boolean" | "text";
  unit?: string;
}

/** Which fields are active in the daily check-in for this athlete */
export interface DailyCheckConfig {
  bodyweight: boolean;
  sleepDuration: boolean;
  sleepQuality: boolean;
  sleepScore: boolean;
  steps: boolean;
  restingHeartRate: boolean;
  hrv: boolean;
  spO2: boolean;
  bloodPressure: boolean;
  stressLevel: boolean;
  energyLevel: boolean;
  mood: boolean;
  appetite: boolean;
  digestion: boolean;
  trainingQuality: boolean;
  cardioCompleted: boolean;
  trainingCompleted: boolean;
  nutritionCompliance: boolean;
  calorieTracking?: boolean;
  caffeine: boolean;
  notes: boolean;
  customFields?: CustomCheckField[];
}

/** Which fields are active in the weekly check-in for this athlete */
export interface WeeklyCheckConfig {
  overallWeekRating: boolean;
  weekSatisfaction: boolean;
  selfSatisfaction: boolean;
  nutritionAdherence: boolean;
  hungerCravings: boolean;
  trainingRating: boolean;
  stressAvg: boolean;
  energyAvg: boolean;
  recoveryRating: boolean;
  sleepAvg: boolean;
  specialEvents: boolean;
  freeNote: boolean;
  progressPhotos: boolean;
  customFields?: CustomCheckField[];
}

export const DEFAULT_WEEKLY_CHECK_CONFIG: WeeklyCheckConfig = {
  overallWeekRating: true,
  weekSatisfaction: true,
  selfSatisfaction: true,
  nutritionAdherence: true,
  hungerCravings: true,
  trainingRating: true,
  stressAvg: true,
  energyAvg: true,
  recoveryRating: false,
  sleepAvg: false,
  specialEvents: true,
  freeNote: true,
  progressPhotos: false,
};

export const DEFAULT_DAILY_CHECK_CONFIG: DailyCheckConfig = {
  bodyweight: true,
  sleepDuration: true,
  sleepQuality: true,
  sleepScore: false,
  steps: true,
  restingHeartRate: false,
  hrv: false,
  spO2: false,
  bloodPressure: false,
  stressLevel: true,
  energyLevel: true,
  mood: true,
  appetite: true,
  digestion: true,
  trainingQuality: true,
  cardioCompleted: true,
  trainingCompleted: true,
  nutritionCompliance: true,
  caffeine: true,
  notes: true,
};

export interface BloodPressure {
  systolic: number;
  diastolic: number;
}

export interface DailyCheckIn {
  id: string;
  athleteId: string;
  date: string; // ISO yyyy-mm-dd
  weight: number;
  measurementTime: string;
  appetite: 1 | 2 | 3 | 4 | 5;
  digestion: 1 | 2 | 3 | 4 | 5;
  caffeine: number; // mg
  steps: number;
  cardio: boolean;
  cardioDuration?: number; // minutes
  training: boolean;
  trainingQuality: 1 | 2 | 3 | 4 | 5;
  sleepHours: number;
  sleepQuality: 1 | 2 | 3 | 4 | 5; // 1=sehr schlecht … 5=sehr gut
  sleepScore?: number; // 0-100 (device score)
  restingHeartRate?: number; // bpm
  hrv?: number; // ms (heart rate variability)
  spO2?: number; // % (oxygen saturation)
  bloodPressure?: BloodPressure;
  energyLevel: 1 | 2 | 3 | 4 | 5;
  stressLevel: 1 | 2 | 3 | 4 | 5;
  mood: 1 | 2 | 3 | 4 | 5;
  note: string;
  /** @deprecated Legacy field. Use nutritionStatus instead. Kept for backward-compat with stored data. */
  mealCompliance: MealComplianceType;
  /** @deprecated Use noExactNutritionReason instead. */
  deviationReason?: string;
  /** Canonical nutrition status. Takes precedence over mealCompliance. */
  nutritionStatus?: NutritionStatusType;
  selectedMealPlanId?: string;
  noExactNutritionReason?: string;
  // Manual macro entry (calorie_tracker_used); legacy: also written by old full_tracking flow
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  salt?: number;
  macroTrackingAccuracy?: 1 | 2 | 3 | 4 | 5;
  customFieldValues?: Record<string, string | number | boolean>;
  freemealKcal?: number;
  freemealProtein?: number;
  freemealCarbs?: number;
  freemealFat?: number;
  calculatedTotalKcal?: number;
  calculatedTotalProtein?: number;
  calculatedTotalCarbs?: number;
  calculatedTotalFat?: number;
  /** ISO date (yyyy-mm-dd) when the coach marked this check-in as reviewed/done. */
  completedAt?: string;
}

export interface ProgressImage {
  id: string;
  fileName: string;
  /** base64 dataUrl for local storage; swap for a remote URL when connecting to cloud storage */
  url: string;
  uploadedAt: string; // ISO timestamp
  size?: number; // bytes
  type?: string; // MIME type, e.g. image/jpeg
}

export interface WeeklyCheckIn {
  id: string;
  athleteId: string;
  weekStart: string; // ISO yyyy-mm-dd — first day of the check-in period (= checkInDay − 6 days)
  date: string;
  overallWeekRating: 1 | 2 | 3 | 4 | 5;
  weekSatisfaction: 1 | 2 | 3 | 4 | 5;
  selfSatisfaction: 1 | 2 | 3 | 4 | 5;
  nutritionAdherence: 1 | 2 | 3 | 4 | 5;
  hungerCravings: string;
  trainingRating: 1 | 2 | 3 | 4 | 5;
  recoveryRating?: 1 | 2 | 3 | 4 | 5;
  sleepAvg?: number;
  stressAvg: number;
  energyAvg: number;
  specialEvents: string;
  coachNote: string;
  freeNote: string;
  progressImages?: ProgressImage[];
  /** @deprecated use progressImages instead */
  photos?: string[];
  customFieldValues?: Record<string, string | number | boolean>;
  /** ISO date (yyyy-mm-dd) when the coach marked this check-in as reviewed/done. */
  completedAt?: string;
}

export interface WeeklyAdjustment {
  id: string;
  athleteId: string;
  weekStart: string; // ISO yyyy-mm-dd (Monday)
  category: "nutrition" | "training" | "cardio" | "supplements" | "general";
  title: string;
  description: string;
  relatedItemId?: string;
  visibleToAthlete: boolean;
  createdAt: string;
}

export interface TrainingSetLog {
  setNumber: number;
  weight: number | null;
  reps: number | null;
  rir?: number | null;
  rpe?: number | null;
  notes?: string;
  cadence?: { eccentric: number; bottomHold: number; concentric: number; topHold: number };
  customValue?: number;
  // pairwise fields for unilateral exercises
  weightLeft?: number | null;
  repsLeft?: number | null;
  weightRight?: number | null;
  repsRight?: number | null;
}

export interface TrainingExerciseLog {
  exerciseId: string;
  exerciseName: string;
  laterality?: "bilateral" | "unilateral";
  cadence?: { eccentric: number; bottomHold: number; concentric: number; topHold: number };
  sets: TrainingSetLog[];
  /** Persistent note — carried over and pre-filled every time this exercise appears in a session. */
  note?: string;
  /** One-off note ("Haftnotiz") for just this single session; never carried to future sessions. */
  sessionNote?: string;
  /** True when the athlete added this exercise themselves during a session (not from the coach's plan). */
  addedByAthlete?: boolean;
  /** Stable lookup key: exerciseDbId (no variant) or exerciseDbId::normalizedLabel (variant). */
  trackingKey?: string;
  /** Athlete-specific variant label, e.g. "Gym Mitte". */
  variantLabel?: string;
}

export interface TrainingLog {
  id: string;
  athleteId: string;
  date: string; // ISO yyyy-mm-dd
  trainingDayId: string;
  trainingDayName: string;
  exercises: TrainingExerciseLog[];
  note?: string;
  trainingBewertung?: number; // 1-5
  durationSeconds?: number;
}

export interface SupplementDBItem {
  id: string;
  name: string;
  category?: string;        // z.B. "Vitamine", "Mineralstoffe", "Aminosäuren"
  standardDosage: string;   // Standarddosierung
  timing: string;           // Einnahmezeitpunkt
  instructions: string;     // Einnahmeanleitung
  notes?: string;           // Weitere Hinweise
  link?: string;            // Externer Link (z.B. Produktseite, Studie)
  createdAt?: string;
  updatedAt?: string;
}

export type MuscleGroup =
  | "Brust"
  | "Rücken"
  | "Beine"
  | "Schultern"
  | "Bizeps"
  | "Trizeps"
  | "Bauch"
  | "Gluteus"
  | "Waden"
  | "Compound"
  | "Sonstiges";

export interface ExerciseDBItem {
  id: string;
  name: string;
  muscleGroup: string;
  isTimeBased?: boolean;
  laterality?: "bilateral" | "unilateral";
  equipmentType?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FoodItem {
  id: string;
  name: string;
  category: string;
  kcalPer100g: number;
  proteinPer100g: number;
  /** Net carbs (EU standard: excludes dietary fiber). Do NOT include fiberPer100g here. */
  carbsPer100g: number;
  fatPer100g: number;
  /** Dietary fiber, always tracked separately from carbsPer100g. */
  fiberPer100g: number;
  saltPer100g: number;
  defaultAmount?: number;
  defaultAmountUnit?: string;
  /** Human-readable serving description, e.g. "100 g", "1 Stück ca. 60 g" */
  servingLabel?: string;
  notes?: string;
  isActive?: boolean;      // undefined = active; false = deactivated
  /** Origin of the food entry; absent/null = legacy or base food */
  source?: "manual" | "external";
  createdAt?: string;
  updatedAt?: string;
}

export interface MealEntry {
  foodItemId: string;
  foodItem: FoodItem;
  amountG: number;
}

export interface Meal {
  id: string;
  name: string;
  time?: string | null; // "08:00" or null = no fixed time
  entries: MealEntry[];
  note?: string;
  isFreeMeal?: boolean;
}

export type MealPlanType = "fixed" | "macro_targets";

export interface MacroTargets {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
}

export interface MealPlan {
  id: string;
  athleteId: string;
  title: string;
  /** Defaults to "fixed" when absent (backward compat). */
  planType?: MealPlanType;
  macroTargets?: MacroTargets;
  meals: Meal[];
  coachNote?: string;
  createdAt: string;
  isActive?: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  sets: number;
  reps: string; // e.g. "8-12"; interpreted as seconds/range when isTimeBased is true
  rir?: number;
  rpe?: number;
  restSeconds?: number;
  note?: string;           // individual coach note for this athlete
  videoUrl?: string;       // execution link (mapped from DB's executionLink on import)
  muscleGroup?: string;    // snapshot from ÜbungenDB
  laterality?: "bilateral" | "unilateral"; // snapshot from ÜbungenDB; can be overridden per-athlete
  equipmentType?: string;  // snapshot/override: "Maschine"|"Kurzhantel"|"Langhantel"|"Kabelzug"|"Körpergewicht"|"Smith-Maschine"
  isTimeBased?: boolean;   // snapshot from ÜbungenDB
  exerciseDbNote?: string; // snapshot of DB notes
  exerciseDbId?: string;   // reference to ExerciseDBItem (snapshot approach)
  cadence?: { eccentric: number; bottomHold: number; concentric: number; topHold: number };
  customValue?: number;
  /** Athlete-specific variant label, e.g. "Gym Mitte". Drives the trackingKey in logs. */
  variantLabel?: string;
}

/** Athlete-specific exercise variant, e.g. "Preacher Curl at Gym Mitte". */
export interface ExerciseVariant {
  id: string;
  exerciseDbId: string;
  label: string;
  createdAt: string;
}

export interface TrainingDay {
  id: string;
  dayName: string; // "Montag" or "Training A"
  label: string; // "Push"
  exercises: Exercise[];
  note?: string;
  cardioNote?: string; // Per-day cardio instructions
}

export interface TrainingPlan {
  id: string;
  athleteId: string;
  title: string;
  days: TrainingDay[];
  coachNote?: string;
  createdAt: string;
  mode?: TrainingPlanMode; // "weekday" = fixed days, "flexible" = Training A/B/C
  schritteProTag?: number;
  cardioMinuten?: number;
  cardioFrequenz?: "woche" | "taeglich";
  cardioIntensity?: string;
  trackedFields?: {
    weight: boolean;
    reps: boolean;
    rir: boolean;
    cadence: boolean;
    custom?: { label: string; enabled: boolean };
  };
  isActive?: boolean;
}

export interface Supplement {
  id: string;
  name: string;
  dosage: string;            // individuelle Dosierungsmenge (athletenspezifisch)
  standardDosage?: string;   // Snapshot aus SupplementDB bei Übernahme
  timing: string;
  instructions: string;
  note?: string;
  link?: string;             // Snapshot aus SupplementDB (Produktseite, Studie etc.)
  supplementDBId?: string;   // Referenz auf SupplementDBItem (informativ)
}

export interface SupplementPlan {
  id: string;
  athleteId: string;
  title?: string;
  supplements: Supplement[];
  coachNote?: string;
  createdAt?: string;
  isActive?: boolean;
}

// ─── Season Plan (Jahresplan) ────────────────────────────────────────────────

export type PhaseType = "bulk" | "cut" | "mini_cut" | "maintenance" | "peak" | "other";

export interface SeasonPhase {
  id: string;
  /** Free-form label; for type 'other' usually set by the coach (e.g. "Sonstiges"). */
  name: string;
  type: PhaseType;
  /** ISO yyyy-mm-dd */
  startDate: string;
  /** ISO yyyy-mm-dd */
  endDate: string;
  /** Which value is user-driven: fix the end date or fix the rate. */
  inputMode: "target_and_date" | "target_and_rate";
  startWeight: number;
  targetWeight: number;
  /** kg per week, signed (negative = diet, positive = bulk, ~0 = maintenance). */
  targetRatePerWeek: number;
  /** Only used for maintenance/peak phases. Default 0.5 kg. */
  corridorKg?: number;
  /** Green zone (± % of planned rate). Default 25. */
  toleranceGreenPct?: number;
  /** Yellow zone (± % of planned rate). Default 50. */
  toleranceYellowPct?: number;
  coachNote?: string;
  athleteNote?: string;
}

export interface SeasonPlan {
  id: string;
  athleteId: string;
  title: string;
  phases: SeasonPhase[];
  visibleToAthlete: boolean;
  showStatusToAthlete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  athleteId: string;
  type: "coach_visible" | "coach_internal" | "athlete_comment";
  content: string;
  createdAt: string;
}

export interface PlanChangeRequest {
  id: string;
  athleteId: string;
  planType: "training" | "nutrition";
  proposedPlan: TrainingPlan | MealPlan;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export interface LegalConsent {
  privacyAccepted: boolean;
  healthDataConsentAccepted: boolean;
  signatureFullName: string;
  signedAt: string; // ISO-Timestamp
  documentVersion: string;
  // Legacy fields kept for backward compat with pre-2026-07-29 records
  privacyAcceptedAt?: string;
  contractAccepted?: boolean;
  contractAcceptedAt?: string;
  signatureDataUrl?: string;
  signedName?: string;
  legalVersion?: string;
}

export interface Athlete {
  id: string;
  name: string;
  email?: string;
  pin: string;
  athleteNumber?: string;  // vierstellig mit führenden Nullen, z.B. "0001"
  avatarInitials: string;
  onboardingCompleted?: boolean;
  introVideoSeen?: boolean;
  isNewSignup?: boolean;
  seenToolIntros?: string[];
  legalConsent?: LegalConsent;
  profile?: AthleteProfile;
  /** Optional profile image — base64 dataUrl locally; swap url for remote URL when connecting cloud storage */
  profileImage?: ProgressImage;
  startWeight: number;
  currentWeight: number;
  targetWeight: number;
  goalType: GoalType;
  goalText?: string;
  checkInDay: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sunday

  // Coach-internal profile data
  startDate?: string; // ISO yyyy-mm-dd — auto-set at creation, not editable
  competitionDate?: string; // ISO yyyy-mm-dd (label: "Zieldatum")
  zielBeschreibung?: string; // free-text goal description
  experienceLevel?: ExperienceLevel;
  trainingHistory?: string;
  injuries?: string;
  specialNotes?: string;
  trackingDevice?: TrackingDevice;
  trackingDeviceCustom?: string;
  street?: string;
  zipCode?: string;
  city?: string;

  // Check-in configuration
  dailyCheckConfig?: DailyCheckConfig;
  weeklyCheckConfig?: WeeklyCheckConfig;

  isHidden?: boolean;
  /** Coach marked the check-in of this check-in date as done: { [checkInDate]: completedAt ISO date }. */
  checkInDone?: Record<string, string>;

  /** Athlete-specific exercise variants, created by the coach. */
  exerciseVariants?: ExerciseVariant[];

  coachNote: string;
  visibleNote: string;
  dailyCheckIns: DailyCheckIn[];
  weeklyCheckIns: WeeklyCheckIn[];
  weeklyAdjustments?: WeeklyAdjustment[];
  trainingLogs?: TrainingLog[];
  calorieTrackerDays?: CalorieTrackerDay[];
  /** @deprecated Migrate via loadAthletes() → use mealPlans instead */
  mealPlan?: MealPlan;
  mealPlans?: MealPlan[];
  trainingPlan?: TrainingPlan;
  trainingPlans?: TrainingPlan[];
  supplementPlan?: SupplementPlan;
  supplementPlans?: SupplementPlan[];
  seasonPlan?: SeasonPlan;
  notes: Note[];
  joinedAt: string;
  weeklyTrendTargetPercent?: number;
  planBearbeitungErlaubt?: boolean;
  planChangeRequests?: PlanChangeRequest[];
}

export interface VideoFeedback {
  id: string;
  athleteId: string;
  title: string;
  date: string; // ISO yyyy-mm-dd
  loomUrl: string;
  seenAt?: string; // ISO timestamp – set when athlete first opens it
  createdAt: string;
  category: "technik-feedback" | "checkin" | "sonstiges";
  linkedExerciseIds?: string[]; // only relevant for category === 'technik-feedback'
  linkedWeeklyCheckInId?: string; // only relevant for category === 'checkin'
}

export interface LoginHelpRequest {
  id: string;
  enteredName: string;
  note?: string;
  requestedAt: string;
  status: "open" | "resolved";
}

// ─── Athlete Onboarding Profile ───────────────────────────────────────────────

export interface AthleteProfile {
  personal?: { email?: string; birthDate?: string };
  body?: {
    lowestWeightThreeYears?: number; lowestWeightUnknown?: boolean;
    highestWeightThreeYears?: number; highestWeightUnknown?: boolean;
    targetWeightUnknown?: boolean;
  };
  lifestyle?: {
    occupation?: string; weeklyWorkloadHours?: number; weeklyWorkloadUnknown?: boolean;
    dailyPlanningScore?: number; dailyRoutine?: string; stressLevel?: number;
    averageSteps?: number; averageStepsUnknown?: boolean; dailyActivityLevel?: number;
    currentCardio?: string; weeklyTimeInvestment?: number;
  };
  recovery?: {
    sleepHours?: number; sleepHoursUnknown?: boolean; sleepQuality?: number;
    morningRecovery?: number; sleepScheduleRegularity?: number; shiftWork?: string;
    sleepDisruptors?: string[]; sleepDisruptorsOther?: string;
  };
  health?: {
    hasInjuries?: string; injuriesDetail?: string; problematicMovements?: string;
    hasHealthIssues?: string; healthIssuesDetail?: string; medications?: string;
    medicationsDetail?: string; hasDigestionIssues?: string; digestionDetail?: string;
    otherLimitations?: string;
  };
  nutrition?: {
    dietType?: string[]; currentNutritionConcept?: string; currentTrackingStatus?: string;
    preferredNutritionMethod?: string; calorieCountingConfidence?: number;
    macroConfidence?: number; macroAdherenceConfidence?: number;
    mealPlanAdherenceConfidence?: number; nutritionProblems?: string[];
    nutritionProblemsOther?: string; currentCalories?: number; currentCaloriesUnknown?: boolean;
    knowsMacros?: string; currentMacros?: { protein?: number; carbs?: number; fat?: number };
    mealRegularity?: number; eatingOutFrequency?: string; weighingFoodWillingness?: number;
  };
  foodPreferences?: {
    proteinSources?: string[]; proteinSourcesOther?: string;
    carbSources?: string[]; carbSourcesOther?: string;
    fatSources?: string[]; fatSourcesOther?: string;
    favoriteFoods?: string; dislikedFoods?: string; intoleratedFoods?: string;
    triggerFoods?: string; hungerTiming?: string; cravingsFrequency?: number;
    emotionalEatingFrequency?: number; emotionalEatingSkipped?: boolean;
  };
  supplements?: {
    currentSupplements?: string[]; currentSupplementsOther?: string;
    supplementTiming?: string; supplementTimingDetail?: string;
    unwantedSupplements?: string; caffeineMg?: number; caffeineUnknown?: boolean;
    caffeineSources?: string[]; caffeineTiming?: string;
    preWorkoutNutrition?: string; postWorkoutNutrition?: string;
  };
  training?: {
    trainingAge?: string; structuredTrainingAge?: string; trainingExperienceLevel?: string;
    trainingHistory?: string; bulkCutHistory?: string; bulkCutHistoryDetail?: string;
    previousSplit?: string[]; previousSplitOther?: string; weeklySessions?: number;
    currentSessionDuration?: number; desiredSessionDuration?: number;
    progressionMethod?: string[]; tracksPerformance?: string;
    freeWeightsOrMachines?: string; effectiveExercises?: string;
    ineffectiveExercises?: string; avoidedExercises?: string; bestLifts?: string;
  };
  availability?: {
    realisticTrainingDays?: number; availableWeekdays?: number[];
    unavailableWeekdays?: number[]; sessionTimeAvailable?: number;
    trainingLocation?: string; equipment?: string; scheduleFlexibility?: number;
    cardioPossible?: string; realisticCardioSessions?: number; realisticCardioUnknown?: boolean;
  };
  goals?: {
    shortTermGoal?: string; longTermGoal?: string; priorities?: string[];
    prioritiesOther?: string; targetDateOrEvent?: string; noTargetDate?: boolean;
    physiqueImportance?: number; strengthImportance?: number; lifestyleImportance?: number;
    previousBarriers?: string; successDefinition?: string;
  };
  coachingPreferences?: {
    preferenceStructureFlexibility?: string; feedbackDirectness?: number;
    explanationDepth?: string; motivationDrivers?: string[]; motivationDriversOther?: string;
    checkInReliability?: number; preferredCheckInDay?: number;
  };
  finalNotes?: {
    coachShouldKnow?: string; supportFocus?: string; thingsToAvoid?: string;
    confirmed?: boolean;
  };
}

export interface CoachCredentials {
  email: string;
  password: string;
}

export type UserRole = "coach" | "athlete";

export interface AuthState {
  role: UserRole | null;
  athleteId: string | null;
}

export interface WeekAnalysis {
  /** null = not enough data */
  currentWeekAvg: number | null;
  previousWeekAvg: number | null;
  changeKg: number | null;
  changePercent: number | null;
  trend: "rising" | "falling" | "stable";
}

export interface MaintenanceMode {
  isActive: boolean;
  startTime: string;
  endTime: string;
  message?: string;
}

export interface OnboardingCode {
  id: string;
  code: string;
  createdAt: string;
}

export interface AthleteDataExport {
  meta: {
    athleteId: string;
    athleteName: string;
    from: string;
    to: string;
    exportedAt: string;
  };
  dailyCheckIns: DailyCheckIn[];
  weeklyCheckIns: WeeklyCheckIn[];
  trainingLogs: TrainingLog[];
  calorieTrackerDays: CalorieTrackerDay[];
  weeklyAdjustments: WeeklyAdjustment[];
  notes: Note[];
  videoFeedbacks: VideoFeedback[];
  snapshot: {
    profile: AthleteProfile | undefined;
    legalConsent: LegalConsent | undefined;
    startWeight: number;
    currentWeight: number;
    targetWeight: number;
    goalType: GoalType;
    goalText: string | undefined;
    checkInDay: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    startDate: string | undefined;
    competitionDate: string | undefined;
    zielBeschreibung: string | undefined;
    experienceLevel: ExperienceLevel | undefined;
    trainingHistory: string | undefined;
    injuries: string | undefined;
    specialNotes: string | undefined;
    coachNote: string;
    visibleNote: string;
    joinedAt: string;
    trainingPlan: TrainingPlan | undefined;
    trainingPlans: TrainingPlan[];
    mealPlans: MealPlan[];
    supplementPlan: SupplementPlan | undefined;
    supplementPlans: SupplementPlan[];
    dailyCheckConfig: DailyCheckConfig | undefined;
    weeklyCheckConfig: WeeklyCheckConfig | undefined;
  };
}

// ── Klientencheck export (flat, field-selectable) ─────────────────────────────

export type ExportFieldGroup =
  | "weight"
  | "sleep"
  | "steps"
  | "vitals"
  | "wellbeing"
  | "nutrition"
  | "training"
  | "notes"
  | "weeklyRatings"
  | "coachNotes"
  | "photos";

export interface AthleteExportOptions {
  athleteId: string;
  from: string;
  to: string;
  fields: ExportFieldGroup[];
}

export interface AthleteExportJson {
  schemaVersion: 1;
  exportedAt: string;
  athlete: { id: string; name: string };
  range: { from: string; to: string };
  selectedFields: ExportFieldGroup[];
  data: {
    weight?: Array<{ date: string; weight: number }>;
    sleep?: Array<{ date: string; sleepHours: number; sleepQuality: number; sleepScore?: number }>;
    steps?: Array<{ date: string; steps: number }>;
    vitals?: Array<{ date: string; restingHeartRate?: number; hrv?: number; spO2?: number; bloodPressureSystolic?: number; bloodPressureDiastolic?: number }>;
    wellbeing?: Array<{ date: string; energyLevel: number; stressLevel: number; mood: number; appetite: number; digestion: number }>;
    nutrition?: Array<{ date: string; nutritionStatus?: string; calories?: number; protein?: number; carbs?: number; fat?: number; fiber?: number; salt?: number }>;
    training?: Array<{ date: string; training: boolean; trainingQuality?: number; cardio: boolean; cardioDuration?: number; caffeine?: number }>;
    notes?: Array<{ date: string; note: string }>;
    weeklyRatings?: Array<{ date: string; weekStart: string; overallWeekRating: number; weekSatisfaction: number; selfSatisfaction: number; nutritionAdherence: number; trainingRating: number; recoveryRating?: number; sleepAvg?: number; stressAvg: number; energyAvg: number; hungerCravings?: string; specialEvents?: string; freeNote?: string }>;
    coachNotes?: Array<{ date: string; coachNote: string }>;
    photos?: Array<{ date: string; fileName: string; uploadedAt: string; url?: string }>;
  };
}
