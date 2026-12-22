# Backend plan: flashcards and spaced repetition (MASTER_PLAN E10.1-E10.3)

Role A. Status: **optional feature**. The demo path (`docs/DEMO.md`) does not use it; frontend (E10.4-E10.5) is role B and
starts only if the core path is solid. Decisions that differ from `MASTER_PLAN.md`: a deck has **8-12 cards** (not exactly 20:
free models often miss an exact count, and a validator that rejects it wastes the retry); no XP for reviews (nothing to farm).

## Rules (each one is a test)

Deck
1. `POST /skills/{id}/cards` makes the skill's deck once and returns it; asking again returns the same deck and calls no AI.
2. Needs a session (401), own skill (404), skill not locked (409 `skill_locked`). No chosen video is fine: the deck is then
   written from the skill name and description only.
3. With a chosen video the prompt gets numbered transcript excerpts (same pick as the quiz). Skill, video title and excerpts are
   escaped data inside delimiters.
4. The model output must have 8-12 cards, each with a front and a back (1-300 characters after trimming), no two equal fronts.
   Invalid output follows the gateway rules (one retry, then 502).

Schedule (pure function `next_review(box, known, now)`)
5. Intervals by box: 1, 3, 7, 14, 30 days. A card never reviewed has no box.
6. "Don't know" puts the card in box 0 (due in 1 day), from any box.
7. "Know" moves a card up one box (a new card goes to box 1); box 4 stays box 4.

Review queue
8. `GET /review/today` returns up to 20 cards that are new (never reviewed) or due now, from the student's unlocked skills only,
   most overdue first, new cards last; `due_count` is the total waiting, not only the 20 shown.
9. A card carries its `front` and `back` (the back is not secret) and the skill name.
10. `POST /review/{card_id}` with `{known: bool}` stores box and due date; 404 for a card that is not the student's;
    the new due date is returned. Reviewing again the same day just moves the card again (last answer wins).
11. Another student's cards never appear in the queue.
