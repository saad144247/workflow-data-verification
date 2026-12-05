import os
from urllib.parse import unquote, urlparse
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

def get_pg_connection():
    db_url = os.getenv("DATABASE_URL", "postgresql://postgres:02seP2006%%23$%%40@localhost:5432/verification_db")
    parsed = urlparse(db_url)
    return psycopg2.connect(
        host=parsed.hostname or "localhost",
        port=parsed.port or 5432,
        dbname=(parsed.path or "/verification_db").lstrip("/"),
        user=unquote(parsed.username or "postgres"),
        password=unquote(parsed.password or ""),
        cursor_factory=RealDictCursor,
    )
