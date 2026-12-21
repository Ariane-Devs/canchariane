"""Guarda los logos de los clubes en S3.

La cuenta, el bucket y las credenciales vienen del entorno (nunca del código):
S3_BUCKET, S3_REGION, S3_PUBLIC_BASE_URL (opcional) y las credenciales estándar de AWS
(AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY o el rol de la máquina).
"""

import asyncio
import re
from dataclasses import dataclass
from typing import Any, Protocol
from uuid import UUID, uuid4

from app.config import settings

MAX_LOGO_BYTES = 2 * 1024 * 1024

# Firma real del archivo -> (tipo, extensión). No nos fiamos del nombre ni del tipo que declara el navegador.
_SIGNATURES: list[tuple[bytes, str, str]] = [
    (b"\x89PNG\r\n\x1a\n", "image/png", "png"),
    (b"\xff\xd8\xff", "image/jpeg", "jpg"),
]


class LogoError(Exception):
    """Error que se le puede mostrar a quien sube el logo."""


class LogoStorageNotConfigured(LogoError):
    pass


LOGO_FILE_RE = re.compile(r"^[0-9a-f]{32}\.(png|jpg|webp)$")
LOGO_URL_PREFIX = "/api/v1/logos"


class LogoNotFound(LogoError):
    pass


class LogoStorage(Protocol):
    async def save(self, club_id: UUID, content: bytes) -> str: ...

    async def load(self, club_id: UUID, filename: str) -> tuple[bytes, str]: ...


@dataclass
class DetectedImage:
    content_type: str
    extension: str


def detect_image(content: bytes) -> DetectedImage:
    for signature, content_type, ext in _SIGNATURES:
        if content.startswith(signature):
            return DetectedImage(content_type, ext)
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return DetectedImage("image/webp", "webp")
    raise LogoError("Sube una imagen PNG, JPG o WebP.")


class S3LogoStorage:
    def __init__(self, client: Any | None = None) -> None:
        self._client = client

    def _s3(self) -> Any:
        if self._client is None:
            import boto3

            self._client = boto3.client("s3", region_name=settings.S3_REGION)
        return self._client

    async def save(self, club_id: UUID, content: bytes) -> str:
        if not settings.S3_BUCKET:
            raise LogoStorageNotConfigured("La carga de logos todavía no está configurada.")
        if not content:
            raise LogoError("El archivo está vacío.")
        if len(content) > MAX_LOGO_BYTES:
            raise LogoError("El logo pesa más de 2 MB. Sube una imagen más liviana.")
        image = detect_image(content)

        key = f"{settings.S3_LOGO_PREFIX.strip('/')}/{club_id}/{uuid4().hex}.{image.extension}"
        await asyncio.to_thread(
            self._s3().put_object,
            Bucket=settings.S3_BUCKET,
            Key=key,
            Body=content,
            ContentType=image.content_type,
            CacheControl="public, max-age=31536000, immutable",
        )
        if settings.S3_PUBLIC_BASE_URL:
            return f"{settings.S3_PUBLIC_BASE_URL.rstrip('/')}/{key}"
        # El bucket es privado: el logo se sirve desde nuestra propia API.
        return f"{LOGO_URL_PREFIX}/{club_id}/{key.rsplit('/', 1)[-1]}"

    async def load(self, club_id: UUID, filename: str) -> tuple[bytes, str]:
        if not settings.S3_BUCKET:
            raise LogoStorageNotConfigured("La carga de logos todavía no está configurada.")
        if not LOGO_FILE_RE.match(filename):
            raise LogoNotFound("Logo no encontrado")
        key = f"{settings.S3_LOGO_PREFIX.strip('/')}/{club_id}/{filename}"

        def _get() -> tuple[bytes, str]:
            obj = self._s3().get_object(Bucket=settings.S3_BUCKET, Key=key)
            return obj["Body"].read(), obj.get("ContentType", "application/octet-stream")

        try:
            return await asyncio.to_thread(_get)
        except Exception as exc:
            code = getattr(exc, "response", {}).get("Error", {}).get("Code", "")
            if code in {"NoSuchKey", "404", "NotFound"}:
                raise LogoNotFound("Logo no encontrado") from exc
            raise


def get_logo_storage() -> LogoStorage:
    return S3LogoStorage()
