cd /home/claude/build/frames; for i in 0 1; do python3 - $i "$@" <<'E' &
import sys; i=int(sys.argv[1]); sys.path.insert(0,'.'); import numba; numba.set_num_threads(1)
import frame,json
F=[f for f in json.load(open(frame.A+'data/fietsen.json')) if len(sys.argv)<3 or any(q in f['id'] for q in sys.argv[2:])]
for f in F[i::2]:
    try: print(f['id'],frame.maat(f),frame.bouw(f),flush=True)
    except Exception as e: print('FOUT',f['id'],repr(e),flush=True)
E
done; wait
