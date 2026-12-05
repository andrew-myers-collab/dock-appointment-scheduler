# dock-appointment-scheduler

[![ci](https://github.com/andrew-myers-collab/dock-appointment-scheduler/actions/workflows/ci.yml/badge.svg)](https://github.com/andrew-myers-collab/dock-appointment-scheduler/actions/workflows/ci.yml)

Dock appointments kept on a whiteboard or a spreadsheet often double-book a door, put a refrigerated load on a dry door, or stack more trucks than the crew can unload. This page keeps one day of dock door appointments in the browser. It works out each duration from load rules, checks every conflict, suggests the earliest free slot, and shows a day view by door.

## Quick start

1. Open `index.html` in a browser. No server and no install.
2. Click "Load sample", or fill in the appointment form and click "Suggest", then "Add".
3. Text view of the sample: `node demo.js`. Tests: `node --test` (Node 20 or newer; no dependencies).

Manual check for the no-network claim: open `index.html` from `file://` with the browser network panel open. The panel stays empty.

## Data file format

A day file is JSON with `schema` set to `dock-day/1`. Times are `HH:MM` (24-hour, local time of one site). See `sample/day.json`.

```json
{"schema":"dock-day/1","date":"2026-12-07","site":"Demo DC",
 "settings":{"slotMin":15,"bufferMin":15,"maxConcurrent":4,"dayStart":"05:00","dayEnd":"21:00"},
 "rules":{"dry":{"baseMin":20,"perPalletMin":2},"reefer":{"baseMin":30,"perPalletMin":2.5},"parcel":{"baseMin":15,"perPalletMin":0},"floorFactor":2.0},
 "doors":[{"id":"D01","open":"06:00","close":"18:00","loadTypes":["dry","parcel"],"direction":"inbound","maxPalletsPerDay":120}],
 "appointments":[{"id":"A001","doorId":"D01","start":"07:00","carrier":"Example Freight","reference":"DEMO-PO-1001","loadType":"dry","direction":"inbound","pallets":22,"method":"pallet"}]}
```

`pallets` is an integer from 0 to 60. `method` is `pallet` or `floor`. Door `direction` is `inbound`, `outbound`, or `both`; an appointment is `inbound` or `outbound`.

CSV export columns: `date,door,start,end,carrier,reference,load_type,direction,pallets,method,duration_min,findings`.

## Rules

| Code | Level | Meaning |
|------|-------|---------|
| DUR001 | rule | `raw = baseMin + perPalletMin * pallets`; times `floorFactor` for `floor`; duration is `raw` rounded up to a whole number of slots. End = start + duration. |
| DCK001 | error | Two appointments at one door overlap. Busy window is `[start, end + bufferMin)`. One finding per pair, on the later appointment. |
| DCK002 | error | Start before door open, or end after door close. |
| DCK003 | error | The door does not list the load type. |
| DCK004 | error | Door direction is not `both` and differs from the appointment direction. |
| DCK005 | warning | Pallets at one door for the day pass `maxPalletsPerDay`. One finding per door, on the appointment that passes the limit. |
| DCK006 | warning | More than `maxConcurrent` appointments are in progress at one time across the site. One finding per overload, on the appointment that first makes the count too high. |
| DCK007 | warning | Start is not on the slot grid counted from `dayStart`. |
| DCK008 | warning | Two appointments share a `reference`. Finding on the later one. |
| DCK009 | error | `doorId` is not in the door list. |
| VAL001 | invalid | Bad schema or bad structure (wrong type, bad enum value, bad settings). |
| VAL002 | invalid | Bad time text. |
| VAL003 | invalid | Open is not before close (also `dayStart` and `dayEnd`). |
| VAL004 | invalid | Duplicate door id or appointment id. |
| VAL005 | invalid | Pallets are not an integer from 0 to 60. |
| VAL006 | invalid | Unknown load type (not in `rules`). |

An invalid day is not checked. The page shows the validation errors instead.

## How suggest works

`suggest(day, request)` looks at each door in id order that lists the load type and accepts the direction (or only the door named in the request). It tries start times in slot steps, from the later of door open and `notBefore` (or `dayStart`), rounded up to the slot grid. It takes the first start that fires none of DCK001, DCK002, DCK005, DCK006. The earliest start over all doors wins; a tie goes to the lower door id. When nothing fits, it returns `doorId`, `start`, and `end` as `null` with a `reason`: `"no door accepts this load type"` or `"no free slot"`. For DCK006 the test is strict: a start is refused when any minute in its window already has `maxConcurrent` trucks.

`duration(appt, rules, slotMin)` takes the slot size as the third argument (default 15).

## Sample output

`node demo.js` (`#` booked, `!` slot in a conflict):

```
       05  06  07  08  09  10  11  12  13  14  15  16  17  18  19  20
D01    ....###.!!!!!!!!........####........###.........................
D02    ......!!!.......####....####....................................
D03    ................####............####....####....................
D04    ................#...##..........................................
D05    ................###.............###.............................
D06    ................###.........###...................!!!...........
DCK001 error   D01 08:15  A003 overlaps A002 (buffer 15 min)
DCK002 error   D06 17:30  A018 runs 17:30-18:15 outside door hours 06:00-18:00
DCK003 error   D02 06:30  A006 load type reefer not accepted at D02
DCK005 warning D02 11:00  A008 brings D02 to 45 pallets, limit 40
DCK006 warning D06 09:00  A016 makes 5 trucks at 09:00, limit 4
DCK007 warning D04 10:10  A013 start 10:10 is off the 15 min slot grid
DCK008 warning D05 13:00  A015 repeats reference DEMO-SO-2003 of A017
utilization: D01 37.5%  D02 22.9%  D03 25.0%  D04 3.1%  D05 12.5%  D06 16.7%   findings: 3 error, 4 warning
```

A slot is marked `!` when its appointment has an error finding, or is the earlier side of a DCK001 pair.

## Privacy

Data stays in the browser's localStorage, key `dock:<date>`. Export makes a file that you save yourself. Import reads a file you choose. The code makes no network call, sets no cookie, and has no analytics.

## Design notes

- `src/dock.js` is one UMD module (`module.exports` in Node, `window.Dock` in the browser) of pure functions. It uses no DOM, no storage, and no clock.
- `src/store.js` is browser-only: localStorage, Blob download, file import.
- `index.html` has the page code. It only shows results from the module and builds the page with `textContent`.
- `loadSample()` returns an embedded copy of `sample/day.json`. A test keeps the two equal.
- CSV cells that start with `=`, `+`, `-`, or `@` get a leading `'` so a spreadsheet does not run them as formulas.
- No dependencies, no bundler, no framework.

## Limits

One site, one day. No recurring or multi-day appointments. No time zones (local wall-clock time). No live arrival or late status, no yard tracking, no login, no drag and drop. Printing is the browser print of the page.

All data is synthetic.
