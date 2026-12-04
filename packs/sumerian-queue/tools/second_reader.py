"""Second reader for this queue. See ../SECOND-READER.md.

    python3 -I tools/second_reader.py passages <batch>              what to read blind
    python3 -I tools/second_reader.py seal <reviews/batch/folder>   lock blind.jsonl, then show the draft
"""
import importlib.util, os, sys

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('pack_score', os.path.join(PACK, 'score.py'))
score = importlib.util.module_from_spec(spec)
spec.loader.exec_module(score)

if __name__ == '__main__':
    score.second.cli(score.ADAPTER, sys.argv)
