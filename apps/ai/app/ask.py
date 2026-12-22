import argparse
import uuid

from .db import connect
from .rag import answer_question


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("workspace_id")
    parser.add_argument("question")
    args = parser.parse_args()

    try:
        uuid.UUID(args.workspace_id)
    except ValueError:
        print("The first argument must be a real workspace id (a UUID).")
        return

    result = answer_question(connect(), args.workspace_id, args.question)
    print("\nANSWER\n" + result["answer"])
    print("\nSOURCES")
    for s in result["sources"]:
        print(f"[{s['n']}] {s['filename']}, page {s['page']}")


if __name__ == "__main__":
    main()