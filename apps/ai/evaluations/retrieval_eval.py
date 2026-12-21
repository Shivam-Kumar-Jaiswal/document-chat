import argparse

from app.db import connect
from app.retrieval import search

# (question, set of pages that contain the answer)
QUESTIONS = [
    ("What is Deep Learning?", {4, 5}),
    ("What are the three main types of layers in a basic Artificial Neural Network (ANN)?", {6, 7, 14}),
    ("Why is a single-layer perceptron unable to solve the XOR problem?", {19, 20, 21, 22}),
    ("What are the two main types of pooling layers used in a Convolutional Neural Network (CNN)?", {70, 72, 73, 89}),
    ("What are the two competing neural networks in a Generative Adversarial Network (GAN)?", {142, 143, 144, 145}),
]

MODES = ("dense", "keyword", "hybrid")
CUTOFFS = (3, 5, 8)


def first_hit(results, pages):
    for rank, r in enumerate(results, start=1):
        if r["page"] in pages:
            return rank
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workspace_id")
    args = parser.parse_args()

    conn = connect()
    ranks = {mode: [] for mode in MODES}

    for question, pages in QUESTIONS:
        for mode in MODES:
            results = search(conn, args.workspace_id, question, k=max(CUTOFFS), mode=mode)
            ranks[mode].append(first_hit(results, pages))

    total = len(QUESTIONS)
    print("\n" + "mode".ljust(10) + "".join(f"hit@{k}".ljust(9) for k in CUTOFFS))
    for mode in MODES:
        row = mode.ljust(10)
        for k in CUTOFFS:
            hits = sum(1 for r in ranks[mode] if r is not None and r <= k)
            row += f"{hits}/{total}".ljust(9)
        print(row)

    print("\nRank of the first correct page ('-' = not in top 8):")
    print("question".ljust(60) + "".join(m.ljust(9) for m in MODES))
    for i, (question, _) in enumerate(QUESTIONS):
        cells = "".join(str(ranks[m][i] or "-").ljust(9) for m in MODES)
        print(question[:58].ljust(60) + cells)


if __name__ == "__main__":
    main()