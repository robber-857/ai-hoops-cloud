"""Bilingual drill names and their versioned, source-backed energy references."""
import json
from pathlib import Path
import re
import unicodedata


_SEPARATORS = "+/、&,"


def normalize_name(name: str) -> str:
    """Ignore case, width, spaces and hyphens, keeping separators between exercises."""
    text = unicodedata.normalize("NFKC", name).casefold()
    return "".join(c for c in text if c.isalnum() or c in _SEPARATORS)


def _reference(table, code, reason):
    return dict(
        table[code],
        code=code,
        mapping_basis="similar_activity" if reason else "exact_activity",
        reason=reason or "The named activity has a matching entry in the reference.",
    )


def _load_catalog():
    path = Path(__file__).resolve().parents[1] / "config" / "exercise_activities.json"
    config = json.loads(path.read_text(encoding="utf-8"))
    activities, aliases, templates = {}, {}, {}
    for item in config["activities"]:
        # A reason marks an analogy. The source MET(y) values live in one place
        # even when several movement variants use the same reference category.
        code = item["code"]
        if code in activities:
            raise ValueError(f"Duplicate activity code: {code}")
        item["generic"] = _reference(
            config["generic_references"], item["generic"], item.pop("generic_reason", None)
        )
        youth_reason = item.pop("youth_reason", None)
        item["youth"] = {
            level: _reference(config["youth_references"], key, youth_reason)
            for level, key in item.get("youth", {}).items()
        }
        item["intensities"] = ["low", "moderate", "high"]
        item.setdefault("default_intensity", "moderate")
        activities[code] = item
        labels = [code, item["name"], item["name_en"], *item.get("aliases", [])]
        for label in (*labels, *item.get("templates", [])):
            key = normalize_name(label)
            if not key or aliases.setdefault(key, code) != code:
                raise ValueError(f"Ambiguous activity name: {label}")
        for template in item.get("templates", []):
            if templates.setdefault(template, code) != code:
                raise ValueError(f"Ambiguous activity template: {template}")
    return config, activities, aliases, templates


CONFIG, ACTIVITIES, _NAMES, _TEMPLATES = _load_catalog()

# A coach may include the set prescription in the label. Strip only bounded
# work quantities, never arbitrary words or a second exercise.
_DOSE = re.compile(
    r"(?:每组\s*)?(?:\d{1,3}\s*(?:组|sets?)?\s*[×x*]\s*)?"
    r"\d{1,4}\s*(?:秒钟?|分钟?|次|个|组|s(?:ec(?:ond)?s?)?|m(?:in(?:ute)?s?)?|reps?|sets?)(?![a-z])"
    r"(?:\s*/\s*(?:组|sets?)|\s*[x×*]\s*\d{1,3}\s*(?:组|sets?)?)?"
    r"|\b\d{1,3}\s*[×x*]\s*\d{1,4}\b|[×x*]\s*\d{1,4}\s*$|\bamrap\b|内?尽可能多做"
)
_NON_EXERCISE = re.compile(
    r"\b(?:rest|breaks?|skip(?:ped)?|no|not|watch|video|demo|demonstration|explanation|lecture|"
    r"hydration|waiting|instructions?|discussion|review|theory)\b|^water$"
    r"|休息|喝水|补水|讲解|示范|观看|视频|跳过|暂停|取消|不做|未做|讲课|理论|等待|排队|讲评"
)
_MIXED = re.compile(r"\b(?:and|or|plus|then)\b|和|加上|然后|接着|以及|或")


def is_exercise_candidate(name: str) -> bool:
    """Filter non-work intervals and ambiguous labels before any fallback."""
    text = _DOSE.sub(" ", unicodedata.normalize("NFKC", name).casefold()).strip()
    return (
        any(c.isalpha() for c in text)
        and not _NON_EXERCISE.search(text)
        and not any(c in _SEPARATORS for c in text)
        and not _MIXED.search(text)
    )


def match_activity(name: str, template_code: str | None = None) -> str | None:
    """Match whole labels, using an explicitly linked assessment as a fallback."""
    text = unicodedata.normalize("NFKC", name).casefold()
    if code := _NAMES.get(normalize_name(text)):
        return code
    text = _DOSE.sub(" ", text)
    key = normalize_name(text)
    if code := _NAMES.get(key):
        return code
    # Bilingual labels such as "波比跳 (Burpee)" must agree in both languages.
    chinese = "".join(re.findall(r"[\u3400-\u9fff]", key))
    if chinese and chinese != key and (code := _NAMES.get(chinese)):
        other = _NAMES.get(re.sub(r"[\u3400-\u9fff/]", "", key))
        if other:
            return code if code == other else None
    if not is_exercise_candidate(text):
        return None
    for suffix in ("训练", "练习", "drills", "drill", "exercise", "workout", "training"):
        if key.endswith(suffix) and (code := _NAMES.get(key.removesuffix(suffix))):
            return code
    return _TEMPLATES.get(template_code)
