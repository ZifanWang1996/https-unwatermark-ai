// Minimal C interface to OpenCV's Telea photo repair.
#include <opencv2/core.hpp>
#include <opencv2/photo.hpp>
#include <emscripten/emscripten.h>

extern "C" EMSCRIPTEN_KEEPALIVE int telea(unsigned char* rgb, unsigned char* mask, unsigned char* output, int width, int height) {
    if (!rgb || !mask || !output || width <= 0 || height <= 0) return 0;
    try {
        cv::Mat source(height, width, CV_8UC3, rgb);
        cv::Mat selection(height, width, CV_8UC1, mask);
        cv::Mat destination(height, width, CV_8UC3, output);
        cv::inpaint(source, selection, destination, 3, cv::INPAINT_TELEA);
        return 1;
    } catch (...) { return 0; }
}
