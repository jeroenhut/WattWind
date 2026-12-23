# laadt het MakeHuman-net + rig uit build/lijf (zonder opnieuw in te pakken)
import sys,os; sys.path.insert(0,'/home/claude/build/lijf'); os.chdir('/home/claude/build/lijf')
src=open('pak.py').read().split('# --- haar, wenkbrauwen')[0]; exec(src); os.chdir('/home/claude/build/atlas')
