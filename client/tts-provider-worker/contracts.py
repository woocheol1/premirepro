from __future__ import annotations

from enum import StrEnum
from pathlib import PurePath
from typing import ClassVar, Literal

from pydantic import BaseModel, ConfigDict, Field, JsonValue, model_validator
from pydantic_core import PydanticCustomError


class Command(StrEnum):
    STATUS = "status"
    CATALOG = "catalog"
    PREVIEW = "preview"
    GENERATE = "generate"
    SAVE_SHARED = "save_shared"


class Provider(StrEnum):
    TYPECAST = "typecast"
    ELEVENLABS = "elevenlabs"


class WorkerRequest(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True, extra="forbid")

    version: Literal[1]
    command: Command
    provider: Provider | None = None
    output_path: str | None = Field(default=None, max_length=160)
    voice_id: str | None = Field(default=None, min_length=1, max_length=128)
    voice_name: str | None = Field(default=None, min_length=1, max_length=160)
    source: str | None = Field(default=None, min_length=1, max_length=32)
    public_owner_id: str | None = Field(default=None, min_length=1, max_length=128)
    new_name: str | None = Field(default=None, min_length=1, max_length=100)
    text: str | None = Field(default=None, max_length=10_000)
    speed: float | None = Field(default=None, ge=0.5, le=2.0)
    pitch: float | None = Field(default=None, ge=-12.0, le=12.0)
    model: str | None = Field(default=None, min_length=1, max_length=80)
    output_format: str | None = Field(default=None, min_length=1, max_length=40)
    split_max_chars: int | None = Field(default=None, ge=100, le=5_000)
    emotion_type: str | None = Field(default=None, min_length=1, max_length=40)
    emotion_preset: str | None = Field(default=None, min_length=1, max_length=80)
    emotion_intensity: float | None = Field(default=None, ge=0.0, le=2.0)
    stability: float | None = Field(default=None, ge=0.0, le=1.0)
    similarity: float | None = Field(default=None, ge=0.0, le=1.0)
    style: float | None = Field(default=None, ge=0.0, le=1.0)
    speaker_boost: bool | None = None
    normalization: Literal["auto", "on", "off"] | None = None

    @model_validator(mode="after")
    def validate_command_fields(self) -> "WorkerRequest":
        present = self.model_fields_set
        base = {"version", "command"}
        if self.command is Command.STATUS:
            if present - base:
                raise PydanticCustomError("status_fields", "status accepts no provider or options")
            return self
        if self.provider is None:
            raise PydanticCustomError("provider_required", "provider is required")
        if self.output_path is not None:
            path = PurePath(self.output_path)
            if path.is_absolute() or len(path.parts) != 1 or path.name != self.output_path:
                raise PydanticCustomError("managed_path_required", "output_path must be a managed file name")
        common = base | {"provider"}
        allowed = common
        if self.command is Command.PREVIEW:
            allowed |= {"voice_id", "output_path"}
            self._require(self.voice_id)
        if self.command is Command.SAVE_SHARED:
            allowed |= {"voice_id", "public_owner_id", "new_name"}
            if self.provider is not Provider.ELEVENLABS:
                raise PydanticCustomError("provider_command", "save_shared is only available for elevenlabs")
            self._require(self.voice_id)
            self._require(self.public_owner_id)
            self._require(self.new_name)
        if self.command is Command.GENERATE:
            allowed |= {"voice_id", "voice_name", "source", "public_owner_id", "text", "output_path", "speed", "model", "output_format"}
            self._require(self.voice_id)
            if self.text is None or not self.text.strip():
                raise PydanticCustomError("text_required", "generate requires non-empty text")
            if self.provider is Provider.TYPECAST:
                allowed |= {"pitch", "split_max_chars", "emotion_type", "emotion_preset", "emotion_intensity"}
                if self.model not in {None, "ssfm-v21", "ssfm-v30"} or self.output_format not in {None, "wav"}:
                    raise PydanticCustomError("typecast_option", "unsupported typecast model or output format")
                if self.source not in {None, "typecast"} or self.public_owner_id not in {None, ""}:
                    raise PydanticCustomError("voice_identity", "typecast voice identity is invalid")
            if self.provider is Provider.ELEVENLABS:
                allowed |= {"stability", "similarity", "style", "speaker_boost", "normalization"}
                if self.speed is not None and not 0.7 <= self.speed <= 1.2:
                    raise PydanticCustomError("eleven_speed", "elevenlabs speed must be between 0.7 and 1.2")
                models = {None, "eleven_multilingual_v2", "eleven_flash_v2_5", "eleven_turbo_v2_5"}
                formats = {None, "mp3_44100_128", "mp3_22050_32"}
                if self.model not in models or self.output_format not in formats:
                    raise PydanticCustomError("eleven_option", "unsupported elevenlabs model or output format")
                if self.source not in {None, "saved", "shared"}:
                    raise PydanticCustomError("voice_identity", "elevenlabs voice source is invalid")
        if present - allowed:
            raise PydanticCustomError("command_fields", "request contains fields not allowed for command/provider")
        return self

    @staticmethod
    def _require(value: str | None) -> None:
        if value is None or not value.strip():
            raise PydanticCustomError("required_field", "required field is missing")


class StatusResult(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True)

    typecast_key_present: bool
    elevenlabs_key_present: bool


class ErrorBody(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True)

    code: str
    message: str
    provider: str | None = None
    retryable: bool = False


class SuccessEnvelope(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True)

    version: Literal[1] = 1
    ok: Literal[True] = True
    result: StatusResult | dict[str, JsonValue]


class ErrorEnvelope(BaseModel):
    model_config: ClassVar[ConfigDict] = ConfigDict(frozen=True)

    version: Literal[1] = 1
    ok: Literal[False] = False
    error: ErrorBody
