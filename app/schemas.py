from pydantic import BaseModel, Field, HttpUrl


class AnalyzeRequest(BaseModel):
    url: str = Field(min_length=8, max_length=4096)


class DownloadRequest(BaseModel):
    url: str = Field(min_length=8, max_length=4096)
    output_format: str = Field(default="original", pattern=r"^(original|mp3|wav|flac|m4a|ogg)$")


class JobResponse(BaseModel):
    id: str
    status: str
    progress: float
    filename: str | None = None
    error: str | None = None
