import pytest


@pytest.mark.atomdocs_policy(
    id="HX-REVIEW-COVERAGE", title="规则与执行记录一一对应",
    explanation="核对规则版本、未覆盖清单及判定计数。", severity="error",
    disposition="block", subject="review",
)
def test_coverage(instances, record_property):
    item = instances["audit"]
    record_property("atomdocs_evidence", [item.id])
    executed = {c.rule for c in item.checks}
    assert len(item.rules) == 5
    assert all(item.rules.get(c.rule) == c.item for c in item.checks)
    assert sorted(item.unused) == sorted(item.rules[k] for k in item.rules.keys() - executed)
    assert sum(c.status == "差异" for c in item.checks) == item.issues
    assert sum(c.status == "待核" for c in item.checks) == item.gaps


@pytest.mark.atomdocs_policy(
    id="HX-REVIEW-FINDINGS", title="列出需回查原文或补证的项目",
    explanation="保留所有差异、未知和未覆盖项供人工核对。", severity="warning",
    disposition="report", subject="review",
)
def test_findings(instances, record_property):
    item = instances["audit"]
    record_property("atomdocs_evidence", [item.id])
    assert not (item.issues or item.gaps or item.unused), item.summary
