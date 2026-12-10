"""Rasterize the existing vector mark for native splash screens (not app icons).

Requires ReportLab, Pillow, and Poppler's pdftoppm. These are asset-authoring
utilities only; neither app builds nor runtime depend on Python/Poppler.
"""
import io
import json
import re
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageOps
from reportlab.pdfgen import canvas

root = Path(__file__).resolve().parents[1]
config = json.loads((root / 'app/startup/startupConfig.json').read_text())
parts = iter(re.findall(r'[MLCZ]|-?\d+(?:\.\d+)?', config['path']))
with tempfile.TemporaryDirectory() as directory:
    pdf = Path(directory) / 'mark.pdf'
    output = canvas.Canvas(str(pdf), pagesize=(784, 784))
    output.translate(136, 644)
    output.scale(1, -1)
    vector = output.beginPath()
    for command in parts:
        if command in ('M', 'L'):
            point = [float(next(parts)) for _ in range(2)]
            (vector.moveTo if command == 'M' else vector.lineTo)(*point)
        elif command == 'C':
            vector.curveTo(*[float(next(parts)) for _ in range(6)])
        elif command == 'Z':
            vector.close()
        else:
            raise ValueError(f'Unsupported path command: {command}')
    output.setFillColorRGB(0, 0, 0)
    output.drawPath(vector, fill=1, stroke=0)
    output.save()
    result = subprocess.run(['pdftoppm', '-png', '-singlefile', '-scale-to', '1568', str(pdf)], check=True, capture_output=True)
    # The monochrome vector's antialiased coverage becomes transparent alpha.
    coverage = ImageOps.invert(Image.open(io.BytesIO(result.stdout)).convert('L'))
    for mode in ('light', 'dark'):
        image = Image.new('RGBA', coverage.size, config[mode]['text'])
        image.putalpha(coverage)
        image.save(root / config[mode]['image'])
