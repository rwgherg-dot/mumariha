#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${BT:?Android build-tools 34}" "${PLATFORM:?android.jar}" "${KEYSTORE:?}" "${KS_PASS:?}"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
mkdir -p "$out"/{classes,res/drawable,assets/web}
cp offline/icon-192.png "$out/res/drawable/lake.png"
manifest=android/AndroidManifest.xml
sources=(android/*.java)
source android/codes/variants.sh
if [[ "${2:-lake}" != issuer ]]; then
cp android/ui/* "$out/assets/"
python3 - "$out/assets" <<'PY'
import sys,subprocess,json,hashlib,pathlib,shutil
root=pathlib.Path(sys.argv[1])
files={'revision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()}
for p in subprocess.check_output(['git','ls-files','index.html','03-game.js','bay.svg',':(glob)*.css','js/*.js','assets','offline/access.js'],text=True).splitlines():
    dest=root/'web'/p
    dest.parent.mkdir(exist_ok=True,parents=True)
    shutil.copyfile(p,dest)
    data=dest.read_bytes()
    files[p]=hashlib.sha1(b'blob %d\0'%len(data)+data).hexdigest()
(root/'base.json').write_text(json.dumps(files))
PY
fi
"$BT/aapt" package -f -M "$manifest" -S "$out/res" -A "$out/assets" -I "$PLATFORM" -F "$out/app.apk"
if [[ -n "${ECJ:-}" ]]; then compiler=(java -jar "$ECJ" -8 -proc:none); else compiler=(javac -source 8 -target 8); fi
"${compiler[@]}" -encoding UTF-8 -classpath "$PLATFORM" -d "$out/classes" "${sources[@]}"
"$BT/d8" --min-api 26 --lib "$PLATFORM" --output "$out" "$out"/classes/ru/mumariha/lake/*.class
(cd "$out"; "$BT/aapt" add app.apk classes.dex)
"$BT/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$1" "$out/aligned.apk"
"$BT/apksigner" verify "$1"
