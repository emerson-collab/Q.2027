// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// keep_new_year_wishes_and_greetings) per CODE_GENERATION@V0001. The contract is
// the sole semantic authority; this code is its pure function.

export type WishCategory = "family" | "health" | "work" | "money" | "study" | "other";
export type WishState = "OPEN" | "ACHIEVED";

export interface WishRecord {
  record_reference: string;
  kind: "WISH";
  person_name: string;
  wish_text: string;
  category: WishCategory;
  state: WishState;
}

export interface GreetingRecord {
  record_reference: string;
  kind: "GREETING";
  addressed_to: string;
  greeting_text: string;
  sender_name: string;
}

export type KeptRecord = WishRecord | GreetingRecord;

export interface KeepRequest {
  action: "RECORD_WISH" | "RECORD_GREETING" | "LIST_RECORDS" | "MARK_WISH_ACHIEVED";
  wish?: { person_name?: string; wish_text?: string; category?: WishCategory };
  greeting?: { addressed_to?: string; greeting_text?: string; sender_name?: string };
  person_name?: string;
  wish_reference?: string;
}

export interface KeepResponse {
  kept_record?: KeptRecord;
  records?: KeptRecord[];
  updated_wish?: WishRecord;
  store: KeptRecord[];
}

export class StableError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

function requireText(value: string | undefined, person: string | undefined): void {
  if (!value || value.trim() === "") {
    throw new StableError("RECORD_TEXT_EMPTY", "A wish or greeting with an empty text is refused and not kept.");
  }
  if (!person || person.trim() === "") {
    throw new StableError("RECORD_PERSON_MISSING", "A wish or greeting without the name of its person is refused and not kept.");
  }
}

export async function keep_new_year_wishes_and_greetings(
  request: KeepRequest,
  store: KeptRecord[] = [],
): Promise<KeepResponse> {
  const nextStore = [...store];
  switch (request.action) {
    case "RECORD_WISH": {
      requireText(request.wish?.wish_text, request.wish?.person_name);
      const record: WishRecord = {
        record_reference: `wish-${nextStore.filter((r) => r.kind === "WISH").length + 1}`,
        kind: "WISH",
        person_name: request.wish!.person_name!,
        wish_text: request.wish!.wish_text!,
        category: request.wish?.category ?? "other",
        state: "OPEN",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "RECORD_GREETING": {
      requireText(request.greeting?.greeting_text, request.greeting?.addressed_to);
      const record: GreetingRecord = {
        record_reference: `greeting-${nextStore.filter((r) => r.kind === "GREETING").length + 1}`,
        kind: "GREETING",
        addressed_to: request.greeting!.addressed_to!,
        greeting_text: request.greeting!.greeting_text!,
        sender_name: request.greeting?.sender_name ?? "",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "LIST_RECORDS": {
      const records = request.person_name
        ? nextStore.filter((r) => (r.kind === "WISH" ? r.person_name : r.addressed_to) === request.person_name)
        : nextStore;
      return { records, store: nextStore };
    }
    case "MARK_WISH_ACHIEVED": {
      const idx = nextStore.findIndex((r) => r.kind === "WISH" && r.record_reference === request.wish_reference);
      if (idx < 0) {
        throw new StableError("WISH_NOT_FOUND", "Marking a wish that does not exist is refused and reported.");
      }
      const updated: WishRecord = { ...(nextStore[idx] as WishRecord), state: "ACHIEVED" };
      nextStore[idx] = updated;
      return { updated_wish: updated, store: nextStore };
    }
  }
}
