# assets/se/*.mp3|ogg|wav を assets/se/se_data.js にまとめる。
# file:// ではブラウザが音声ファイルを読み込めない（Web Audio用）ため、
# base64 文字列にして <script> で読めるようにする。
# SEを追加・差し替えたら実行する：python tools/pack_se.py
import base64, json, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
se_dir = root / "assets" / "se"
data = {}
for f in sorted(se_dir.iterdir()):
    if f.suffix.lower() in (".mp3", ".ogg", ".wav"):
        data[f.stem] = base64.b64encode(f.read_bytes()).decode("ascii")

out = se_dir / "se_data.js"
with open(out, "w", encoding="utf-8", newline="\n") as w:
    w.write("// 自動生成ファイル。手で編集しない（tools/pack_se.py で作り直す）\n")
    w.write("window.GAME_SE = " + json.dumps(data, indent=0) + ";\n")
print(f"{len(data)} files -> {out.relative_to(root)}")
