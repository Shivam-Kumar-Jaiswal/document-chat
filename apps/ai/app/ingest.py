import logging
from concurrent.futures import ThreadPoolExecutor

from .chunking import chunk_pages
from .db import connect
from .embeddings import embed_passages
from .pdf_utils import IngestError, extract_pages

log = logging.getLogger("ingest")

# One job at a time keeps memory use low on a small server.
_executor = ThreadPoolExecutor(max_workers=1)

INSERT_CHUNK_SQL = """
INSERT INTO chunks (document_id, workspace_id, chunk_index, page_number, content, embedding)
VALUES (%s, %s, %s, %s, %s, %s)
"""


def _set_status(conn, document_id, workspace_id, status, error=None, page_count=None):
    conn.execute(
        """
        UPDATE documents
        SET status = %s, error = %s, page_count = COALESCE(%s, page_count)
        WHERE id = %s AND workspace_id = %s
        """,
        (status, error, page_count, document_id, workspace_id),
    )


def _run(document_id, workspace_id, data):
    conn = connect()
    try:
        _set_status(conn, document_id, workspace_id, "processing")
        pages = extract_pages(data)
        chunks = chunk_pages(pages)
        if not chunks:
            raise IngestError("No readable text found (scanned PDFs are not supported yet).")

        vectors = embed_passages([text for _, _, text in chunks])
        rows = [
            (document_id, workspace_id, index, page, text, vector)
            for (index, page, text), vector in zip(chunks, vectors)
        ]

        with conn.transaction():
            conn.execute("DELETE FROM chunks WHERE document_id = %s", (document_id,))
            with conn.cursor() as cur:
                cur.executemany(INSERT_CHUNK_SQL, rows)
            _set_status(conn, document_id, workspace_id, "ready", page_count=len(pages))
        log.info("Finished document %s", document_id)
    except IngestError as e:
        log.warning("Rejected document %s: %s", document_id, e)
        _set_status(conn, document_id, workspace_id, "failed", error=str(e))
    except Exception:
        log.exception("Unexpected error on document %s", document_id)
        try:
            _set_status(
                conn, document_id, workspace_id, "failed",
                error="Processing failed. Please try again.",
            )
        except Exception:
            log.exception("Could not record the failure for %s", document_id)
    finally:
        conn.close()


def submit(document_id, workspace_id, data):
    _executor.submit(_run, str(document_id), str(workspace_id), data)


def fail_unfinished():
    """On startup: documents left 'processing' by a crash or restart can never finish."""
    conn = connect()
    try:
        n = conn.execute(
            """
            UPDATE documents
            SET status = 'failed', error = 'Processing was interrupted. Please upload again.'
            WHERE status = 'processing'
            """
        ).rowcount
        if n:
            log.warning("Marked %s interrupted document(s) as failed", n)
    finally:
        conn.close()