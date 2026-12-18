#!/bin/sh
# Rust core をビルドし、Swift バインディングを app/Generated に生成する
set -eu
cd "$(dirname "$0")/../core"

cargo build --release
for target in aarch64-apple-ios aarch64-apple-ios-sim; do
  if rustup target list --installed | grep -qx "$target"; then
    cargo build --release --target "$target"
  else
    echo "skip $target (rustup target add $target で追加)"
  fi
done

out=../app/Generated
mkdir -p "$out"
cargo run --release --bin uniffi-bindgen -- generate \
  --library target/release/libsurechigai_core.a --language swift --out-dir "$out"
mv "$out/surechigai_coreFFI.modulemap" "$out/module.modulemap"

cd ../app
# XcodeGen は include 先が無いと失敗する。署名しないビルドとテストは中身が空でよい
[ -f local.yml ] || echo '{}' > local.yml
xcodegen generate
