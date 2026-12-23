"""Machine-translates a balanced slice of GoEmotions into Hindi and Spanish.

BRIGHTER has no love, gratitude or hope labels, so this gives the model
something to learn those three from in Hindi and Spanish.
"""
import json
import random

import torch
from datasets import load_dataset
from transformers import MarianMTModel, MarianTokenizer

from data import EMOTIONS, go_labels

PER_EMOTION = {"love": 900, "gratitude": 900, "hope": 900}
rows = [(r["text"], go_labels(r)) for r in load_dataset("google-research-datasets/go_emotions", "simplified")["train"]]
random.Random(0).shuffle(rows)
picked = {}
for i, name in enumerate(EMOTIONS):
    hits = [r for r in rows if r[1][i] and len(r[0]) < 120 and "[" not in r[0]]
    for text, y in hits[:PER_EMOTION.get(name, 250)]:
        picked[text] = y
texts = sorted(picked, key=len)

out = []
for lang, revision in (("es", "refs/pr/4"), ("hi", "refs/pr/3")):  # the safetensors copies
    name = f"Helsinki-NLP/opus-mt-en-{lang}"
    tok, model = MarianTokenizer.from_pretrained(name), MarianMTModel.from_pretrained(name, revision=revision, use_safetensors=True).eval()
    for i in range(0, len(texts), 32):
        batch = texts[i:i + 32]
        with torch.no_grad():
            ids = model.generate(**tok(batch, return_tensors="pt", padding=True), num_beams=1, max_new_tokens=80)
        out += [{"text": t, "y": picked[b], "lang": lang} for b, t in zip(batch, tok.batch_decode(ids, skip_special_tokens=True))]
json.dump(out, open("translated.json", "w"), ensure_ascii=False)
print(len(out), out[100], out[-100])
