#!/bin/bash
# fcam.sh uit fiets "pos" "doel" : fiets zonder renner
bash cam.sh $1 1300 900 "{fiets:'$2'}" fiets "$3" "$4" 1 "w.renner.groep.visible=false;w.stage.kamGroep.visible=false;w.flow.rook.visible=false;$5"
