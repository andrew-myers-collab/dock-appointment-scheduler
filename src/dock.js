(function (root, factory) { if (typeof module === "object" && module.exports) { module.exports = factory(); } else { root.Dock = factory(); } })(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SCHEMA = "dock-day/1";
  var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var DIRECTIONS = ["inbound", "outbound", "both"];
  var METHODS = ["pallet", "floor"];

  // Embedded copy of sample/day.json. A test keeps both in sync.
  var SAMPLE = {
    "schema": "dock-day/1",
    "date": "2026-12-07",
    "site": "Demo DC",
    "settings": {
      "slotMin": 15,
      "bufferMin": 15,
      "maxConcurrent": 4,
      "dayStart": "05:00",
      "dayEnd": "21:00"
    },
    "rules": {
      "dry": {
        "baseMin": 20,
        "perPalletMin": 2
      },
      "reefer": {
        "baseMin": 30,
        "perPalletMin": 2.5
      },
      "parcel": {
        "baseMin": 15,
        "perPalletMin": 0
      },
      "floorFactor": 2
    },
    "doors": [
      {
        "id": "D01",
        "open": "06:00",
        "close": "18:00",
        "loadTypes": [
          "dry",
          "parcel"
        ],
        "direction": "inbound",
        "maxPalletsPerDay": 120
      },
      {
        "id": "D02",
        "open": "06:00",
        "close": "18:00",
        "loadTypes": [
          "dry"
        ],
        "direction": "inbound",
        "maxPalletsPerDay": 40
      },
      {
        "id": "D03",
        "open": "06:00",
        "close": "18:00",
        "loadTypes": [
          "reefer"
        ],
        "direction": "inbound",
        "maxPalletsPerDay": 100
      },
      {
        "id": "D04",
        "open": "05:00",
        "close": "21:00",
        "loadTypes": [
          "parcel"
        ],
        "direction": "both",
        "maxPalletsPerDay": 200
      },
      {
        "id": "D05",
        "open": "06:00",
        "close": "18:00",
        "loadTypes": [
          "dry"
        ],
        "direction": "outbound",
        "maxPalletsPerDay": 120
      },
      {
        "id": "D06",
        "open": "06:00",
        "close": "18:00",
        "loadTypes": [
          "dry"
        ],
        "direction": "outbound",
        "maxPalletsPerDay": 120
      }
    ],
    "appointments": [
      {
        "id": "A001",
        "doorId": "D01",
        "start": "06:00",
        "carrier": "Example Freight",
        "reference": "DEMO-PO-1001",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 10,
        "method": "pallet"
      },
      {
        "id": "A002",
        "doorId": "D01",
        "start": "07:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-PO-1002",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 22,
        "method": "pallet"
      },
      {
        "id": "A003",
        "doorId": "D01",
        "start": "08:15",
        "carrier": "Demo Haulers",
        "reference": "DEMO-PO-1003",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 8,
        "method": "pallet"
      },
      {
        "id": "A004",
        "doorId": "D01",
        "start": "11:00",
        "carrier": "Example Freight",
        "reference": "DEMO-PO-1004",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 20,
        "method": "pallet"
      },
      {
        "id": "A005",
        "doorId": "D01",
        "start": "14:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-PO-1005",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 6,
        "method": "pallet"
      },
      {
        "id": "A006",
        "doorId": "D02",
        "start": "06:30",
        "carrier": "Demo Haulers",
        "reference": "DEMO-PO-1006",
        "loadType": "reefer",
        "direction": "inbound",
        "pallets": 5,
        "method": "pallet"
      },
      {
        "id": "A007",
        "doorId": "D02",
        "start": "09:00",
        "carrier": "Example Freight",
        "reference": "DEMO-PO-1007",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 20,
        "method": "pallet"
      },
      {
        "id": "A008",
        "doorId": "D02",
        "start": "11:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-PO-1008",
        "loadType": "dry",
        "direction": "inbound",
        "pallets": 20,
        "method": "pallet"
      },
      {
        "id": "A009",
        "doorId": "D03",
        "start": "09:00",
        "carrier": "Demo Haulers",
        "reference": "DEMO-PO-1009",
        "loadType": "reefer",
        "direction": "inbound",
        "pallets": 10,
        "method": "pallet"
      },
      {
        "id": "A010",
        "doorId": "D03",
        "start": "13:00",
        "carrier": "Example Freight",
        "reference": "DEMO-PO-1010",
        "loadType": "reefer",
        "direction": "inbound",
        "pallets": 8,
        "method": "pallet"
      },
      {
        "id": "A011",
        "doorId": "D03",
        "start": "15:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-PO-1011",
        "loadType": "reefer",
        "direction": "inbound",
        "pallets": 12,
        "method": "pallet"
      },
      {
        "id": "A012",
        "doorId": "D04",
        "start": "09:00",
        "carrier": "Demo Haulers",
        "reference": "DEMO-PO-1012",
        "loadType": "parcel",
        "direction": "inbound",
        "pallets": 2,
        "method": "pallet"
      },
      {
        "id": "A013",
        "doorId": "D04",
        "start": "10:10",
        "carrier": "Example Freight",
        "reference": "DEMO-SO-2001",
        "loadType": "parcel",
        "direction": "outbound",
        "pallets": 3,
        "method": "pallet"
      },
      {
        "id": "A014",
        "doorId": "D05",
        "start": "09:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-SO-2002",
        "loadType": "dry",
        "direction": "outbound",
        "pallets": 10,
        "method": "pallet"
      },
      {
        "id": "A015",
        "doorId": "D05",
        "start": "13:00",
        "carrier": "Example Freight",
        "reference": "DEMO-SO-2003",
        "loadType": "dry",
        "direction": "outbound",
        "pallets": 12,
        "method": "pallet"
      },
      {
        "id": "A016",
        "doorId": "D06",
        "start": "09:00",
        "carrier": "Demo Haulers",
        "reference": "DEMO-SO-2004",
        "loadType": "dry",
        "direction": "outbound",
        "pallets": 10,
        "method": "pallet"
      },
      {
        "id": "A017",
        "doorId": "D06",
        "start": "12:00",
        "carrier": "Sample Logistics",
        "reference": "DEMO-SO-2003",
        "loadType": "dry",
        "direction": "outbound",
        "pallets": 6,
        "method": "pallet"
      },
      {
        "id": "A018",
        "doorId": "D06",
        "start": "17:30",
        "carrier": "Example Freight",
        "reference": "DEMO-SO-2005",
        "loadType": "dry",
        "direction": "outbound",
        "pallets": 10,
        "method": "pallet"
      }
    ]
  };

  function toMin(text) {
    if (typeof text !== "string" || !TIME_RE.test(text)) return NaN;
    return Number(text.slice(0, 2)) * 60 + Number(text.slice(3));
  }

  function toHHMM(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }

  // Duration in minutes. The slot size is the third argument, or rules.slotMin, or 15.
  function duration(appt, rules, slotMin) {
    var slot = slotMin || rules.slotMin || 15;
    var rule = rules[appt.loadType];
    var raw = rule.baseMin + rule.perPalletMin * appt.pallets;
    if (appt.method === "floor") raw = raw * rules.floorFactor;
    return Math.ceil(raw / slot - 1e-9) * slot;
  }

  function isObj(x) { return x !== null && typeof x === "object" && !Array.isArray(x); }
  function isNum(x) { return typeof x === "number" && isFinite(x); }
  function isStr(x) { return typeof x === "string" && x.length > 0; }

  function validate(day) {
    var errors = [];
    function add(code, text) { errors.push({ code: code, text: text }); }
    if (!isObj(day) || day.schema !== SCHEMA) {
      add("VAL001", "schema must be " + SCHEMA);
      return { ok: false, errors: errors };
    }
    var st = day.settings, rules = day.rules;
    if (typeof day.date !== "string" || !DATE_RE.test(day.date)) add("VAL001", "date must be YYYY-MM-DD");
    if (!isObj(st) || !Number.isInteger(st.slotMin) || st.slotMin < 1 ||
        !Number.isInteger(st.bufferMin) || st.bufferMin < 0 ||
        !Number.isInteger(st.maxConcurrent) || st.maxConcurrent < 1) {
      add("VAL001", "settings need integer slotMin >= 1, bufferMin >= 0, maxConcurrent >= 1");
    }
    if (!isObj(rules) || !isNum(rules.floorFactor) || rules.floorFactor <= 0) {
      add("VAL001", "rules need a floorFactor above 0");
    }
    if (!Array.isArray(day.doors) || !Array.isArray(day.appointments)) add("VAL001", "doors and appointments must be lists");
    if (errors.length) return { ok: false, errors: errors };

    var types = Object.keys(rules).filter(function (k) { return k !== "floorFactor"; });
    types.forEach(function (t) {
      var r = rules[t];
      if (!isObj(r) || !isNum(r.baseMin) || !isNum(r.perPalletMin) || r.baseMin < 0 || r.perPalletMin < 0) {
        add("VAL001", "rule " + t + " needs baseMin and perPalletMin of 0 or more");
      }
    });

    function checkTime(label, text) {
      if (isNaN(toMin(text))) { add("VAL002", label + " is not HH:MM: " + String(text)); return false; }
      return true;
    }
    if (checkTime("dayStart", st.dayStart) & checkTime("dayEnd", st.dayEnd)) {
      if (toMin(st.dayStart) >= toMin(st.dayEnd)) add("VAL003", "dayStart must be before dayEnd");
    }

    var ids = {};
    day.doors.forEach(function (d, i) {
      if (!isObj(d) || !isStr(d.id) || !Array.isArray(d.loadTypes) || DIRECTIONS.indexOf(d.direction) < 0 ||
          !isNum(d.maxPalletsPerDay) || d.maxPalletsPerDay < 0) {
        add("VAL001", "door " + (i + 1) + " is not valid");
        return;
      }
      if (ids["door:" + d.id]) add("VAL004", "duplicate door id " + d.id);
      ids["door:" + d.id] = true;
      var a = checkTime("door " + d.id + " open", d.open), b = checkTime("door " + d.id + " close", d.close);
      if (a && b && toMin(d.open) >= toMin(d.close)) add("VAL003", "door " + d.id + " open must be before close");
      d.loadTypes.forEach(function (t) {
        if (types.indexOf(t) < 0) add("VAL006", "door " + d.id + " lists unknown load type " + t);
      });
    });
    day.appointments.forEach(function (p, i) {
      if (!isObj(p) || !isStr(p.id) || typeof p.doorId !== "string" || typeof p.carrier !== "string" ||
          typeof p.reference !== "string" || DIRECTIONS.indexOf(p.direction) < 0 || p.direction === "both" ||
          METHODS.indexOf(p.method) < 0) {
        add("VAL001", "appointment " + (i + 1) + " is not valid");
        return;
      }
      if (ids["appt:" + p.id]) add("VAL004", "duplicate appointment id " + p.id);
      ids["appt:" + p.id] = true;
      checkTime("appointment " + p.id + " start", p.start);
      if (!Number.isInteger(p.pallets) || p.pallets < 0 || p.pallets > 60) add("VAL005", "appointment " + p.id + " pallets must be an integer 0 to 60");
      if (types.indexOf(p.loadType) < 0) add("VAL006", "appointment " + p.id + " has unknown load type " + p.loadType);
    });
    return { ok: errors.length === 0, errors: errors };
  }

  function need(day) {
    var v = validate(day);
    if (!v.ok) throw new Error("invalid day: " + v.errors[0].code + " " + v.errors[0].text);
  }

  function items(day) {
    var slot = day.settings.slotMin;
    return day.appointments.map(function (a) {
      var s = toMin(a.start), d = duration(a, day.rules, slot);
      return { a: a, s: s, e: s + d, d: d };
    }).sort(function (x, y) { return x.s - y.s || (x.a.id < y.a.id ? -1 : x.a.id > y.a.id ? 1 : 0); });
  }

  function byDoor(list, doorId) { return list.filter(function (i) { return i.a.doorId === doorId; }); }

  // Run every rule. Return the findings and the ids of both sides of each double-booking.
  function analyze(day) {
    var st = day.settings, buf = st.bufferMin, list = items(day), out = [], partners = {};
    var doors = {};
    day.doors.forEach(function (d) { doors[d.id] = d; });
    function add(id, severity, i, text) {
      out.push({ id: id, severity: severity, apptId: i.a.id, doorId: i.a.doorId, text: text });
    }

    list.forEach(function (i) {
      var door = doors[i.a.doorId], id = i.a.id;
      if (!door) { add("DCK009", "error", i, id + " uses unknown door " + i.a.doorId); return; }
      if (i.s < toMin(door.open) || i.e > toMin(door.close)) {
        add("DCK002", "error", i, id + " runs " + toHHMM(i.s) + "-" + toHHMM(i.e) + " outside door hours " + door.open + "-" + door.close);
      }
      if (door.loadTypes.indexOf(i.a.loadType) < 0) add("DCK003", "error", i, id + " load type " + i.a.loadType + " not accepted at " + door.id);
      if (door.direction !== "both" && door.direction !== i.a.direction) {
        add("DCK004", "error", i, id + " is " + i.a.direction + " but " + door.id + " is " + door.direction);
      }
      if ((i.s - toMin(st.dayStart)) % st.slotMin !== 0) add("DCK007", "warning", i, id + " start " + i.a.start + " is off the " + st.slotMin + " min slot grid");
    });

    day.doors.forEach(function (d) {
      var mine = byDoor(list, d.id), sum = 0, passed = false;
      mine.forEach(function (b, k) {
        for (var j = 0; j < k; j++) {
          var a = mine[j];
          if (a.s < b.e + buf && b.s < a.e + buf) {
            add("DCK001", "error", b, b.a.id + " overlaps " + a.a.id + " (buffer " + buf + " min)");
            partners[a.a.id] = true;
          }
        }
        sum += b.a.pallets;
        if (!passed && sum > d.maxPalletsPerDay) {
          passed = true;
          add("DCK005", "warning", b, b.a.id + " brings " + d.id + " to " + sum + " pallets, limit " + d.maxPalletsPerDay);
        }
      });
    });

    list.forEach(function (i, k) {
      var prior = 0;
      for (var j = 0; j < k; j++) if (list[j].e > i.s) prior++;
      if (prior === st.maxConcurrent) {
        add("DCK006", "warning", i, i.a.id + " makes " + (prior + 1) + " trucks at " + toHHMM(i.s) + ", limit " + st.maxConcurrent);
      }
    });

    var seen = {};
    list.forEach(function (i) {
      var ref = i.a.reference;
      if (!ref) return;
      if (seen[ref]) add("DCK008", "warning", i, i.a.id + " repeats reference " + ref + " of " + seen[ref]);
      else seen[ref] = i.a.id;
    });

    var start = {};
    list.forEach(function (i) { start[i.a.id] = i.s; });
    out.sort(function (x, y) {
      return cmp(x.id, y.id) || cmp(x.doorId, y.doorId) || start[x.apptId] - start[y.apptId] || cmp(x.apptId, y.apptId);
    });
    return { findings: out, partners: partners, list: list };
  }

  function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  function check(day) {
    if (!validate(day).ok) return [];
    return analyze(day).findings;
  }

  function suggest(day, request) {
    var none = function (reason) { return { doorId: null, start: null, end: null, reason: reason }; };
    if (!validate(day).ok) return none("invalid day");
    var st = day.settings, buf = st.bufferMin, rules = day.rules;
    var cand = {
      loadType: request.loadType, direction: request.direction,
      pallets: request.pallets || 0, method: request.method || "pallet"
    };
    if (!rules[cand.loadType] || cand.loadType === "floorFactor") return none("no door accepts this load type");
    var dur = duration(cand, rules, st.slotMin);
    var doors = day.doors.filter(function (d) {
      return (!request.doorId || d.id === request.doorId) &&
        d.loadTypes.indexOf(cand.loadType) >= 0 &&
        (d.direction === "both" || d.direction === cand.direction);
    }).sort(function (a, b) { return cmp(a.id, b.id); });
    if (!doors.length) return none("no door accepts this load type");

    var list = items(day), dayStart = toMin(st.dayStart), best = null;
    doors.forEach(function (d) {
      var mine = byDoor(list, d.id);
      var sum = mine.reduce(function (n, i) { return n + i.a.pallets; }, 0);
      if (sum + cand.pallets > d.maxPalletsPerDay) return;
      var from = Math.max(toMin(d.open), request.notBefore ? toMin(request.notBefore) : dayStart);
      var first = dayStart + Math.ceil((from - dayStart) / st.slotMin) * st.slotMin;
      for (var t = first; t + dur <= toMin(d.close); t += st.slotMin) {
        if (best && t >= best.s) return;
        var e = t + dur;
        var clash = mine.some(function (i) { return i.s < e + buf && t < i.e + buf; });
        if (clash) continue;
        var points = [t].concat(list.map(function (i) { return i.s; }).filter(function (s) { return s > t && s < e; }));
        var worst = Math.max.apply(null, points.map(function (m) {
          return list.filter(function (i) { return i.s <= m && m < i.e; }).length;
        }));
        if (worst + 1 > st.maxConcurrent) continue;
        best = { doorId: d.id, s: t, e: e };
        return;
      }
    });
    if (!best) return none("no free slot");
    return { doorId: best.doorId, start: toHHMM(best.s), end: toHHMM(best.e) };
  }

  function slotList(day) {
    var st = day.settings, out = [];
    for (var t = toMin(st.dayStart); t < toMin(st.dayEnd); t += st.slotMin) out.push(toHHMM(t));
    return out;
  }

  function dayView(day) {
    need(day);
    var an = analyze(day), slot = day.settings.slotMin, bad = {};
    Object.keys(an.partners).forEach(function (id) { bad[id] = true; });
    an.findings.forEach(function (f) { if (f.severity === "error") bad[f.apptId] = true; });
    var slots = slotList(day);
    var rows = day.doors.map(function (d) {
      var mine = byDoor(an.list, d.id);
      return {
        doorId: d.id,
        cells: slots.map(function (text) {
          var t = toMin(text);
          var hit = mine.filter(function (i) { return i.s < t + slot && i.e > t; });
          return {
            start: text,
            apptId: hit.length ? hit[0].a.id : null,
            conflict: hit.some(function (i) { return bad[i.a.id] === true; })
          };
        })
      };
    });
    return { slots: slots, rows: rows };
  }

  function utilization(day) {
    need(day);
    var out = {};
    var list = items(day);
    day.doors.forEach(function (d) {
      var open = toMin(d.open), close = toMin(d.close), booked = 0, edge = open, pallets = 0;
      byDoor(list, d.id).forEach(function (i) {
        pallets += i.a.pallets;
        var s = Math.max(i.s, open, edge), e = Math.min(i.e, close);
        if (e > s) { booked += e - s; edge = e; }
      });
      out[d.id] = {
        bookedMin: booked, openMin: close - open,
        pct: Math.round(booked / (close - open) * 1000) / 10, pallets: pallets
      };
    });
    return out;
  }

  function csvCell(v) {
    var s = String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function toCSV(day) {
    need(day);
    var an = analyze(day), codes = {};
    an.findings.forEach(function (f) { (codes[f.apptId] = codes[f.apptId] || []).push(f.id); });
    var lines = ["date,door,start,end,carrier,reference,load_type,direction,pallets,method,duration_min,findings"];
    an.list.slice().sort(function (x, y) { return cmp(x.a.doorId, y.a.doorId) || x.s - y.s || cmp(x.a.id, y.a.id); })
      .forEach(function (i) {
        var a = i.a;
        lines.push([day.date, a.doorId, a.start, toHHMM(i.e), a.carrier, a.reference, a.loadType,
          a.direction, a.pallets, a.method, i.d, (codes[a.id] || []).join(";")].map(csvCell).join(","));
      });
    return lines.join("\n") + "\n";
  }

  function fromJSON(text) {
    var day = JSON.parse(text);
    if (!isObj(day) || day.schema !== SCHEMA) throw new Error("bad schema: expected " + SCHEMA);
    return day;
  }

  function loadSample() { return JSON.parse(JSON.stringify(SAMPLE)); }

  return {
    toMin: toMin, toHHMM: toHHMM, duration: duration, validate: validate, check: check,
    suggest: suggest, dayView: dayView, utilization: utilization, toCSV: toCSV,
    fromJSON: fromJSON, loadSample: loadSample
  };
});
