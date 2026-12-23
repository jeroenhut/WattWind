#!/bin/bash
# scen.sh naam breedte hoogte js
python3 shot.py "http://127.0.0.1:8123/app/index.html?stil&raster=${R:-licht}" $1 $2 $3 "(async()=>{const w=window.__w;$4})()" 2>&1 | grep -v -E "agent-proxy|accounts.google|If a host|Allowed domains|Use the Read|common.glb"
