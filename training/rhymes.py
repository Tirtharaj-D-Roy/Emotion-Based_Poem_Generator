"""Builds data/rhymes.txt: common English words grouped by how they rhyme, with syllable counts.

Needs cmudict.dict from https://github.com/cmusphinx/cmudict next to this file.
"""
import re
from collections import defaultdict

from wordfreq import zipf_frequency

groups = defaultdict(set)
for line in open("cmudict.dict", encoding="utf-8"):
    word, *sounds = line.split("#")[0].split()
    word = re.sub(r"\(\d\)$", "", word)
    if not re.fullmatch(r"[a-z]+('[a-z]+)?", word) or zipf_frequency(word, "en") < 2.0:
        continue
    vowels = [i for i, s in enumerate(sounds) if s[-1].isdigit()]
    if not vowels:
        continue
    stressed = [i for i in vowels if sounds[i][-1] in "12"] or vowels
    key = "".join(re.sub(r"\d", "", s) for s in sounds[stressed[-1]:])
    groups[key].add(f"{word}{len(vowels)}")
with open("../data/rhymes.txt", "w", encoding="utf-8") as f:
    for key in sorted(groups):
        f.write(key + " " + " ".join(sorted(groups[key])) + "\n")
print(sum(len(g) for g in groups.values()), "entries")
