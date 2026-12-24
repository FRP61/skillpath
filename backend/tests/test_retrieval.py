from app.repositories.sources import SegmentIn
from app.tutor.retrieval import retrieve, with_following

SEGMENTS = [
    SegmentIn(0, 20, "Today we introduce convolution and the kernel that slides over the image."),
    SegmentIn(20, 40, "A pooling layer reduces the size of the feature map."),
    SegmentIn(40, 60, "Backpropagation computes gradients with the chain rule."),
    SegmentIn(60, 80, "The kernel size and stride decide the output of a convolution."),
    SegmentIn(80, 100, "Thank you for watching and see you next week."),
]


def starts(found):
    return [s.start_seconds for s in found]


def test_retrieve_finds_the_chunks_that_share_rare_words():
    found = retrieve(SEGMENTS, "What does the kernel do in a convolution?", k=2)
    assert starts(found) == [0, 60]


def test_retrieve_returns_nothing_for_an_unrelated_question():
    assert retrieve(SEGMENTS, "How do I bake sourdough bread?", k=3) == []
    assert retrieve(SEGMENTS, "???", k=3) == []


def test_retrieve_is_limited_to_k_and_keeps_time_order():
    found = retrieve(SEGMENTS, "kernel convolution pooling gradients", k=3)
    assert len(found) == 3
    assert starts(found) == sorted(starts(found))


def test_retrieve_ignores_common_words_and_case():
    # "the", "and", "for" are everywhere; the rare word decides.
    assert starts(retrieve(SEGMENTS, "THE and FOR BACKPROPAGATION", k=2)) == [40]
    assert starts(retrieve(SEGMENTS, "backpropagation", k=2)) == [40]


def test_retrieve_handles_no_segments_and_zero_k():
    assert retrieve([], "kernel", k=3) == []
    assert retrieve(SEGMENTS, "kernel", k=0) == []


def test_short_words_digits_and_plurals_still_match():
    segments = [
        SegmentIn(0, 10, "CV is the field of computer vision."),
        SegmentIn(10, 20, "Neural networks learn features."),
        SegmentIn(20, 30, "YOLOv8 detects objects quickly."),
        SegmentIn(30, 40, "Thanks for coming today everybody."),
    ]
    assert [s.start_seconds for s in retrieve(segments, "What is CV?", 2)] == [0]
    assert [s.start_seconds for s in retrieve(segments, "How does a neural network learn?", 2)] == [
        10
    ]
    assert [s.start_seconds for s in retrieve(segments, "Tell me about YOLOv8", 2)] == [20]


def test_each_found_chunk_brings_the_one_after_it_once_and_in_time_order():
    found = [SEGMENTS[4], SEGMENTS[1], SEGMENTS[0]]
    assert starts(with_following(SEGMENTS, found)) == [0, 20, 40, 80]
    assert with_following(SEGMENTS, []) == []
