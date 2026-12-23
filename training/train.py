"""Trains the emotion reader and writes it as one small file the browser can load.

The model is multi-label logistic regression over hashed words, word pairs and
character groups. js/emotion.js computes exactly the same features.
"""
import json
import math
import re
import unicodedata
from pathlib import Path

import numpy as np
import torch

from data import EMOTIONS, brighter, go_emotions, feelings

BUCKETS = 1 << 16
ROOT = Path(__file__).resolve().parent.parent
WORD = re.compile(r"[a-z\u00df-\u00f6\u00f8-\u024f\u0900-\u0963\u0966-\u097f']+|[\u2600-\u27bf\U0001f300-\U0001faff]")


NEGATORS = {"not", "no", "never", "without", "cannot", "cant", "dont", "isnt", "nunca", "jamás", "sin"}
HINDI_NEGATORS = {"नहीं", "न", "मत", "नही"}


def negated(words):
    """English and Spanish negate what follows. Hindi usually negates what came just before."""
    out = set()
    for i, w in enumerate(words):
        if w in NEGATORS or w.endswith("n't"):
            out.update(range(i + 1, i + 4))
        elif w in HINDI_NEGATORS:
            out.update((i - 2, i - 1))
    return out


def fnv(s):
    h = 2166136261
    for b in s.encode():
        h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return (h ^ (h >> 16)) % BUCKETS


def features(text):
    words = WORD.findall(unicodedata.normalize("NFC", text.lower()).replace("’", "'"))
    out, flipped = set(), negated(words)
    for i, w in enumerate(words):
        if i in flipped:
            out.add(fnv("n" + w))
        out.add(fnv("w" + w))
        if i:
            out.add(fnv("b" + words[i - 1] + " " + w))
        padded = f"<{w}>"
        for n in (3, 4, 5):
            for j in range(len(padded) - n + 1):
                out.add(fnv("c" + padded[j:j + n]))
    return sorted(out)


def pack(rows):
    feats = [features(t) for t, _ in rows]
    idx = torch.tensor([i for f in feats for i in f])
    off = torch.tensor(np.cumsum([0] + [len(f) for f in feats[:-1]]))
    scale = torch.tensor([1 / math.sqrt(max(1, len(f))) for f in feats])
    y = torch.tensor([[-1.0 if v is None else float(v) for v in y] for _, y in rows])
    return idx, off, scale, y


class Reader(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.w = torch.nn.EmbeddingBag(BUCKETS, len(EMOTIONS), mode="sum")
        torch.nn.init.zeros_(self.w.weight)
        self.b = torch.nn.Parameter(torch.full((len(EMOTIONS),), -2.0))

    def forward(self, idx, off, scale):
        return self.w(idx, off) * scale[:, None] + self.b


def f1(p, y, t):
    out = []
    for k in range(len(EMOTIONS)):
        m = y[:, k] >= 0
        if not m.any():
            out.append(None)
            continue
        hit, true = p[m, k] >= t[k], y[m, k] > 0
        tp = (hit & true).sum().item()
        out.append(2 * tp / max(1, hit.sum().item() + true.sum().item()))
    return out


def main():
    langs = {"english": "eng", "hindi": "hin", "spanish": "esp"}
    translated = [(r["text"], r["y"]) for r in json.load(open("translated.json"))]
    sets = go_emotions("train") + translated
    sets += feelings()
    for code in langs.values():
        sets += brighter(code, "train") * (1 if code == "eng" else 2)
    dev = {"english": go_emotions("validation"), "hindi": brighter("hin", "dev"), "spanish": brighter("esp", "dev")}
    test = {"english": go_emotions("test"), "hindi": brighter("hin", "test"), "spanish": brighter("esp", "test")}

    torch.manual_seed(0)
    model = Reader()
    opt = torch.optim.Adam(model.parameters(), lr=0.02)
    order = np.random.default_rng(0)
    batches = 512
    y_all = torch.tensor([[-1.0 if v is None else float(v) for v in y] for _, y in sets])
    pos = (y_all > 0).sum(0)
    weight = ((y_all >= 0).sum(0) / pos).sqrt()
    feats = [features(t) for t, _ in sets]
    packed_dev = {k: pack(v) for k, v in dev.items()}
    best, best_state = 0, None
    for epoch in range(8):
        perm = order.permutation(len(sets))
        for i in range(0, len(perm), batches):
            part = perm[i:i + batches]
            f = [feats[j] for j in part]
            idx = torch.tensor([a for r in f for a in r])
            off = torch.tensor(np.cumsum([0] + [len(r) for r in f[:-1]]))
            scale = torch.tensor([1 / math.sqrt(max(1, len(r))) for r in f])
            y = y_all[part]
            z = model(idx, off, scale)
            loss = torch.nn.functional.binary_cross_entropy_with_logits(z, y.clamp(min=0), pos_weight=weight, reduction="none")
            loss = (loss * (y >= 0)).sum() / (y >= 0).sum() + 2e-6 * (model.w.weight ** 2).sum()
            opt.zero_grad()
            loss.backward()
            opt.step()
        with torch.no_grad():
            score = np.mean([np.mean([v for v in f1(torch.sigmoid(model(*p[:3])), p[3], [0.5] * 8) if v is not None])
                             for p in packed_dev.values()])
        print(epoch, round(score, 4))
        if score > best:
            best, best_state = score, {k: v.clone() for k, v in model.state_dict().items()}
    model.load_state_dict(best_state)

    # thresholds are chosen on the development sets only
    grid = np.arange(0.2, 0.8, 0.02)
    with torch.no_grad():
        dev_p = {k: torch.sigmoid(model(*p[:3])) for k, p in packed_dev.items()}
    cuts = []
    for k in range(len(EMOTIONS)):
        def quality(t):
            v = [f1(dev_p[n], packed_dev[n][3], [t] * 8)[k] for n in dev]
            return np.mean([x for x in v if x is not None])
        cuts.append(round(float(max(grid, key=quality)), 2))

    # store as 8-bit integers, then score that exact version
    w = model.w.weight.detach().numpy()
    step = float(np.abs(w).max() / 127)
    q = np.round(w / step).astype(np.int8)
    model.w.weight.data = torch.tensor(q.astype(np.float32) * step)
    (ROOT / "model" / "weights.bin").write_bytes(q.tobytes())
    report = {}
    with torch.no_grad():
        for name, rows in test.items():
            p = pack(rows)
            scores = f1(torch.sigmoid(model(*p[:3])), p[3], cuts)
            report[name] = {"examples": len(rows), "f1": {e: round(s, 3) for e, s in zip(EMOTIONS, scores) if s is not None},
                            "macro_f1": round(float(np.mean([s for s in scores if s is not None])), 3)}
    meta = {"emotions": EMOTIONS, "buckets": BUCKETS, "step": step, "bias": [round(v, 5) for v in model.b.tolist()],
            "cuts": cuts, "test": report}
    (ROOT / "model" / "meta.json").write_text(json.dumps(meta, indent=1) + "\n")
    print(json.dumps(meta, indent=1))

    # a few answers for the JavaScript tests to reproduce
    probe = ["I miss my grandmother so much", "thank you for staying up with me", "मुझे बहुत डर लग रहा है", "¡Qué alegría verte otra vez!", "why would you do this?? so angry", "I'm not happy", "मैं खुश नहीं हूँ"]
    with torch.no_grad():
        z = torch.sigmoid(model(*pack([(t, [0] * 8) for t in probe])[:3]))
    (ROOT / "tests" / "probe.json").write_text(json.dumps([{"text": t, "p": [round(v, 4) for v in r]} for t, r in zip(probe, z.tolist())], ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
