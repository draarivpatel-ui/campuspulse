import test from 'node:test';
import assert from 'node:assert/strict';

import {
  addDays,
  analyzeTimeBudget,
  computeGPA,
  courseBonus,
  detectCrunchDays,
  detectScheduleOverlaps,
  diffDays,
  distributeTotal,
  escapeICSText,
  estimateTaskHours,
  eventDurationHours,
  exportICS,
  foldICSLine,
  formatISODate,
  gradeToPoints,
  letterToPoints,
  normalizeDate,
  normalizeDay,
  normalizeOneTimeCommitment,
  normalizeRecurringEvent,
  parseTimeToHours,
  percentToLetter,
  serializePlan,
  solveFinalExamTarget,
  solveRemainingAssignmentsTarget,
  targetThreshold,
} from '../src/planner.js';

const START = '2027-01-04'; // Monday

function makeStudent(overrides = {}) {
  return {
    sleepHoursPerNight: 8,
    personalHoursPerDay: 0,
    maxStudyHoursPerDay: 20,
    commitments: [],
    ...overrides,
  };
}

function makePlan(tasks, options = {}) {
  return detectCrunchDays(tasks, {
    startDate: START,
    days: 14,
    student: makeStudent(),
    ...options,
  });
}

test('letterToPoints returns exact standard grade points', () => {
  assert.equal(letterToPoints('A'), 4);
  assert.equal(letterToPoints('A-'), 3.7);
  assert.equal(letterToPoints('B+'), 3.3);
  assert.equal(letterToPoints('F'), 0);
});

test('letterToPoints normalizes casing and whitespace', () => {
  assert.equal(letterToPoints(' a- '), 3.7);
  assert.equal(letterToPoints('b+'), 3.3);
});

test('letterToPoints rejects unknown letters', () => {
  assert.throws(() => letterToPoints('Z'), /Unknown letter grade/);
});

test('percentToLetter uses standard inclusive thresholds', () => {
  assert.equal(percentToLetter(97), 'A+');
  assert.equal(percentToLetter(93), 'A');
  assert.equal(percentToLetter(90), 'A-');
  assert.equal(percentToLetter(89.99), 'B+');
  assert.equal(percentToLetter(60), 'D-');
  assert.equal(percentToLetter(59.99), 'F');
});

test('gradeToPoints accepts direct GPA-scale numbers', () => {
  assert.equal(gradeToPoints(3.7), 3.7);
  assert.equal(gradeToPoints(0), 0);
});

test('gradeToPoints converts percentage numbers to letter points', () => {
  assert.equal(gradeToPoints(95), 4);
  assert.equal(gradeToPoints(87), 3.3);
  assert.equal(gradeToPoints(42), 0);
});

test('courseBonus applies AP and IB bonuses', () => {
  assert.equal(courseBonus({ type: 'ap' }), 1);
  assert.equal(courseBonus({ type: 'ib' }), 1);
  assert.equal(courseBonus({ ap: true }), 1);
});

test('courseBonus applies honors bonus', () => {
  assert.equal(courseBonus({ type: 'honors' }), 0.5);
  assert.equal(courseBonus({ honors: true }), 0.5);
});

test('courseBonus honors explicit weighted false and custom bonus', () => {
  assert.equal(courseBonus({ type: 'ap', weighted: false }), 0);
  assert.equal(courseBonus({ bonus: 0.75 }), 0.75);
});

test('computeGPA handles an empty course list', () => {
  const result = computeGPA([]);
  assert.equal(result.weightedGpa, 0);
  assert.equal(result.unweightedGpa, 0);
  assert.equal(result.totalCredits, 0);
  assert.equal(result.courseCount, 0);
});

test('computeGPA calculates a single standard course', () => {
  const result = computeGPA([{ name: 'English', credits: 1, grade: 'A', type: 'standard' }]);
  assert.equal(result.weightedGpa, 4);
  assert.equal(result.unweightedGpa, 4);
  assert.equal(result.weightedQualityPoints, 4);
});

test('computeGPA adds AP weighting without changing unweighted GPA', () => {
  const result = computeGPA([{ name: 'AP Chemistry', credits: 1, grade: 'A', type: 'ap' }]);
  assert.equal(result.weightedGpa, 5);
  assert.equal(result.unweightedGpa, 4);
  assert.equal(result.courses[0].bonus, 1);
});

test('computeGPA adds a half-point honors bonus', () => {
  const result = computeGPA([{ name: 'Honors History', credits: 1, grade: 'B+', type: 'honors' }]);
  assert.equal(result.weightedGpa, 3.8);
  assert.equal(result.unweightedGpa, 3.3);
});

test('computeGPA calculates exact mixed credit quality-point averages', () => {
  const result = computeGPA([
    { name: 'AP Calculus', credits: 1, grade: 'A', type: 'ap' },
    { name: 'Honors Biology', credits: 1, grade: 'B+', type: 'honors' },
    { name: 'Art', credits: 0.5, grade: 'B', type: 'standard' },
  ]);
  assert.equal(result.totalCredits, 2.5);
  assert.equal(result.unweightedQualityPoints, 8.8);
  assert.equal(result.weightedQualityPoints, 10.3);
  assert.equal(result.unweightedGpa, 3.52);
  assert.equal(result.weightedGpa, 4.12);
});

test('computeGPA ignores zero-credit rows', () => {
  const result = computeGPA([
    { name: 'Real course', credits: 1, grade: 'A' },
    { name: 'Placeholder', credits: 0, grade: 'F' },
  ]);
  assert.equal(result.courseCount, 1);
  assert.equal(result.unweightedGpa, 4);
});

test('computeGPA accepts numeric percentage grades', () => {
  const result = computeGPA([{ name: 'Algebra', credits: 1, grade: 94 }]);
  assert.equal(result.unweightedGpa, 4);
  assert.equal(result.courses[0].letter, 'A');
});

test('computeGPA rejects non-array input', () => {
  assert.throws(() => computeGPA(null), /courses must be an array/);
});

test('targetThreshold maps letter targets to exact percentages', () => {
  assert.equal(targetThreshold('A'), 93);
  assert.equal(targetThreshold('A-'), 90);
  assert.equal(targetThreshold('B+'), 87);
  assert.equal(targetThreshold(91.5), 91.5);
});

test('solveFinalExamTarget computes an achievable exact requirement', () => {
  const result = solveFinalExamTarget({
    currentAverage: 88,
    completedWeight: 60,
    finalWeight: 40,
    target: 'A-',
  });
  assert.equal(result.status, 'achievable');
  assert.equal(result.feasible, true);
  assert.equal(result.requiredPercent, 93);
  assert.equal(result.requiredPercentExact, 93);
});

test('solveFinalExamTarget accepts numeric percentage targets', () => {
  const result = solveFinalExamTarget({
    currentAverage: 88,
    completedWeight: 60,
    finalWeight: 40,
    target: 88,
  });
  assert.equal(result.requiredPercent, 88);
  assert.equal(result.status, 'achievable');
});

test('solveFinalExamTarget treats exact maximum-score boundary as feasible', () => {
  const result = solveFinalExamTarget({
    currentAverage: 90,
    completedWeight: 50,
    finalWeight: 50,
    target: 95,
  });
  assert.equal(result.requiredPercent, 100);
  assert.equal(result.feasible, true);
  assert.equal(result.status, 'achievable');
});

test('solveFinalExamTarget identifies an already secured target', () => {
  const result = solveFinalExamTarget({
    currentAverage: 95,
    completedWeight: 80,
    finalWeight: 20,
    target: 70,
  });
  assert.equal(result.status, 'secured');
  assert.equal(result.alreadySecured, true);
  assert.equal(result.requiredPercent, 0);
});

test('solveFinalExamTarget honestly flags mathematically impossible targets', () => {
  const result = solveFinalExamTarget({
    currentAverage: 89,
    completedWeight: 70,
    finalWeight: 30,
    target: 'A',
  });
  assert.equal(result.status, 'impossible');
  assert.equal(result.feasible, false);
  assert.equal(result.requiredPercent, 102.33);
  assert.equal(result.maxPossible, 92.3);
  assert.equal(result.shortfallPoints, 2.333);
  assert.match(result.message, /mathematically impossible/);
});

test('solveFinalExamTarget reports maximum and minimum possible course averages', () => {
  const result = solveFinalExamTarget({
    currentAverage: 80,
    completedWeight: 50,
    finalWeight: 50,
    target: 85,
  });
  assert.equal(result.maxPossible, 90);
  assert.equal(result.minPossible, 40);
});

test('solveFinalExamTarget supports custom maximum scores', () => {
  const result = solveFinalExamTarget({
    currentAverage: 89,
    completedWeight: 70,
    finalWeight: 30,
    target: 'A',
    maxScore: 110,
  });
  assert.equal(result.feasible, true);
  assert.equal(result.requiredPercent, 102.33);
});

test('solveFinalExamTarget handles zero final weight when target is secured', () => {
  const result = solveFinalExamTarget({
    currentAverage: 92,
    completedWeight: 100,
    finalWeight: 0,
    target: 'A-',
  });
  assert.equal(result.status, 'secured');
  assert.equal(result.requiredPercent, 0);
});

test('solveFinalExamTarget handles zero final weight when target cannot change', () => {
  const result = solveFinalExamTarget({
    currentAverage: 85,
    completedWeight: 100,
    finalWeight: 0,
    target: 'A',
  });
  assert.equal(result.status, 'impossible');
  assert.equal(result.requiredPercent, null);
});

test('solveFinalExamTarget rejects zero total weight', () => {
  assert.throws(() => solveFinalExamTarget({
    currentAverage: 90,
    completedWeight: 0,
    finalWeight: 0,
    target: 'A',
  }), /At least one weight must be positive/);
});

test('solveFinalExamTarget rejects negative weights', () => {
  assert.throws(() => solveFinalExamTarget({
    currentAverage: 90,
    completedWeight: -1,
    finalWeight: 20,
    target: 'A',
  }), /Weights cannot be negative/);
});

test('solveRemainingAssignmentsTarget aggregates assignment weights', () => {
  const result = solveRemainingAssignmentsTarget({
    currentAverage: 85,
    completedWeight: 50,
    target: 'A-',
    assignments: [{ weight: 20 }, { weight: 30 }],
  });
  assert.equal(result.assignmentCount, 2);
  assert.equal(result.remainingWeight, 50);
  assert.equal(result.requiredPercent, 95);
  assert.equal(result.status, 'achievable');
  assert.match(result.message, /average of at least 95% across all remaining assignments/);
});

test('solveRemainingAssignmentsTarget requires at least one assignment', () => {
  assert.throws(() => solveRemainingAssignmentsTarget({
    currentAverage: 85,
    completedWeight: 50,
    target: 'A',
    assignments: [],
  }), /non-empty array/);
});

test('solveRemainingAssignmentsTarget rejects negative assignment weights', () => {
  assert.throws(() => solveRemainingAssignmentsTarget({
    currentAverage: 85,
    completedWeight: 50,
    target: 'A',
    assignments: [{ weight: -1 }],
  }), /cannot be negative/);
});

test('normalizeDay accepts names, abbreviations, and numbers', () => {
  assert.equal(normalizeDay('Monday'), 1);
  assert.equal(normalizeDay('fri'), 5);
  assert.equal(normalizeDay(6), 6);
});

test('normalizeDay rejects invalid days', () => {
  assert.throws(() => normalizeDay('Funday'), /Invalid day/);
  assert.throws(() => normalizeDay(7), /Invalid day/);
});

test('parseTimeToHours parses 24-hour and meridiem times', () => {
  assert.equal(parseTimeToHours('15:30'), 15.5);
  assert.equal(parseTimeToHours('3:30 PM'), 15.5);
  assert.equal(parseTimeToHours('12:00 AM'), 0);
  assert.equal(parseTimeToHours('12:00 PM'), 12);
});

test('parseTimeToHours rejects invalid times', () => {
  assert.throws(() => parseTimeToHours('25:00'), /Invalid time/);
  assert.throws(() => parseTimeToHours('10:99'), /Invalid time/);
});

test('eventDurationHours uses explicit hours first', () => {
  assert.equal(eventDurationHours({ name: 'Club', hours: 2.5, start: '10:00', end: '11:00' }), 2.5);
});

test('eventDurationHours calculates start/end duration including overnight events', () => {
  assert.equal(eventDurationHours({ name: 'Late shift', start: '22:00', end: '02:00' }), 4);
});

test('eventDurationHours requires hours or times', () => {
  assert.throws(() => eventDurationHours({ name: 'Mystery' }), /needs positive hours or start\/end times/);
});

test('normalizeRecurringEvent normalizes and deduplicates days', () => {
  const event = normalizeRecurringEvent({ name: 'Club', days: ['Wed', 'mon', 'Mon'], hours: 2 }, 0);
  assert.deepEqual(event.days, [1, 3]);
  assert.equal(event.hours, 2);
});

test('normalizeRecurringEvent rejects events without days', () => {
  assert.throws(() => normalizeRecurringEvent({ name: 'Club', hours: 2 }), /needs at least one recurring day/);
});

test('normalizeOneTimeCommitment normalizes its date', () => {
  const event = normalizeOneTimeCommitment({ name: 'Concert', date: '2027-01-08', hours: 3 });
  assert.equal(event.date, '2027-01-08');
  assert.equal(event.hours, 3);
});

test('analyzeTimeBudget computes a default protected weekly budget', () => {
  const result = analyzeTimeBudget({});
  assert.equal(result.sleepHoursPerWeek, 56);
  assert.equal(result.personalHoursPerWeek, 10.5);
  assert.equal(result.committedHoursPerWeek, 0);
  assert.equal(result.freeStudyHoursPerWeek, 101.5);
  assert.equal(result.cappedStudyCapacityHoursPerWeek, 101.5);
  assert.equal(result.realistic, true);
});

test('analyzeTimeBudget reports cap-adjusted safe weekly study capacity', () => {
  const result = analyzeTimeBudget({ maxStudyHoursPerDay: 4 });
  assert.equal(result.freeStudyHoursPerWeek, 101.5);
  assert.equal(result.cappedStudyCapacityHoursPerWeek, 28);
  assert.equal(result.averageSafeStudyHoursPerDay, 4);
});

test('analyzeTimeBudget separates class and activity hours', () => {
  const result = analyzeTimeBudget({
    sleepHoursPerNight: 8,
    personalHoursPerDay: 1,
    classes: [{ name: 'School', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], hours: 7 }],
    activities: [{ name: 'Club', days: ['Mon', 'Wed'], hours: 2 }],
  });
  assert.equal(result.classHoursPerWeek, 35);
  assert.equal(result.activityHoursPerWeek, 4);
  assert.equal(result.committedHoursPerWeek, 39);
  assert.equal(result.freeStudyHoursPerWeek, 66);
});

test('analyzeTimeBudget protects eight hours of sleep when input is lower', () => {
  const result = analyzeTimeBudget({ sleepHoursPerNight: 7 });
  assert.equal(result.protectedSleepHours, 8);
  assert.equal(result.sleepHoursPerWeek, 56);
  assert.equal(result.realistic, false);
  assert.ok(result.warnings.some((warning) => warning.includes('protected 8-hour minimum')));
});

test('analyzeTimeBudget flags physically overcommitted schedules', () => {
  const result = analyzeTimeBudget({
    sleepHoursPerNight: 8,
    personalHoursPerDay: 1.5,
    classes: [{ name: 'Too much school', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], hours: 20 }],
  });
  assert.equal(result.classHoursPerWeek, 140);
  assert.equal(result.freeStudyHoursPerWeek, -38.5);
  assert.equal(result.realistic, false);
});

test('detectScheduleOverlaps finds overlapping timed commitments', () => {
  const events = [
    normalizeRecurringEvent({ name: 'Club', days: ['Mon'], start: '15:00', end: '17:00' }, 0),
    normalizeRecurringEvent({ name: 'Practice', days: ['Mon'], start: '16:00', end: '18:00' }, 1),
  ];
  const overlaps = detectScheduleOverlaps(events);
  assert.equal(overlaps.length, 1);
  assert.equal(overlaps[0].overlapHours, 1);
  assert.deepEqual(overlaps[0].events, ['Club', 'Practice']);
});

test('detectScheduleOverlaps detects overlap with a non-adjacent long event', () => {
  const events = [
    normalizeRecurringEvent({ name: 'Long shift', days: ['Mon'], start: '08:00', end: '12:00' }, 0),
    normalizeRecurringEvent({ name: 'Short call', days: ['Mon'], start: '09:00', end: '09:30' }, 1),
    normalizeRecurringEvent({ name: 'Meeting', days: ['Mon'], start: '10:00', end: '11:00' }, 2),
  ];
  const overlaps = detectScheduleOverlaps(events);
  assert.equal(overlaps.length, 2);
  assert.ok(overlaps.some((overlap) => overlap.events.includes('Long shift') && overlap.events.includes('Meeting')));
});

test('analyzeTimeBudget reports overlaps as unrealistic', () => {
  const result = analyzeTimeBudget({
    commitments: [
      { name: 'Club', days: ['Mon'], start: '15:00', end: '17:00' },
      { name: 'Practice', days: ['Mon'], start: '16:00', end: '18:00' },
    ],
  });
  assert.equal(result.overlaps.length, 1);
  assert.equal(result.realistic, false);
});

test('estimateTaskHours honors explicit estimated hours', () => {
  assert.equal(estimateTaskHours({ type: 'exam', estimatedHours: 6.3 }), 6.25);
});

test('estimateTaskHours infers higher exam cost for difficulty and weight', () => {
  const easy = estimateTaskHours({ type: 'exam', difficulty: 1, weight: 1 });
  const hard = estimateTaskHours({ type: 'exam', difficulty: 5, weight: 5 });
  assert.ok(hard > easy);
});

test('distributeTotal distributes a whole total exactly across equal weights', () => {
  assert.deepEqual(distributeTotal(4, [1, 1, 1, 1]), [1, 1, 1, 1]);
});

test('distributeTotal preserves total across unequal weights', () => {
  const result = distributeTotal(8, [1, 2, 3, 4]);
  assert.equal(result.reduce((sum, value) => sum + value, 0), 8);
  assert.ok(result[3] > result[0]);
});

test('distributeTotal uses deterministic largest-remainder tie breaking', () => {
  assert.deepEqual(distributeTotal(1, [1, 1, 1]), [0.5, 0.25, 0.25]);
  assert.deepEqual(distributeTotal(1, [1, 1, 1]), [0.5, 0.25, 0.25]);
});

test('distributeTotal returns zeros for zero total or zero weights', () => {
  assert.deepEqual(distributeTotal(0, [1, 2]), [0, 0]);
  assert.deepEqual(distributeTotal(4, [0, 0]), [0, 0]);
});

test('distributeTotal rejects negative totals', () => {
  assert.throws(() => distributeTotal(-1, [1]), /cannot be negative/);
});

test('detectCrunchDays creates a 14-day timeline', () => {
  const plan = makePlan([]);
  assert.equal(plan.timeline.length, 14);
  assert.equal(plan.startDate, START);
  assert.equal(plan.endDate, '2027-01-17');
});

test('detectCrunchDays with no tasks has zero study and no crunch', () => {
  const plan = makePlan([]);
  assert.equal(plan.summary.totalStudyHours, 0);
  assert.equal(plan.summary.crunchCount, 0);
  assert.ok(plan.timeline.every((day) => day.studyHours === 0));
  assert.ok(plan.timeline.every((day) => !day.isCrunch));
});

test('detectCrunchDays allocates every estimated hour inside the horizon', () => {
  const plan = makePlan([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8, prepDays: 4 },
  ]);
  assert.equal(plan.summary.totalStudyHours, 8);
  assert.equal(plan.unscheduledTasks.length, 0);
});

test('detectCrunchDays spreads study backward with more work near the due date', () => {
  const plan = makePlan([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8, prepDays: 4 },
  ]);
  const allocations = plan.timeline.slice(0, 4).map((day) => day.studyHours);
  assert.deepEqual(allocations, [1, 1.5, 2, 3.5]);
});

test('detectCrunchDays computes priority as weight times difficulty times days left', () => {
  const plan = makePlan([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8 },
  ]);
  assert.equal(plan.tasks[0].priorityScore, 100);
});

test('detectCrunchDays detects days above the safe cap', () => {
  const plan = detectCrunchDays([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8, prepDays: 4 },
  ], {
    startDate: START,
    days: 14,
    student: makeStudent({ maxStudyHoursPerDay: 1 }),
  });
  assert.equal(plan.summary.crunchCount, 3);
  assert.deepEqual(plan.summary.crunchDates, ['2027-01-05', '2027-01-06', '2027-01-07']);
  assert.equal(plan.summary.overloadedHours, 4);
});

test('detectCrunchDays marks extreme overload severity as critical', () => {
  const plan = detectCrunchDays([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8, prepDays: 4 },
  ], {
    startDate: START,
    student: makeStudent({ maxStudyHoursPerDay: 1 }),
  });
  const crunch = plan.timeline.find((day) => day.date === '2027-01-07');
  assert.equal(crunch.severity, 'critical');
  assert.equal(crunch.isCrunch, true);
});

test('detectCrunchDays does not flag a comfortably feasible workload', () => {
  const plan = detectCrunchDays([
    { title: 'Short homework', type: 'homework', dueDate: '2027-01-08', difficulty: 1, weight: 1, estimatedHours: 1, prepDays: 2 },
  ], {
    startDate: START,
    student: makeStudent({ maxStudyHoursPerDay: 4 }),
  });
  assert.equal(plan.summary.crunchCount, 0);
});

test('detectCrunchDays detects a physically impossible day including protected sleep', () => {
  const plan = detectCrunchDays([
    { title: 'Impossible exam', type: 'exam', dueDate: START, difficulty: 5, weight: 5, estimatedHours: 25, prepDays: 1 },
  ], {
    startDate: START,
    student: makeStudent({ maxStudyHoursPerDay: 30 }),
  });
  assert.equal(plan.timeline[0].physicallyImpossible, true);
  assert.equal(plan.timeline[0].totalScheduledHours, 33);
  assert.equal(plan.timeline[0].severity, 'critical');
});

test('detectCrunchDays output is deterministic for identical input', () => {
  const tasks = [
    { title: 'Exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8 },
    { title: 'Project', type: 'project', dueDate: '2027-01-10', difficulty: 3, weight: 4, estimatedHours: 5 },
  ];
  const first = makePlan(tasks);
  const second = makePlan(tasks);
  assert.deepEqual(second, first);
});

test('detectCrunchDays sorts tasks by due date then priority', () => {
  const plan = makePlan([
    { id: 'later', title: 'Later', type: 'exam', dueDate: '2027-01-10', difficulty: 5, weight: 5, estimatedHours: 3 },
    { id: 'sooner', title: 'Sooner', type: 'exam', dueDate: '2027-01-06', difficulty: 1, weight: 1, estimatedHours: 3 },
  ]);
  assert.deepEqual(plan.tasks.map((task) => task.id), ['sooner', 'later']);
});

test('detectCrunchDays leaves far-future tasks unscheduled when prep does not intersect horizon', () => {
  const plan = makePlan([
    { title: 'Far exam', type: 'exam', dueDate: '2027-02-10', difficulty: 5, weight: 5, estimatedHours: 5 },
  ]);
  assert.equal(plan.unscheduledTasks.length, 1);
  assert.equal(plan.unscheduledTasks[0].reason, 'Outside the planning horizon');
});

test('detectCrunchDays schedules overdue tasks on the first visible day', () => {
  const plan = makePlan([
    { title: 'Overdue essay', type: 'assignment', dueDate: '2027-01-02', difficulty: 3, weight: 3, estimatedHours: 2 },
  ]);
  assert.equal(plan.timeline[0].studyHours, 2);
  assert.equal(plan.tasks[0].overdue, true);
});

test('detectCrunchDays honors explicit daily caps', () => {
  const plan = detectCrunchDays([], {
    startDate: START,
    student: makeStudent({ maxStudyHoursPerDay: 3 }),
  });
  assert.ok(plan.timeline.every((day) => day.capacityHours <= 3));
});

test('detectCrunchDays subtracts recurring class time from daily capacity', () => {
  const plan = detectCrunchDays([], {
    startDate: START,
    student: makeStudent({
      commitments: [{ name: 'School', kind: 'class', days: ['Mon'], hours: 7 }],
    }),
  });
  assert.equal(plan.timeline[0].date, START);
  assert.equal(plan.timeline[0].classHours, 7);
  assert.equal(plan.timeline[0].capacityHours, 9);
});

test('detectCrunchDays subtracts one-time commitments from daily capacity', () => {
  const plan = detectCrunchDays([], {
    startDate: START,
    student: makeStudent({
      oneTimeCommitments: [{ name: 'Doctor appointment', date: '2027-01-05', hours: 4 }],
    }),
  });
  const day = plan.timeline.find((candidate) => candidate.date === '2027-01-05');
  assert.equal(day.oneTimeHours, 4);
  assert.equal(day.capacityHours, 12);
});

test('detectCrunchDays includes actionable recommendations when crunch exists', () => {
  const plan = detectCrunchDays([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8, prepDays: 4 },
  ], {
    startDate: START,
    student: makeStudent({ maxStudyHoursPerDay: 1 }),
  });
  assert.ok(plan.summary.recommendations.length > 0);
  assert.ok(plan.summary.recommendations.every((recommendation) => typeof recommendation === 'string'));
});

test('detectCrunchDays validates task input', () => {
  assert.throws(() => detectCrunchDays(null, { startDate: START }), /tasks must be an array/);
  assert.throws(() => makePlan([{ title: 'Missing due date' }]), /needs a dueDate/);
});

test('formatISODate uses stable date-only UTC formatting', () => {
  assert.equal(formatISODate('2027-01-04'), '2027-01-04');
  assert.equal(formatISODate(new Date(Date.UTC(2027, 0, 4, 23, 59))), '2027-01-04');
});

test('addDays and diffDays are inverse date helpers', () => {
  assert.equal(formatISODate(addDays('2027-01-04', 10)), '2027-01-14');
  assert.equal(diffDays('2027-01-14', '2027-01-04'), 10);
  assert.equal(diffDays('2027-01-04', '2027-01-14'), -10);
});

test('normalizeDate rejects impossible calendar dates', () => {
  assert.throws(() => normalizeDate('2027-02-31'), /Invalid calendar date/);
  assert.throws(() => normalizeDate('not-a-date'), /Invalid date/);
});

test('escapeICSText escapes all required iCalendar text characters', () => {
  assert.equal(escapeICSText('a,b;c\\d\ne'), 'a\\,b\\;c\\\\d\\ne');
});

test('foldICSLine folds long lines with continuation whitespace', () => {
  const folded = foldICSLine('x'.repeat(160));
  assert.ok(folded.length > 2);
  assert.ok(folded.every((line) => line.length <= 75));
  assert.ok(folded.slice(1).every((line) => line.startsWith(' ')));
});



test('foldICSLine respects UTF-8 byte limits without splitting code points', () => {
  const folded = foldICSLine(`SUMMARY:${'é'.repeat(80)}`);
  assert.ok(folded.length > 1);
  assert.ok(folded.every((line) => new TextEncoder().encode(line).length <= 75));
  assert.equal(folded.map((line, index) => index === 0 ? line : line.slice(1)).join(''), `SUMMARY:${'é'.repeat(80)}`);
});

test('exportICS emits a valid deterministic calendar envelope', () => {
  const plan = makePlan([
    { title: 'Chemistry exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 4, prepDays: 2 },
  ]);
  const first = exportICS(plan);
  const second = exportICS(plan);
  assert.equal(second, first);
  assert.ok(first.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(first.endsWith('END:VCALENDAR\r\n'));
  assert.ok(first.includes('VERSION:2.0'));
  assert.ok(first.includes('PRODID:-//CampusPulse//Study Planner//EN'));
});

test('exportICS emits all-day study events with correct dates', () => {
  const plan = {
    generatedAt: '2027-01-04',
    timeline: [{
      date: '2027-01-04',
      tasks: [{ taskId: 'x', title: 'Essay', type: 'assignment', dueDate: '2027-01-05', hours: 2, estimatedHours: 2, priorityScore: 8 }],
    }],
  };
  const ics = exportICS(plan);
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270104'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20270105'));
  assert.ok(ics.includes('SUMMARY:Study 2h — Essay'));
  assert.ok(ics.includes('UID:'));
  assert.ok(ics.includes('DTSTAMP:20270104T000000Z'));
});

test('exportICS escapes text in summaries and descriptions', () => {
  const plan = {
    generatedAt: '2027-01-04',
    timeline: [{
      date: '2027-01-04',
      tasks: [{
        taskId: 'x',
        title: 'Comma, semi; slash\\ line\nnext',
        type: 'assignment',
        dueDate: '2027-01-05',
        hours: 2,
        estimatedHours: 2,
        priorityScore: 8,
      }],
    }],
  };
  const ics = exportICS(plan);
  assert.ok(ics.includes('Comma\\, semi\\; slash\\\\ line\\nnext'));
});

test('exportICS keeps every physical line at or below 75 characters', () => {
  const plan = makePlan([
    { title: 'A very long exam title that should definitely need folding in the exported calendar event', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 4, prepDays: 2 },
  ]);
  const lines = exportICS(plan).trimEnd().split('\r\n');
  assert.ok(lines.every((line) => line.length <= 75));
});

test('exportICS rejects malformed plans', () => {
  assert.throws(() => exportICS({}), /timeline array/);
});

test('serializePlan emits parseable versioned JSON', () => {
  const plan = makePlan([]);
  const parsed = JSON.parse(serializePlan(plan));
  assert.equal(parsed.generator, 'CampusPulse');
  assert.equal(parsed.version, 1);
  assert.equal(parsed.plan.startDate, START);
});

test('serialized plans preserve summary data through a JSON round trip', () => {
  const plan = makePlan([
    { title: 'Exam', type: 'exam', dueDate: '2027-01-08', difficulty: 5, weight: 5, estimatedHours: 8 },
  ]);
  const parsed = JSON.parse(serializePlan(plan));
  assert.equal(parsed.plan.summary.totalStudyHours, 8);
  assert.equal(parsed.plan.tasks[0].title, 'Exam');
});
