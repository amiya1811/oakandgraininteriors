import os
import re

with open('index.html', 'r', encoding='utf-8') as f:
    html = f.read()

with open('script.js', 'r', encoding='utf-8') as f:
    js = f.read()

ids_in_html = set(re.findall(r'id=["\']([a-zA-Z0-9_\-]+)["\']', html))
ids_in_js = re.findall(r"(?:getElementById|\$)\(['\"]#?([a-zA-Z0-9_\-]+)['\"]", js)

missing = [i for i in set(ids_in_js) if i not in ids_in_html]
print(f"Total IDs checked from JS: {len(set(ids_in_js))}")
print(f"Missing IDs: {missing}")

img_refs = re.findall(r'images/[a-zA-Z0-9_\-\.]+', html) + re.findall(r'images/[a-zA-Z0-9_\-\.]+', js)
missing_imgs = [img for img in set(img_refs) if not os.path.exists(img)]
print(f"Total image references checked: {len(set(img_refs))}")
print(f"Missing images on disk: {missing_imgs}")
