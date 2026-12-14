import {
  addDays,
  analyzeTimeBudget,
  computeGPA,
  detectCrunchDays,
  exportICS,
  formatISODate,
  serializePlan,
  solveFinalExamTarget,
  solveRemainingAssignmentsTarget,
} from './planner.js';

const STORAGE_KEY = 'campuspulse-state-v1';
const $ = (selector) => document.querySelector(selector);

const elements = {
  themeToggle: $('#themeToggle'),
  themeToggleLabel: $('#themeToggleLabel'),
  resetAppButton: $('#resetAppButton'),
  courseRows: $('#courseRows'),
  taskRows: $('#taskRows'),
  commitmentRows: $('#commitmentRows'),
  addCourseButton: $('#addCourseButton'),
  addTaskButton: $('#addTaskButton'),
  addCommitmentButton: $('#addCommitmentButton'),
  weightedGpaOut: $('#weightedGpaOut'),
  unweightedGpaOut: $('#unweightedGpaOut'),
  creditsOut: $('#creditsOut'),
  metricWeightedGpa: $('#metricWeightedGpa'),
  metricUnweightedGpa: $('#metricUnweightedGpa'),
  metricCourseCount: $('#metricCourseCount'),
  metricCrunchDays: $('#metricCrunchDays'),
  metricPeakDay: $('#metricPeakDay'),
  metricFreeHours: $('#metricFreeHours'),
  currentAverageSlider: $('#currentAverageSlider'),
  completedWeightSlider: $('#completedWeightSlider'),
  finalWeightSlider: $('#finalWeightSlider'),
  finalWeightRow: $('#finalWeightRow'),
  assignmentWeightsRow: $('#assignmentWeightsRow'),
  assignmentWeightsInput: $('#assignmentWeightsInput'),
  targetGradeSelect: $('#targetGradeSelect'),
  currentAverageOut: $('#currentAverageOut'),
  completedWeightOut: $('#completedWeightOut'),
  finalWeightOut: $('#finalWeightOut'),
  targetStatusPill: $('#targetStatusPill'),
  requiredScoreOut: $('#requiredScoreOut'),
  scoreDial: $('#scoreDial'),
  targetHeadline: $('#targetHeadline'),
  targetMessage: $('#targetMessage'),
  maxPossibleOut: $('#maxPossibleOut'),
  minPossibleOut: $('#minPossibleOut'),
  startDateInput: $('#startDateInput'),
  heatmapContainer: $('#heatmapContainer'),
  dayDetail: $('#dayDetail'),
  sleepInput: $('#sleepInput'),
  personalInput: $('#personalInput'),
  capInput: $('#capInput'),
  scheduleRealisticPill: $('#scheduleRealisticPill'),
  budgetChart: $('#budgetChart'),
  budgetList: $('#budgetList'),
  scheduleWarnings: $('#scheduleWarnings'),
  insightList: $('#insightList'),
  jsonPreview: $('#jsonPreview'),
  downloadJsonButton: $('#downloadJsonButton'),
  downloadIcsButton: $('#downloadIcsButton'),
  toast: $('#toast'),
};

function localISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dateInDays(days, base = localISODate()) {
  return formatISODate(addDays(base, days));
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function numberOr(value, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function formatHours(value) {
  return `${Number(value).toFixed(Number.isInteger(Number(value)) ? 0 : 1)}h`;
}

function createPresets() {
  const start = localISODate();
  return {
    apExamWeek: {
      label: 'AP/Honors Exam Week',
      state: {
        version: 1,
        presetName: 'apExamWeek',
        startDate: start,
        courses: [
          { id: 'course-ap-calc', name: 'AP Calculus BC', credits: 1, grade: 'A-', type: 'ap' },
          { id: 'course-ap-chem', name: 'AP Chemistry', credits: 1, grade: 'B+', type: 'ap' },
          { id: 'course-ap-lang', name: 'AP English Language', credits: 1, grade: 'A', type: 'ap' },
          { id: 'course-honors-history', name: 'Honors U.S. History', credits: 1, grade: 'A-', type: 'honors' },
          { id: 'course-spanish', name: 'Spanish III', credits: 1, grade: 'B+', type: 'standard' },
        ],
        whatIf: { currentAverage: 89.5, completedWeight: 72, finalWeight: 28, target: 'A-', mode: 'final', assignmentWeights: '10,10,8' },
        schedule: {
          sleepHoursPerNight: 7.5,
          personalHoursPerDay: 1.5,
          maxStudyHoursPerDay: 4.5,
          commitments: [
            { id: 'school', name: 'School day', kind: 'class', days: 'Mon,Tue,Wed,Thu,Fri', hours: 7 },
            { id: 'chem-lab', name: 'Chemistry lab block', kind: 'class', days: 'Tue,Thu', hours: 1 },
            { id: 'track', name: 'Track practice', kind: 'sport', days: 'Mon,Wed,Fri', hours: 2 },
            { id: 'robotics', name: 'Robotics club', kind: 'club', days: 'Tue', hours: 2.5 },
            { id: 'volunteer', name: 'Weekend volunteering', kind: 'commitment', days: 'Sat', hours: 3 },
          ],
        },
        tasks: [
          { id: 'task-chem-exam', title: 'AP Chemistry unit exam', type: 'exam', dueDate: dateInDays(5, start), difficulty: 5, weight: 5, estimatedHours: 8 },
          { id: 'task-calc-exam', title: 'AP Calculus BC mock exam', type: 'exam', dueDate: dateInDays(7, start), difficulty: 4, weight: 5, estimatedHours: 7 },
          { id: 'task-history-dbq', title: 'History DBQ essay', type: 'assignment', dueDate: dateInDays(3, start), difficulty: 4, weight: 3, estimatedHours: 4 },
          { id: 'task-lang-quiz', title: 'Rhetoric quiz', type: 'quiz', dueDate: dateInDays(2, start), difficulty: 3, weight: 2, estimatedHours: 2 },
          { id: 'task-spanish-project', title: 'Spanish culture project', type: 'project', dueDate: dateInDays(10, start), difficulty: 3, weight: 3, estimatedHours: 5 },
        ],
      },
    },
    balancedSemester: {
      label: 'Balanced Semester',
      state: {
        version: 1,
        presetName: 'balancedSemester',
        startDate: start,
        courses: [
          { id: 'course-algebra', name: 'Algebra II', credits: 1, grade: 'A', type: 'standard' },
          { id: 'course-honors-bio', name: 'Honors Biology', credits: 1, grade: 'A-', type: 'honors' },
          { id: 'course-english', name: 'English 10', credits: 1, grade: 'B+', type: 'standard' },
          { id: 'course-history', name: 'World History', credits: 1, grade: 'A', type: 'standard' },
          { id: 'course-art', name: 'Studio Art', credits: 0.5, grade: 'A', type: 'standard' },
        ],
        whatIf: { currentAverage: 91, completedWeight: 68, finalWeight: 32, target: 'A', mode: 'final', assignmentWeights: '12,10,10' },
        schedule: {
          sleepHoursPerNight: 8.25,
          personalHoursPerDay: 1.5,
          maxStudyHoursPerDay: 4,
          commitments: [
            { id: 'school', name: 'School day', kind: 'class', days: 'Mon,Tue,Wed,Thu,Fri', hours: 6.75 },
            { id: 'art-club', name: 'Art club', kind: 'club', days: 'Thu', hours: 1.5 },
            { id: 'soccer', name: 'Soccer practice', kind: 'sport', days: 'Tue,Fri', hours: 1.75 },
            { id: 'family', name: 'Family commitment', kind: 'commitment', days: 'Sun', hours: 2.5 },
          ],
        },
        tasks: [
          { id: 'task-bio-test', title: 'Honors Biology test', type: 'test', dueDate: dateInDays(4, start), difficulty: 3, weight: 3, estimatedHours: 4 },
          { id: 'task-english-essay', title: 'English analysis paragraph', type: 'assignment', dueDate: dateInDays(2, start), difficulty: 2, weight: 2, estimatedHours: 1.5 },
          { id: 'task-history-project', title: 'World History exhibit', type: 'project', dueDate: dateInDays(9, start), difficulty: 3, weight: 3, estimatedHours: 4.5 },
          { id: 'task-algebra-quiz', title: 'Algebra II quiz', type: 'quiz', dueDate: dateInDays(6, start), difficulty: 2, weight: 2, estimatedHours: 1.5 },
        ],
      },
    },
    finalsCrunch: {
      label: 'Finals Crunch',
      state: {
        version: 1,
        presetName: 'finalsCrunch',
        startDate: start,
        courses: [
          { id: 'course-ap-lit', name: 'AP Literature', credits: 1, grade: 'B+', type: 'ap' },
          { id: 'course-ap-stats', name: 'AP Statistics', credits: 1, grade: 'A-', type: 'ap' },
          { id: 'course-ap-physics', name: 'AP Physics 1', credits: 1, grade: 'B', type: 'ap' },
          { id: 'course-honors-civics', name: 'Honors Civics', credits: 1, grade: 'A', type: 'honors' },
          { id: 'course-pe', name: 'Lifetime Wellness', credits: 0.5, grade: 'A', type: 'standard' },
        ],
        whatIf: { currentAverage: 86.5, completedWeight: 76, finalWeight: 24, target: 'B+', mode: 'final', assignmentWeights: '8,8,8' },
        schedule: {
          sleepHoursPerNight: 7,
          personalHoursPerDay: 1.5,
          maxStudyHoursPerDay: 5,
          commitments: [
            { id: 'school', name: 'School day', kind: 'class', days: 'Mon,Tue,Wed,Thu,Fri', hours: 7 },
            { id: 'debate', name: 'Debate tournament prep', kind: 'club', days: 'Mon,Thu', hours: 2.25 },
            { id: 'basketball', name: 'Basketball practice', kind: 'sport', days: 'Tue,Wed,Fri', hours: 2 },
            { id: 'job', name: 'Part-time job', kind: 'job', days: 'Sat,Sun', hours: 4 },
          ],
        },
        tasks: [
          { id: 'task-physics-final', title: 'AP Physics final', type: 'exam', dueDate: dateInDays(3, start), difficulty: 5, weight: 5, estimatedHours: 9 },
          { id: 'task-lit-final', title: 'AP Literature final essay', type: 'exam', dueDate: dateInDays(4, start), difficulty: 4, weight: 5, estimatedHours: 7 },
          { id: 'task-stats-final', title: 'AP Statistics final', type: 'exam', dueDate: dateInDays(5, start), difficulty: 4, weight: 5, estimatedHours: 7.5 },
          { id: 'task-civics-final', title: 'Civics final project', type: 'project', dueDate: dateInDays(6, start), difficulty: 4, weight: 4, estimatedHours: 6 },
          { id: 'task-stats-review', title: 'Statistics review packet', type: 'assignment', dueDate: dateInDays(2, start), difficulty: 3, weight: 3, estimatedHours: 3.5 },
        ],
      },
    },
  };
}

function createDefaultState() {
  const preset = createPresets().balancedSemester.state;
  return {
    ...deepClone(preset),
    theme: window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark',
  };
}

function normalizeState(candidate) {
  const fallback = createDefaultState();
  if (!candidate || typeof candidate !== 'object') return fallback;
  return {
    ...fallback,
    ...candidate,
    courses: Array.isArray(candidate.courses) ? candidate.courses : fallback.courses,
    tasks: Array.isArray(candidate.tasks) ? candidate.tasks : fallback.tasks,
    whatIf: { ...fallback.whatIf, ...(candidate.whatIf ?? {}) },
    schedule: {
      ...fallback.schedule,
      ...(candidate.schedule ?? {}),
      commitments: Array.isArray(candidate.schedule?.commitments)
        ? candidate.schedule.commitments
        : fallback.schedule.commitments,
    },
    theme: candidate.theme === 'light' || candidate.theme === 'dark' ? candidate.theme : fallback.theme,
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return normalizeState(raw ? JSON.parse(raw) : null);
  } catch (error) {
    console.warn('Could not load saved CampusPulse state:', error);
    return createDefaultState();
  }
}

let state = loadState();
let selectedDay = null;
let lastPlan = null;
let lastAnalysis = null;
let lastGpa = null;
let lastTarget = null;
let lastError = null;
let updateQueued = false;
let saveTimer = null;
let toastTimer = null;

function persistSoon() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('Could not persist CampusPulse state:', error);
    }
  }, 120);
}

function queueUpdate() {
  persistSoon();
  if (updateQueued) return;
  updateQueued = true;
  window.requestAnimationFrame(() => {
    updateQueued = false;
    updateDashboard();
  });
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove('visible'), 2400);
}

function setPill(element, status, label) {
  element.className = `status-pill ${status ?? ''}`.trim();
  element.textContent = label;
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function renderCourseRows() {
  elements.courseRows.innerHTML = state.courses.map((course, index) => `
    <tr>
      <td><input class="course-name" data-index="${index}" data-field="name" value="${escapeHTML(course.name)}" aria-label="Course name ${index + 1}"></td>
      <td><input data-index="${index}" data-field="credits" type="number" min="0" max="5" step="0.25" value="${escapeHTML(course.credits)}" aria-label="Credits for ${escapeHTML(course.name)}"></td>
      <td><input data-index="${index}" data-field="grade" value="${escapeHTML(course.grade)}" aria-label="Grade for ${escapeHTML(course.name)}" placeholder="A- or 94"></td>
      <td>
        <select data-index="${index}" data-field="type" aria-label="Level for ${escapeHTML(course.name)}">
          ${['standard', 'honors', 'ap', 'ib'].map((type) => `<option value="${type}" ${course.type === type ? 'selected' : ''}>${type === 'ap' ? 'AP' : type === 'ib' ? 'IB' : type[0].toUpperCase() + type.slice(1)}</option>`).join('')}
        </select>
      </td>
      <td><button type="button" class="icon-button" data-remove-course="${index}" aria-label="Remove ${escapeHTML(course.name)}">×</button></td>
    </tr>
  `).join('');
}

function renderTaskRows() {
  elements.taskRows.innerHTML = state.tasks.map((task, index) => `
    <tr>
      <td><input class="task-name" data-index="${index}" data-field="title" value="${escapeHTML(task.title)}" aria-label="Task title ${index + 1}"></td>
      <td>
        <select data-index="${index}" data-field="type" aria-label="Type for ${escapeHTML(task.title)}">
          ${['exam', 'test', 'quiz', 'project', 'assignment', 'homework'].map((type) => `<option value="${type}" ${task.type === type ? 'selected' : ''}>${type[0].toUpperCase() + type.slice(1)}</option>`).join('')}
        </select>
      </td>
      <td><input data-index="${index}" data-field="dueDate" type="date" value="${escapeHTML(task.dueDate)}" aria-label="Due date for ${escapeHTML(task.title)}"></td>
      <td><input data-index="${index}" data-field="difficulty" type="number" min="1" max="5" step="1" value="${escapeHTML(task.difficulty)}" aria-label="Difficulty for ${escapeHTML(task.title)}"></td>
      <td><input data-index="${index}" data-field="weight" type="number" min="1" max="10" step="1" value="${escapeHTML(task.weight)}" aria-label="Weight for ${escapeHTML(task.title)}"></td>
      <td><input data-index="${index}" data-field="estimatedHours" type="number" min="0" max="40" step="0.25" value="${escapeHTML(task.estimatedHours ?? '')}" aria-label="Estimated hours for ${escapeHTML(task.title)}"></td>
      <td><button type="button" class="icon-button" data-remove-task="${index}" aria-label="Remove ${escapeHTML(task.title)}">×</button></td>
    </tr>
  `).join('');
}

function renderCommitmentRows() {
  elements.commitmentRows.innerHTML = state.schedule.commitments.map((commitment, index) => `
    <tr>
      <td><input class="commitment-name" data-index="${index}" data-field="name" value="${escapeHTML(commitment.name)}" aria-label="Commitment name ${index + 1}"></td>
      <td>
        <select data-index="${index}" data-field="kind" aria-label="Kind for ${escapeHTML(commitment.name)}">
          ${['class', 'club', 'sport', 'job', 'activity', 'commitment'].map((kind) => `<option value="${kind}" ${commitment.kind === kind ? 'selected' : ''}>${kind[0].toUpperCase() + kind.slice(1)}</option>`).join('')}
        </select>
      </td>
      <td><input data-index="${index}" data-field="days" value="${escapeHTML(Array.isArray(commitment.days) ? commitment.days.join(',') : commitment.days)}" aria-label="Days for ${escapeHTML(commitment.name)}" placeholder="Mon,Wed"></td>
      <td><input data-index="${index}" data-field="hours" type="number" min="0.25" max="12" step="0.25" value="${escapeHTML(commitment.hours)}" aria-label="Hours for ${escapeHTML(commitment.name)}"></td>
      <td><button type="button" class="icon-button" data-remove-commitment="${index}" aria-label="Remove ${escapeHTML(commitment.name)}">×</button></td>
    </tr>
  `).join('');
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  elements.themeToggle.setAttribute('aria-pressed', String(state.theme === 'dark'));
  elements.themeToggleLabel.textContent = state.theme === 'dark' ? 'Light theme' : 'Dark theme';
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute('content', state.theme === 'dark' ? '#07111f' : '#f4f7fb');
}

function renderControls() {
  elements.startDateInput.value = state.startDate;
  elements.sleepInput.value = state.schedule.sleepHoursPerNight;
  elements.personalInput.value = state.schedule.personalHoursPerDay;
  elements.capInput.value = state.schedule.maxStudyHoursPerDay;
  elements.currentAverageSlider.value = state.whatIf.currentAverage;
  elements.completedWeightSlider.value = state.whatIf.completedWeight;
  elements.finalWeightSlider.value = state.whatIf.finalWeight;
  elements.targetGradeSelect.value = state.whatIf.target;
  elements.assignmentWeightsInput.value = state.whatIf.assignmentWeights ?? '';
  updateSolverModeControls();
  updateRangeFill(elements.currentAverageSlider);
  updateRangeFill(elements.completedWeightSlider);
  updateRangeFill(elements.finalWeightSlider);
  document.querySelectorAll('.preset-button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.preset === state.presetName));
  });
}

function updateRangeFill(input) {
  const min = numberOr(input.min, 0);
  const max = numberOr(input.max, 100);
  const value = numberOr(input.value, min);
  const fill = ((value - min) / (max - min)) * 100;
  input.style.setProperty('--fill', `${Math.max(0, Math.min(100, fill))}%`);
}

function parseDays(days) {
  const parts = Array.isArray(days) ? days : String(days ?? '').split(',');
  const cleaned = parts.map((day) => String(day).trim()).filter(Boolean);
  if (cleaned.length === 0) throw new Error('A commitment has no recurring days.');
  return cleaned;
}

function buildPlannerSchedule() {
  const commitments = state.schedule.commitments.map((commitment) => ({
    id: commitment.id,
    name: commitment.name,
    kind: commitment.kind,
    days: parseDays(commitment.days),
    hours: numberOr(commitment.hours, 0),
  })).filter((commitment) => commitment.hours > 0);
  return {
    sleepHoursPerNight: numberOr(state.schedule.sleepHoursPerNight, 8),
    personalHoursPerDay: numberOr(state.schedule.personalHoursPerDay, 1.5),
    maxStudyHoursPerDay: numberOr(state.schedule.maxStudyHoursPerDay, 4),
    classes: commitments.filter((commitment) => commitment.kind === 'class'),
    activities: commitments.filter((commitment) => commitment.kind !== 'class'),
    commitments: [],
  };
}

function updateGpaSection() {
  try {
    lastGpa = computeGPA(state.courses);
    elements.weightedGpaOut.textContent = lastGpa.weightedGpa.toFixed(3);
    elements.unweightedGpaOut.textContent = lastGpa.unweightedGpa.toFixed(3);
    elements.creditsOut.textContent = lastGpa.totalCredits.toFixed(lastGpa.totalCredits % 1 ? 2 : 0);
    elements.metricWeightedGpa.textContent = lastGpa.weightedGpa.toFixed(2);
    elements.metricUnweightedGpa.textContent = lastGpa.unweightedGpa.toFixed(2);
    elements.metricCourseCount.textContent = `${lastGpa.courseCount} course${lastGpa.courseCount === 1 ? '' : 's'} · ${lastGpa.totalCredits} credits`;
    return null;
  } catch (error) {
    lastGpa = null;
    elements.weightedGpaOut.textContent = '—';
    elements.unweightedGpaOut.textContent = '—';
    elements.creditsOut.textContent = '—';
    elements.metricWeightedGpa.textContent = '—';
    elements.metricUnweightedGpa.textContent = '—';
    elements.metricCourseCount.textContent = 'check course grades';
    return error;
  }
}

function solverMode() {
  return state.whatIf.mode === 'assignments' ? 'assignments' : 'final';
}

function updateSolverModeControls() {
  const mode = solverMode();
  document.querySelectorAll('[data-solver-mode]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.solverMode === mode));
  });
  elements.finalWeightRow.hidden = mode !== 'final';
  elements.assignmentWeightsRow.hidden = mode !== 'assignments';
}

function parseAssignmentWeights(value) {
  const weights = String(value ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => Number(part));
  if (weights.length === 0) {
    throw new Error('Enter at least one remaining assignment weight.');
  }
  if (weights.some((weight) => !Number.isFinite(weight) || weight < 0)) {
    throw new Error('Assignment weights must be non-negative numbers.');
  }
  return weights.map((weight) => ({ weight }));
}

function updateWhatIfSection() {
  const currentAverage = numberOr(state.whatIf.currentAverage, 0);
  const completedWeight = numberOr(state.whatIf.completedWeight, 0);
  const finalWeight = numberOr(state.whatIf.finalWeight, 0);
  elements.currentAverageOut.textContent = `${currentAverage}%`;
  elements.completedWeightOut.textContent = `${completedWeight}%`;
  elements.finalWeightOut.textContent = `${finalWeight}%`;

  try {
    lastTarget = solverMode() === 'assignments'
      ? solveRemainingAssignmentsTarget({
        currentAverage,
        completedWeight,
        target: state.whatIf.target,
        assignments: parseAssignmentWeights(state.whatIf.assignmentWeights),
      })
      : solveFinalExamTarget({
        currentAverage,
        completedWeight,
        finalWeight,
        target: state.whatIf.target,
      });
    const required = lastTarget.requiredPercent;
    elements.requiredScoreOut.textContent = required === null ? '—' : `${required.toFixed(1)}%`;
    elements.maxPossibleOut.textContent = `${lastTarget.maxPossible.toFixed(1)}%`;
    elements.minPossibleOut.textContent = `${lastTarget.minPossible.toFixed(1)}%`;
    elements.scoreDial.style.setProperty('--dial-fill', `${Math.max(0, Math.min(100, required ?? 0)) * 3.6}deg`);

    if (lastTarget.status === 'secured') {
      elements.scoreDial.style.setProperty('--dial-color', 'var(--ok)');
      setPill(elements.targetStatusPill, 'ok', 'Already secured');
      elements.targetHeadline.textContent = 'Your target is mathematically secured';
    } else if (lastTarget.status === 'achievable') {
      elements.scoreDial.style.setProperty('--dial-color', 'var(--accent)');
      setPill(elements.targetStatusPill, 'warning', 'Achievable');
      elements.targetHeadline.textContent = solverMode() === 'assignments'
        ? `You need a ${required.toFixed(2)}% remaining-assignment average`
        : `You need ${required.toFixed(2)}% on the final`;
    } else {
      elements.scoreDial.style.setProperty('--dial-color', 'var(--danger)');
      setPill(elements.targetStatusPill, 'danger', 'Impossible');
      elements.targetHeadline.textContent = 'This target is mathematically impossible';
    }
    elements.targetMessage.textContent = lastTarget.message;
    return null;
  } catch (error) {
    lastTarget = null;
    setPill(elements.targetStatusPill, 'danger', 'Check inputs');
    elements.requiredScoreOut.textContent = '—';
    elements.targetHeadline.textContent = 'The target solver needs valid weights';
    elements.targetMessage.textContent = error.message;
    elements.maxPossibleOut.textContent = '—';
    elements.minPossibleOut.textContent = '—';
    return error;
  }
}

function severityClassForDay(day) {
  if (day.studyHours === 0) return 'empty';
  if (day.severity === 'critical') return 'critical';
  if (day.severity === 'high') return 'high';
  if (day.severity === 'moderate') return 'moderate';
  return 'safe';
}

function renderHeatmap(plan) {
  const width = 812;
  const cellWidth = 52;
  const gap = 6;
  const top = 30;
  const cellHeight = 66;
  const rows = plan.timeline.map((day, index) => {
    const x = index * (cellWidth + gap);
    const severity = severityClassForDay(day);
    const selected = selectedDay === day.date ? ' selected' : '';
    const dateNumber = day.date.slice(8);
    const label = `${day.dayName} ${day.date}: ${day.studyHours} study hours, capacity ${day.capacityHours} hours`;
    return `
      <g class="heat-cell ${severity}${selected}" data-date="${day.date}" tabindex="0" role="button" aria-label="${escapeHTML(label)}" transform="translate(${x},0)">
        <title>${escapeHTML(label)}</title>
        <rect x="0" y="${top}" width="${cellWidth}" height="${cellHeight}" rx="9"></rect>
        <text class="date-label-text" x="${cellWidth / 2}" y="18">${escapeHTML(day.dayName.slice(0, 3))} ${dateNumber}</text>
        <text class="hours-label-text" x="${cellWidth / 2}" y="${top + 31}">${day.studyHours.toFixed(day.studyHours % 1 ? 1 : 0)}h</text>
        <text class="date-label-text" x="${cellWidth / 2}" y="${top + 50}">${day.capacityHours.toFixed(day.capacityHours % 1 ? 1 : 0)}h cap</text>
      </g>
    `;
  }).join('');

  elements.heatmapContainer.innerHTML = `
    <svg class="workload-heatmap" viewBox="0 0 ${width} 112" role="img" aria-labelledby="heatmapTitle heatmapDesc">
      <title id="heatmapTitle">Fourteen day workload heatmap</title>
      <desc id="heatmapDesc">Each cell compares planned study hours with the student's safe daily study capacity.</desc>
      ${rows}
    </svg>
  `;

  elements.heatmapContainer.querySelectorAll('.heat-cell').forEach((cell) => {
    cell.addEventListener('click', () => selectDay(cell.dataset.date));
    cell.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectDay(cell.dataset.date);
      }
    });
    cell.addEventListener('mouseenter', () => renderDayDetail(cell.dataset.date, false));
  });
}

function renderDayDetail(date, updateSelection = true) {
  if (!lastPlan) return;
  const day = lastPlan.timeline.find((candidate) => candidate.date === date) ?? lastPlan.timeline[0];
  if (!day) return;
  if (updateSelection) selectedDay = day.date;

  const tasks = day.tasks.length
    ? `<ul>${day.tasks.map((task) => `<li><strong>${escapeHTML(task.title)}</strong> · ${task.hours.toFixed(2)}h · due ${escapeHTML(task.dueDate)}</li>`).join('')}</ul>`
    : '<p>No study blocks are scheduled on this day.</p>';
  const commitments = day.events.length
    ? `<p>Commitments: ${day.events.map(escapeHTML).join(', ')}</p>`
    : '<p>No recurring or one-time commitments on this day.</p>';
  const status = day.isCrunch
    ? `<p><strong>${escapeHTML(day.severity.toUpperCase())}</strong>: planned work exceeds the safe cap by ${day.overCapacityBy.toFixed(2)}h.</p>`
    : `<p>Within the safe cap with ${day.spareHours.toFixed(2)}h spare.</p>`;

  elements.dayDetail.innerHTML = `
    <strong>${escapeHTML(day.dayName)}, ${escapeHTML(day.date)}</strong>
    <p>${day.studyHours.toFixed(2)}h study · ${day.capacityHours.toFixed(2)}h capacity · ${day.committedHours.toFixed(2)}h commitments</p>
    ${status}
    ${commitments}
    ${tasks}
  `;
}

function selectDay(date) {
  renderDayDetail(date, true);
  elements.heatmapContainer.querySelectorAll('.heat-cell').forEach((cell) => {
    cell.classList.toggle('selected', cell.dataset.date === date);
  });
}

function renderBudget(analysis) {
  const rawFreeHours = Math.max(0, analysis.freeStudyHoursPerWeek);
  const safeStudyHours = Math.min(rawFreeHours, Math.max(0, analysis.cappedStudyCapacityHoursPerWeek));
  const beyondCapHours = Math.max(0, rawFreeHours - safeStudyHours);
  const segments = [
    { label: 'Protected sleep', hours: analysis.sleepHoursPerWeek, color: '#6ea8fe' },
    { label: 'Classes', hours: analysis.classHoursPerWeek, color: '#8e7cf3' },
    { label: 'Clubs, sports & commitments', hours: analysis.activityHoursPerWeek, color: '#ffb703' },
    { label: 'Meals + personal', hours: analysis.personalHoursPerWeek, color: '#f27da0' },
    { label: 'Safe study capacity', hours: safeStudyHours, color: '#35c883' },
    { label: 'Free time beyond cap', hours: beyondCapHours, color: '#7f8ba3' },
  ];
  const total = Math.max(168, analysis.usedHoursPerWeek);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const circles = segments.map((segment) => {
    const fraction = Math.max(0, segment.hours) / total;
    const length = fraction * circumference;
    const circle = `
      <circle class="donut-segment" cx="66" cy="66" r="${radius}" stroke="${segment.color}"
        stroke-dasharray="${length.toFixed(2)} ${(circumference - length).toFixed(2)}"
        stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 66 66)"></circle>
    `;
    offset += length;
    return circle;
  }).join('');

  elements.budgetChart.innerHTML = `
    <svg viewBox="0 0 132 132" aria-hidden="true">
      <circle class="donut-track" cx="66" cy="66" r="${radius}"></circle>
      ${circles}
      <text class="donut-center" x="66" y="63">${safeStudyHours.toFixed(1)}h</text>
      <text class="donut-caption" x="66" y="78">safe / week</text>
    </svg>
  `;

  elements.budgetList.innerHTML = segments.map((segment) => `
    <li>
      <span><i class="budget-dot" style="background:${segment.color}"></i>${escapeHTML(segment.label)}</span>
      <strong>${segment.hours.toFixed(1)}h</strong>
    </li>
  `).join('');
}

function renderScheduleWarnings(analysis) {
  const warnings = [...analysis.warnings];
  for (const overlap of analysis.overlaps) {
    warnings.push(`${overlap.dayName}: “${overlap.events[0]}” overlaps “${overlap.events[1]}” by about ${overlap.overlapHours}h.`);
  }
  elements.scheduleWarnings.innerHTML = warnings.length
    ? warnings.map((warning) => `<div class="warning-box${analysis.freeStudyHoursPerWeek < 0 ? ' danger' : ''}">${escapeHTML(warning)}</div>`).join('')
    : '<div class="warning-box" style="border-color: color-mix(in srgb, var(--ok) 48%, var(--border)); background: var(--ok-soft); color: var(--ok);">Schedule is physically realistic and protects at least 8 hours of sleep.</div>';
}

function compactPlanForPreview(plan) {
  return {
    generator: 'CampusPulse',
    version: 1,
    exportedAt: plan.generatedAt,
    summary: plan.summary,
    studentAnalysis: plan.studentAnalysis,
    timeline: plan.timeline.map((day) => ({
      date: day.date,
      studyHours: day.studyHours,
      capacityHours: day.capacityHours,
      committedHours: day.committedHours,
      severity: day.severity,
      tasks: day.tasks.map((task) => ({ title: task.title, hours: task.hours, dueDate: task.dueDate })),
    })),
  };
}

function renderInsights({ gpaError, targetError, scheduleError }) {
  const insights = [];
  if (gpaError) {
    insights.push({ tone: 'danger', text: `GPA input needs attention: ${gpaError.message}` });
  } else if (lastGpa) {
    insights.push({ tone: 'ok', text: `Weighted GPA is ${lastGpa.weightedGpa.toFixed(3)} across ${lastGpa.totalCredits} credits; unweighted GPA is ${lastGpa.unweightedGpa.toFixed(3)}.` });
  }

  if (targetError) {
    insights.push({ tone: 'danger', text: `What-if solver needs attention: ${targetError.message}` });
  } else if (lastTarget) {
    insights.push({
      tone: lastTarget.status === 'impossible' ? 'danger' : lastTarget.status === 'secured' ? 'ok' : 'warning',
      text: lastTarget.message,
    });
  }

  if (scheduleError) {
    insights.push({ tone: 'danger', text: `Schedule needs attention: ${scheduleError.message}` });
  } else if (lastPlan) {
    if (lastPlan.summary.crunchCount > 0) {
      insights.push({ tone: 'warning', text: `${lastPlan.summary.crunchCount} of the next 14 days exceed the safe study cap, with ${lastPlan.summary.overloadedHours.toFixed(2)} excess hours.` });
    } else {
      insights.push({ tone: 'ok', text: 'No crunch days are predicted in the next 14 days at the current cap.' });
    }
    for (const recommendation of lastPlan.summary.recommendations) {
      insights.push({ tone: 'warning', text: recommendation });
    }
    if (lastAnalysis && !lastAnalysis.realistic) {
      insights.push({ tone: 'danger', text: 'The weekly time budget is not fully realistic; protect sleep before adding more work.' });
    }
  }

  elements.insightList.innerHTML = insights.length
    ? insights.map((insight) => `<div class="insight-item ${insight.tone}"><span>${escapeHTML(insight.text)}</span></div>`).join('')
    : '<div class="insight-item"><span>Add courses, tasks, and commitments to generate guidance.</span></div>';
}

function updateDashboard() {
  const gpaError = updateGpaSection();
  const targetError = updateWhatIfSection();
  let scheduleError = null;
  lastPlan = null;
  lastAnalysis = null;
  lastError = null;

  try {
    const schedule = buildPlannerSchedule();
    lastAnalysis = analyzeTimeBudget(schedule);
    lastPlan = detectCrunchDays(state.tasks, {
      startDate: state.startDate,
      days: 14,
      student: schedule,
    });

    renderBudget(lastAnalysis);
    renderScheduleWarnings(lastAnalysis);
    renderHeatmap(lastPlan);
    if (!selectedDay || !lastPlan.timeline.some((day) => day.date === selectedDay)) {
      const firstCrunch = lastPlan.timeline.find((day) => day.isCrunch) ?? lastPlan.timeline[0];
      selectedDay = firstCrunch?.date ?? null;
    }
    if (selectedDay) renderDayDetail(selectedDay, true);

    elements.metricCrunchDays.textContent = String(lastPlan.summary.crunchCount);
    elements.metricPeakDay.textContent = lastPlan.summary.peakDay
      ? `peak ${lastPlan.summary.peakDay.date} · ${lastPlan.summary.peakDay.studyHours.toFixed(1)}h planned`
      : 'next 14 days';
    elements.metricFreeHours.textContent = formatHours(lastAnalysis.cappedStudyCapacityHoursPerWeek);
    setPill(
      elements.scheduleRealisticPill,
      lastAnalysis.realistic ? 'ok' : 'danger',
      lastAnalysis.realistic ? 'Realistic' : 'Overcommitted'
    );
    elements.jsonPreview.textContent = JSON.stringify(compactPlanForPreview(lastPlan), null, 2);
  } catch (error) {
    scheduleError = error;
    lastError = error;
    elements.heatmapContainer.innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
    elements.dayDetail.innerHTML = '<strong>Schedule error</strong><p>Fix the highlighted commitment inputs to rebuild the forecast.</p>';
    elements.metricCrunchDays.textContent = '—';
    elements.metricPeakDay.textContent = 'schedule needs attention';
    elements.metricFreeHours.textContent = '—';
    setPill(elements.scheduleRealisticPill, 'danger', 'Check inputs');
    elements.budgetChart.innerHTML = '';
    elements.budgetList.innerHTML = '';
    elements.scheduleWarnings.innerHTML = `<div class="warning-box danger">${escapeHTML(error.message)}</div>`;
    elements.jsonPreview.textContent = 'Export preview unavailable until the schedule is valid.';
  }

  renderInsights({ gpaError, targetError, scheduleError });
}

function renderAll() {
  applyTheme();
  renderCourseRows();
  renderTaskRows();
  renderCommitmentRows();
  renderControls();
  updateDashboard();
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateRowState(collection, index, field, value) {
  const row = state[collection]?.[index];
  if (!row) return;
  if (['credits', 'difficulty', 'weight', 'hours'].includes(field)) {
    row[field] = numberOr(value, 0);
  } else if (field === 'estimatedHours') {
    if (value === '') delete row[field];
    else row[field] = numberOr(value, 0);
  } else {
    row[field] = value;
  }
  state.presetName = 'custom';
  queueUpdate();
}

function bindEditorEvents() {
  elements.courseRows.addEventListener('input', (event) => {
    if (!event.target.dataset.field) return;
    updateRowState('courses', Number(event.target.dataset.index), event.target.dataset.field, event.target.value);
  });
  elements.courseRows.addEventListener('change', (event) => {
    if (!event.target.dataset.field) return;
    updateRowState('courses', Number(event.target.dataset.index), event.target.dataset.field, event.target.value);
  });
  elements.courseRows.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-course]');
    if (!button) return;
    state.courses.splice(Number(button.dataset.removeCourse), 1);
    state.presetName = 'custom';
    renderCourseRows();
    queueUpdate();
  });

  elements.taskRows.addEventListener('input', (event) => {
    if (!event.target.dataset.field) return;
    updateRowState('tasks', Number(event.target.dataset.index), event.target.dataset.field, event.target.value);
  });
  elements.taskRows.addEventListener('change', (event) => {
    if (!event.target.dataset.field) return;
    updateRowState('tasks', Number(event.target.dataset.index), event.target.dataset.field, event.target.value);
  });
  elements.taskRows.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-task]');
    if (!button) return;
    state.tasks.splice(Number(button.dataset.removeTask), 1);
    state.presetName = 'custom';
    renderTaskRows();
    queueUpdate();
  });

  elements.commitmentRows.addEventListener('input', (event) => {
    if (!event.target.dataset.field) return;
    const index = Number(event.target.dataset.index);
    const field = event.target.dataset.field;
    const commitment = state.schedule.commitments[index];
    if (!commitment) return;
    commitment[field] = field === 'hours' ? numberOr(event.target.value, 0) : event.target.value;
    state.presetName = 'custom';
    queueUpdate();
  });
  elements.commitmentRows.addEventListener('change', (event) => {
    if (!event.target.dataset.field) return;
    const index = Number(event.target.dataset.index);
    const field = event.target.dataset.field;
    const commitment = state.schedule.commitments[index];
    if (!commitment) return;
    commitment[field] = field === 'hours' ? numberOr(event.target.value, 0) : event.target.value;
    state.presetName = 'custom';
    queueUpdate();
  });
  elements.commitmentRows.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-commitment]');
    if (!button) return;
    state.schedule.commitments.splice(Number(button.dataset.removeCommitment), 1);
    state.presetName = 'custom';
    renderCommitmentRows();
    queueUpdate();
  });
}

function bindControls() {
  elements.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme();
    queueUpdate();
  });

  elements.resetAppButton.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    const theme = state.theme;
    state = createDefaultState();
    state.theme = theme;
    selectedDay = null;
    renderAll();
    showToast('Demo reset to the balanced semester preset.');
  });

  document.querySelectorAll('.preset-button').forEach((button) => {
    button.addEventListener('click', () => {
      const preset = createPresets()[button.dataset.preset];
      if (!preset) return;
      const theme = state.theme;
      state = deepClone(preset.state);
      state.theme = theme;
      selectedDay = null;
      renderAll();
      showToast(`${preset.label} preset loaded.`);
    });
  });

  elements.addCourseButton.addEventListener('click', () => {
    state.courses.push({ id: uid('course'), name: `Course ${state.courses.length + 1}`, credits: 1, grade: 'A', type: 'standard' });
    state.presetName = 'custom';
    renderCourseRows();
    queueUpdate();
  });

  elements.addTaskButton.addEventListener('click', () => {
    state.tasks.push({
      id: uid('task'),
      title: `New task ${state.tasks.length + 1}`,
      type: 'assignment',
      dueDate: dateInDays(3, state.startDate),
      difficulty: 3,
      weight: 2,
      estimatedHours: 2,
    });
    state.presetName = 'custom';
    renderTaskRows();
    queueUpdate();
  });

  elements.addCommitmentButton.addEventListener('click', () => {
    state.schedule.commitments.push({
      id: uid('commitment'),
      name: `Commitment ${state.schedule.commitments.length + 1}`,
      kind: 'club',
      days: 'Wed',
      hours: 1.5,
    });
    state.presetName = 'custom';
    renderCommitmentRows();
    queueUpdate();
  });

  const sliderBindings = [
    [elements.currentAverageSlider, 'currentAverage'],
    [elements.completedWeightSlider, 'completedWeight'],
    [elements.finalWeightSlider, 'finalWeight'],
  ];
  for (const [input, field] of sliderBindings) {
    input.addEventListener('input', () => {
      state.whatIf[field] = numberOr(input.value, 0);
      state.presetName = 'custom';
      updateRangeFill(input);
      queueUpdate();
    });
  }
  document.querySelectorAll('[data-solver-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      state.whatIf.mode = button.dataset.solverMode;
      state.presetName = 'custom';
      updateSolverModeControls();
      queueUpdate();
    });
  });

  elements.assignmentWeightsInput.addEventListener('input', () => {
    state.whatIf.assignmentWeights = elements.assignmentWeightsInput.value;
    state.presetName = 'custom';
    queueUpdate();
  });

  elements.targetGradeSelect.addEventListener('change', () => {
    state.whatIf.target = elements.targetGradeSelect.value;
    state.presetName = 'custom';
    queueUpdate();
  });

  elements.startDateInput.addEventListener('change', () => {
    if (!elements.startDateInput.value) return;
    state.startDate = elements.startDateInput.value;
    state.presetName = 'custom';
    selectedDay = null;
    queueUpdate();
  });

  const scheduleInputs = [
    [elements.sleepInput, 'sleepHoursPerNight'],
    [elements.personalInput, 'personalHoursPerDay'],
    [elements.capInput, 'maxStudyHoursPerDay'],
  ];
  for (const [input, field] of scheduleInputs) {
    input.addEventListener('input', () => {
      state.schedule[field] = numberOr(input.value, 0);
      state.presetName = 'custom';
      queueUpdate();
    });
  }

  elements.downloadJsonButton.addEventListener('click', () => {
    if (!lastPlan) {
      showToast('Fix the schedule before exporting JSON.');
      return;
    }
    downloadFile('campuspulse-plan.json', serializePlan(lastPlan), 'application/json');
    showToast('JSON plan downloaded.');
  });

  elements.downloadIcsButton.addEventListener('click', () => {
    if (!lastPlan) {
      showToast('Fix the schedule before exporting a calendar.');
      return;
    }
    downloadFile('campuspulse-study-plan.ics', exportICS(lastPlan), 'text/calendar');
    showToast('ICS calendar downloaded.');
  });
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || !['https:', 'http:'].includes(window.location.protocol)) return;
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.info('CampusPulse service worker registration skipped:', error.message);
  });
}

bindEditorEvents();
bindControls();
renderAll();
registerServiceWorker();
