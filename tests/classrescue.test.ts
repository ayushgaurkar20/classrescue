import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cloneInitialTimetable, formatUnderstood } from "../src/lib/data";
import { parseRuleBased, validateParsedPayload } from "../src/lib/parser";
import { repairTimetable, verifyTimetable } from "../src/lib/solver";
import type { ClassEntry, Outage } from "../src/lib/types";

describe("ClassRescue — Sequential Hackathon Test Suite", () => {
  let timetable: ClassEntry[] = cloneInitialTimetable();
  let activeOutages: Outage[] = [];

  it("Test 1: 'Patil sir is on leave after 11' -> Deshmukh takes SY-B DSA", () => {
    const parsed = parseRuleBased("Patil sir is on leave after 11");
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "teacher", name: "Patil", from: 11, to: 13 },
    ]);

    const res = repairTimetable(timetable, activeOutages, parsed.outages);
    assert.equal(res.verification.valid, true, res.verification.errors.join("; "));
    assert.equal(res.unfixedClasses.length, 0);

    const syADsa = res.timetable.find((c) => c.id === "sy-a-dsa")!;
    assert.equal(syADsa.teacher, "Patil");
    assert.equal(syADsa.period, "10-11");
    assert.equal(syADsa.status, "ok");

    const syBDsa = res.timetable.find((c) => c.id === "sy-b-dsa")!;
    assert.equal(syBDsa.teacher, "Deshmukh");
    assert.equal(syBDsa.period, "11-12");
    assert.equal(syBDsa.room, "302");
    assert.equal(syBDsa.status, "changed");
    assert.equal(syBDsa.previous?.teacher, "Patil");
    assert.match(res.notice, /Deshmukh/);
    assert.match(res.notice, /SY-B DSA/);
    assert.equal(formatUnderstood(parsed.outages), "Patil unavailable, 11:00–1:00");
    const affectedItem = res.affected.find((a) => a.classId === "sy-b-dsa")!;
    assert.ok(affectedItem.rejectedOptions.length > 0, "Expected rejectedOptions for Test 1");
    assert.ok(affectedItem.rejectedOptions.some((r) => /Joshi/i.test(r)));

    timetable = res.timetable;
    activeOutages = res.activeOutages;
  });

  it("Test 2: 'Lab 2 PCs are down today' -> SY-A DBMS Lab moves to Lab 1, 12-1", () => {
    const parsed = parseRuleBased("Lab 2 PCs are down today");
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "room", name: "Lab 2", from: 10, to: 13 },
    ]);

    const res = repairTimetable(timetable, activeOutages, parsed.outages);
    assert.equal(res.verification.valid, true, res.verification.errors.join("; "));
    assert.equal(res.unfixedClasses.length, 0);

    const lab = res.timetable.find((c) => c.id === "sy-a-dbms-lab")!;
    assert.equal(lab.room, "Lab 1");
    assert.equal(lab.period, "12-1");
    assert.equal(lab.teacher, "Kulkarni");
    assert.equal(lab.status, "changed");
    assert.equal(lab.previous?.room, "Lab 2");
    assert.equal(lab.previous?.period, "11-12");

    // Earlier fix for SY-B DSA stays intact
    const syBDsa = res.timetable.find((c) => c.id === "sy-b-dsa")!;
    assert.equal(syBDsa.teacher, "Deshmukh");
    assert.equal(syBDsa.period, "11-12");
    assert.equal(syBDsa.room, "302");

    assert.match(res.notice, /Lab 1/);
    assert.match(res.notice, /12-1/);

    timetable = res.timetable;
    activeOutages = res.activeOutages;
  });

  it("Test 3: 'Deshmukh is absent today' -> earlier fix repaired with Joshi", () => {
    const parsed = parseRuleBased("Deshmukh is absent today");
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "teacher", name: "Deshmukh", from: 10, to: 13 },
    ]);

    const res = repairTimetable(timetable, activeOutages, parsed.outages);
    assert.equal(res.verification.valid, true, res.verification.errors.join("; "));
    assert.equal(res.unfixedClasses.length, 0);

    const syBDsa = res.timetable.find((c) => c.id === "sy-b-dsa")!;
    assert.equal(syBDsa.teacher, "Joshi");
    assert.equal(syBDsa.period, "11-12");
    assert.equal(syBDsa.room, "302");
    assert.equal(syBDsa.status, "repaired");
    assert.equal(syBDsa.repairedEarlierFix, true);
    assert.equal(syBDsa.previous?.teacher, "Deshmukh");
    assert.equal(syBDsa.originalTeacher, "Patil");

    assert.ok(res.repairedEarlierFixes.includes("SY-B DSA"));
    const affectedItem = res.affected.find((a) => a.classId === "sy-b-dsa")!;
    assert.match(affectedItem.reason, /Earlier fix broken/i);
    assert.match(affectedItem.reason, /Joshi/);

    timetable = res.timetable;
    activeOutages = res.activeOutages;
  });

  it("Test 4: 'Joshi is also absent today' -> SY-B DSA and Maths cannot be fixed", () => {
    const parsed = parseRuleBased("Joshi is also absent today");
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "teacher", name: "Joshi", from: 10, to: 13 },
    ]);

    const res = repairTimetable(timetable, activeOutages, parsed.outages);
    assert.equal(res.verification.valid, true, res.verification.errors.join("; "));

    assert.deepEqual(
      [...res.unfixedClasses].sort(),
      ["SY-B DSA", "SY-B Maths"]
    );

    const syBDsa = res.timetable.find((c) => c.id === "sy-b-dsa")!;
    const syBMaths = res.timetable.find((c) => c.id === "sy-b-maths")!;
    assert.equal(syBDsa.status, "unfixed");
    assert.equal(syBMaths.status, "unfixed");

    // Healthy classes are preserved (Kulkarni must NOT be stolen from DBMS Lab)
    const syADsa = res.timetable.find((c) => c.id === "sy-a-dsa")!;
    const syALab = res.timetable.find((c) => c.id === "sy-a-dbms-lab")!;
    assert.equal(syADsa.status, "ok");
    assert.equal(syADsa.teacher, "Patil");
    assert.equal(syALab.status, "changed");
    assert.equal(syALab.teacher, "Kulkarni");
    assert.equal(syALab.room, "Lab 1");
    assert.equal(syALab.period, "12-1");

    assert.match(res.notice, /SY-B DSA/);
    assert.match(res.notice, /SY-B Maths/);
  });

  it("Test 5: 'Patil sir is on leave' (after reset) -> asks for the time", () => {
    // Simulate reset
    timetable = cloneInitialTimetable();
    activeOutages = [];
    assert.equal(verifyTimetable(timetable, activeOutages).valid, true);

    const parsed = parseRuleBased("Patil sir is on leave");
    assert.equal(parsed.outages.length, 0);
    assert.ok(parsed.clarify, "Expected clarifying question when time is missing");
    assert.match(parsed.clarify!, /time|period/i);
  });
});

describe("ClassRescue — Validation & Safety Invariants", () => {
  it("Rejects unknown teacher name in rule-based parser", () => {
    const parsed = parseRuleBased("Sharma sir is absent today");
    assert.equal(parsed.outages.length, 0);
    assert.ok(parsed.clarify);
    assert.match(parsed.clarify!, /Unknown name/i);
    assert.match(parsed.clarify!, /Sharma/);
  });

  it("Rejects unknown room or lab name in rule-based parser", () => {
    const labRes = parseRuleBased("Lab 3 is down today");
    assert.equal(labRes.outages.length, 0);
    assert.match(labRes.clarify ?? "", /Lab 3/);

    const roomRes = parseRuleBased("Room 305 is locked today");
    assert.equal(roomRes.outages.length, 0);
    assert.match(roomRes.clarify ?? "", /305/);
  });

  it("Rejects unknown names even when returned by Gemini payload validator", () => {
    const validated = validateParsedPayload(
      { outages: [{ type: "teacher", name: "Mehta", from: 10, to: 13 }], clarify: null },
      "Mehta sir is on leave today",
      "gemini"
    );
    assert.equal(validated.outages.length, 0);
    assert.match(validated.clarify ?? "", /Unknown name/i);
    assert.match(validated.clarify ?? "", /Mehta/);
  });

  it("Verifier detects injected double-bookings and non-lab placement", () => {
    const bad = cloneInitialTimetable();
    // Force SY-B DSA to share teacher & room with SY-A DSA at 10-11
    bad[2].period = "10-11";
    bad[2].teacher = "Patil";
    bad[2].room = "301";
    // Force lab into classroom
    bad[1].room = "303";

    const v = verifyTimetable(bad, []);
    assert.equal(v.valid, false);
    assert.ok(v.errors.some((e) => /double-booked/i.test(e)));
    assert.ok(v.errors.some((e) => /non-lab room/i.test(e)));
  });

  it("Handles baseline timetable cleanly with zero changes", () => {
    const base = cloneInitialTimetable();
    const res = repairTimetable(base, [], []);
    assert.equal(res.verification.valid, true);
    assert.equal(res.affected.length, 0);
    assert.equal(res.unfixedClasses.length, 0);
  });

  it("Supports custom periods, custom batches, custom teachers, custom rooms, and date labels", () => {
    const config = {
      periods: [
        { id: "10-11", label: "10:00 – 11:00", start: 10, end: 11 },
        { id: "11-12", label: "11:00 – 12:00", start: 11, end: 12 },
        { id: "12-1", label: "12:00 – 1:00", start: 12, end: 13 },
        { id: "1-2", label: "1:00 – 2:00", start: 13, end: 14 },
      ],
      classes: ["SY-A", "SY-B", "SY-C"],
      teachers: ["Patil", "Kulkarni", "Joshi", "Deshmukh", "Verma", "Rao"],
      customTeachers: ["Verma", "Rao"],
      rooms: [
        { name: "301", isLab: false, label: "Room 301" },
        { name: "302", isLab: false, label: "Room 302" },
        { name: "303", isLab: false, label: "Room 303" },
        { name: "Lab 1", isLab: true, label: "Lab 1" },
        { name: "Lab 2", isLab: true, label: "Lab 2" },
        { name: "Lab 3", isLab: true, label: "Lab 3", custom: true },
      ],
    };

    const customTimetable: ClassEntry[] = [
      ...cloneInitialTimetable(),
      {
        id: "custom-sy-c-os",
        className: "SY-C",
        subject: "OS Lab",
        isLab: true,
        period: "1-2",
        teacher: "Verma",
        room: "Lab 3",
        originalPeriod: "1-2",
        originalTeacher: "Verma",
        originalRoom: "Lab 3",
        previous: null,
        status: "ok",
        repairedEarlierFix: false,
        fixReason: null,
        unfixedReason: null,
        changeHistory: [],
        isCustom: true,
      },
    ];

    const parsed = parseRuleBased("Verma sir is absent from 1 to 2", config);
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "teacher", name: "Verma", from: 13, to: 14 },
    ]);

    const res = repairTimetable(
      customTimetable,
      [],
      parsed.outages,
      config,
      "Tuesday, 22 Dec 2026"
    );
    assert.equal(res.verification.valid, true, res.verification.errors.join("; "));
    const osLab = res.timetable.find((c) => c.id === "custom-sy-c-os")!;
    assert.equal(osLab.teacher, "Rao");
    assert.equal(osLab.room, "Lab 3");
    assert.equal(osLab.period, "1-2");
    assert.match(res.notice, /Tuesday, 22 Dec 2026/);
  });

  it("Parses 'Patil sir won't be there post 11' identically to Test 1", () => {
    const parsed = parseRuleBased("Patil sir won't be there post 11");
    assert.equal(parsed.clarify, null);
    assert.deepEqual(parsed.outages, [
      { type: "teacher", name: "Patil", from: 11, to: 13 },
    ]);
    assert.equal(formatUnderstood(parsed.outages), "Patil unavailable, 11:00–1:00");

    const res = repairTimetable(cloneInitialTimetable(), [], parsed.outages);
    assert.equal(res.verification.valid, true);
    const syBDsa = res.timetable.find((c) => c.id === "sy-b-dsa")!;
    assert.equal(syBDsa.teacher, "Deshmukh");
    assert.equal(syBDsa.period, "11-12");
    assert.equal(syBDsa.room, "302");
  });

  it("Blocks adding/editing a lecture that violates an active outage", () => {
    const base = cloneInitialTimetable();
    const outages: Outage[] = [{ type: "teacher", name: "Patil", from: 11, to: 13 }];
    // Patil is already on SY-B DSA at 11-12 -> verifier must reject
    const v = verifyTimetable(base, outages);
    assert.equal(v.valid, false);
    assert.ok(v.errors.some((e) => /Patil is unavailable/i.test(e)));
  });
});
