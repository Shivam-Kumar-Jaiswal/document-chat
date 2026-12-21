import logging
import time

import psycopg

from .chunking import chunk_pages
from .config import POLL_SECONDS, UPLOAD_ROOT
from .db import connect
from .embeddings import embed_passages, get_model
from .pdf_utils import IngestError, extract_pages

log = logging.getLogger("worker")

CLAIM_SQL = """
UPDATE documents
SET status = 'processing', error = NULL
WHERE id = (
    SELECT id FROM documents
    WHERE status = 'pending'
    ORDER BY created_at
    LIMIT 1
    FOR UPDATE SKIP LOCKED
)
RETURNING id, workspace_id, storage_key, filename
"""

INSERT_CHUNK_SQL = """
INSERT INTO chunks (document_id, workspace_id, chunk_index, page_number, content, embedding)
VALUES (%s, %s, %s, %s, %s, %s)
"""


def claim_next(conn):
    return conn.execute(CLAIM_SQL).fetchone()


def mark_failed(conn, doc_id, message):
    conn.execute(
        "UPDATE documents SET status = 'failed', error = %s WHERE id = %s",
        (message, doc_id),
    )


def process(conn, doc_id, workspace_id, storage_key):
    path = (UPLOAD_ROOT / storage_key).resolve()
    if not path.is_relative_to(UPLOAD_ROOT):
        raise IngestError("Invalid file location.")

    pages = extract_pages(path)
    chunks = chunk_pages(pages)
    if not chunks:
        raise IngestError("No readable text found (scanned PDFs are not supported yet).")

    vectors = embed_passages([text for _, _, text in chunks])
    rows = [
        (doc_id, workspace_id, index, page, text, vector)
        for (index, page, text), vector in zip(chunks, vectors)
    ]

    with conn.transaction():
        conn.execute("DELETE FROM chunks WHERE document_id = %s", (doc_id,))
        with conn.cursor() as cur:
            cur.executemany(INSERT_CHUNK_SQL, rows)
        conn.execute(
            "UPDATE documents SET status = 'ready', page_count = %s WHERE id = %s",
            (len(pages), doc_id),
        )


def run():
    conn = connect()

    reset = conn.execute(
        "UPDATE documents SET status = 'pending' WHERE status = 'processing'"
    ).rowcount
    if reset:
        log.info("Re-queued %s document(s) left in 'processing'", reset)

    get_model()
    log.info("Worker ready. Waiting for documents...")

    while True:
        row = claim_next(conn)
        if row is None:
            time.sleep(POLL_SECONDS)
            continue

        doc_id, workspace_id, storage_key, filename = row
        log.info("Processing %s", filename)
        try:
            process(conn, doc_id, workspace_id, storage_key)
            log.info("Finished %s", filename)
        except IngestError as e:
            log.warning("Rejected %s: %s", filename, e)
            mark_failed(conn, doc_id, str(e))
        except psycopg.OperationalError:
            raise
        except Exception:
            log.exception("Unexpected error on %s", filename)
            mark_failed(conn, doc_id, "Processing failed. Please try again.")


def main():
    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s"
    )
    for noisy in ("httpx", "httpcore", "huggingface_hub"):
        logging.getLogger(noisy).setLevel(logging.WARNING)
    while True:
        try:
            run()
        except psycopg.OperationalError as e:
            log.warning("Database connection problem: %s. Retrying in 10s", e)
            time.sleep(10)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Worker stopped.")