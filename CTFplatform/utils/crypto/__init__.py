import hashlib
from contextvars import ContextVar

from passlib.hash import bcrypt_sha256

from CTFplatform.utils import string_types

_HASH_ROUNDS_OVERRIDE: ContextVar[int | None] = ContextVar(
    "hash_rounds_override", default=None
)


def set_bulk_hash_rounds(rounds):
    return _HASH_ROUNDS_OVERRIDE.set(rounds)


def reset_bulk_hash_rounds(token):
    _HASH_ROUNDS_OVERRIDE.reset(token)


def hash_password(plaintext):
    rounds = _HASH_ROUNDS_OVERRIDE.get()
    if rounds is not None:
        return bcrypt_sha256.using(rounds=rounds).hash(str(plaintext))
    return bcrypt_sha256.hash(str(plaintext))


def verify_password(plaintext, ciphertext):
    return bcrypt_sha256.verify(plaintext, ciphertext)


def sha256(p):
    if isinstance(p, string_types):
        p = p.encode("utf-8")
    return hashlib.sha256(p).hexdigest()
