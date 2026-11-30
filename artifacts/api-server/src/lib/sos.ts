/**
 * Get Help — Server-Side In-Memory Engine
 *
 * ZERO Firestore. All state in RAM.
 *
 * Matchmaking: 5-Round cascading algorithm
 *  Round 1 — Same grade, Top Performers   (score-sorted, allowNotifications, no cooldown)
 *  Round 2 — Same grade, Any Available    (random, allowNotifications, no cooldown)
 *  Round 3 — Same grade, Broadest         (random, ignores cooldown & allowNotifications)
 *  Round 4 — Adjacent grades, Available   (random, allowNotifications, no cooldown)
 *  Round 5 — Adjacent grades, Broadest    (random, ignores cooldown & allowNotifications)
 *  → If all 5 rounds yield 0 → enter 5-minute waiting queue
 *
 * Toggle Independence Law:
 *  allowNotifications=false users skipped in R1/R2/R4. R3/R5 override this as last resort.
 *
 * Cooldown distinction:
 *  - Explicit reject (Pass button) → REJECT_COOLDOWN_MS (3 min) — intentional opt-out
 *  - Timeout (ignored popup) → TIMEOUT_COOLDOWN_MS (60 s) — might have been distracted
 *
 * Key design decisions:
 *  - Users NOT deleted on disconnect. GC purges after 2 min.
 *  - Zero-candidate requests enter waitingQueue (5 min TTL).
 *  - Queue is flushed when any user registers, reconnects, OR finishes a session.
 *  - Adjacent grade flush: a Grade 12 student coming online also helps waiting Grade 11s.
 *  - All waiting requests for a new helper are flushed (no break), not just one.
 */

import type { Server as SocketServer, Socket } from "socket.io";
import { logger } from "./logger";

// ── Grade system ───────────────────────────────────────────────────────────────

const VALID_GRADES = new Set(["9", "10", "11", "12", "13", "14", "15", "cee", "ioe", "bachelor"]);

function parseGrade(raw: unknown): string {
  const s = String(raw ?? "").toLowerCase().trim();
  if (s === "cee" || s === "13") return "13";
  if (s === "ioe" || s === "14") return "14";
  if (s === "bachelor" || s === "bachelors" || s === "15") return "15";
  const n = Number(s);
  if (!isNaN(n) && n >= 9 && n <= 15) return String(Math.round(n));
  if (VALID_GRADES.has(s)) return s;
  return "10";
}

// ── Types ──────────────────────────────────────────────────────────────────────

export interface ActiveUser {
  uid: string;
  /** Empty string = socket disconnected (pending GC) */
  socketId: string;
  name: string;
  photoURL?: string;
  grade: string;
  todayStudyMinutes: number;
  streakDays: number;
  subjectMastery: Record<string, number>;
  cooldownUntil: number | null;
  currentStatus: "idle" | "pomodoro" | "study_room" | "in_sos_popup" | "busy_helping";
  /** Toggle Independence Law — if false, never target with SOS popups */
  allowNotifications: boolean;
  instagramHandle?: string;
  tiktokHandle?: string;
  /**
   * When this user first registered (or re-registered after a long absence).
   * Used for newcomer grace period — don't show popups for NEWCOMER_GRACE_MS.
   */
  registeredAt: number;
}

interface SosRequest {
  requestId: string;
  requesterUid: string;
  requesterSocketId: string;
  requesterName: string;
  helpGrade: string;
  topicTitle: string;
  subject: string;
  /** UIDs currently being shown the popup in this batch */
  notifiedUids: string[];
  /**
   * ALL UIDs ever sent a popup for this request (across all rounds).
   * Permanently excluded from future batches per the Strict Exclusion Law.
   */
  allNotifiedUids: string[];
  /** Current cascade round: 1 | 2 | 3 */
  round: number;
  cascadeTimer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

interface WaitingRequest {
  requestId: string;
  requesterUid: string;
  requesterSocketId: string;
  requesterName: string;
  helpGrade: string;
  topicTitle: string;
  subject: string;
  expiresAt: number;
  expiryTimer: ReturnType<typeof setTimeout>;
}

interface SosSession {
  sessionId: string;
  requesterUid: string;
  helperUid: string;
  topicTitle: string;
  subject: string;
  endRequestedBy: string | null;
  createdAt: number;
}

// ── In-Memory State ────────────────────────────────────────────────────────────

const activeUsers        = new Map<string, ActiveUser>();
const pendingSosRequests = new Map<string, SosRequest>();
const waitingQueue       = new Map<string, WaitingRequest>();
const activeSessions     = new Map<string, SosSession>();
const socketToUid        = new Map<string, string>();
const userToSession      = new Map<string, string>();
const disconnectedAt     = new Map<string, number>();

// ── Constants ──────────────────────────────────────────────────────────────────

const POPUP_TIMEOUT_MS      = 25_000;          // 25 s per round
const REJECT_COOLDOWN_MS    = 3 * 60_000;      // Explicit Pass → 3 min cooldown
const TIMEOUT_COOLDOWN_MS   = 60_000;          // Ignored (distracted) → 60 s cooldown
const GOOD_SAMARITAN_MS     = 7 * 60_000;      // Helper accepted → 7 min grace
const WAITING_QUEUE_TTL_MS  = 5 * 60_000;      // 5 min (was 90 s — far too short)
const DISCONNECT_GC_MS      = 2 * 60_000;
const MAX_ROUNDS            = 5;               // R1-R2 same grade, R3 adjacent, R4 senior, R5 all opted-in online
// NEWCOMER_GRACE_MS removed so new users can receive and offer help immediately

// Round 1 performance thresholds (defines "Top Performer")
const R1_MIN_STUDY_MINS = 10;   // at least 10 min studied today
const R1_MIN_STREAK     = 3;    // OR at least 3-day streak

// ── Adjacent grade map ─────────────────────────────────────────────────────────
/**
 * Used by Rounds 4 & 5 when no same-grade helpers are reachable.
 * Adjacent grades share curriculum overlap and can reasonably help.
 */
const ADJACENT_GRADES: Record<string, string[]> = {
  "9":       ["10"],
  "10":      ["9", "11"],
  "11":      ["10", "12"],
  "12":      ["11", "13"],
  "13":      ["12", "14"],
  "14":      ["13", "15"],
  "15":      ["14", "13"],
  "cee":     ["12", "14"],
  "ioe":     ["13", "15"],
  "bachelor":["14", "13"],
};

function getAdjacentGrades(grade: string): string[] {
  return ADJACENT_GRADES[grade.toLowerCase()] ?? [];
}

// ── GC: purge users gone > 2 min ──────────────────────────────────────────────

setInterval(() => {
  const cutoff = Date.now() - DISCONNECT_GC_MS;
  for (const [uid, ts] of disconnectedAt) {
    if (ts < cutoff) {
      activeUsers.delete(uid);
      disconnectedAt.delete(uid);
      logger.debug({ uid }, "[SOS] GC: user purged after 2 min offline");
    }
  }
}, 30_000);

// ── Online counts ──────────────────────────────────────────────────────────────

function getOnlineCount(): number {
  let n = 0;
  for (const u of activeUsers.values()) {
    if (u.socketId) n++;
  }
  return n;
}

/** How many users in a specific grade are currently online */
function getGradeOnlineCount(grade: string): number {
  const g = grade.toLowerCase();
  let n = 0;
  for (const u of activeUsers.values()) {
    if (u.socketId && u.grade.toLowerCase() === g) n++;
  }
  return n;
}

/** How many users available (not busy/in-popup) in a grade right now */
function getGradeAvailableCount(grade: string): number {
  const g = grade.toLowerCase();
  let n = 0;
  for (const u of activeUsers.values()) {
    if (!u.socketId) continue;
    if (u.grade.toLowerCase() !== g) continue;
    if (u.currentStatus === "busy_helping" || u.currentStatus === "in_sos_popup") continue;
    n++;
  }
  return n;
}



// ── Broadcast online counts to ALL connected users ─────────────────────────────
/**
 * Sends personalized sos_online_count to every connected user.
 * Each user gets their own grade-specific counts (excluding themselves).
 */
function broadcastOnlineCounts(io: SocketServer): void {
  const totalOnline = getOnlineCount();
  for (const [sid, uId] of socketToUid) {
    const u = activeUsers.get(uId);
    if (!u || !u.socketId) continue;
    const s = io.sockets.sockets.get(sid);
    if (!s) continue;
    const userGrade = parseGrade(u.grade);
    let gc = 0;
    let ga = 0;
    for (const other of activeUsers.values()) {
      if (!other.socketId || other.uid === uId) continue;
      if (parseGrade(other.grade) === userGrade) {
        gc++;
        if (other.currentStatus !== "busy_helping" && other.currentStatus !== "in_sos_popup") {
          ga++;
        }
      }
    }
    s.emit("sos_online_count", {
      count: totalOnline,
      otherCount: Math.max(0, totalOnline - 1),
      gradeCount: gc,
      gradeAvailable: ga,
    });
  }
}

// ── Scoring ────────────────────────────────────────────────────────────────────

function computeScore(user: ActiveUser, subject: string): number {
  const mastery = user.subjectMastery[subject.toLowerCase()] ?? 0;
  const idleBonus = user.currentStatus === "idle" ? 15 : 0;
  return (mastery * 0.45) + (user.todayStudyMinutes * 0.3) + (user.streakDays * 0.25) + idleBonus;
}

// ── ID generator ───────────────────────────────────────────────────────────────

function newId(): string {
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ── 5-Round Matchmaking ────────────────────────────────────────────────────────
/**
 * Rounds 1–3: STRICT GRADE — only exact grade match.
 * Rounds 4–5: ADJACENT GRADES — neighbours with curriculum overlap.
 *
 * Round 1 — Same grade, Top Performers
 *   allowNotifications=true, no cooldown, not busy/in-popup.
 *   Filter: todayStudyMinutes >= R1_MIN_STUDY_MINS OR streakDays >= R1_MIN_STREAK.
 *   Score-sorted, top 3. If 0 qualify → fall through to Round 2.
 *
 * Round 2 — Same grade, Any Available
 *   allowNotifications=true, no cooldown, not busy/in-popup.
 *   No performance filter — random 3.
 *
 * Round 3 — Same grade, Broadest
 *   Only excludes: busy_helping, in_sos_popup, already notified.
 *   Ignores cooldown & allowNotifications. Random 3.
 *
 * Round 4 — Adjacent grades, Available
 *   Same criteria as Round 2, but searches adjacent grades.
 *   allowNotifications=true, no cooldown, not busy/in-popup. Random 3.
 *
 * Round 5 — Adjacent grades, Broadest
 *   Same criteria as Round 3, but on adjacent grades.
 *   Ignores cooldown & allowNotifications. Random 3.
 */
function findRoundCandidates(
  requesterUid: string,
  helpGrade: string,
  subject: string,
  allNotifiedUids: string[],
  round: number,
): ActiveUser[] {
  const excluded = new Set([requesterUid, ...allNotifiedUids]);
  const grade = parseGrade(helpGrade);
  const gradeNum = Number(grade);

  const pool: ActiveUser[] = [];

  for (const user of activeUsers.values()) {
    if (excluded.has(user.uid)) continue;
    if (!user.socketId) continue; // offline

    // Always respect user consent, focus mode (pomodoro), active sessions, and cooldowns
    if (!user.allowNotifications) continue;
    if (
      user.currentStatus === "busy_helping" ||
      user.currentStatus === "in_sos_popup" ||
      user.currentStatus === "pomodoro"
    ) {
      continue;
    }
    if (user.cooldownUntil !== null && Date.now() < user.cooldownUntil) continue;

    const userGrade = parseGrade(user.grade);
    const userGradeNum = Number(userGrade);

    // Round-specific grade matching
    if (round <= 2) {
      // Strict same grade
      if (userGrade !== grade) continue;
    } else if (round === 3) {
      // Adjacent grades
      const adj = getAdjacentGrades(grade);
      if (!adj.includes(userGrade)) continue;
    } else if (round === 4) {
      // Higher / senior grades
      if (userGradeNum <= gradeNum) continue;
    }
    // Round 5: any opted-in available user online

    pool.push(user);
  }

  if (round === 1) {
    const highPerformers = pool.filter(
      u =>
        u.todayStudyMinutes >= R1_MIN_STUDY_MINS ||
        u.streakDays >= R1_MIN_STREAK ||
        (u.subjectMastery[subject.toLowerCase()] ?? 0) >= 50,
    );
    if (highPerformers.length === 0) return [];
    return highPerformers
      .sort((a, b) => computeScore(b, subject) - computeScore(a, subject))
      .slice(0, 3);
  }

  return pool
    .sort((a, b) => computeScore(b, subject) - computeScore(a, subject))
    .slice(0, 3);
}

// ── Dispatch helpers ───────────────────────────────────────────────────────────

function dispatchToHelpers(
  io: SocketServer,
  req: SosRequest,
  candidates: ActiveUser[],
): void {
  // Mark candidates as showing popup
  for (const c of candidates) c.currentStatus = "in_sos_popup";

  // Update current batch and accumulate into full history
  req.notifiedUids = candidates.map(c => c.uid);
  for (const uid of req.notifiedUids) {
    if (!req.allNotifiedUids.includes(uid)) req.allNotifiedUids.push(uid);
  }

  const popupPayload = {
    requestId:      req.requestId,
    topicTitle:     req.topicTitle,
    subject:        req.subject,
    requesterName:  req.requesterName,
    requesterGrade: req.helpGrade,
    timeoutMs:      POPUP_TIMEOUT_MS,
  };
  for (const c of candidates) {
    io.to(c.socketId).emit("sos_popup", popupPayload);
  }

  req.cascadeTimer = setTimeout(() => cascadeSos(io, req.requestId), POPUP_TIMEOUT_MS);
  pendingSosRequests.set(req.requestId, req);

  const requesterSocket = io.sockets.sockets.get(req.requesterSocketId);
  if (requesterSocket) {
    requesterSocket.emit("sos_searching", {
      requestId:   req.requestId,
      helperCount: candidates.length,
      round:       req.round,
    });
  }
  logger.info(
    { requestId: req.requestId, helpGrade: req.helpGrade, round: req.round, candidates: candidates.length },
    "[SOS] dispatched",
  );
}

// ── Try to dispatch starting at req.round, advancing if a round yields 0 ──────
/**
 * Attempts to find candidates starting at req.round.
 * If a round yields 0 candidates, immediately advances to the next round.
 * If all 5 rounds yield 0, enters the 5-min waiting queue.
 */
function tryDispatchNextRound(io: SocketServer, req: SosRequest): void {
  while (req.round <= MAX_ROUNDS) {
    const candidates = findRoundCandidates(
      req.requesterUid, req.helpGrade, req.subject, req.allNotifiedUids, req.round,
    );

    if (candidates.length > 0) {
      dispatchToHelpers(io, req, candidates);
      return;
    }

    logger.info(
      { requestId: req.requestId, round: req.round, helpGrade: req.helpGrade },
      "[SOS] round yielded 0 candidates — advancing",
    );
    req.round++;
  }

  // All 5 rounds yielded 0 candidates — enter waiting queue
  pendingSosRequests.delete(req.requestId);
  enterWaitingQueue(io, req);
}

// ── Waiting queue helpers ──────────────────────────────────────────────────────

function enterWaitingQueue(io: SocketServer, req: SosRequest | { requestId: string; requesterUid: string; requesterSocketId: string; requesterName: string; helpGrade: string; topicTitle: string; subject: string }): void {
  const requestId = req.requestId;
  logger.info({ requestId, helpGrade: req.helpGrade }, "[SOS] entering waiting queue");

  const requesterSocket = io.sockets.sockets.get(req.requesterSocketId);

  const expiryTimer = setTimeout(() => {
    waitingQueue.delete(requestId);
    if (requesterSocket) {
      requesterSocket.emit("sos_no_helpers", {
        message: "No helpers found after waiting. Please try again later.",
      });
    }
    logger.info({ requestId }, "[SOS] waiting request expired");
  }, WAITING_QUEUE_TTL_MS);

  const wReq: WaitingRequest = {
    requestId:         req.requestId,
    requesterUid:      req.requesterUid,
    requesterSocketId: req.requesterSocketId,
    requesterName:     req.requesterName,
    helpGrade:         req.helpGrade,
    topicTitle:        req.topicTitle,
    subject:           req.subject,
    expiresAt:         Date.now() + WAITING_QUEUE_TTL_MS,
    expiryTimer,
  };
  waitingQueue.set(requestId, wReq);

  if (requesterSocket) {
    requesterSocket.emit("sos_waiting", {
      requestId,
      message: "No helpers are online for your grade right now. You'll get a popup the moment someone comes online!",
      expiresInMs: WAITING_QUEUE_TTL_MS,
    });
  }
}

// ── Try to serve any waiting requests for a newly-available user ───────────────
/**
 * Called whenever a user registers, reconnects, or finishes a session.
 * Flushes ALL waiting requests that the new user (or their grade neighbours)
 * can potentially help with — not just the first one.
 *
 * Grade-match logic: flush if newUser.grade === helpGrade OR
 * newUser.grade is in the adjacency list for helpGrade.
 * (Adjacent-grade match allows R4/R5 to reach the new helper.)
 */
function tryFlushWaitingQueue(io: SocketServer, newUid: string): void {
  const newUser = activeUsers.get(newUid);
  if (
    !newUser ||
    !newUser.socketId ||
    !newUser.allowNotifications ||
    newUser.currentStatus === "pomodoro" ||
    newUser.currentStatus === "busy_helping" ||
    newUser.currentStatus === "in_sos_popup"
  ) {
    return;
  }

  for (const [requestId, wReq] of waitingQueue) {
    if (wReq.requesterUid === newUid) continue;

    clearTimeout(wReq.expiryTimer);
    waitingQueue.delete(requestId);

    const req: SosRequest = {
      requestId:          wReq.requestId,
      requesterUid:       wReq.requesterUid,
      requesterSocketId:  wReq.requesterSocketId,
      requesterName:      wReq.requesterName,
      helpGrade:          wReq.helpGrade,
      topicTitle:         wReq.topicTitle,
      subject:            wReq.subject,
      notifiedUids:       [],
      allNotifiedUids:    [],
      round:              1,
      cascadeTimer:       null,
      createdAt:          Date.now(),
    };
    pendingSosRequests.set(requestId, req);
    tryDispatchNextRound(io, req);
    logger.info({ requestId, newUid }, "[SOS] waiting queue flushed for available helper");
  }
}

// ── Cascade to next round after popup timeout ──────────────────────────────────

function cascadeSos(io: SocketServer, requestId: string): void {
  const req = pendingSosRequests.get(requestId);
  if (!req) return;

  // Timeout penalty — shorter than explicit reject (user was probably just distracted)
  for (const nUid of req.notifiedUids) {
    const user = activeUsers.get(nUid);
    if (!user) continue;
    if (user.currentStatus === "in_sos_popup") {
      user.currentStatus = "idle";
      user.cooldownUntil = Date.now() + TIMEOUT_COOLDOWN_MS; // 60 s, not 3 min
    }
    if (user.socketId) io.to(user.socketId).emit("sos_popup_clear", { requestId });
  }
  req.notifiedUids = [];

  // Advance to next round
  req.round++;

  if (req.round > MAX_ROUNDS) {
    // All 5 rounds completed with no acceptances — enter waiting queue
    pendingSosRequests.delete(requestId);
    enterWaitingQueue(io, req);
    logger.info({ requestId }, "[SOS] all 5 rounds exhausted — entering waiting queue");
    return;
  }

  // Try next round (will keep advancing if that round also has 0 candidates)
  tryDispatchNextRound(io, req);
}

// ── Core SOS Event Handlers ────────────────────────────────────────────────────

export function initSosHandlers(io: SocketServer, socket: Socket): void {
  const uid = (): string | null => socketToUid.get(socket.id) ?? null;

  // ── Register / update user ──────────────────────────────────────────────
  socket.on(
    "sos_register",
    (data: {
      uid?: string;
      name?: string;
      photoURL?: string;
      grade?: unknown;
      todayStudyMinutes?: number;
      streakDays?: number;
      subjectMastery?: Record<string, number>;
      allowNotifications?: boolean;
      instagramHandle?: string;
      tiktokHandle?: string;
    }) => {
      if (!data?.uid || !data?.name) return;
      const userId   = String(data.uid).slice(0, 128);
      const existing = activeUsers.get(userId);

      // Read disconnect timestamp BEFORE deleting it
      const disconnectedTs = disconnectedAt.get(userId);
      disconnectedAt.delete(userId);

      // Newcomer grace: reset registeredAt only for brand-new users or long absences.
      // Quick reconnects (e.g. page refresh within 5 min) preserve the existing timer
      // so the grace period is not unfairly extended.
      const newRegisteredAt = existing?.registeredAt ?? Date.now();

      const user: ActiveUser = {
        uid: userId,
        socketId: socket.id,
        name: String(data.name).slice(0, 80),
        photoURL: typeof data.photoURL === "string" ? data.photoURL.slice(0, 512) : undefined,
        grade: parseGrade(data.grade),
        todayStudyMinutes: Math.max(0, Math.min(600, Number(data.todayStudyMinutes) || 0)),
        streakDays: Math.max(0, Math.min(3650, Number(data.streakDays) || 0)),
        subjectMastery:
          data.subjectMastery && typeof data.subjectMastery === "object"
            ? Object.fromEntries(
                Object.entries(data.subjectMastery)
                  .slice(0, 20)
                  .map(([k, v]) => [String(k).slice(0, 32), Math.max(0, Math.min(9999, Number(v) || 0))]),
              )
            : {},
        // Toggle Independence Law — preserve existing preference, default to true (opted-in)
        allowNotifications:
          typeof data.allowNotifications === "boolean"
            ? data.allowNotifications
            : (existing?.allowNotifications ?? true),
        cooldownUntil: existing?.cooldownUntil ?? null,
        currentStatus:
          existing?.currentStatus === "busy_helping" || existing?.currentStatus === "in_sos_popup"
            ? existing.currentStatus
            : "idle",
        instagramHandle: typeof data.instagramHandle === "string" ? data.instagramHandle.slice(0, 64) : undefined,
        tiktokHandle:    typeof data.tiktokHandle    === "string" ? data.tiktokHandle.slice(0, 64)    : undefined,
        registeredAt: newRegisteredAt,
      };

      if (existing?.socketId && existing.socketId !== socket.id) {
        socketToUid.delete(existing.socketId);
      }

      activeUsers.set(userId, user);
      socketToUid.set(socket.id, userId);

      // Broadcast updated online counts to ALL connected users (not just the registrant)
      broadcastOnlineCounts(io);
      logger.debug(
        { uid: userId, grade: user.grade, allowNotifications: user.allowNotifications, onlineCount: getOnlineCount() },
        "[SOS] user registered",
      );

      tryFlushWaitingQueue(io, userId);
    },
  );

  // ── Toggle Help Notifications (Toggle Independence Law) ───────────────────
  socket.on("sos_update_notifications", (data: { allowNotifications?: boolean }) => {
    const userId = uid();
    if (!userId) return;
    const user = activeUsers.get(userId);
    if (!user) return;
    if (typeof data?.allowNotifications !== "boolean") return;

    user.allowNotifications = data.allowNotifications;
    logger.debug({ uid: userId, allowNotifications: data.allowNotifications }, "[SOS] notifications toggled");
  });

  // ── Update live study status ──────────────────────────────────────────────
  socket.on(
    "sos_update_status",
    (data: { status?: ActiveUser["currentStatus"]; todayStudyMinutes?: number; streakDays?: number }) => {
      const userId = uid();
      if (!userId) return;
      const user = activeUsers.get(userId);
      if (!user) return;

      const allowed: ActiveUser["currentStatus"][] = [
        "idle", "pomodoro", "study_room", "in_sos_popup", "busy_helping",
      ];
      if (data.status && allowed.includes(data.status)) {
        if (user.currentStatus !== "in_sos_popup" && user.currentStatus !== "busy_helping") {
          user.currentStatus = data.status;
        }
      }
      if (typeof data.todayStudyMinutes === "number") {
        user.todayStudyMinutes = Math.max(0, Math.min(600, data.todayStudyMinutes));
      }
      if (typeof data.streakDays === "number") {
        user.streakDays = Math.max(0, Math.min(3650, data.streakDays));
      }
    },
  );

  // ── Student sends SOS request ─────────────────────────────────────────────
  socket.on(
    "client_sos_request",
    (data: { topicTitle?: string; subject?: string; helpGrade?: unknown }) => {
      const userId = uid();
      if (!userId) return;
      const requester = activeUsers.get(userId);
      if (!requester) {
        socket.emit("sos_error", { message: "Please wait — still connecting. Try again in a second." });
        return;
      }

      if (userToSession.has(userId)) {
        socket.emit("sos_error", { message: "You are already in a session." });
        return;
      }

      for (const req of pendingSosRequests.values()) {
        if (req.requesterUid === userId) {
          socket.emit("sos_error", { message: "You already have an active request." });
          return;
        }
      }
      for (const wReq of waitingQueue.values()) {
        if (wReq.requesterUid === userId) {
          socket.emit("sos_error", { message: "You already have an active request." });
          return;
        }
      }

      const topicTitle = String(data?.topicTitle ?? "").slice(0, 120).trim();
      const subject    = String(data?.subject ?? "general").slice(0, 50).toLowerCase();
      const helpGrade  = parseGrade(data?.helpGrade ?? requester.grade);

      if (!topicTitle) {
        socket.emit("sos_error", { message: "Please enter a topic title." });
        return;
      }

      const requestId = newId();
      const req: SosRequest = {
        requestId,
        requesterUid:      userId,
        requesterSocketId: socket.id,
        requesterName:     requester.name,
        helpGrade,
        topicTitle,
        subject,
        notifiedUids:    [],
        allNotifiedUids: [],
        round:           1,
        cascadeTimer:    null,
        createdAt:       Date.now(),
      };

      // Register in pendingSosRequests before dispatching
      pendingSosRequests.set(requestId, req);
      tryDispatchNextRound(io, req);
    },
  );

  // ── Cancel request ────────────────────────────────────────────────────────
  socket.on("sos_cancel_request", (data: { requestId?: string }) => {
    const userId    = uid();
    if (!userId) return;
    const requestId = String(data?.requestId ?? "");

    const wReq = waitingQueue.get(requestId);
    if (wReq && wReq.requesterUid === userId) {
      clearTimeout(wReq.expiryTimer);
      waitingQueue.delete(requestId);
      logger.debug({ requestId }, "[SOS] waiting request cancelled");
      return;
    }

    const req = pendingSosRequests.get(requestId);
    if (req && req.requesterUid === userId) {
      if (req.cascadeTimer) clearTimeout(req.cascadeTimer);
      for (const nUid of req.notifiedUids) {
        const u = activeUsers.get(nUid);
        if (u) {
          if (u.socketId) io.to(u.socketId).emit("sos_popup_clear", { requestId });
          u.currentStatus = "idle";
        }
      }
      pendingSosRequests.delete(requestId);
      logger.debug({ requestId }, "[SOS] pending request cancelled");
    }
  });

  // ── Helper accepts ───────────────────────────────────────────────────────
  socket.on("sos_accept", (data: { requestId?: string }) => {
    const helperUid = uid();
    if (!helperUid) return;
    const helper = activeUsers.get(helperUid);
    if (!helper) return;

    const requestId = String(data?.requestId ?? "");
    const req = pendingSosRequests.get(requestId);
    if (!req) {
      socket.emit("sos_popup_expired", {});
      return;
    }

    // Kill the cascade countdown instantly
    if (req.cascadeTimer) clearTimeout(req.cascadeTimer);

    // Clear popup from other notified users
    for (const nUid of req.notifiedUids) {
      if (nUid === helperUid) continue;
      const nUser = activeUsers.get(nUid);
      if (!nUser) continue;
      if (nUser.socketId) io.to(nUser.socketId).emit("sos_popup_clear", { requestId });
      nUser.currentStatus = "idle";
    }

    pendingSosRequests.delete(requestId);
    helper.currentStatus = "busy_helping";

    const requester = activeUsers.get(req.requesterUid);
    if (requester) requester.currentStatus = "busy_helping";

    const sessionId = newId();
    const session: SosSession = {
      sessionId,
      requesterUid:   req.requesterUid,
      helperUid,
      topicTitle:     req.topicTitle,
      subject:        req.subject,
      endRequestedBy: null,
      createdAt:      Date.now(),
    };
    activeSessions.set(sessionId, session);
    userToSession.set(req.requesterUid, sessionId);
    userToSession.set(helperUid, sessionId);

    const requesterSocket = io.sockets.sockets.get(req.requesterSocketId);
    if (requesterSocket) requesterSocket.join(sessionId);
    socket.join(sessionId);

    const helperPayload = {
      uid: helperUid, name: helper.name, photoURL: helper.photoURL,
      instagramHandle: helper.instagramHandle, tiktokHandle: helper.tiktokHandle, grade: helper.grade,
    };
    const requesterPayload = {
      uid: req.requesterUid, name: req.requesterName, photoURL: requester?.photoURL, grade: req.helpGrade,
      instagramHandle: requester?.instagramHandle, tiktokHandle: requester?.tiktokHandle,
    };
    const sessionPayload = { sessionId, topicTitle: req.topicTitle, subject: req.subject };

    if (requesterSocket) {
      requesterSocket.emit("sos_session_start", { ...sessionPayload, role: "requester", partner: helperPayload });
    }
    socket.emit("sos_session_start", { ...sessionPayload, role: "helper", partner: requesterPayload });

    // Pause the helper's Pomodoro timer immediately on acceptance
    socket.emit("sos_timer_pause", {});

    logger.info({ sessionId, requesterUid: req.requesterUid, helperUid, round: req.round }, "[SOS] session started");
  });

  // ── Helper rejects ───────────────────────────────────────────────────────
  socket.on("sos_reject", (data: { requestId?: string }) => {
    const helperUid = uid();
    if (!helperUid) return;
    const helper = activeUsers.get(helperUid);
    if (!helper) return;

    const requestId = String(data?.requestId ?? "");
    const req = pendingSosRequests.get(requestId);
    if (!req) return;

    // 3-minute cooldown penalty
    helper.cooldownUntil = Date.now() + REJECT_COOLDOWN_MS;
    helper.currentStatus = "idle";
    req.notifiedUids = req.notifiedUids.filter(u => u !== helperUid);

    // Force-clear the modal on this helper's browser
    socket.emit("sos_popup_clear", { requestId });

    // If all current-batch users rejected, cascade immediately (don't wait 30s)
    if (req.notifiedUids.length === 0) {
      if (req.cascadeTimer) clearTimeout(req.cascadeTimer);
      cascadeSos(io, requestId);
    }
    logger.debug({ requestId, helperUid }, "[SOS] helper rejected");
  });

  // ── In-session chat ──────────────────────────────────────────────────────
  socket.on("sos_chat_message", (data: { text?: string }) => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    const session = activeSessions.get(sessionId);
    if (!session) return;
    const user = activeUsers.get(userId);
    if (!user) return;

    const text = String(data?.text ?? "").slice(0, 1000).trim();
    if (!text) return;

    io.to(sessionId).emit("sos_chat_message", {
      id: `${Date.now()}_${userId.slice(0, 6)}`,
      uid: userId,
      name: user.name,
      photoURL: user.photoURL,
      text,
      createdAtMs: Date.now(),
    });
  });

  // ── In-session image file share (chat) ───────────────────────────────────
  socket.on("sos_chat_file", (data: { dataUrl?: string }) => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    const session = activeSessions.get(sessionId);
    if (!session) return;
    const user = activeUsers.get(userId);
    if (!user) return;

    const dataUrl = String(data?.dataUrl ?? "");
    if (!dataUrl.startsWith("data:image/")) return;
    // Reject payloads larger than ~1.4 MB (base64 of ~1 MB image)
    if (dataUrl.length > 1_500_000) {
      socket.emit("sos_error", { message: "Image too large. Please send a smaller image." });
      return;
    }

    io.to(sessionId).emit("sos_chat_file", {
      id:          `${Date.now()}_${userId.slice(0, 6)}`,
      uid:         userId,
      name:        user.name,
      photoURL:    user.photoURL,
      imageUrl:    dataUrl,
      createdAtMs: Date.now(),
    });
  });

  // ── Canvas draw ──────────────────────────────────────────────────────────
  socket.on(
    "sos_canvas_draw",
    (data: {
      points?: { x: number; y: number }[];
      tool?: string;
      color?: string;
      size?: number;
      canvasWidth?: number;
      canvasHeight?: number;
    }) => {
      const userId = uid();
      if (!userId) return;
      const sessionId = userToSession.get(userId);
      if (!sessionId) return;
      if (!Array.isArray(data?.points) || data.points.length === 0) return;

      socket.to(sessionId).emit("sos_canvas_draw", {
        points: data.points
          .slice(0, 2000)
          .map(p => ({ x: Math.max(0, Number(p.x) || 0), y: Math.max(0, Number(p.y) || 0) })),
        tool:        String(data.tool  ?? "pen").slice(0, 20),
        color:       String(data.color ?? "#000000").slice(0, 20),
        size:        Math.max(1, Math.min(100, Number(data.size) || 3)),
        canvasWidth: Math.max(1, Number(data.canvasWidth)  || 800),
        canvasHeight:Math.max(1, Number(data.canvasHeight) || 600),
      });
    },
  );

  // ── Canvas image ─────────────────────────────────────────────────────────
  socket.on(
    "sos_canvas_image",
    (data: { dataUrl?: string; canvasWidth?: number; canvasHeight?: number }) => {
      const userId = uid();
      if (!userId) return;
      const sessionId = userToSession.get(userId);
      if (!sessionId) return;
      if (!data?.dataUrl) return;
      socket.to(sessionId).emit("sos_canvas_image", {
        dataUrl:      data.dataUrl,
        canvasWidth:  Math.max(1, Number(data.canvasWidth)  || 800),
        canvasHeight: Math.max(1, Number(data.canvasHeight) || 600),
      });
    },
  );

  // ── Canvas clear ─────────────────────────────────────────────────────────
  socket.on("sos_canvas_clear", () => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    io.to(sessionId).emit("sos_canvas_clear", {});
  });

  // ── End session request ──────────────────────────────────────────────────
  socket.on("sos_end_request", () => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    const session = activeSessions.get(sessionId);
    if (!session) return;
    session.endRequestedBy = userId;
    io.to(sessionId).emit("sos_end_confirm_prompt", { requestedByUid: userId });
  });

  // ── Confirm end ──────────────────────────────────────────────────────────
  socket.on("sos_end_confirm", () => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    const session = activeSessions.get(sessionId);
    if (!session) return;

    io.to(sessionId).emit("sos_session_ended", { sessionId });

    const helper    = activeUsers.get(session.helperUid);
    const requester = activeUsers.get(session.requesterUid);
    if (helper) {
      helper.currentStatus = "idle";
      helper.cooldownUntil = Date.now() + GOOD_SAMARITAN_MS;
    }
    if (requester) requester.currentStatus = "idle";

    activeSessions.delete(sessionId);
    userToSession.delete(session.requesterUid);
    userToSession.delete(session.helperUid);
    io.socketsLeave(sessionId);
    logger.info({ sessionId }, "[SOS] session ended");

    // Helper is now free — check if anyone is waiting that they can help
    if (session.helperUid) tryFlushWaitingQueue(io, session.helperUid);
  });

  // ── Cancel end ───────────────────────────────────────────────────────────
  socket.on("sos_end_cancel", () => {
    const userId = uid();
    if (!userId) return;
    const sessionId = userToSession.get(userId);
    if (!sessionId) return;
    const session = activeSessions.get(sessionId);
    if (!session) return;
    session.endRequestedBy = null;
    io.to(sessionId).emit("sos_end_cancelled", {});
  });

  // ── Rating (ephemeral) ───────────────────────────────────────────────────
  socket.on("sos_rating", (data: { rating?: string }) => {
    const allowed = ["great", "decent", "bad"];
    const rating  = String(data?.rating ?? "").toLowerCase();
    if (!allowed.includes(rating)) return;
    logger.debug({ uid: uid(), rating }, "[SOS] rating submitted");
  });

  // ── Disconnect ───────────────────────────────────────────────────────────
  socket.on("disconnect", () => {
    cleanupOnDisconnect(io, socket.id);
  });
}

// ── Graceful disconnect ────────────────────────────────────────────────────────

function cleanupOnDisconnect(io: SocketServer, socketId: string): void {
  const userId = socketToUid.get(socketId);
  if (!userId) return;
  socketToUid.delete(socketId);

  const user = activeUsers.get(userId);
  if (user) {
    user.socketId = "";
    disconnectedAt.set(userId, Date.now());
    if (user.currentStatus === "in_sos_popup") {
      user.currentStatus = "idle";
    }
  }

  // Cancel waiting requests from this user
  for (const [requestId, wReq] of waitingQueue) {
    if (wReq.requesterSocketId === socketId) {
      clearTimeout(wReq.expiryTimer);
      waitingQueue.delete(requestId);
      logger.debug({ requestId }, "[SOS] waiting request cleared on disconnect");
    }
  }

  // Notify partner if in session
  const sessionId = userToSession.get(userId);
  if (sessionId) {
    const session = activeSessions.get(sessionId);
    if (session) {
      io.to(sessionId).emit("sos_partner_disconnected", {});
      const otherUid = session.requesterUid === userId ? session.helperUid : session.requesterUid;
      const other    = activeUsers.get(otherUid);
      if (other) other.currentStatus = "idle";
      activeSessions.delete(sessionId);
      userToSession.delete(session.requesterUid);
      userToSession.delete(session.helperUid);
      io.socketsLeave(sessionId);
    }
  }

  // Broadcast updated counts to remaining users
  broadcastOnlineCounts(io);
    logger.debug({ userId, onlineCount: getOnlineCount() }, "[SOS] user disconnected (not deleted yet)");
}
