// Match engine: pure functions that move players through a bracket.
// No database access. API routes load matches, call these, then save what changed.

export type MatchBracket = "WINNERS" | "LOSERS" | "GRAND_FINAL" | "GROUP" | "THIRD_PLACE";
export type MatchStatus = "PENDING" | "READY" | "COMPLETED";
export type Slot = 1 | 2;
export type Format = "SINGLE_ELIMINATION" | "DOUBLE_ELIMINATION" | "ROUND_ROBIN" | "SWISS" | "GROUPS";

/** Format settings beyond the format itself. */
export type FormatOptions = {
  /** Single elimination and playoffs: the semifinal losers play for third place. */
  thirdPlace?: boolean;
  /** GROUPS: number of groups, and how many from each go through to the playoffs. */
  groupCount?: number;
  advancePerGroup?: number;
};

export type EngineMatch = {
  id: string;
  bracket: MatchBracket;
  round: number;
  position: number;
  /** GROUP matches: which group (0 = A). */
  group: number | null;
  participant1Id: string | null;
  participant2Id: string | null;
  score1: number | null;
  score2: number | null;
  winnerId: string | null;
  status: MatchStatus;
  bye: boolean;
  nextMatchId: string | null;
  nextMatchSlot: number | null;
  loserNextMatchId: string | null;
  loserNextMatchSlot: number | null;
};

export class EngineError extends Error {}

export const newId = () => crypto.randomUUID(); // Web Crypto: works in Node and Workers

export function blankMatch(bracket: MatchBracket, round: number, position: number): EngineMatch {
  return {
    id: newId(),
    bracket,
    round,
    position,
    group: null,
    participant1Id: null,
    participant2Id: null,
    score1: null,
    score2: null,
    winnerId: null,
    status: "PENDING",
    bye: false,
    nextMatchId: null,
    nextMatchSlot: null,
    loserNextMatchId: null,
    loserNextMatchSlot: null,
  };
}

/** Tracks matches by id and which ones were modified. */
export class MatchSet {
  readonly byId = new Map<string, EngineMatch>();
  readonly changed = new Set<string>();

  constructor(matches: EngineMatch[]) {
    for (const m of matches) this.byId.set(m.id, m);
  }

  get(id: string): EngineMatch {
    const m = this.byId.get(id);
    if (!m) throw new EngineError(`Match ${id} not found`);
    return m;
  }

  /** Put a participant into a match slot. Byes resolve immediately and keep advancing. */
  place(matchId: string, slot: number, participantId: string) {
    const m = this.get(matchId);
    if (slot === 1) m.participant1Id = participantId;
    else m.participant2Id = participantId;
    this.changed.add(m.id);

    if (m.bye) this.finish(m, participantId, null);
    else if (m.participant1Id && m.participant2Id) m.status = "READY";
  }

  /** Complete a match and send the winner (and loser, if routed) onward. */
  finish(m: EngineMatch, winnerId: string, loserId: string | null) {
    m.winnerId = winnerId;
    m.status = "COMPLETED";
    this.changed.add(m.id);
    if (m.nextMatchId && m.nextMatchSlot) this.place(m.nextMatchId, m.nextMatchSlot, winnerId);
    if (loserId && m.loserNextMatchId && m.loserNextMatchSlot) {
      this.place(m.loserNextMatchId, m.loserNextMatchSlot, loserId);
    }
  }

  /**
   * Take a participant back out of a match slot (the reverse of `place`).
   * Auto-resolved byes are unwound too. Refuses if a real match downstream was already played.
   */
  unplace(matchId: string, slot: number) {
    const m = this.get(matchId);
    if (m.status === "COMPLETED" && !m.bye) {
      throw new EngineError("A later match has already been played. Undo that result first.");
    }
    if (slot === 1) m.participant1Id = null;
    else m.participant2Id = null;
    this.changed.add(m.id);

    if (m.bye) {
      if (m.status === "COMPLETED") {
        m.winnerId = null;
        m.status = "PENDING";
        if (m.nextMatchId && m.nextMatchSlot) this.unplace(m.nextMatchId, m.nextMatchSlot);
      }
    } else {
      m.status = "PENDING";
    }
  }

  all(): EngineMatch[] {
    return [...this.byId.values()];
  }

  changedMatches(): EngineMatch[] {
    return [...this.changed].map((id) => this.get(id));
  }
}
