"""Database layer (SQLAlchemy). PostgreSQL when DATABASE_URL is set, otherwise a local SQLite file."""
import json
import os
import time
import uuid
import zlib

from sqlalchemy import Float, Integer, LargeBinary, String, Text, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from .. import config  # noqa: F401  (loads .env)


def _url() -> str:
    u = os.getenv("DATABASE_URL", "").strip() or "sqlite:///./codecity.db"
    for prefix in ("postgres://", "postgresql://"):
        if u.startswith(prefix):
            return "postgresql+psycopg://" + u[len(prefix):]
    return u


URL = _url()
engine = create_engine(
    URL, pool_pre_ping=True,
    connect_args={"check_same_thread": False} if URL.startswith("sqlite") else {},
)
Session = sessionmaker(engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class Analysis(Base):
    __tablename__ = "analyses"
    key: Mapped[str] = mapped_column(String(512), primary_key=True)
    owner: Mapped[str] = mapped_column(String(200))
    repo: Mapped[str] = mapped_column(String(200))
    ref: Mapped[str] = mapped_column(String(300))
    files: Mapped[int] = mapped_column(Integer)
    loc: Mapped[int] = mapped_column(Integer)
    city: Mapped[str] = mapped_column(Text)
    sources: Mapped[bytes] = mapped_column(LargeBinary)
    updated: Mapped[float] = mapped_column(Float)


class Job(Base):
    __tablename__ = "jobs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    status: Mapped[str] = mapped_column(String(20))
    stage: Mapped[str] = mapped_column(String(200))
    key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)
    created: Mapped[float] = mapped_column(Float)


def init() -> None:
    Base.metadata.create_all(engine)


def describe() -> str:
    return engine.url.render_as_string(hide_password=True)


def save(key: str, city: dict, sources: dict) -> None:
    meta = city["meta"]
    row = Analysis(
        key=key, owner=str(meta.get("owner", "")), repo=str(meta.get("repo", "")), ref=str(meta.get("ref", "")),
        files=len(city["files"]), loc=int(city["stats"]["loc"]), city=json.dumps(city),
        sources=zlib.compress(json.dumps(sources).encode("utf-8")), updated=time.time(),
    )
    with Session() as s:
        s.merge(row)
        s.commit()


def load(key: str):
    with Session() as s:
        row = s.get(Analysis, key)
    if row is None:
        return None
    return json.loads(row.city), json.loads(zlib.decompress(row.sources).decode("utf-8"))


def list_analyses(limit: int = 50) -> list:
    stmt = (select(Analysis.key, Analysis.owner, Analysis.repo, Analysis.ref, Analysis.files, Analysis.loc, Analysis.updated)
            .order_by(Analysis.updated.desc()).limit(limit))
    with Session() as s:
        rows = s.execute(stmt).all()
    return [{"key": r.key, "owner": r.owner, "repo": r.repo, "ref": r.ref, "files": r.files,
             "loc": r.loc, "updated": r.updated} for r in rows]


def delete(key: str) -> None:
    with Session() as s:
        row = s.get(Analysis, key)
        if row is not None:
            s.delete(row)
            s.commit()


def job_create() -> str:
    job_id = str(uuid.uuid4())
    with Session() as s:
        s.add(Job(id=job_id, status="queued", stage="Queued", created=time.time()))
        s.commit()
    return job_id


def job_update(job_id: str, **fields) -> None:
    with Session() as s:
        job = s.get(Job, job_id)
        if job is None:
            return
        for k, v in fields.items():
            setattr(job, k, v)
        s.commit()


def job_get(job_id: str):
    with Session() as s:
        job = s.get(Job, job_id)
    if job is None:
        return None
    return {"id": job.id, "status": job.status, "stage": job.stage, "key": job.key, "error": job.error}
