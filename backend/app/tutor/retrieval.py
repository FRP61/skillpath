import math
import re
from collections import Counter

from app.repositories.sources import SegmentIn

# Words and numbers of 2+ characters, so "CV", "AI" and "YOLOv8" still count.
WORD = re.compile(r"[^\W_]{2,}")
# Words so common that they say nothing about which chunk answers a question.
STOPWORDS = frozenset(
    "the and for are but not you all can had her was one our out has have this that with from they "
    "will what when where which who how why does did about into than then them these those there "
    "their your been being would could should also just very more most some such only over under "
    "its his she him use used using is of in on at to an or as be by it we do if so no up my me "
    "he us am".split()
)


def _stem(word: str) -> str:
    # Crude plural handling: "networks" matches "network". Enough for keyword search.
    return word[:-1] if len(word) > 3 and word.endswith("s") and not word.endswith("ss") else word


def words(text: str) -> list[str]:
    return [_stem(w) for w in WORD.findall(text.lower()) if w not in STOPWORDS]


def retrieve(segments: list[SegmentIn], question: str, k: int) -> list[SegmentIn]:
    """The k chunks that best match the question, in time order. Unrelated questions give []."""
    query = set(words(question))
    if not segments or not query or k <= 0:
        return []

    counts = [Counter(words(s.text)) for s in segments]
    document_frequency = Counter(word for c in counts for word in c)
    total = len(segments)

    scored = []
    for segment, counted in zip(segments, counts, strict=True):
        # Rarer words weigh more; repeating a word in one chunk helps with diminishing returns.
        score = sum(
            math.log(1 + total / document_frequency[w]) * counted[w] / (counted[w] + 1)
            for w in query
            if w in counted
        )
        if score > 0:
            scored.append((score, segment))
    best = sorted(scored, key=lambda pair: -pair[0])[:k]
    return sorted((s for _, s in best), key=lambda s: s.start_seconds)


def with_following(segments: list[SegmentIn], found: list[SegmentIn]) -> list[SegmentIn]:
    """Each found chunk plus the next one, in time order. A lecture names a term first and
    explains it right after, often without saying the term again."""
    position = {s.start_seconds: i for i, s in enumerate(segments)}
    wanted = {j for s in found for j in (position[s.start_seconds], position[s.start_seconds] + 1)}
    return [segments[i] for i in sorted(wanted) if i < len(segments)]
