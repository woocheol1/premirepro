#pragma once

#include <algorithm>
#include <cmath>

namespace tfagent::zoom {

enum class CurveMode {
    matched = 0,
    bezier = 1,
    linear = 2,
};

struct Timing {
    double start;
    double zoomInEnd;
    double holdEnd;
    double zoomOutEnd;
    bool zoomOut;
    CurveMode curveMode;
};

struct CropRect {
    double left;
    double top;
    double width;
    double height;
};

inline double clampUnit(const double value) {
    return std::clamp(value, 0.0, 1.0);
}

inline double bezierCoordinate(const double t, const double first, const double second) {
    const double inverse = 1.0 - t;
    return 3.0 * inverse * inverse * t * first + 3.0 * inverse * t * t * second + t * t * t;
}

inline double curveProgress(const double linearProgress, const CurveMode mode) {
    const double target = clampUnit(linearProgress);
    if (mode == CurveMode::linear) {
        return target;
    }
    if (mode == CurveMode::bezier) {
        return target * target * (3.0 - 2.0 * target);
    }
    constexpr double firstX = 0.19230648187611621;
    constexpr double firstY = 0.50378702462781844;
    constexpr double secondX = 0.19230648187611266;
    constexpr double secondY = 0.96184923397049793;
    double low = 0.0;
    double high = 1.0;
    for (int iteration = 0; iteration < 48; ++iteration) {
        const double midpoint = (low + high) * 0.5;
        if (bezierCoordinate(midpoint, firstX, secondX) < target) {
            low = midpoint;
        } else {
            high = midpoint;
        }
    }
    return bezierCoordinate((low + high) * 0.5, firstY, secondY);
}

inline double timelineProgress(const Timing& timing, const double timelinePosition) {
    if (timelinePosition <= timing.start) {
        return 0.0;
    }
    if (timelinePosition < timing.zoomInEnd) {
        const double duration = std::max(timing.zoomInEnd - timing.start, 1.0e-12);
        return curveProgress((timelinePosition - timing.start) / duration, timing.curveMode);
    }
    if (!timing.zoomOut || timelinePosition <= timing.holdEnd) {
        return 1.0;
    }
    if (timelinePosition < timing.zoomOutEnd) {
        const double duration = std::max(timing.zoomOutEnd - timing.holdEnd, 1.0e-12);
        return curveProgress((timing.zoomOutEnd - timelinePosition) / duration, timing.curveMode);
    }
    return 0.0;
}

inline CropRect cropRect(
    const int frameWidth,
    const int frameHeight,
    const double targetCenterX,
    const double targetCenterY,
    const double scaleFactor) {
    const double safeScale = std::max(scaleFactor, 1.0);
    const double cropWidth = static_cast<double>(frameWidth) / safeScale;
    const double cropHeight = static_cast<double>(frameHeight) / safeScale;
    const double centerX = clampUnit(targetCenterX) * static_cast<double>(frameWidth);
    const double centerY = clampUnit(targetCenterY) * static_cast<double>(frameHeight);
    const double maximumLeft = static_cast<double>(frameWidth) - cropWidth;
    const double maximumTop = static_cast<double>(frameHeight) - cropHeight;
    return {
        std::clamp(centerX - cropWidth * 0.5, 0.0, maximumLeft),
        std::clamp(centerY - cropHeight * 0.5, 0.0, maximumTop),
        cropWidth,
        cropHeight,
    };
}

}
