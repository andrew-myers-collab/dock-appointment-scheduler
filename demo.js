// Print a text day view of sample/day.json. Exit 2 when the sample is not valid.
const fs = require("fs");
const path = require("path");
const Dock = require("./src/dock.js");

const day = Dock.fromJSON(fs.readFileSync(path.join(__dirname, "sample", "day.json"), "utf8"));
const v = Dock.validate(day);
if (!v.ok) {
  v.errors.forEach((e) => console.log(e.code + " " + e.text));
  process.exit(2);
}

const view = Dock.dayView(day);
const pad = 7;
const head = " ".repeat(pad);
const marks = new Array(view.slots.length).fill(" ");
view.slots.forEach((s, i) => {
  if (s.endsWith(":00")) { marks[i] = s[0]; if (marks[i + 1] !== undefined) marks[i + 1] = s[1]; }
});
console.log((head + marks.join("")).trimEnd());
view.rows.forEach((r) => {
  const line = r.cells.map((c) => (c.apptId === null ? "." : c.conflict ? "!" : "#")).join("");
  console.log(r.doorId.padEnd(pad) + line);
});

const start = {};
day.appointments.forEach((a) => { start[a.id] = a.start; });
const findings = Dock.check(day);
findings.forEach((f) => {
  console.log(f.id + " " + f.severity.padEnd(7) + " " + f.doorId + " " + start[f.apptId] + "  " + f.text);
});
const util = Dock.utilization(day);
const u = Object.keys(util).map((id) => id + " " + util[id].pct.toFixed(1) + "%").join("  ");
const n = (sev) => findings.filter((f) => f.severity === sev).length;
console.log("utilization: " + u + "   findings: " + n("error") + " error, " + n("warning") + " warning");
