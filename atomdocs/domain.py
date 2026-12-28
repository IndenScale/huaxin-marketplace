"""Rebuild a worksheet with the exact same local skill that checked the intake."""
import json
import subprocess
from pathlib import Path
from typing import Literal

from atomdocs import DomainPlugin
from pydantic import BaseModel, Field, computed_field

ROOT = Path(__file__).resolve().parent
FILES = ("domain.py", "assets/rules.json", "scripts/run.mjs", "scripts/review.mjs", "scripts/common.mjs")


class Reference(BaseModel):
    sourceId: str
    locator: str
    version: str
    start: int = Field(ge=0)
    quote: str = Field(min_length=1)


class Check(BaseModel):
    rule: str
    item: str
    location: str
    status: Literal["一致", "差异", "待核"]
    detail: str
    refs: list[Reference] = Field(min_length=1)


class Audit(BaseModel):
    title: str
    scope: str
    summary: str
    version: str
    checks: list[Check] = Field(min_length=1)
    issues: int
    gaps: int
    unused: list[str]
    professionalApproval: Literal[False]
    inputSha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    sources: list[dict[str, str]]
    rules: dict[str, str]

    @computed_field
    @property
    def rows(self) -> list[list[str]]:
        result = [
            ["编号", "对象", "判定", "取值与计算", "原文位置或摘要"],
            [self.title, self.scope, self.version, self.summary, self.inputSha256],
        ]
        for c in self.checks:
            locators = dict.fromkeys(f"{r.sourceId} · {r.locator}" for r in c.refs)
            result.append([f"{c.rule} {c.item}", c.location, c.status, c.detail, " / ".join(locators)])
        for s in self.sources:
            result.append([s["id"], s["title"], "原文", s["version"], s["sha256"]])
        return result


def extract(sources: dict[str, Path]):
    proc = subprocess.run(
        ["bun", "--no-env-file", str(ROOT / "scripts/run.mjs"), str(sources["evidence"])],
        cwd=ROOT, capture_output=True, text=True, timeout=45, check=False,
    )
    if proc.returncode:
        raise ValueError(proc.stderr[:2048] or "预审脚本执行失败")
    data = json.loads(proc.stdout)
    catalog = json.loads((ROOT / "assets/rules.json").read_text(encoding="utf-8"))
    if (data["group"], data["version"]) != (catalog["group"], catalog["version"]):
        raise ValueError("规则版本与结果不一致")
    data["rules"] = {r["id"]: r["title"] for r in catalog["rules"]}
    yield {"id": "audit", "model": "review", "payload": data, "source_refs": ("evidence",)}


plugin = DomainPlugin(
    id="huaxin-review",
    models={"review": Audit},
    connectors={"review": extract},
    connector_dependencies={"review": tuple(ROOT / f for f in FILES)},
    policy_paths=(ROOT / "policies",),
)
