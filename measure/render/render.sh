# Render page/carnation.json's songs with a build (pub or new) - into out/carnation-<build>-<song>-stream.wav
R=$(dirname $0); B=$1; cd $R
pkill -f "node server.mjs"; (node server.mjs > server.log 2>&1 &); sleep 1
P=$(mktemp -d $R/chrome.XXXX)
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --user-data-dir=$P "http://localhost:8768/page/carnation.html?build=$B" >/dev/null 2>&1 & CH=$!
for i in $(seq 1 400); do pgrep -f "node server.mjs" >/dev/null || break; sleep 1; done
kill $CH 2>/dev/null; rm -rf $P; echo "== $B"; cat server.log
