#!/usr/bin/env bash
# Regenerates the checked-in runtime with OpenCV 4.11.0 and Emscripten 4.0.11.
# Usage: bash scripts/build-telea.sh /path/to/opencv-4.11.0 (with emsdk activated and cmake/ninja on PATH)
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
src="$(cd "$1" && pwd)"
build="$root/.cache/telea-build"
out="$root/public/runtime/telea"
mkdir -p "$out"
emcmake cmake -S "$src" -B "$build" -G Ninja \
  -DCMAKE_BUILD_TYPE=MinSizeRel -DCMAKE_CXX_FLAGS='-fexceptions -ffunction-sections -fdata-sections' \
  -DBUILD_LIST=photo -DBUILD_SHARED_LIBS=OFF -DBUILD_TESTS=OFF -DBUILD_PERF_TESTS=OFF \
  -DBUILD_EXAMPLES=OFF -DBUILD_DOCS=OFF -DBUILD_opencv_apps=OFF -DBUILD_JAVA=OFF \
  -DWITH_IPP=OFF -DWITH_ITT=OFF -DWITH_OPENCL=OFF -DWITH_PTHREADS_PF=OFF \
  -DWITH_ADE=OFF -DWITH_LAPACK=OFF -DWITH_EIGEN=OFF -DCV_DISABLE_OPTIMIZATION=ON
cmake --build "$build" --target opencv_photo --parallel 4
em++ "$root/scripts/telea.cpp" -std=c++17 -Oz -fexceptions \
  -I"$build" -I"$src/modules/core/include" -I"$src/modules/photo/include" -I"$src/modules/imgproc/include" \
  "$build/lib/libopencv_photo.a" "$build/lib/libopencv_imgproc.a" "$build/lib/libopencv_core.a" \
  -sENVIRONMENT=worker -sMODULARIZE=1 -sEXPORT_NAME=createTelea -sALLOW_MEMORY_GROWTH=1 \
  -sEXPORTED_FUNCTIONS='["_telea","_malloc","_free"]' -sEXPORTED_RUNTIME_METHODS='["HEAPU8"]' -sFILESYSTEM=0 \
  -o "$out/opencv.js"
cp "$src/LICENSE" "$out/OpenCV-LICENSE.txt"
