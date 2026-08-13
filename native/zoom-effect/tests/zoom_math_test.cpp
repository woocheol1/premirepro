#include "../zoom_math.hpp"

#include <cmath>
#include <cstdlib>
#include <iostream>

namespace {

void expectNear(const double actual, const double expected, const double tolerance, const char* label) {
    if (std::abs(actual - expected) <= tolerance) {
        return;
    }
    std::cerr << label << ": expected " << expected << ", got " << actual << '\n';
    std::exit(EXIT_FAILURE);
}

void expectTrue(const bool condition, const char* label) {
    if (condition) {
        return;
    }
    std::cerr << label << '\n';
    std::exit(EXIT_FAILURE);
}

}

int main() {
    using tfagent::zoom::CropRect;
    using tfagent::zoom::CurveMode;
    using tfagent::zoom::Timing;

    expectNear(tfagent::zoom::curveProgress(0.0, CurveMode::matched), 0.0, 1.0e-9, "curve start");
    expectNear(tfagent::zoom::curveProgress(0.10, CurveMode::matched), 0.29286157074216396, 1.0e-8, "curve at 10 percent");
    expectNear(tfagent::zoom::curveProgress(0.25, CurveMode::matched), 0.6451760106166019, 1.0e-8, "curve at 25 percent");
    expectNear(tfagent::zoom::curveProgress(0.50, CurveMode::matched), 0.8831622543954499, 1.0e-8, "curve at 50 percent");
    expectNear(tfagent::zoom::curveProgress(0.75, CurveMode::matched), 0.9703634664279894, 1.0e-8, "curve at 75 percent");
    expectNear(tfagent::zoom::curveProgress(1.0, CurveMode::matched), 1.0, 1.0e-9, "curve end");
    expectNear(tfagent::zoom::curveProgress(0.25, CurveMode::bezier), 0.15625, 1.0e-9, "bezier at 25 percent");
    expectNear(tfagent::zoom::curveProgress(0.25, CurveMode::linear), 0.25, 1.0e-9, "linear at 25 percent");

    const Timing zoomOutTiming{0.25, 0.30, 0.40, 0.45, true, CurveMode::matched};
    expectNear(tfagent::zoom::timelineProgress(zoomOutTiming, 0.20), 0.0, 1.0e-9, "before zoom");
    expectNear(tfagent::zoom::timelineProgress(zoomOutTiming, 0.275), 0.8831622543954499, 1.0e-8, "zoom in midpoint");
    expectNear(tfagent::zoom::timelineProgress(zoomOutTiming, 0.35), 1.0, 1.0e-9, "zoom hold");
    expectNear(tfagent::zoom::timelineProgress(zoomOutTiming, 0.425), 0.8831622543954499, 1.0e-8, "zoom out midpoint");
    expectNear(tfagent::zoom::timelineProgress(zoomOutTiming, 0.50), 0.0, 1.0e-9, "after zoom out");

    const Timing zoomInTiming{0.25, 0.30, 0.30, 0.30, false, CurveMode::matched};
    expectNear(tfagent::zoom::timelineProgress(zoomInTiming, 0.50), 1.0, 1.0e-9, "zoom in remains applied");

    const CropRect crop = tfagent::zoom::cropRect(1920, 1080, 0.70, 0.20, 1.50);
    expectNear(crop.left, 640.0, 1.0e-9, "crop right clamp");
    expectNear(crop.top, 0.0, 1.0e-9, "crop top clamp");
    expectNear(crop.width, 1280.0, 1.0e-9, "crop width");
    expectNear(crop.height, 720.0, 1.0e-9, "crop height");
    expectTrue(crop.left >= 0.0 && crop.left + crop.width <= 1920.0, "crop stays inside horizontal bounds");
    expectTrue(crop.top >= 0.0 && crop.top + crop.height <= 1080.0, "crop stays inside vertical bounds");

    std::cout << "zoom_math_test: PASS\n";
    return EXIT_SUCCESS;
}
