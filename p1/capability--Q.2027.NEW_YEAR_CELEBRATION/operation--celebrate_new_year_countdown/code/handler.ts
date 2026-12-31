// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// celebrate_new_year_countdown) per CODE_GENERATION@V0001. The contract is the
// sole semantic authority; this code is its pure function.

export interface ReviewEntry {
  entry_text: string;
  recorded_by: string;
}

export interface CelebrateNewYearCountdownRequest {
  current_time: string;
  review_entries?: ReviewEntry[];
}

export interface CelebrateNewYearCountdownResponse {
  countdown_state: "BEFORE_TARGET" | "AT_TARGET" | "AFTER_TARGET";
  remaining_time?: { days: number; hours: number; minutes: number; seconds: number };
  day_of_2027?: number;
  celebration_message?: string;
  fireworks_triggered: boolean;
  review_entries: ReviewEntry[];
}

export class StableError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const TIME_ZONE = "America/New_York";
// Target moment as a New York wall-clock reading: 2027-01-01 00:00:00.
const TARGET_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
const FIRST_DAY_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);

function newYorkWallMs(instant: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

export async function celebrate_new_year_countdown(
  request: CelebrateNewYearCountdownRequest,
): Promise<CelebrateNewYearCountdownResponse> {
  const instant = new Date(request?.current_time ?? "");
  if (Number.isNaN(instant.getTime())) {
    throw new StableError("CURRENT_TIME_UNAVAILABLE", "The current time could not be determined; the countdown refuses and never guesses a time.");
  }
  const wallMs = newYorkWallMs(instant);
  const reviewEntries = request.review_entries ?? [];
  if (wallMs < TARGET_WALL_MS) {
    const remainingMs = TARGET_WALL_MS - wallMs;
    const totalSeconds = Math.floor(remainingMs / 1000);
    return {
      countdown_state: "BEFORE_TARGET",
      remaining_time: {
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor((totalSeconds % 86400) / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
      },
      fireworks_triggered: false,
      review_entries: reviewEntries,
    };
  }
  const dayOf2027 = Math.floor((wallMs - FIRST_DAY_WALL_MS) / 86400000) + 1;
  const atTarget = wallMs - TARGET_WALL_MS < 1000;
  return {
    countdown_state: atTarget ? "AT_TARGET" : "AFTER_TARGET",
    day_of_2027: dayOf2027,
    celebration_message: "Happy New Year 2027",
    fireworks_triggered: true,
    review_entries: reviewEntries,
  };
}
