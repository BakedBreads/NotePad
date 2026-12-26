"""Makes the small reading models in app/reader/ from the ones PaddlePaddle publishes.

    pip install onnx pyyaml numpy
    python tools/pack-reader.py              all of them
    python tools/pack-reader.py latin thai   only these

Each model is cut down to the letters it needs, and its numbers are stored in half
the space. The phone unpacks them when it starts the model. When a model changes,
raise the folder from v1 to v2 (here, in reader-worker.js and in vercel.json), so
phones fetch the new one.
"""
import json
import sys
import urllib.request
from collections import Counter
from pathlib import Path

import numpy as np
import onnx
import yaml
from onnx import TensorProto, helper, numpy_helper

ROOT = Path(__file__).parent.parent
OUT = ROOT / 'app/reader/v1'
KEPT = ROOT / '.cache/reader'
SOURCE = 'https://huggingface.co/PaddlePaddle/{}_onnx/resolve/main/{}'
MODELS = {
    'lines': 'PP-OCRv6_tiny_det', 'latin': 'PP-OCRv6_small_rec', 'cjk': 'PP-OCRv6_small_rec', 'korean': 'korean_PP-OCRv5_mobile_rec',
    'arabic': 'arabic_PP-OCRv5_mobile_rec', 'cyrillic': 'cyrillic_PP-OCRv5_mobile_rec', 'thai': 'th_PP-OCRv5_mobile_rec',
    'greek': 'el_PP-OCRv5_mobile_rec',
}


def common_characters(most):
    """Chinese and Japanese characters used on food packs. With them, the Latin model can say "this is not Latin"."""
    names = json.loads((ROOT / 'app/data/ingredients.json').read_text('utf8'))['names']
    count = Counter(char for lang in ('ja', 'zh') for name in names[lang] for char in set(name) if ord(char) > 0x2E7F)
    return {char for char, _ in count.most_common(most)}


def is_latin(char):
    return len(char) == 1 and (ord(char) < 0x250 or 0x1E00 <= ord(char) < 0x1F00 or char in '–—‘’‚“”„†‡•·…‰′″‹›€™−≤≥●■▪◆○℃℮①②③④⑤αβγμω※')


def is_everyday_korean(char):
    if len(char) != 1:
        return False
    return len(char.encode('euc_kr', 'ignore')) == 2 if 0xAC00 <= ord(char) <= 0xD7A3 else True


def is_everyday_cjk(char, extra):
    """Characters in everyday use in mainland China, Taiwan, Hong Kong and Japan."""
    if ord(char[0]) < 0x2E80 or char in extra:
        return True
    big5 = char.encode('big5', 'ignore')
    jis = char.encode('shift_jis', 'ignore')
    return bool(char.encode('gb2312', 'ignore')) or b'\xa4\x40' <= big5 <= b'\xc6\x7e' or 0 < len(jis) and jis <= b'\x98\x72'


def fetch(model, file):
    path = KEPT / model / file
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(SOURCE.format(model, file), path)
    return path


def tables(graph):
    """Every stored table of numbers."""
    yield from graph.initializer
    for node in graph.node:
        if node.op_type == 'Constant':
            yield from (attribute.t for attribute in node.attribute if attribute.type == onnx.AttributeProto.TENSOR)


def keep_letters(graph, letters, wanted):
    """Leaves out the letters that are not wanted. The first answer means "no letter", the last one is a space."""
    size = len(letters) + 2
    keep = [0] + [i + 1 for i, letter in enumerate(letters) if wanted(letter)] + [size - 1]
    if len(keep) < size:
        cut = [table for table in tables(graph) if size in table.dims]
        assert cut, 'no table to cut'
        for table in cut:
            axis = list(table.dims).index(size)
            table.CopyFrom(numpy_helper.from_array(np.take(numpy_helper.to_array(table), keep, axis=axis), table.name))
        for output in graph.output:
            for dim in output.type.tensor_type.shape.dim:
                if dim.dim_value == size:
                    dim.dim_value = len(keep)
    return [letters[i - 1] for i in keep[1:-1]]


def drop_unused(graph):
    """Leaves out tables that no step looks at."""
    used = {name for node in graph.node for name in node.input} | {output.name for output in graph.output}
    kept = [table for table in graph.initializer if table.name in used]
    del graph.initializer[:]
    graph.initializer.extend(kept)


def halve(graph):
    """Stores large tables with 16 bits a number, and adds a step that unpacks them."""
    is_large = lambda table: table.data_type == TensorProto.FLOAT and np.prod(table.dims) > 64
    unpack, rest = [], []

    def add(name, table):
        unpack.append(helper.make_node('Cast', [f'{name}_half'], [name], to=TensorProto.FLOAT))
        return numpy_helper.from_array(numpy_helper.to_array(table).astype(np.float16), f'{name}_half')

    for table in graph.initializer:
        if is_large(table):
            table.CopyFrom(add(table.name, table))
    for node in graph.node:
        if node.op_type == 'Constant' and node.attribute[0].type == onnx.AttributeProto.TENSOR and is_large(node.attribute[0].t):
            graph.initializer.append(add(node.output[0], node.attribute[0].t))
        else:
            rest.append(node)
    del graph.node[:]
    graph.node.extend(unpack + rest)


def pack(name):
    source = MODELS[name]
    model = onnx.load(fetch(source, 'inference.onnx'))
    letters = yaml.safe_load(fetch(source, 'inference.yml').read_text('utf8'))['PostProcess'].get('character_dict')
    if letters:
        common = common_characters(700 if name == 'latin' else None) if name in ('latin', 'cjk') else set()
        wanted = {'latin': lambda char: is_latin(char) or char in common, 'cjk': lambda char: is_everyday_cjk(char, common), 'korean': is_everyday_korean}.get(name, lambda char: True)
        kept = keep_letters(model.graph, [str(letter) for letter in letters], wanted)
        (OUT / f'{name}.json').write_text(json.dumps(kept, ensure_ascii=False), 'utf8')
    del model.graph.value_info[:]
    model.ir_version = max(model.ir_version, 8)
    drop_unused(model.graph)
    halve(model.graph)
    onnx.checker.check_model(model)
    onnx.save(model, OUT / f'{name}.onnx')
    print(f'{name:11} {(OUT / f"{name}.onnx").stat().st_size / 1e6:5.1f} MB')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for wanted_name in sys.argv[1:] or MODELS:
        pack(wanted_name)
