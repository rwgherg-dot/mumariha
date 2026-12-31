# Sourced from build.sh. The ordinary build remains unchanged.
case "${2:-lake}" in
  player|issuer)
    sources=(android/codes/*.java)
    if [[ "$2" == player ]]; then
      sources+=(android/*.java)
      openssl base64 -d -A -in android/codes/public.txt -out "$out/assets/verify.der"
      package=ru.mumariha.player
      label="Озеро · Игрок"
      activity='<activity android:name="ru.mumariha.lake.Lake" android:exported="false" android:configChanges="screenSize|orientation|keyboardHidden|smallestScreenSize"/>'
    else
      openssl pkcs8 -topk8 -nocrypt -in "${ISSUER_KEY:?}" -outform DER -out "$out/assets/issuer.der"
      openssl pkey -in "$ISSUER_KEY" -pubout -outform DER | openssl base64 -A | cmp - android/codes/public.txt
      package=ru.mumariha.codes
      label="Мумариха · Коды"
      activity=""
    fi
    manifest="$out/AndroidManifest.xml"
    sed -e "s/package=\"ru.mumariha.lake\"/package=\"$package\"/" -e "s/Мумариха · Озеро/$label/" \
      -e "s#<activity android:name=\".Lake\"#$activity<activity android:name=\"ru.mumariha.lake.Panel\"#" android/AndroidManifest.xml > "$manifest"
    sed -i 's/versionCode="1"/versionCode="2"/;s/versionName="1.0"/versionName="1.1"/' "$manifest"
    if [[ "$2" == issuer ]]; then sed -i '/uses-permission/d' "$manifest"; fi
    ;;
  lake) ;;
  *) exit 2 ;;
esac
