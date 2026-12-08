#!/usr/bin/env python3
"""
预生成 EnglishBuddy 高清离线音频包（基于 Microsoft Edge Neural TTS）

四拍全部统一使用单一双语神经模型 en-US-AvaMultilingualNeural，确保 100% 同一说话人音色：
- 26 字母：使用句首教学语境 "E! As in elephant." + WordBoundary 时间戳 + ffmpeg atrim 精准切音，
  语调明亮清晰、响度与整词自然一致，彻底避免句尾下沉气声与外语误判
- 短英文词（<=3 字母，如 hi/no/OK/a/I）：使用 "Hi! In English." 切出首词，确保锁定纯正美音
- 普通英文词与中文释义：同一模型直接合成

用法:
  uv run --no-project --python 3.12 --with edge-tts scripts/generate-audio-pack.py --sample --force
  uv run --no-project --python 3.12 --with edge-tts scripts/generate-audio-pack.py --all
"""
import argparse
import asyncio
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
KEBIAO_JSON = ROOT / "src" / "data" / "kebiao-2022-level2.json"
OUT_DIR = ROOT / "public" / "audio"

VOICE = "en-US-AvaMultilingualNeural"
RATE_WORD = "-8%"
RATE_LETTER = "-8%"
RATE_ZH = "-4%"

LETTER_EXEMPLARS: dict[str, str] = {
    "A": "apple",
    "B": "ball",
    "C": "cat",
    "D": "dog",
    "E": "elephant",
    "F": "fish",
    "G": "girl",
    "H": "hat",
    "I": "ice",
    "J": "juice",
    "K": "kite",
    "L": "lion",
    "M": "milk",
    "N": "nose",
    "O": "orange",
    "P": "pen",
    "Q": "queen",
    "R": "red",
    "S": "sun",
    "T": "tiger",
    "U": "umbrella",
    "V": "van",
    "W": "water",
    "X": "box",
    "Y": "yellow",
    "Z": "zoo",
}

EXTRA_SAMPLE_WORDS = {"apple", "ice cream", "o'clock", "basketball", "elephant"}


def word_slug(text: str) -> str:
    s = text.strip().lower()
    s = s.replace("'", "_apos_")
    s = re.sub(r"\s+", "_", s)
    s = re.sub(r"[^a-z0-9_]", "", s)
    return s


def load_kebiao_words(sample_only: bool) -> list[dict[str, str]]:
    data = json.loads(KEBIAO_JSON.read_text(encoding="utf-8"))
    words: list[dict[str, str]] = []
    seen: set[str] = set()
    for unit in data["units"]:
        for item in unit["words"]:
            en = item["en"]
            zh = item["zh"]
            if sample_only and unit["id"] != "greetings" and en not in EXTRA_SAMPLE_WORDS:
                continue
            key = f"{en}||{zh}"
            if key in seen:
                continue
            seen.add(key)
            words.append({"en": en, "zh": zh, "unit": unit["id"]})
    return words


async def synth_plain(
    sem: asyncio.Semaphore,
    text: str,
    dest: Path,
    rate: str,
    force: bool,
) -> bool:
    if dest.exists() and dest.stat().st_size > 200 and not force:
        return True
    dest.parent.mkdir(parents=True, exist_ok=True)
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=VOICE, rate=rate)
                await comm.save(str(dest))
                if dest.exists() and dest.stat().st_size > 200:
                    return True
            except Exception as exc:
                if attempt == 2:
                    print(f"[FAIL] {dest.name} ({text!r}): {exc}")
                    return False
                await asyncio.sleep(0.8 * (attempt + 1))
    return False


async def synth_leading_sliced(
    sem: asyncio.Semaphore,
    prompt: str,
    dest: Path,
    rate: str,
    force: bool,
) -> bool:
    """用句首完整英文语境合成并精准切出首词/首字母（语调明亮、与整词同人同响度）"""
    if dest.exists() and dest.stat().st_size > 200 and not force:
        return True
    dest.parent.mkdir(parents=True, exist_ok=True)

    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(
                    text=prompt,
                    voice=VOICE,
                    rate=rate,
                    boundary="WordBoundary",
                )
                audio_chunks: list[bytes] = []
                bounds: list[tuple[str, float, float]] = []
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        audio_chunks.append(chunk["data"])
                    elif chunk["type"] == "WordBoundary":
                        bounds.append(
                            (
                                chunk["text"],
                                chunk["offset"] / 1e7,
                                chunk["duration"] / 1e7,
                            )
                        )

                if not audio_chunks or len(bounds) < 2:
                    raise RuntimeError(f"WordBoundary 缺失: {bounds}")

                t0 = bounds[0][1]
                dur = bounds[0][2]
                next_start = bounds[1][1]

                cut_start = max(0.0, t0 - 0.04)
                cut_end = min(next_start - 0.04, t0 + dur + 0.16)
                if cut_end <= cut_start + 0.12:
                    cut_end = min(next_start - 0.015, t0 + dur + 0.08)
                cut_dur = cut_end - cut_start
                fade_out_start = max(0.05, cut_dur - 0.025)

                with tempfile.NamedTemporaryFile(suffix=".mp3", delete=True) as tmp:
                    tmp.write(b"".join(audio_chunks))
                    tmp.flush()
                    af = (
                        f"atrim=start={cut_start:.4f}:duration={cut_dur:.4f},"
                        f"asetpts=PTS-STARTPTS,"
                        f"afade=t=in:st=0:d=0.01,"
                        f"afade=t=out:st={fade_out_start:.4f}:d=0.025"
                    )
                    cmd = [
                        "ffmpeg",
                        "-y",
                        "-loglevel",
                        "error",
                        "-i",
                        tmp.name,
                        "-af",
                        af,
                        "-c:a",
                        "libmp3lame",
                        "-b:a",
                        "48k",
                        "-ar",
                        "24000",
                        "-ac",
                        "1",
                        str(dest),
                    ]
                    subprocess.run(cmd, check=True)

                if dest.exists() and dest.stat().st_size > 200:
                    return True
            except Exception as exc:
                if attempt == 2:
                    print(f"[FAIL SLICE] {dest.name} ({prompt!r}): {exc}")
                    return False
                await asyncio.sleep(0.8 * (attempt + 1))
    return False


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample", action="store_true", help="仅生成 26 字母 + 首批试听词")
    parser.add_argument("--all", action="store_true", help="生成全部 26 字母 + 583 课标词")
    parser.add_argument("--force", action="store_true", help="覆盖已存在的音频文件")
    args = parser.parse_args()

    sample_only = not args.all
    words = load_kebiao_words(sample_only=sample_only)
    print(f"统一声线: {VOICE} | 准备生成 26 字母 + {len(words)} 个单词（四拍同人）")

    sem = asyncio.Semaphore(5)
    tasks: list[asyncio.Task[bool]] = []

    letters_dir = OUT_DIR / "letters"
    en_dir = OUT_DIR / "words"
    zh_dir = OUT_DIR / "zh"

    for ch, ex in LETTER_EXEMPLARS.items():
        prompt = f"{ch}! As in {ex}."
        tasks.append(
            asyncio.create_task(
                synth_leading_sliced(
                    sem, prompt, letters_dir / f"{ch.lower()}.mp3", RATE_LETTER, args.force
                )
            )
        )

    for w in words:
        slug = word_slug(w["en"])
        en_text = w["en"].strip()
        # 3 字母以内短词（如 hi/no/OK/yes/a/I）加英文语境切首词，避免多语模型误判语种
        if " " not in en_text and len(en_text) <= 3:
            tasks.append(
                asyncio.create_task(
                    synth_leading_sliced(
                        sem,
                        f"{en_text}! In English.",
                        en_dir / f"{slug}.mp3",
                        RATE_WORD,
                        args.force,
                    )
                )
            )
        else:
            tasks.append(
                asyncio.create_task(
                    synth_plain(sem, en_text, en_dir / f"{slug}.mp3", RATE_WORD, args.force)
                )
            )

        zh_spoken = w["zh"].replace("；", "，")
        tasks.append(
            asyncio.create_task(
                synth_plain(sem, zh_spoken, zh_dir / f"{slug}.mp3", RATE_ZH, args.force)
            )
        )

    results = await asyncio.gather(*tasks)
    ok_count = sum(1 for r in results if r)
    print(f"合成完成: {ok_count}/{len(results)} 条音频成功")

    letters_ready = sorted(p.stem for p in letters_dir.glob("*.mp3") if p.stat().st_size > 200)
    en_ready = sorted(p.stem for p in en_dir.glob("*.mp3") if p.stat().st_size > 200)
    zh_ready = sorted(p.stem for p in zh_dir.glob("*.mp3") if p.stat().st_size > 200)

    manifest = {
        "version": int(time.time()),
        "voice": VOICE,
        "letters": letters_ready,
        "words": en_ready,
        "zh": zh_ready,
    }
    manifest_path = OUT_DIR / "manifest.json"
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    total_kb = sum(p.stat().st_size for p in OUT_DIR.rglob("*.mp3")) / 1024
    print(
        f"清单已写入 {manifest_path.relative_to(ROOT)}："
        f"{len(letters_ready)} 字母，{len(en_ready)} 英文词，{len(zh_ready)} 中文义，总大小 {total_kb:.1f} KB"
    )


if __name__ == "__main__":
    asyncio.run(main())
