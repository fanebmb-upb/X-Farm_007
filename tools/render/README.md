# Rendered pictures

These Blender (Cycles) scripts produce everything in `public/media`. They are not part of the website build.

```bash
pip install bpy cairocffi pillow fonttools brotli
cd tools/render
# Archivo.ttf: a static instance (weight 640, width 112) of app/fonts/archivo-latin.woff2, used on the device screens
python3 scenes.py final hero hero-tall soil drop light climate flow dawn noon dusk night lamps
python3 seq.py node        # also: flow, climate
python3 pots.py            # 15 crops, 3 growth stages
python3 export.py          # writes the WebP files and lib/device-anchors.json
```

- `kit.py`: modelling, material, light and camera helpers
- `devices.py`: Node, Flow and Climate
- `nature.py`: crops, fruit and soil
- `house.py`: the greenhouse

`scenes.py draft <name>` gives a quick small preview.
