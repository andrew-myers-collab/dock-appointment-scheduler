const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const Dock = require("../src/dock.js");

const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const rules = { dry: { baseMin: 20, perPalletMin: 2 }, reefer: { baseMin: 30, perPalletMin: 2.5 }, parcel: { baseMin: 15, perPalletMin: 0 }, floorFactor: 2.0 };

// Small day: D01 dry inbound, D02 reefer inbound, D03 dry both. Override fields as needed.
function mk(appts, over) {
  return Object.assign({
    schema: "dock-day/1", date: "2026-12-07", site: "Demo DC",
    settings: { slotMin: 15, bufferMin: 15, maxConcurrent: 4, dayStart: "05:00", dayEnd: "21:00" },
    rules: JSON.parse(JSON.stringify(rules)),
    doors: [
      { id: "D01", open: "06:00", close: "18:00", loadTypes: ["dry", "parcel"], direction: "inbound", maxPalletsPerDay: 120 },
      { id: "D02", open: "06:00", close: "18:00", loadTypes: ["reefer"], direction: "inbound", maxPalletsPerDay: 120 },
      { id: "D03", open: "06:00", close: "18:00", loadTypes: ["dry"], direction: "both", maxPalletsPerDay: 120 }
    ],
    appointments: appts
  }, over || {});
}
let n = 0;
function ap(doorId, start, extra) {
  n += 1;
  return Object.assign({
    id: "A" + String(n).padStart(3, "0"), doorId, start, carrier: "Example Freight", reference: "DEMO-REF-" + n,
    loadType: "dry", direction: "inbound", pallets: 10, method: "pallet"
  }, extra || {});
}
const codes = (day) => Dock.check(day).map((f) => f.id);

// time and duration
test("toMin and toHHMM round trip", () => {
  assert.strictEqual(Dock.toMin("07:05"), 425);
  assert.strictEqual(Dock.toHHMM(425), "07:05");
  for (const t of ["00:00", "05:00", "13:45", "23:59"]) assert.strictEqual(Dock.toHHMM(Dock.toMin(t)), t);
  assert.ok(isNaN(Dock.toMin("25:00")));
});
test("duration rounds up to the slot", () => {
  assert.strictEqual(Dock.duration({ loadType: "dry", pallets: 22, method: "pallet" }, rules, 15), 75);
});
test("duration applies the floor factor", () => {
  assert.strictEqual(Dock.duration({ loadType: "dry", pallets: 10, method: "floor" }, rules, 15), 90);
});
test("duration with zero pallets", () => {
  assert.strictEqual(Dock.duration({ loadType: "dry", pallets: 0, method: "pallet" }, rules, 15), 30);
});
test("duration for parcel ignores pallets", () => {
  assert.strictEqual(Dock.duration({ loadType: "parcel", pallets: 40, method: "pallet" }, rules, 15), 15);
});
test("duration with slot 30", () => {
  assert.strictEqual(Dock.duration({ loadType: "dry", pallets: 10, method: "pallet" }, rules, 30), 60);
});

// checks
test("DCK001 fires on overlap inside the buffer", () => {
  const day = mk([ap("D01", "07:00"), ap("D01", "07:45")]); // first ends 07:45
  assert.deepStrictEqual(codes(day), ["DCK001"]);
  const f = Dock.check(day)[0];
  assert.strictEqual(f.apptId, day.appointments[1].id);
});
test("DCK001 buffer edge: end plus buffer equal to next start is no conflict", () => {
  const day = mk([ap("D01", "07:00"), ap("D01", "08:00")]); // ends 07:45, +15 = 08:00
  assert.deepStrictEqual(codes(day), []);
  assert.deepStrictEqual(codes(mk([ap("D01", "07:00"), ap("D01", "07:45")])), ["DCK001"]);
});
test("DCK001 ignores other doors", () => {
  assert.deepStrictEqual(codes(mk([ap("D01", "07:00"), ap("D03", "07:00")])), []);
});
test("DCK002 fires before open and after close, quiet at the edges", () => {
  assert.deepStrictEqual(codes(mk([ap("D01", "05:45")])), ["DCK002"]); // before open
  assert.deepStrictEqual(codes(mk([ap("D01", "17:30")])), ["DCK002"]); // ends 18:15
  assert.deepStrictEqual(codes(mk([ap("D01", "06:00"), ap("D01", "17:15")])), []); // ends 18:00
});
test("DCK003 fires for a load type the door does not list", () => {
  assert.deepStrictEqual(codes(mk([ap("D02", "07:00", { loadType: "dry" })])), ["DCK003"]);
  assert.deepStrictEqual(codes(mk([ap("D02", "07:00", { loadType: "reefer" })])), []);
});
test("DCK004 fires when the direction differs, quiet for both", () => {
  assert.deepStrictEqual(codes(mk([ap("D01", "07:00", { direction: "outbound" })])), ["DCK004"]);
  assert.deepStrictEqual(codes(mk([ap("D03", "07:00", { direction: "outbound" })])), []);
});
test("DCK005 fires once on the appointment that passes the limit", () => {
  const doors = mk([]).doors;
  doors[0].maxPalletsPerDay = 25;
  const day = mk([ap("D01", "06:00", { pallets: 10 }), ap("D01", "08:00", { pallets: 10 }), ap("D01", "10:00", { pallets: 10 }), ap("D01", "12:00", { pallets: 10 })], { doors });
  const f = Dock.check(day);
  assert.deepStrictEqual(f.map((x) => x.id), ["DCK005"]);
  assert.strictEqual(f[0].apptId, day.appointments[2].id);
  doors[0].maxPalletsPerDay = 40;
  assert.deepStrictEqual(codes(day), []);
});
test("DCK006 fires when more trucks than the limit are on site", () => {
  const doors = [];
  for (let i = 1; i <= 5; i++) doors.push({ id: "D0" + i, open: "06:00", close: "18:00", loadTypes: ["dry"], direction: "both", maxPalletsPerDay: 120 });
  const five = doors.map((d) => ap(d.id, "09:00"));
  const f = Dock.check(mk(five, { doors }));
  assert.deepStrictEqual(f.map((x) => x.id), ["DCK006"]);
  assert.strictEqual(f[0].apptId, five[4].id);
  assert.deepStrictEqual(codes(mk(five.slice(0, 4), { doors })), []);
});
test("DCK007 fires for a start off the slot grid", () => {
  assert.deepStrictEqual(codes(mk([ap("D01", "10:10")])), ["DCK007"]);
  assert.deepStrictEqual(codes(mk([ap("D01", "10:15")])), []);
});
test("DCK008 fires for a repeated reference", () => {
  const a = ap("D01", "07:00", { reference: "DEMO-DUP" }), b = ap("D03", "09:00", { reference: "DEMO-DUP" });
  const f = Dock.check(mk([a, b]));
  assert.deepStrictEqual(f.map((x) => x.id), ["DCK008"]);
  assert.strictEqual(f[0].apptId, b.id);
  assert.deepStrictEqual(codes(mk([ap("D01", "07:00"), ap("D03", "09:00")])), []);
});
test("DCK009 fires for an unknown door", () => {
  assert.deepStrictEqual(codes(mk([ap("D99", "07:00")])), ["DCK009"]);
});
test("findings sort by id, then door, then start", () => {
  const day = mk([
    ap("D03", "11:10", { loadType: "reefer" }), ap("D01", "17:30"), ap("D01", "10:10"), ap("D03", "07:10", { loadType: "reefer" })
  ]);
  const start = (id) => day.appointments.find((a) => a.id === id).start;
  const key = Dock.check(day).map((f) => f.id + " " + f.doorId + " " + start(f.apptId));
  assert.deepStrictEqual(key, [
    "DCK002 D01 17:30", "DCK003 D03 07:10", "DCK003 D03 11:10",
    "DCK007 D01 10:10", "DCK007 D03 07:10", "DCK007 D03 11:10"
  ]);
});
test("an invalid day is not checked", () => {
  const day = mk([ap("D01", "07:00")]);
  day.appointments[0].pallets = 99;
  assert.deepStrictEqual(Dock.check(day), []);
});

// validation
test("VAL001 rejects a wrong schema", () => {
  const v = Dock.validate(mk([], { schema: "dock-day/2" }));
  assert.strictEqual(v.ok, false);
  assert.strictEqual(v.errors[0].code, "VAL001");
});
test("VAL002 rejects bad time text", () => {
  assert.strictEqual(Dock.validate(mk([ap("D01", "7:00")])).errors[0].code, "VAL002");
});
test("VAL003 rejects open at or after close", () => {
  const day = mk([]);
  day.doors[0].open = "18:00";
  assert.strictEqual(Dock.validate(day).errors[0].code, "VAL003");
});
test("VAL004 rejects duplicate ids", () => {
  const a = ap("D01", "07:00");
  assert.strictEqual(Dock.validate(mk([a, Object.assign({}, a, { start: "09:00" })])).errors[0].code, "VAL004");
  const day = mk([]);
  day.doors.push(Object.assign({}, day.doors[0]));
  assert.strictEqual(Dock.validate(day).errors[0].code, "VAL004");
});
test("VAL005 rejects pallets out of range", () => {
  assert.strictEqual(Dock.validate(mk([ap("D01", "07:00", { pallets: 61 })])).errors[0].code, "VAL005");
  assert.strictEqual(Dock.validate(mk([ap("D01", "07:00", { pallets: 1.5 })])).errors[0].code, "VAL005");
  assert.strictEqual(Dock.validate(mk([ap("D01", "07:00", { pallets: 60 })])).ok, true);
});
test("VAL006 rejects an unknown load type", () => {
  assert.strictEqual(Dock.validate(mk([ap("D01", "07:00", { loadType: "frozen" })])).errors[0].code, "VAL006");
});

// suggest
test("suggest returns the earliest slot on the first door", () => {
  assert.deepStrictEqual(Dock.suggest(mk([]), { loadType: "dry", direction: "inbound", pallets: 10 }),
    { doorId: "D01", start: "06:00", end: "06:45" });
});
test("suggest skips a door that does not accept the load", () => {
  const r = Dock.suggest(mk([]), { loadType: "reefer", direction: "inbound", pallets: 10 });
  assert.strictEqual(r.doorId, "D02");
  const r2 = Dock.suggest(mk([]), { loadType: "dry", direction: "outbound", pallets: 10 });
  assert.strictEqual(r2.doorId, "D03");
});
test("suggest respects notBefore and the buffer", () => {
  const day = mk([ap("D01", "06:00")]); // busy until 06:45 + 15 = 07:00
  assert.strictEqual(Dock.suggest(day, { loadType: "dry", direction: "inbound", pallets: 10, doorId: "D01" }).start, "07:00");
  const req = { loadType: "dry", direction: "inbound", pallets: 10 };
  assert.strictEqual(Dock.suggest(mk([]), Object.assign({ notBefore: "09:00" }, req)).start, "09:00");
  assert.strictEqual(Dock.suggest(mk([]), Object.assign({ notBefore: "09:05" }, req)).start, "09:15");
});
test("suggest avoids the concurrent limit", () => {
  // Limit 2. D02 (to 10:00) and D03 (to 09:45) start at 09:00. D01 is free, but 09:00 would be a third truck.
  const day = mk([ap("D02", "09:00", { loadType: "reefer" }), ap("D03", "09:00")]);
  day.settings.maxConcurrent = 2;
  const r = Dock.suggest(day, { loadType: "dry", direction: "inbound", pallets: 5, notBefore: "09:00", doorId: "D01" });
  assert.strictEqual(r.doorId, "D01");
  assert.strictEqual(r.start, "09:45"); // D03 has left; two trucks stay under the limit
  day.settings.maxConcurrent = 3;
  assert.strictEqual(Dock.suggest(day, { loadType: "dry", direction: "inbound", pallets: 5, notBefore: "09:00", doorId: "D01" }).start, "09:00");
});
test("suggest returns null fields with a reason", () => {
  const none = Dock.suggest(mk([]), { loadType: "parcel", direction: "outbound", pallets: 1 });
  assert.strictEqual(none.doorId, null);
  assert.strictEqual(none.reason, "no door accepts this load type");
  const day = mk([]);
  day.doors = [day.doors[0]];
  day.doors[0].maxPalletsPerDay = 5;
  const full = Dock.suggest(day, { loadType: "dry", direction: "inbound", pallets: 10 });
  assert.strictEqual(full.doorId, null);
  assert.strictEqual(full.reason, "no free slot");
});

// view and export
test("dayView has a row per door and a cell per slot", () => {
  const v = Dock.dayView(mk([ap("D01", "06:00")]));
  assert.strictEqual(v.rows.length, 3);
  assert.strictEqual(v.slots.length, 64);
  assert.ok(v.rows.every((r) => r.cells.length === 64));
  const booked = v.rows[0].cells.filter((c) => c.apptId !== null).map((c) => c.start);
  assert.deepStrictEqual(booked, ["06:00", "06:15", "06:30"]);
});
test("dayView marks conflict cells", () => {
  const day = mk([ap("D01", "07:00"), ap("D01", "07:45"), ap("D03", "07:00")]);
  const v = Dock.dayView(day);
  assert.ok(v.rows[0].cells.filter((c) => c.apptId).every((c) => c.conflict));
  assert.ok(v.rows[2].cells.filter((c) => c.apptId).every((c) => !c.conflict));
});
test("utilization counts booked minutes inside door hours", () => {
  const u = Dock.utilization(mk([ap("D01", "06:00"), ap("D01", "17:45", { pallets: 10 })]));
  assert.strictEqual(u.D01.bookedMin, 45 + 15);
  assert.strictEqual(u.D01.openMin, 720);
  assert.strictEqual(u.D01.pct, 8.3);
  assert.strictEqual(u.D01.pallets, 20);
  assert.strictEqual(u.D02.pct, 0);
});
test("toCSV writes the header and quotes a comma", () => {
  const csv = Dock.toCSV(mk([ap("D01", "06:00", { carrier: 'Example, Freight "East"' })]));
  const lines = csv.split("\n");
  assert.strictEqual(lines[0], "date,door,start,end,carrier,reference,load_type,direction,pallets,method,duration_min,findings");
  assert.ok(lines[1].includes('"Example, Freight ""East"""'));
  assert.ok(lines[1].startsWith("2026-12-07,D01,06:00,06:45,"));
});
test("fromJSON rejects a wrong schema and bad text", () => {
  assert.throws(() => Dock.fromJSON('{"schema":"other/1"}'));
  assert.throws(() => Dock.fromJSON("not json"));
  assert.strictEqual(Dock.fromJSON(JSON.stringify(mk([]))).schema, "dock-day/1");
});

// sample files
test("sample/day.json is valid and shows exactly the planted findings", () => {
  const day = Dock.fromJSON(read("sample/day.json"));
  assert.strictEqual(Dock.validate(day).ok, true);
  assert.strictEqual(day.doors.length, 6);
  assert.strictEqual(day.appointments.length, 18);
  const got = Dock.check(day).map((f) => f.id + ":" + f.apptId);
  assert.deepStrictEqual(got, ["DCK001:A003", "DCK002:A018", "DCK003:A006", "DCK005:A008", "DCK006:A016", "DCK007:A013", "DCK008:A015"]);
});
test("sample/clean.json has no finding", () => {
  const day = Dock.fromJSON(read("sample/clean.json"));
  assert.strictEqual(Dock.validate(day).ok, true);
  assert.deepStrictEqual(Dock.check(day), []);
});
test("loadSample matches sample/day.json", () => {
  assert.deepStrictEqual(Dock.loadSample(), JSON.parse(read("sample/day.json")));
});
test("demo prints the findings and exits 0", () => {
  const r = require("child_process").spawnSync(process.execPath, [path.join(root, "demo.js")], { encoding: "utf8" });
  assert.strictEqual(r.status, 0);
  assert.ok(r.stdout.includes("findings: 3 error, 4 warning"));
});

// page
test("index.html has no http in any src or href", () => {
  const html = read("index.html");
  assert.ok(!/(src|href)\s*=\s*["']?[^"'>\s]*http/i.test(html));
  assert.ok(!html.includes("http"));
});
test("src/dock.js has no DOM, storage, or network use outside the UMD line", () => {
  const body = read("src/dock.js").split("\n").slice(1).join("\n");
  assert.ok(!/\bdocument\b/.test(body));
  assert.ok(!/window\.localStorage/.test(body));
  assert.ok(!/fetch/.test(body));
});
test("src and index.html use no network API and no http", () => {
  const text = read("index.html") + read("src/dock.js") + read("src/store.js");
  for (const bad of ["fetch(", "XMLHttpRequest", "WebSocket", "http"]) assert.ok(!text.includes(bad), bad);
});
test("package.json has no dependencies", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.ok(!pkg.dependencies && !pkg.devDependencies);
});
