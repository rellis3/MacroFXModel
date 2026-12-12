import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
import sys
from pathlib import Path
ME = Path(sys.argv.pop(1))
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parents[5] / "scripts" / "multiverse-engine"))
import common as C
C.OUT = ME
import stress_book
stress_book.main()
