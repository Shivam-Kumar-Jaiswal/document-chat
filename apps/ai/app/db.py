import psycopg
from pgvector.psycopg import register_vector

from .config import DATABASE_URL


def connect():
    conn = psycopg.connect(DATABASE_URL, autocommit=True, prepare_threshold=None)
    register_vector(conn)
    return conn