import argparse
import uuid

from .db import connect
from .retrieval import search


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workspace_id")
    parser.add_argument("question")
    parser.add_argument("--mode", choices=["dense", "keyword", "hybrid"], default="hybrid")
    parser.add_argument("-k", type=int, default=5)
    args = parser.parse_args()

    try:
        uuid.UUID(args.workspace_id)
    except ValueError:
        print("The first argument must be a real workspace id (a UUID).")
        return

    conn = connect()
    results = search(conn, args.workspace_id, args.question, k=args.k, mode=args.mode)

    if not results:
        print("No chunks found in this workspace.")
    for i, r in enumerate(results, start=1):
        print(f"#{i}  {r['filename']}, page {r['page']}")
        print(f"    {r['content'][:250]}\n")


if __name__ == "__main__":
    main()