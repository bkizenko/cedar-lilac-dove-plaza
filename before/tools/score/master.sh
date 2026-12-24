n=$1; I=$(ffmpeg -hide_banner -i out/${n}_raw.wav -af ebur128 -f null - 2>&1 | grep -E "^\s+I:" | tail -1 | awk '{print $2}'); g=$(python3 -c "print(round(-17-($I),2))")
ffmpeg -loglevel error -y -i out/${n}_raw.wav -af "volume=${g}dB,alimiter=limit=0.89:level=false:attack=8:release=120" -ar 44100 -c:a pcm_s16le out/$n.wav
ffmpeg -loglevel error -y -i out/$n.wav -c:a libmp3lame -q:a 2 -metadata title="$n" -metadata album="Hearthwild Original Score" out/$n.mp3
echo "$n $(ffmpeg -hide_banner -i out/$n.mp3 -af ebur128=peak=true -f null - 2>&1 | grep -E '^\s+(I|LRA|Peak):' | tail -3 | tr -s ' \n' ' ')"
