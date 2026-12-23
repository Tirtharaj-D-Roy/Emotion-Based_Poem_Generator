"""The eight emotions, and how each dataset's labels map onto them."""
from datasets import load_dataset

EMOTIONS = ["joy", "love", "gratitude", "hope", "sadness", "anger", "fear", "wonder"]

GO = {
    "joy": ["joy", "amusement", "excitement", "pride"],
    "love": ["love", "caring", "desire"],
    "gratitude": ["gratitude"],
    "hope": ["optimism", "relief"],
    "sadness": ["sadness", "grief", "disappointment", "remorse"],
    "anger": ["anger", "annoyance", "disgust"],
    "fear": ["fear", "nervousness"],
    "wonder": ["surprise", "curiosity", "realization"],
}
BRIGHTER = {"joy": ["joy"], "sadness": ["sadness"], "anger": ["anger", "disgust"], "fear": ["fear"], "wonder": ["surprise"]}
GO_NAMES = ["admiration", "amusement", "anger", "annoyance", "approval", "caring", "confusion", "curiosity", "desire",
            "disappointment", "disapproval", "disgust", "embarrassment", "excitement", "fear", "gratitude", "grief", "joy",
            "love", "nervousness", "optimism", "pride", "realization", "relief", "remorse", "sadness", "surprise", "neutral"]


def go_labels(row):
    names = {GO_NAMES[i] for i in row["labels"]}
    return [int(any(n in names for n in GO[e])) for e in EMOTIONS]


def go_emotions(split):
    return [(r["text"], go_labels(r)) for r in load_dataset("google-research-datasets/go_emotions", "simplified")[split]]


def brighter(lang, split):
    """Labels BRIGHTER does not have are None, so training and scoring skip them."""
    rows = load_dataset("brighter-dataset/BRIGHTER-emotion-categories", lang)[split]
    return [(r["text"], [int(any(r[n] for n in BRIGHTER[e])) if e in BRIGHTER else None for e in EMOTIONS]) for r in rows]


def feelings():
    """Short hand-written examples: a feeling said plainly, and the same feeling denied.

    People type "I'm not happy" into this app, and sentences like that are rare in the datasets.
    """
    words = [  # feeling, what denying it means, English, Spanish, Hindi
        ("joy", "sadness", ["happy", "glad", "excited", "cheerful"], ["feliz", "contento", "contenta", "alegre"], ["खुश", "ख़ुश", "प्रसन्न"]),
        (None, "sadness", ["okay", "fine", "well", "good"], ["bien"], ["ठीक", "अच्छा", "अच्छी"]),
        ("sadness", "hope", ["sad", "lonely", "alone", "heartbroken"], ["triste", "sola", "solo"], ["उदास", "अकेला", "अकेली", "दुखी"]),
        ("fear", "hope", ["afraid", "scared", "worried", "nervous", "anxious"], ["asustado", "asustada", "preocupada", "preocupado", "nervioso", "nerviosa"], ["परेशान", "डरा हुआ", "डरी हुई"]),
    ]
    frames = [  # said, denied
        (["I'm {}", "i am {} today", "I feel {}", "I feel so {} about this", "{}"], ["I'm not {}", "i am not {} today", "I'm not {} anymore", "I don't feel {}", "not {}"]),
        (["estoy {}", "me siento {}", "hoy estoy muy {}"], ["no estoy {}", "ya no me siento {}", "hoy no estoy {}"]),
        (["मैं {} हूँ", "आज मैं {} हूँ", "आज मन {} है"], ["मैं {} नहीं हूँ", "आज मैं {} नहीं", "मन {} नहीं है"]),
    ]
    out = []
    for own, opposite, *lists in words:
        for (said, denied), list_ in zip(frames, lists):
            for word in list_:
                out += [(f.format(word), [int(e == opposite) for e in EMOTIONS]) for f in denied]
                if own:
                    out += [(f.format(word), [int(e == own) for e in EMOTIONS]) for f in said]
    return out * 12
