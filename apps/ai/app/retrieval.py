import re
from collections import defaultdict

from .embeddings import get_model

RRF_K = 60


def _to_dict(row):
    chunk_id, filename, page, content = row
    return {"id": chunk_id, "filename": filename, "page": page, "content": content}


def _dense(conn, workspace_id, vector, limit):
    return conn.execute(
        """
        SELECT c.id, d.filename, c.page_number, c.content
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.workspace_id = %s
        ORDER BY c.embedding <=> %s
        LIMIT %s
        """,
        (workspace_id, vector, limit),
    ).fetchall()


def _keyword(conn, workspace_id, question, limit):
    words = re.findall(r"\w+", question.lower())
    if not words:
        return []
    tsquery = " | ".join(words)
    return conn.execute(
        """
        SELECT c.id, d.filename, c.page_number, c.content
        FROM chunks c
        JOIN documents d ON d.id = c.document_id
        WHERE c.workspace_id = %s
          AND c.content_tsv @@ to_tsquery('english', %s)
        ORDER BY ts_rank(c.content_tsv, to_tsquery('english', %s)) DESC
        LIMIT %s
        """,
        (workspace_id, tsquery, tsquery, limit),
    ).fetchall()


def search(conn, workspace_id, question, k=8, mode="hybrid"):
    if mode not in ("dense", "keyword", "hybrid"):
        raise ValueError(f"Unknown mode: {mode}")

    pool = max(k * 3, 20)
    dense, keyword = [], []

    if mode in ("dense", "hybrid"):
        vector = next(iter(get_model().query_embed(question)))
        dense = _dense(conn, workspace_id, vector, pool)
    if mode in ("keyword", "hybrid"):
        keyword = _keyword(conn, workspace_id, question, pool)

    scores = defaultdict(float)
    rows = {}
    for results in (dense, keyword):
        for rank, row in enumerate(results, start=1):
            scores[row[0]] += 1.0 / (RRF_K + rank)
            rows[row[0]] = row

    best = sorted(scores, key=scores.get, reverse=True)[:k]
    return [_to_dict(rows[chunk_id]) for chunk_id in best]