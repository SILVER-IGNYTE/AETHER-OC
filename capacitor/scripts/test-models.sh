#!/usr/bin/env bash
# Optional test fixtures only. The game manages its own models in browser storage.
set -eu
for name in Xenova/all-MiniLM-L6-v2 Xenova/resnet-18; do
  if [ "$name" = Xenova/resnet-18 ]; then
    files="preprocessor_config.json"
  else
    files="tokenizer_config.json tokenizer.json"
  fi
  mkdir -p "scratch/hf/$name/onnx"
  for file in config.json $files onnx/model_quantized.onnx; do
    dest="scratch/hf/$name/$file"
    if [ ! -s "$dest" ]; then
      curl --fail --location --retry 2 "https://huggingface.co/$name/resolve/main/$file" -o "$dest.tmp"
      mv "$dest.tmp" "$dest"
    fi
  done
done
