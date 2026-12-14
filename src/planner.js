const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const GRADE_POINTS = Object.freeze({
  'A+': 4.0,
  A: 4.0,
  'A-': 3.7,
  'B+': 3.3,
  B: 3.0,
  'B-': 2.7,
  'C+': 2.3,
  C: 2.0,
  'C-': 1.7,
  'D+': 1.3,
  D: 1.0,
  'D-': 0.7,
  F: 0,
});

export const LETTER_THRESHOLDS = Object.freeze([
  ['A+', 97],
  ['A', 93],
  ['A-', 90],
  ['B+', 87],
  ['B', 83],
  ['B-', 80],
  ['C+', 77],
  ['C', 73],
  ['C-', 70],
  ['D+', 67],
  ['D', 63],
  ['D-', 60],
  ['F', 0],
]);

export const TARGET_THRESHOLDS = Object.freeze(
  LETTER_THRESHOLDS.reduce((acc, [letter, threshold]) => {
    acc[letter] = threshold;
    return acc;
  }, {})
);

export const TASK_PROFILES = Object.freeze({
  exam: Object.freeze({ base: 2, difficulty: 1.2, weight: 0.7, prepDays: 6, typeWeight: 5 }),
  test: Object.freeze({ base: 1.5, difficulty: 1, weight: 0.55, prepDays: 5, typeWeight: 4 }),
  quiz: Object.freeze({ base: 0.75, difficulty: 0.65, weight: 0.3, prepDays: 3, typeWeight: 3 }),
  project: Object.freeze({ base: 2.5, difficulty: 1.4, weight: 0.9, prepDays: 8, typeWeight: 4 }),
  assignment: Object.freeze({ base: 0.75, difficulty: 0.55, weight: 0.35, prepDays: 3, typeWeight: 2 }),
  homework: Object.freeze({ base: 0.6, difficulty: 0.45, weight: 0.25, prepDays: 2, typeWeight: 1.5 }),
});

export const DAY_NAMES = Object.freeze(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);

const DAY_LOOKUP = Object.freeze({
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
});

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value, places = 2) {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function roundToQuantum(value, quantum = 0.25) {
  return roundTo(Math.round(value / quantum) * quantum, 2);
}

export function normalizeDate(input) {
  if (input instanceof Date && Number.isFinite(input.getTime())) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  if (typeof input === 'string') {
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (dateOnly) {
      const [, year, month, day] = dateOnly;
      const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
      if (
        parsed.getUTCFullYear() === Number(year) &&
        parsed.getUTCMonth() === Number(month) - 1 &&
        parsed.getUTCDate() === Number(day)
      ) {
        return parsed;
      }
      throw new TypeError(`Invalid calendar date: ${input}`);
    }

    const parsed = new Date(input);
    if (Number.isFinite(parsed.getTime())) {
      return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
    }
  }

  throw new TypeError(`Invalid date: ${input}`);
}

export function addDays(dateInput, days) {
  const date = normalizeDate(dateInput);
  return new Date(date.getTime() + days * MS_PER_DAY);
}

export function diffDays(laterInput, earlierInput) {
  return Math.round((normalizeDate(laterInput).getTime() - normalizeDate(earlierInput).getTime()) / MS_PER_DAY);
}

export function formatISODate(dateInput) {
  const date = normalizeDate(dateInput);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeLetterGrade(grade) {
  if (typeof grade !== 'string') {
    throw new TypeError('Letter grade must be a string');
  }
  return grade.trim().toUpperCase().replace(/\s+/g, '');
}

export function letterToPoints(letter) {
  const normalized = normalizeLetterGrade(letter);
  if (!Object.hasOwn(GRADE_POINTS, normalized)) {
    throw new TypeError(`Unknown letter grade: ${letter}`);
  }
  return GRADE_POINTS[normalized];
}

export function percentToLetter(percent) {
  assertFiniteNumber(percent, 'percent');
  for (const [letter, threshold] of LETTER_THRESHOLDS) {
    if (percent >= threshold) return letter;
  }
  return 'F';
}

export function gradeToPoints(grade) {
  if (typeof grade === 'number') {
    assertFiniteNumber(grade, 'grade');
    if (grade >= 0 && grade <= 4.3) return grade;
    return letterToPoints(percentToLetter(grade));
  }
  return letterToPoints(grade);
}

export function courseBonus(course = {}) {
  if (course.weighted === false) return 0;
  const type = String(course.type ?? course.level ?? '').trim().toLowerCase();
  if (['ap', 'ib', 'advanced placement', 'dual enrollment', 'dual-enrollment'].includes(type)) return 1;
  if (['honors', 'honour', 'accelerated', 'advanced'].includes(type)) return 0.5;
  if (course.ap === true || course.ib === true) return 1;
  if (course.honors === true) return 0.5;
  const explicit = Number(course.bonus ?? 0);
  return Number.isFinite(explicit) && explicit > 0 ? explicit : 0;
}

export function computeGPA(courses, options = {}) {
  if (!Array.isArray(courses)) {
    throw new TypeError('courses must be an array');
  }

  const rows = courses
    .filter((course) => course && Number(course.credits) > 0 && course.grade !== undefined && course.grade !== null)
    .map((course, index) => {
      const credits = Number(course.credits);
      assertFiniteNumber(credits, `credits for course ${index + 1}`);
      const letter = typeof course.grade === 'number' && course.grade > 4.3
        ? percentToLetter(course.grade)
        : typeof course.grade === 'string'
          ? normalizeLetterGrade(course.grade)
          : null;
      const unweightedPoints = gradeToPoints(course.grade);
      const bonus = clamp(Number(courseBonus(course)), 0, 1.5);
      const weightedPoints = roundTo(unweightedPoints + bonus, 3);
      return {
        index,
        name: String(course.name ?? `Course ${index + 1}`),
        credits,
        grade: course.grade,
        letter,
        unweightedPoints: roundTo(unweightedPoints, 3),
        bonus: roundTo(bonus, 3),
        weightedPoints,
        unweightedQualityPoints: roundTo(unweightedPoints * credits, 3),
        weightedQualityPoints: roundTo(weightedPoints * credits, 3),
      };
    });

  const totalCredits = roundTo(rows.reduce((sum, row) => sum + row.credits, 0), 3);
  const unweightedQualityPoints = roundTo(rows.reduce((sum, row) => sum + row.unweightedQualityPoints, 0), 3);
  const weightedQualityPoints = roundTo(rows.reduce((sum, row) => sum + row.weightedQualityPoints, 0), 3);

  return {
    courses: rows,
    totalCredits,
    unweightedQualityPoints,
    weightedQualityPoints,
    unweightedGpa: totalCredits > 0 ? roundTo(unweightedQualityPoints / totalCredits, 3) : 0,
    weightedGpa: totalCredits > 0 ? roundTo(weightedQualityPoints / totalCredits, 3) : 0,
    courseCount: rows.length,
    scale: options.scale ?? '4.0',
  };
}

export function targetThreshold(target) {
  if (typeof target === 'number') {
    assertFiniteNumber(target, 'target');
    return target;
  }
  const letter = normalizeLetterGrade(target);
  if (!Object.hasOwn(TARGET_THRESHOLDS, letter)) {
    throw new TypeError(`Unknown target grade: ${target}`);
  }
  return TARGET_THRESHOLDS[letter];
}

export function solveFinalExamTarget({
  currentAverage,
  completedWeight,
  finalWeight,
  target,
  maxScore = 100,
}) {
  assertFiniteNumber(currentAverage, 'currentAverage');
  assertFiniteNumber(completedWeight, 'completedWeight');
  assertFiniteNumber(finalWeight, 'finalWeight');
  assertFiniteNumber(maxScore, 'maxScore');
  if (completedWeight < 0 || finalWeight < 0) {
    throw new RangeError('Weights cannot be negative');
  }
  const totalWeight = completedWeight + finalWeight;
  if (totalWeight <= 0) {
    throw new RangeError('At least one weight must be positive');
  }
  if (maxScore <= 0) {
    throw new RangeError('maxScore must be positive');
  }

  const targetPercent = targetThreshold(target);
  const maxPossible = roundTo(
    (currentAverage * completedWeight + maxScore * finalWeight) / totalWeight,
    3
  );
  const minPossible = roundTo((currentAverage * completedWeight) / totalWeight, 3);

  if (finalWeight === 0) {
    const secured = currentAverage >= targetPercent;
    return {
      targetPercent,
      requiredPercent: secured ? 0 : null,
      requiredPercentExact: secured ? 0 : null,
      feasible: secured,
      alreadySecured: secured,
      status: secured ? 'secured' : 'impossible',
      maxPossible,
      minPossible,
      shortfallPoints: secured ? 0 : roundTo(targetPercent - currentAverage, 3),
      message: secured
        ? 'The target is already secured; the final exam carries no weight.'
        : 'The target is mathematically impossible because the final exam carries no weight.',
    };
  }

  const requiredExact = (targetPercent * totalWeight - currentAverage * completedWeight) / finalWeight;
  const feasible = requiredExact <= maxScore + 1e-9;
  const alreadySecured = requiredExact <= 0;
  const status = alreadySecured ? 'secured' : feasible ? 'achievable' : 'impossible';
  const requiredPercent = feasible ? roundTo(clamp(requiredExact, 0, maxScore), 2) : roundTo(requiredExact, 2);

  return {
    targetPercent,
    requiredPercent,
    requiredPercentExact: roundTo(requiredExact, 4),
    feasible,
    alreadySecured,
    status,
    maxPossible,
    minPossible,
    shortfallPoints: feasible ? 0 : roundTo(requiredExact - maxScore, 3),
    cushionPoints: feasible ? roundTo(maxScore - requiredExact, 3) : 0,
    message: alreadySecured
      ? 'The target is already mathematically secured, even with a zero on the final.'
      : feasible
        ? `You need at least ${roundTo(requiredExact, 2)}% on the final to reach the target.`
        : `This target is mathematically impossible: it would require ${roundTo(requiredExact, 2)}%, above the ${maxScore}% maximum.`,
  };
}

export function solveRemainingAssignmentsTarget({
  currentAverage,
  completedWeight,
  target,
  assignments,
  maxScore = 100,
}) {
  if (!Array.isArray(assignments) || assignments.length === 0) {
    throw new TypeError('assignments must be a non-empty array');
  }
  const weights = assignments.map((assignment, index) => {
    const weight = Number(typeof assignment === 'number' ? assignment : assignment?.weight);
    assertFiniteNumber(weight, `weight for assignment ${index + 1}`);
    if (weight < 0) throw new RangeError('Assignment weights cannot be negative');
    return weight;
  });
  const remainingWeight = roundTo(weights.reduce((sum, weight) => sum + weight, 0), 4);
  const solved = solveFinalExamTarget({
    currentAverage,
    completedWeight,
    finalWeight: remainingWeight,
    target,
    maxScore,
  });
  const message = solved.alreadySecured
    ? 'The target is already mathematically secured, even with zeros on all remaining assignments.'
    : solved.feasible
      ? `You need an average of at least ${solved.requiredPercent}% across all remaining assignments to reach the target.`
      : `This target is mathematically impossible: it would require a ${solved.requiredPercent}% average across the remaining assignments, above the ${maxScore}% maximum.`;
  return {
    ...solved,
    assignmentCount: assignments.length,
    remainingWeight,
    message,
    interpretation: 'requiredPercent is the minimum average needed across all remaining assignments.',
  };
}

function assertFiniteNumber(value, name) {
  if (!Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function optionalFiniteNumber(value) {
  if (value === undefined || value === null || value === '') return undefined;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

export function normalizeDay(day) {
  if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) return day;
  if (typeof day === 'string') {
    const normalized = DAY_LOOKUP[day.trim().toLowerCase()];
    if (normalized !== undefined) return normalized;
  }
  throw new TypeError(`Invalid day: ${day}`);
}

export function parseTimeToHours(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') throw new TypeError(`Invalid time: ${value}`);
  const input = value.trim().toLowerCase();
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(input);
  if (!match) throw new TypeError(`Invalid time: ${value}`);
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const meridiem = match[3];
  if (minute > 59) throw new TypeError(`Invalid time: ${value}`);
  if (meridiem) {
    if (hour < 1 || hour > 12) throw new TypeError(`Invalid time: ${value}`);
    if (meridiem === 'am' && hour === 12) hour = 0;
    if (meridiem === 'pm' && hour !== 12) hour += 12;
  }
  if (!meridiem && hour > 24) throw new TypeError(`Invalid time: ${value}`);
  return roundTo(hour + minute / 60, 4);
}

export function eventDurationHours(event) {
  if (Number.isFinite(Number(event?.hours)) && Number(event.hours) > 0) {
    return roundTo(Number(event.hours), 3);
  }
  if (event?.start === undefined || event?.end === undefined) {
    throw new TypeError(`Event "${event?.name ?? 'Unnamed event'}" needs positive hours or start/end times`);
  }
  const start = parseTimeToHours(event.start);
  let end = parseTimeToHours(event.end);
  if (end <= start) end += 24;
  return roundTo(end - start, 3);
}

export function normalizeRecurringEvent(event, index = 0, fallbackKind = 'activity') {
  if (!event || typeof event !== 'object') throw new TypeError('Events must be objects');
  const rawDays = event.days ?? (event.day !== undefined ? [event.day] : null);
  if (!Array.isArray(rawDays) || rawDays.length === 0) {
    throw new TypeError(`Event "${event.name ?? index + 1}" needs at least one recurring day`);
  }
  const days = [...new Set(rawDays.map(normalizeDay))].sort((a, b) => a - b);
  const normalized = {
    id: String(event.id ?? `event-${index + 1}`),
    name: String(event.name ?? 'Commitment'),
    kind: String(event.kind ?? event.type ?? fallbackKind).toLowerCase(),
    days,
    hours: eventDurationHours(event),
    start: event.start,
    end: event.end,
  };
  if (event.start !== undefined) normalized.startHour = parseTimeToHours(event.start);
  if (event.end !== undefined) {
    normalized.endHour = parseTimeToHours(event.end);
    if (normalized.endHour <= normalized.startHour) normalized.endHour += 24;
  }
  return normalized;
}

export function normalizeOneTimeCommitment(event, index = 0) {
  if (!event || typeof event !== 'object') throw new TypeError('One-time commitments must be objects');
  if (!event.date) throw new TypeError(`One-time commitment "${event.name ?? index + 1}" needs a date`);
  return {
    id: String(event.id ?? `one-time-${index + 1}`),
    name: String(event.name ?? 'One-time commitment'),
    kind: String(event.kind ?? event.type ?? 'commitment').toLowerCase(),
    date: formatISODate(event.date),
    hours: eventDurationHours(event),
  };
}

export function detectScheduleOverlaps(events) {
  const overlaps = [];
  for (let day = 0; day < 7; day += 1) {
    const timed = events
      .filter((event) => event.days.includes(day) && Number.isFinite(event.startHour) && Number.isFinite(event.endHour))
      .sort((a, b) => a.startHour - b.startHour || a.name.localeCompare(b.name));
    for (let outer = 0; outer < timed.length; outer += 1) {
      for (let inner = outer + 1; inner < timed.length; inner += 1) {
        const first = timed[outer];
        const second = timed[inner];
        const overlapStart = Math.max(first.startHour, second.startHour);
        const overlapEnd = Math.min(first.endHour, second.endHour);
        if (overlapEnd > overlapStart + 1e-9) {
          overlaps.push({
            day,
            dayName: DAY_NAMES[day],
            events: [first.name, second.name],
            overlapHours: roundTo(overlapEnd - overlapStart, 2),
          });
        }
      }
    }
  }
  return overlaps;
}

export function analyzeTimeBudget(schedule = {}) {
  const sleepInput = Number(schedule.sleepHoursPerNight ?? schedule.sleepHours ?? 8);
  assertFiniteNumber(sleepInput, 'sleepHoursPerNight');
  const personalHoursPerDay = Number(schedule.personalHoursPerDay ?? 1.5);
  assertFiniteNumber(personalHoursPerDay, 'personalHoursPerDay');
  if (sleepInput < 0 || sleepInput > 16) throw new RangeError('sleepHoursPerNight must be between 0 and 16');
  if (personalHoursPerDay < 0 || personalHoursPerDay > 8) {
    throw new RangeError('personalHoursPerDay must be between 0 and 8');
  }

  const protectedSleepHours = Math.max(8, sleepInput);
  const directClasses = (schedule.classes ?? []).map((event, index) => normalizeRecurringEvent(event, index, 'class'));
  const directActivities = (schedule.activities ?? []).map((event, index) => normalizeRecurringEvent(event, index + directClasses.length, 'activity'));
  const normalizedCommitments = (schedule.commitments ?? []).map((event, index) => normalizeRecurringEvent(
    event,
    index + directClasses.length + directActivities.length,
    'commitment'
  ));
  const commitmentClasses = normalizedCommitments.filter((event) => event.kind === 'class');
  const commitmentActivities = normalizedCommitments.filter((event) => event.kind !== 'class');
  const classes = [...directClasses, ...commitmentClasses];
  const activities = [...directActivities, ...commitmentActivities];
  const events = [...classes, ...activities];

  const classHoursPerWeek = roundTo(
    classes.reduce((sum, event) => sum + event.hours * event.days.length, 0),
    2
  );
  const activityHoursPerWeek = roundTo(
    activities.reduce((sum, event) => sum + event.hours * event.days.length, 0),
    2
  );
  const sleepHoursPerWeek = roundTo(protectedSleepHours * 7, 2);
  const personalHoursPerWeek = roundTo(personalHoursPerDay * 7, 2);
  const committedHoursPerWeek = roundTo(classHoursPerWeek + activityHoursPerWeek, 2);
  const usedHoursPerWeek = roundTo(sleepHoursPerWeek + personalHoursPerWeek + committedHoursPerWeek, 2);
  const freeStudyHoursPerWeek = roundTo(168 - usedHoursPerWeek, 2);
  const overlaps = detectScheduleOverlaps(events);

  const daily = Array.from({ length: 7 }, (_, day) => {
    const dayClasses = classes.filter((event) => event.days.includes(day));
    const dayActivities = activities.filter((event) => event.days.includes(day));
    const classHours = roundTo(dayClasses.reduce((sum, event) => sum + event.hours, 0), 2);
    const activityHours = roundTo(dayActivities.reduce((sum, event) => sum + event.hours, 0), 2);
    const capacityBeforeCap = 24 - protectedSleepHours - personalHoursPerDay - classHours - activityHours;
    const maxStudyCap = optionalFiniteNumber(schedule.maxStudyHoursPerDay);
    const capacityHours = roundTo(
      Math.max(0, Number.isFinite(maxStudyCap) ? Math.min(capacityBeforeCap, maxStudyCap) : capacityBeforeCap),
      2
    );
    return {
      day,
      dayName: DAY_NAMES[day],
      classHours,
      activityHours,
      committedHours: roundTo(classHours + activityHours, 2),
      sleepHours: protectedSleepHours,
      personalHours: personalHoursPerDay,
      capacityHours,
      events: [...dayClasses, ...dayActivities].map((event) => event.name),
    };
  });

  const cappedStudyCapacityHoursPerWeek = roundTo(
    daily.reduce((sum, day) => sum + day.capacityHours, 0),
    2
  );

  const warnings = [];
  if (sleepInput < 8) {
    warnings.push('Sleep is below the protected 8-hour minimum; capacity was calculated with 8 hours reserved.');
  }
  if (freeStudyHoursPerWeek < 0) {
    warnings.push('The weekly schedule is overcommitted: classes, activities, sleep, and personal time exceed 168 hours.');
  }
  if (overlaps.length > 0) {
    warnings.push('Some recurring commitments overlap, so the calendar may not be physically realistic.');
  }

  return {
    sleepHoursPerNight: sleepInput,
    protectedSleepHours,
    personalHoursPerDay,
    classHoursPerWeek,
    activityHoursPerWeek,
    committedHoursPerWeek,
    sleepHoursPerWeek,
    personalHoursPerWeek,
    usedHoursPerWeek,
    freeStudyHoursPerWeek,
    cappedStudyCapacityHoursPerWeek,
    averageFreeStudyHoursPerDay: roundTo(freeStudyHoursPerWeek / 7, 2),
    averageSafeStudyHoursPerDay: roundTo(cappedStudyCapacityHoursPerWeek / 7, 2),
    realistic: freeStudyHoursPerWeek >= 0 && sleepInput >= 8 && overlaps.length === 0,
    overlaps,
    warnings,
    daily,
    events,
  };
}

function normalizeTaskType(type) {
  const normalized = String(type ?? 'assignment').trim().toLowerCase();
  return Object.hasOwn(TASK_PROFILES, normalized) ? normalized : 'assignment';
}

export function estimateTaskHours(task = {}) {
  if (Number.isFinite(Number(task.estimatedHours)) && Number(task.estimatedHours) >= 0) {
    return roundToQuantum(Number(task.estimatedHours), 0.25);
  }
  const type = normalizeTaskType(task.type);
  const profile = TASK_PROFILES[type];
  const difficulty = clamp(Number(task.difficulty ?? 3), 1, 5);
  const weight = clamp(Number(task.examWeight ?? task.weight ?? profile.typeWeight), 1, 10);
  return roundToQuantum(profile.base + difficulty * profile.difficulty + weight * profile.weight, 0.25);
}

function normalizeTask(task, index, startDate) {
  if (!task || typeof task !== 'object') throw new TypeError('Tasks must be objects');
  if (!task.dueDate) throw new TypeError(`Task "${task.title ?? index + 1}" needs a dueDate`);
  const dueDate = normalizeDate(task.dueDate);
  const type = normalizeTaskType(task.type);
  const profile = TASK_PROFILES[type];
  const difficulty = clamp(Number(task.difficulty ?? 3), 1, 5);
  const assessmentWeight = clamp(Number(task.examWeight ?? task.weight ?? profile.typeWeight), 1, 10);
  const rawDaysLeft = diffDays(dueDate, startDate);
  const daysLeft = Math.max(1, rawDaysLeft);
  const priorityScore = roundTo(assessmentWeight * difficulty * daysLeft, 3);
  return {
    id: String(task.id ?? `task-${index + 1}`),
    title: String(task.title ?? task.name ?? `Task ${index + 1}`),
    type,
    dueDate,
    dueDateISO: formatISODate(dueDate),
    difficulty,
    weight: assessmentWeight,
    estimatedHours: estimateTaskHours({ ...task, type }),
    prepDays: clamp(Math.round(Number(task.prepDays ?? profile.prepDays)), 1, 21),
    priorityScore,
    daysLeft: rawDaysLeft,
    overdue: rawDaysLeft < 0,
  };
}

function compareTasks(a, b) {
  return a.dueDate.getTime() - b.dueDate.getTime()
    || b.priorityScore - a.priorityScore
    || a.id.localeCompare(b.id);
}

function eligibleDatesForTask(task, startDate, endDate) {
  if (task.overdue) return [startDate];
  const firstPreferred = addDays(task.dueDate, -task.prepDays);
  const lastPreferred = addDays(task.dueDate, -1);
  const first = firstPreferred.getTime() > startDate.getTime() ? firstPreferred : startDate;
  const last = lastPreferred.getTime() < endDate.getTime() ? lastPreferred : endDate;
  const dates = [];
  for (let cursor = new Date(first); cursor.getTime() <= last.getTime(); cursor = addDays(cursor, 1)) {
    dates.push(new Date(cursor));
  }
  if (dates.length === 0 && task.dueDate.getTime() >= startDate.getTime() && task.dueDate.getTime() <= endDate.getTime()) {
    dates.push(new Date(task.dueDate));
  }
  return dates;
}

export function distributeTotal(total, weights, quantum = 0.25) {
  assertFiniteNumber(total, 'total');
  if (total < 0) throw new RangeError('total cannot be negative');
  if (!Array.isArray(weights) || weights.length === 0) throw new TypeError('weights must be a non-empty array');
  const cleanWeights = weights.map((weight, index) => {
    const numeric = Number(weight);
    assertFiniteNumber(numeric, `weight ${index + 1}`);
    return Math.max(0, numeric);
  });
  const weightSum = cleanWeights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum <= 0 || total === 0) return cleanWeights.map(() => 0);

  const raw = cleanWeights.map((weight) => (weight / weightSum) * total);
  const base = raw.map((value) => Math.floor((value + 1e-9) / quantum) * quantum);
  let unitsRemaining = Math.round((total - base.reduce((sum, value) => sum + value, 0)) / quantum);
  const order = raw
    .map((value, index) => ({ index, remainder: value - base[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);

  const result = [...base];
  for (let cursor = 0; unitsRemaining > 0 && order.length > 0; cursor = (cursor + 1) % order.length) {
    result[order[cursor].index] += quantum;
    unitsRemaining -= 1;
  }
  return result.map((value) => roundTo(value, 2));
}

function allocationWeightsForDates(task, dates) {
  const urgencyBias = 1.15;
  return dates.map((date) => {
    const daysBeforeDue = Math.max(0, diffDays(task.dueDate, date));
    return Math.pow(1 / (daysBeforeDue + 0.75), urgencyBias);
  });
}

function createOneTimeEvents(student) {
  return (student.oneTimeCommitments ?? []).map((event, index) => normalizeOneTimeCommitment(event, index));
}

function budgetForDate(date, analysis, oneTimeEvents, explicitSafeCap) {
  const day = date.getUTCDay();
  const base = analysis.daily[day];
  const dateISO = formatISODate(date);
  const oneTime = oneTimeEvents.filter((event) => event.date === dateISO);
  const oneTimeHours = roundTo(oneTime.reduce((sum, event) => sum + event.hours, 0), 2);
  const committedHours = roundTo(base.committedHours + oneTimeHours, 2);
  const uncappedCapacity = 24 - base.sleepHours - base.personalHours - committedHours;
  let capacityHours = Math.max(0, uncappedCapacity);
  if (Number.isFinite(explicitSafeCap)) capacityHours = Math.min(capacityHours, explicitSafeCap);
  return {
    date: dateISO,
    weekday: day,
    dayName: DAY_NAMES[day],
    classHours: base.classHours,
    activityHours: base.activityHours,
    oneTimeHours,
    committedHours,
    sleepHours: base.sleepHours,
    personalHours: base.personalHours,
    capacityHours: roundTo(capacityHours, 2),
    events: [...base.events, ...oneTime.map((event) => event.name)],
  };
}

function severityForUtilization(utilization, physicallyImpossible) {
  if (physicallyImpossible) return 'critical';
  if (utilization >= 1.5) return 'critical';
  if (utilization >= 1.25) return 'high';
  if (utilization > 1 + 1e-9) return 'moderate';
  return 'none';
}

function recommendationText(crunchDays, lightestDays) {
  const recommendations = [];
  for (const day of crunchDays.slice(0, 4)) {
    const target = lightestDays.find((candidate) => candidate.date < day.date && candidate.spareHours > 0.75);
    if (target) {
      recommendations.push(
        `Move about ${Math.min(day.overCapacityBy, target.spareHours).toFixed(2)}h of work from ${day.date} to ${target.date}.`
      );
    } else {
      recommendations.push(`Reduce scope or start earlier for work currently landing on ${day.date}.`);
    }
  }
  return recommendations;
}

export function detectCrunchDays(tasks, options = {}) {
  if (!Array.isArray(tasks)) throw new TypeError('tasks must be an array');
  const startDate = normalizeDate(options.startDate ?? new Date());
  const days = clamp(Math.round(Number(options.days ?? 14)), 1, 31);
  const endDate = addDays(startDate, days - 1);
  const student = options.student ?? {};
  const analysis = analyzeTimeBudget(student);
  const oneTimeEvents = createOneTimeEvents(student);
  const safeCap = optionalFiniteNumber(options.safeDailyCapHours ?? student.maxStudyHoursPerDay);

  const timeline = [];
  const byDate = new Map();
  for (let offset = 0; offset < days; offset += 1) {
    const date = addDays(startDate, offset);
    const dayBudget = budgetForDate(date, analysis, oneTimeEvents, safeCap);
    const day = {
      ...dayBudget,
      studyHours: 0,
      totalScheduledHours: roundTo(dayBudget.sleepHours + dayBudget.personalHours + dayBudget.committedHours, 2),
      utilization: 0,
      overCapacityBy: 0,
      spareHours: dayBudget.capacityHours,
      isCrunch: false,
      physicallyImpossible: false,
      severity: 'none',
      tasks: [],
    };
    timeline.push(day);
    byDate.set(day.date, day);
  }

  const normalizedTasks = tasks.map((task, index) => normalizeTask(task, index, startDate)).sort(compareTasks);
  const unscheduledTasks = [];

  for (const task of normalizedTasks) {
    const dates = eligibleDatesForTask(task, startDate, endDate);
    if (dates.length === 0) {
      unscheduledTasks.push({
        id: task.id,
        title: task.title,
        dueDate: task.dueDateISO,
        reason: 'Outside the planning horizon',
      });
      continue;
    }
    const weights = allocationWeightsForDates(task, dates);
    const allocations = distributeTotal(task.estimatedHours, weights, 0.25);
    dates.forEach((date, index) => {
      const hours = allocations[index];
      if (hours <= 0) return;
      const key = formatISODate(date);
      const day = byDate.get(key);
      if (!day) return;
      day.tasks.push({
        taskId: task.id,
        title: task.title,
        type: task.type,
        dueDate: task.dueDateISO,
        difficulty: task.difficulty,
        weight: task.weight,
        priorityScore: task.priorityScore,
        estimatedHours: task.estimatedHours,
        hours,
        overdue: task.overdue,
      });
    });
  }

  for (const day of timeline) {
    day.tasks.sort((a, b) => b.priorityScore - a.priorityScore || a.dueDate.localeCompare(b.dueDate) || a.title.localeCompare(b.title));
    day.studyHours = roundTo(day.tasks.reduce((sum, entry) => sum + entry.hours, 0), 2);
    day.totalScheduledHours = roundTo(day.sleepHours + day.personalHours + day.committedHours + day.studyHours, 2);
    day.utilization = day.capacityHours > 0 ? roundTo(day.studyHours / day.capacityHours, 3) : day.studyHours > 0 ? Infinity : 0;
    day.overCapacityBy = roundTo(Math.max(0, day.studyHours - day.capacityHours), 2);
    day.spareHours = roundTo(Math.max(0, day.capacityHours - day.studyHours), 2);
    day.physicallyImpossible = day.totalScheduledHours > 24 + 1e-9;
    day.isCrunch = day.overCapacityBy > 0 || day.physicallyImpossible;
    day.severity = severityForUtilization(day.utilization, day.physicallyImpossible);
  }

  const crunchDays = timeline.filter((day) => day.isCrunch);
  const peakDay = timeline.reduce((peak, day) => {
    if (!peak) return day;
    if (day.utilization === peak.utilization) return day.date < peak.date ? day : peak;
    return day.utilization > peak.utilization ? day : peak;
  }, null);
  const lightestDays = [...timeline].sort((a, b) => b.spareHours - a.spareHours || a.date.localeCompare(b.date));
  const overloadedHours = roundTo(crunchDays.reduce((sum, day) => sum + day.overCapacityBy, 0), 2);

  return {
    startDate: formatISODate(startDate),
    endDate: formatISODate(endDate),
    days,
    generatedAt: formatISODate(startDate),
    studentAnalysis: {
      realistic: analysis.realistic,
      warnings: analysis.warnings,
      freeStudyHoursPerWeek: analysis.freeStudyHoursPerWeek,
      cappedStudyCapacityHoursPerWeek: analysis.cappedStudyCapacityHoursPerWeek,
      averageFreeStudyHoursPerDay: analysis.averageFreeStudyHoursPerDay,
      averageSafeStudyHoursPerDay: analysis.averageSafeStudyHoursPerDay,
      committedHoursPerWeek: analysis.committedHoursPerWeek,
      sleepHoursPerWeek: analysis.sleepHoursPerWeek,
      overlaps: analysis.overlaps,
    },
    timeline,
    tasks: normalizedTasks.map((task) => ({
      id: task.id,
      title: task.title,
      type: task.type,
      dueDate: task.dueDateISO,
      difficulty: task.difficulty,
      weight: task.weight,
      estimatedHours: task.estimatedHours,
      prepDays: task.prepDays,
      priorityScore: task.priorityScore,
      overdue: task.overdue,
    })),
    unscheduledTasks,
    summary: {
      taskCount: normalizedTasks.length,
      scheduledTaskCount: normalizedTasks.length - unscheduledTasks.length,
      totalStudyHours: roundTo(timeline.reduce((sum, day) => sum + day.studyHours, 0), 2),
      crunchCount: crunchDays.length,
      crunchDates: crunchDays.map((day) => day.date),
      overloadedHours,
      peakDay: peakDay ? { date: peakDay.date, utilization: peakDay.utilization, studyHours: peakDay.studyHours } : null,
      averageUtilization: roundTo(
        timeline.reduce((sum, day) => sum + (Number.isFinite(day.utilization) ? day.utilization : 2), 0) / timeline.length,
        3
      ),
      recommendations: recommendationText(crunchDays, lightestDays),
    },
  };
}

export function escapeICSText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n/g, '\\n')
    .replace(/\r/g, '\\n')
    .replace(/\n/g, '\\n');
}

function utf8ByteLength(character) {
  const codePoint = character.codePointAt(0);
  if (codePoint <= 0x7f) return 1;
  if (codePoint <= 0x7ff) return 2;
  if (codePoint <= 0xffff) return 3;
  return 4;
}

export function foldICSLine(line, limit = 75) {
  const input = String(line);
  const folded = [];
  let current = '';
  let currentBytes = 0;
  let continuation = false;

  for (const character of input) {
    const characterBytes = utf8ByteLength(character);
    const capacity = continuation ? limit - 1 : limit;
    if (current.length > 0 && currentBytes + characterBytes > capacity) {
      folded.push(`${continuation ? ' ' : ''}${current}`);
      continuation = true;
      current = character;
      currentBytes = characterBytes;
    } else {
      current += character;
      currentBytes += characterBytes;
    }
  }

  if (current.length > 0 || folded.length === 0) {
    folded.push(`${continuation ? ' ' : ''}${current}`);
  }
  return folded;
}

function hashString(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function formatICSDate(dateInput) {
  return formatISODate(dateInput).replace(/-/g, '');
}

function formatICSDateTimeUTC(input) {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isFinite(date.getTime()) ? date : new Date(Date.UTC(2027, 0, 25));
  const year = safe.getUTCFullYear();
  const month = String(safe.getUTCMonth() + 1).padStart(2, '0');
  const day = String(safe.getUTCDate()).padStart(2, '0');
  const hour = String(safe.getUTCHours()).padStart(2, '0');
  const minute = String(safe.getUTCMinutes()).padStart(2, '0');
  const second = String(safe.getUTCSeconds()).padStart(2, '0');
  return `${year}${month}${day}T${hour}${minute}${second}Z`;
}

export function exportICS(plan, options = {}) {
  if (!plan || !Array.isArray(plan.timeline)) {
    throw new TypeError('exportICS expects a plan with a timeline array');
  }
  const stamp = formatICSDateTimeUTC(options.now ?? `${plan.generatedAt ?? plan.startDate}T00:00:00Z`);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusPulse//Study Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICSText(options.calendarName ?? 'CampusPulse Study Plan')}`,
  ];

  let sequence = 0;
  for (const day of plan.timeline) {
    for (const entry of day.tasks ?? []) {
      sequence += 1;
      const dtstart = formatICSDate(day.date);
      const dtend = formatICSDate(addDays(day.date, 1));
      const uidSource = `${day.date}|${entry.taskId}|${entry.hours}|${sequence}`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${hashString(uidSource)}-${sequence}@campuspulse.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dtstart}`,
        `DTEND;VALUE=DATE:${dtend}`,
        `SUMMARY:${escapeICSText(`Study ${entry.hours}h — ${entry.title}`)}`,
        `DESCRIPTION:${escapeICSText(`${entry.type} due ${entry.dueDate}. Planned ${entry.hours} of ${entry.estimatedHours} hours. Priority score ${entry.priorityScore}.`)}`,
        `CATEGORIES:${escapeICSText(entry.type.toUpperCase())}`,
        'STATUS:CONFIRMED',
        'TRANSP:TRANSPARENT',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  return `${lines.flatMap((line) => foldICSLine(line)).join('\r\n')}\r\n`;
}

export function serializePlan(plan) {
  return JSON.stringify(
    {
      generator: 'CampusPulse',
      version: 1,
      exportedAt: plan?.generatedAt ?? null,
      plan,
    },
    null,
    2
  );
}
