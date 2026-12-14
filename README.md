# CampusPulse

CampusPulse is a zero-dependency, offline-first web app built for the unihacks youth/high-school hackathon. It helps students answer three practical questions:

- What are my exact weighted and unweighted GPAs?
- What score do I need on a final exam or remaining assignments to reach a target grade — and is that target mathematically possible?
- Which of the next 14 days are overloaded once exams, assignments, classes, clubs, sports, personal time, and protected sleep are considered?

## Features

- Exact weighted/unweighted GPA quality-point calculator
- Honest final-exam target solver with impossible-target detection
- Deterministic 14-day study-hour spreading and crunch-day detection
- Weekly club/sport/class time guardian with an 8-hour protected sleep floor
- Interactive SVG workload heatmap and weekly time donut chart
- Three realistic high-school presets: AP/Honors Exam Week, Balanced Semester, and Finals Crunch
- `localStorage` persistence, JSON export, and ICS calendar export
- Dark/light themes, responsive layout, keyboard-accessible heatmap, and no external CDNs
- Service-worker app-shell caching for offline use when served over HTTP(S)

## Run locally

Serve the folder with any static file server. No install step or build step is required.

```sh
python3 -m http.server 8080
```

Then visit `http://localhost:8080`. A server is recommended because browser ES-module and service-worker restrictions apply to direct `file://` access.

## Validate

```sh
node --test
```

The test suite covers GPA math, target-score edge cases, deterministic scheduling, crunch detection, time-budget realism, and ICS formatting.

## Hackathon context

Prepared for unihacks, a Devpost youth/high-school hackathon with a January 25, 2027 submission deadline.

AI coding tools assisted with development and testing.
