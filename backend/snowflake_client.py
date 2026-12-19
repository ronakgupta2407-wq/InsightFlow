import os
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

from cryptography.hazmat.backends import default_backend
from cryptography.hazmat.primitives import serialization
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

# Load backend/.env explicitly so imports work from any working directory
load_dotenv(BASE_DIR / ".env")
load_dotenv()


def _resolve_key_path(raw_path: str) -> Path:
    path = Path(raw_path)
    if path.is_absolute():
        return path
    project_candidate = PROJECT_ROOT / path
    if project_candidate.exists():
        return project_candidate
    return BASE_DIR / path


def _load_private_key_der() -> Optional[bytes]:
    key_path_raw = os.getenv("SNOWFLAKE_PRIVATE_KEY_PATH", "keys/rsa_key.p8").strip()
    if not key_path_raw:
        return None

    key_path = _resolve_key_path(key_path_raw)
    if not key_path.exists():
        return None

    passphrase_raw = os.getenv("SNOWFLAKE_PRIVATE_KEY_PASSPHRASE")
    passphrase = passphrase_raw.encode("utf-8") if passphrase_raw else None

    private_key = serialization.load_pem_private_key(
        key_path.read_bytes(),
        password=passphrase,
        backend=default_backend(),
    )

    return private_key.private_bytes(
        encoding=serialization.Encoding.DER,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    )


def get_config_summary() -> Dict[str, Any]:
    key_path_raw = os.getenv("SNOWFLAKE_PRIVATE_KEY_PATH", "keys/rsa_key.p8").strip()
    key_exists = bool(key_path_raw) and _resolve_key_path(key_path_raw).exists()
    return {
        "account": os.getenv("SNOWFLAKE_ACCOUNT", ""),
        "user": os.getenv("SNOWFLAKE_USER", ""),
        "warehouse": os.getenv("SNOWFLAKE_WAREHOUSE", ""),
        "database": os.getenv("SNOWFLAKE_DATABASE", ""),
        "schema": os.getenv("SNOWFLAKE_SCHEMA", ""),
        "role": os.getenv("SNOWFLAKE_ROLE", ""),
        "auth_mode": "key_pair" if key_exists else "password",
        "private_key_found": key_exists,
    }


def get_connection():
    import snowflake.connector

    account = os.getenv("SNOWFLAKE_ACCOUNT", "").strip()
    user = os.getenv("SNOWFLAKE_USER", "").strip()
    warehouse = os.getenv("SNOWFLAKE_WAREHOUSE", "").strip() or None
    database = os.getenv("SNOWFLAKE_DATABASE", "").strip() or None
    schema = os.getenv("SNOWFLAKE_SCHEMA", "").strip() or None
    role = os.getenv("SNOWFLAKE_ROLE", "").strip() or None

    if not account or not user:
        raise ValueError(
            "SNOWFLAKE_ACCOUNT and SNOWFLAKE_USER must be configured in backend/.env."
        )

    connect_kwargs: Dict[str, Any] = {
        "account": account,
        "user": user,
        "login_timeout": 20,
        "network_timeout": 30,
        "enable_server_session_keep_alive_auto_detection": False,
    }

    if warehouse:
        connect_kwargs["warehouse"] = warehouse
    if database:
        connect_kwargs["database"] = database
    if schema:
        connect_kwargs["schema"] = schema
    if role:
        connect_kwargs["role"] = role

    private_key_der = _load_private_key_der()
    if private_key_der is not None:
        connect_kwargs["private_key"] = private_key_der
    else:
        password = os.getenv("SNOWFLAKE_PASSWORD", "").strip()
        if not password:
            raise ValueError(
                "No Snowflake authentication configured. Provide keys/rsa_key.p8 "
                "(SNOWFLAKE_PRIVATE_KEY_PATH) or SNOWFLAKE_PASSWORD in backend/.env."
            )
        connect_kwargs["password"] = password

    return snowflake.connector.connect(**connect_kwargs)


def execute_query(
    sql: str,
    params: Optional[Sequence[Any]] = None,
) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(sql, params)
            if not cursor.description:
                return []
            columns = [col[0] for col in cursor.description]
            return [dict(zip(columns, row)) for row in cursor.fetchall()]
    finally:
        conn.close()


def test_connection() -> Dict[str, Any]:
    conn = get_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                SELECT
                    CURRENT_ACCOUNT() AS account,
                    CURRENT_USER() AS user,
                    CURRENT_ROLE() AS role,
                    CURRENT_WAREHOUSE() AS warehouse,
                    CURRENT_DATABASE() AS database_name,
                    CURRENT_SCHEMA() AS schema_name,
                    CURRENT_VERSION() AS version
                """
            )
            row = cursor.fetchone()
            columns = [col[0].lower() for col in cursor.description]
            info = dict(zip(columns, row)) if row else {}

            tables: List[str] = []
            if info.get("database_name") and info.get("schema_name"):
                try:
                    cursor.execute("SHOW TABLES")
                    tables = [r[1] for r in cursor.fetchall()]
                except Exception:
                    tables = []

            return {
                "connected": True,
                "info": info,
                "tables": tables,
                "config": get_config_summary(),
            }
    finally:
        conn.close()


if __name__ == "__main__":
    print("Snowflake Config:", get_config_summary())
    result = test_connection()
    print("\nSnowflake Connection Successful!")
    for k, v in result["info"].items():
        print(f"  {k}: {v}")
    print(f"  tables: {result['tables']}")
