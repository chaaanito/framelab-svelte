#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p vendor models
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
npm install --prefix "$work" --no-audit --no-fund --ignore-scripts --no-package-lock @mediapipe/tasks-vision@0.10.21
pkg="$work/node_modules/@mediapipe/tasks-vision"
cp "$pkg/vision_bundle.mjs" vendor/
cp -R "$pkg/wasm" vendor/
for f in LICENSE LICENSE.txt NOTICE README.md; do if [ -f "$pkg/$f" ]; then cp "$pkg/$f" vendor/; fi; done
curl -fL --retry 3 -o models/selfie_segmenter_landscape.tflite https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/1/selfie_segmenter_landscape.tflite
curl -fL --retry 3 -o models/gesture_recognizer.task https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task
