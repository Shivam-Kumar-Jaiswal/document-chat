import re

import wordninja

_WORD = re.compile(r"[A-Za-z]+")

DOMAIN_WORDS = [
    "perceptrons", "perceptron", "separability", "backpropagation",
    "autoencoders", "autoencoder", "hyperparameters", "hyperparameter",
    "convolutional", "softmax", "tensorflow", "discriminator", "generative",
]
_DOMAIN_RE = re.compile("(" + "|".join(DOMAIN_WORDS) + ")", re.IGNORECASE)


def _ninja(piece):
    if len(piece) < 13 or piece.isupper():
        return piece
    parts = wordninja.split(piece)
    tiny = sum(1 for p in parts if len(p) <= 2)
    if tiny > len(parts) // 3:
        return piece
    return " ".join(parts)


def _split_run(run):
    if len(run) < 13 or run.isupper():
        return run
    pieces = _DOMAIN_RE.split(run)
    out = []
    for i, piece in enumerate(pieces):
        if not piece:
            continue
        out.append(piece if i % 2 == 1 else _ninja(piece))
    return " ".join(out)


def repair_spacing(text):
    return _WORD.sub(lambda m: _split_run(m.group(0)), text)