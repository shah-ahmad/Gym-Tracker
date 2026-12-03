"""Unit tests for app/utils/security.py.

Each test calls one small function directly: no HTTP request and no database.
Pattern: Arrange (prepare) -> Act (do one thing) -> Assert (check the result).
"""
from datetime import datetime, timedelta, timezone

import jwt
import pytest

from app.utils.security import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    ALGORITHM,
    SECRET_KEY,
    create_access_token,
    hash_password,
    verify_password,
)

PASSWORD = "Secret123!"


# ---------- hash_password / verify_password ----------

def test_hash_is_not_the_plain_password():
    hashed = hash_password(PASSWORD)                  # Act
    assert hashed != PASSWORD                         # Assert: never store plain text
    assert PASSWORD not in hashed


def test_hash_is_a_bcrypt_hash():
    hashed = hash_password(PASSWORD)
    assert hashed.startswith("$2")                    # bcrypt hashes start with $2a$ / $2b$


def test_same_password_gives_different_hashes():
    # bcrypt adds a random salt, so two users with the same password
    # do not get the same hash (a stolen table reveals less).
    first = hash_password(PASSWORD)                   # Act (twice)
    second = hash_password(PASSWORD)
    assert first != second                            # Assert


def test_verify_accepts_correct_password():
    hashed = hash_password(PASSWORD)                  # Arrange
    assert verify_password(PASSWORD, hashed) is True  # Act + Assert


def test_verify_rejects_wrong_password():
    hashed = hash_password(PASSWORD)
    assert verify_password("wrong-password", hashed) is False


def test_verify_is_case_sensitive():
    hashed = hash_password(PASSWORD)
    assert verify_password(PASSWORD.lower(), hashed) is False


def test_verify_rejects_empty_password():
    hashed = hash_password(PASSWORD)
    assert verify_password("", hashed) is False


# ---------- create_access_token ----------

def test_token_contains_user_id_and_expiry():
    token = create_access_token(42)                                    # Act
    payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])    # read it back
    assert payload["sub"] == "42"                                      # who the user is
    assert "exp" in payload                                            # when it expires


def test_token_expires_after_configured_minutes():
    before = datetime.now(timezone.utc)
    token = create_access_token(1)
    payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    expires = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
    expected = before + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    assert abs((expires - expected).total_seconds()) < 5               # a few seconds of slack


def test_token_signed_with_another_key_is_rejected():
    token = create_access_token(42)
    with pytest.raises(jwt.InvalidSignatureError):
        jwt.decode(token, "someone-elses-secret-key-0123456789", algorithms=[ALGORITHM])


def test_tampered_token_is_rejected():
    # Arrange: change the payload part (the middle) of a real token
    header, payload, signature = create_access_token(42).split(".")
    fake_payload = jwt.utils.base64url_encode(b'{"sub":"1","exp":9999999999}').decode()
    tampered = f"{header}.{fake_payload}.{signature}"
    # Act + Assert: the signature no longer matches
    with pytest.raises(jwt.InvalidTokenError):
        jwt.decode(tampered, SECRET_KEY, algorithms=[ALGORITHM])


def test_expired_token_is_rejected():
    expired = jwt.encode(
        {"sub": "42", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        SECRET_KEY,
        algorithm=ALGORITHM,
    )
    with pytest.raises(jwt.ExpiredSignatureError):
        jwt.decode(expired, SECRET_KEY, algorithms=[ALGORITHM])
