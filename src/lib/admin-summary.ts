"use client";
// One shared load of the Admin numbers, used by the Today page and the menu badges.
import { useEffect, useState } from "react";
import { getJSON, courseName, type AdminCourse, type AdminEnrollment, type AdminWait } from "@/lib/admin-data";

export type AdminRequest = { status: string; courseSlug?: string; courseTitle?: string };
export type AdminTodo = { tone: "red" | "gold"; html: { strong?: string; text?: string }[]; href: string; cta: string };

export type AdminSummary = {
  loading: boolean;
  courses: AdminCourse[];
  pays: AdminEnrollment[];
  wait: AdminWait[];
  reqs: AdminRequest[];
  /** People on a waitlist who have not been told yet. */
  waiting: AdminWait[];
  newReqs: number;
  todos: AdminTodo[];
};

const DAY = 86400000;
let cache: { at: number; data: Promise<Omit<AdminSummary, "loading" | "waiting" | "newReqs" | "todos">> } | null = null;

function load() {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  const data = Promise.all([
    getJSON<AdminCourse[]>("/api/courses", []),
    getJSON<AdminEnrollment[]>("/api/admin/enrollments", []),
    getJSON<AdminWait[]>("/api/waitlist", []),
    getJSON<AdminRequest[]>("/api/personal-requests", []),
  ]).then(([courses, pays, wait, reqs]) => ({ courses, pays, wait, reqs }));
  cache = { at: Date.now(), data };
  return data;
}

/** Forget the cached numbers (call after changing something). */
export function refreshAdminSummary() {
  cache = null;
}

function buildTodos(courses: AdminCourse[], pays: AdminEnrollment[], waiting: AdminWait[], newReqs: number): AdminTodo[] {
  const todos: AdminTodo[] = [];
  if (newReqs) {
    todos.push({ tone: "red", html: [{ strong: `${newReqs} new personal 1:1 ${newReqs === 1 ? "request" : "requests"}` }, { text: " — message them to agree a time slot." }], href: "/admin/personal", cta: "Open" });
  }
  for (const c of courses) {
    const name = courseName(c.slug, c.title);
    const open = c.registrationsOpen !== false;
    const people = waiting.filter((w) => w.courseSlug === c.slug).length;
    const start = c.startDate ? new Date(c.startDate).getTime() : NaN;
    if (open && people > 0) {
      todos.push({ tone: "red", html: [{ strong: `${people} ${people === 1 ? "person is" : "people are"}` }, { text: " on the waitlist for " }, { strong: name }, { text: ", and registrations are now open — tell them!" }], href: "/admin/waitlist", cta: "Open waitlist" });
    } else if (!open && people > 0) {
      todos.push({ tone: "gold", html: [{ strong: `${people} ${people === 1 ? "person is" : "people are"}` }, { text: " waiting for " }, { strong: name }, { text: ". When you open registrations, tell them first." }], href: "/admin/waitlist", cta: "See who" });
    }
    if (open && (isNaN(start) || start < Date.now() - 21 * DAY)) {
      todos.push({ tone: "gold", html: [{ strong: name }, { text: " is open but has no upcoming start date. Visitors see “Starting soon”." }], href: "/admin/courses", cta: "Set start date" });
    }
  }
  const upi = pays.filter((p) => p.status === "pending");
  if (upi.length) {
    todos.push({ tone: "red", html: [{ strong: `${upi.length} UPI ${upi.length === 1 ? "payment" : "payments"}` }, { text: " to check in your bank app. Students are waiting for their confirmation." }], href: "/admin/payments?show=upi", cta: "Check now" });
  }
  const pending = pays.filter((p) => p.status === "created" && Date.now() - new Date(p.createdAt).getTime() < 2 * DAY);
  if (pending.length) {
    todos.push({ tone: "gold", html: [{ strong: `${pending.length} ${pending.length === 1 ? "person" : "people"}` }, { text: " started paying in the last 2 days but didn’t finish. You could message them." }], href: "/admin/payments?show=unfinished", cta: "See them" });
  }
  return todos.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === "red" ? -1 : 1));
}

export function useAdminSummary(): AdminSummary {
  const [state, setState] = useState<AdminSummary>({ loading: true, courses: [], pays: [], wait: [], reqs: [], waiting: [], newReqs: 0, todos: [] });
  useEffect(() => {
    let live = true;
    load().then(({ courses, pays, wait, reqs }) => {
      if (!live) return;
      const waiting = wait.filter((w) => !w.notifiedAt);
      const newReqs = reqs.filter((r) => r.status === "new").length;
      setState({ loading: false, courses, pays, wait, reqs, waiting, newReqs, todos: buildTodos(courses, pays, waiting, newReqs) });
    });
    return () => { live = false; };
  }, []);
  return state;
}
