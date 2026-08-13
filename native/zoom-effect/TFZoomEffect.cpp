#include "PrSDKEffect.h"
#include "PrSDKPixelFormat.h"

#include "zoom_math.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace {

#pragma pack(push, 1)
struct ZoomSpecs {
    float mode;
    float curveMode;
    float startPercent;
    float zoomInEndPercent;
    float holdEndPercent;
    float zoomOutEndPercent;
    float targetXPercent;
    float targetYPercent;
    float scalePercent;
    float shutterAngle;
    float zoomInFrames;
    float zoomOutFrames;
};
#pragma pack(pop)

struct ViewSample {
    double left;
    double top;
    double inverseScale;
};

constexpr int maximumSamples = 8;

ZoomSpecs defaultSpecs() {
    return {0.0F, 0.0F, 0.0F, 10.0F, 10.0F, 10.0F, 50.0F, 50.0F, 150.0F, 180.0F, 15.0F, 15.0F};
}

short initializeSpecs(VideoHandle data) {
    if (data == nullptr || *data == nullptr || (*data)->piSuites == nullptr || (*data)->piSuites->memFuncs == nullptr) {
        return fsUnsupported;
    }
    if ((*data)->specsHandle == nullptr) {
        (*data)->specsHandle = (*data)->piSuites->memFuncs->newHandleClear(sizeof(ZoomSpecs));
    }
    if ((*data)->specsHandle == nullptr || *(*data)->specsHandle == nullptr) {
        return fsUnsupported;
    }
    (*data)->piSuites->memFuncs->lockHandle((*data)->specsHandle);
    *reinterpret_cast<ZoomSpecs*>(*(*data)->specsHandle) = defaultSpecs();
    (*data)->piSuites->memFuncs->unlockHandle((*data)->specsHandle);
    return fsNoErr;
}

ZoomSpecs readSpecs(VideoHandle data) {
    ZoomSpecs specs = defaultSpecs();
    if ((*data)->specsHandle == nullptr || *(*data)->specsHandle == nullptr) {
        return specs;
    }
    (*data)->piSuites->memFuncs->lockHandle((*data)->specsHandle);
    specs = *reinterpret_cast<const ZoomSpecs*>(*(*data)->specsHandle);
    (*data)->piSuites->memFuncs->unlockHandle((*data)->specsHandle);
    return specs;
}

tfagent::zoom::Timing timingFrom(const ZoomSpecs& specs) {
    const double start = tfagent::zoom::clampUnit(specs.startPercent / 100.0);
    const double zoomInEnd = std::clamp(static_cast<double>(specs.zoomInEndPercent) / 100.0, start, 1.0);
    const double holdEnd = std::clamp(static_cast<double>(specs.holdEndPercent) / 100.0, zoomInEnd, 1.0);
    const double zoomOutEnd = std::clamp(static_cast<double>(specs.zoomOutEndPercent) / 100.0, holdEnd, 1.0);
    const int curveMode = std::clamp(static_cast<int>(std::lround(specs.curveMode)), 0, 2);
    return {
        start,
        zoomInEnd,
        holdEnd,
        zoomOutEnd,
        specs.mode >= 0.5F,
        static_cast<tfagent::zoom::CurveMode>(curveMode),
    };
}

double normalizedFrameStep(const ZoomSpecs& specs, const tfagent::zoom::Timing& timing, const double position) {
    if (position >= timing.start && position <= timing.zoomInEnd) {
        return (timing.zoomInEnd - timing.start) / std::max(static_cast<double>(specs.zoomInFrames), 1.0);
    }
    if (timing.zoomOut && position >= timing.holdEnd && position <= timing.zoomOutEnd) {
        return (timing.zoomOutEnd - timing.holdEnd) / std::max(static_cast<double>(specs.zoomOutFrames), 1.0);
    }
    return 0.0;
}

std::uint8_t bilinearChannel(
    const char* source,
    const int rowBytes,
    const int width,
    const int height,
    const double sourceX,
    const double sourceY,
    const int channel) {
    const double clampedX = std::clamp(sourceX, 0.0, static_cast<double>(width - 1));
    const double clampedY = std::clamp(sourceY, 0.0, static_cast<double>(height - 1));
    const int x0 = static_cast<int>(std::floor(clampedX));
    const int y0 = static_cast<int>(std::floor(clampedY));
    const int x1 = std::min(x0 + 1, width - 1);
    const int y1 = std::min(y0 + 1, height - 1);
    const double weightX = clampedX - static_cast<double>(x0);
    const double weightY = clampedY - static_cast<double>(y0);
    const auto* row0 = reinterpret_cast<const std::uint8_t*>(source + y0 * rowBytes);
    const auto* row1 = reinterpret_cast<const std::uint8_t*>(source + y1 * rowBytes);
    const double top = row0[x0 * 4 + channel] * (1.0 - weightX) + row0[x1 * 4 + channel] * weightX;
    const double bottom = row1[x0 * 4 + channel] * (1.0 - weightX) + row1[x1 * 4 + channel] * weightX;
    return static_cast<std::uint8_t>(std::clamp(std::lround(top * (1.0 - weightY) + bottom * weightY), 0L, 255L));
}

short render(VideoHandle data) {
    if (data == nullptr || *data == nullptr || (*data)->source == nullptr || (*data)->destination == nullptr ||
        (*data)->piSuites == nullptr || (*data)->piSuites->ppixFuncs == nullptr || (*data)->piSuites->memFuncs == nullptr) {
        return fsUnsupported;
    }
    auto* ppix = (*data)->piSuites->ppixFuncs;
    prRect bounds{};
    ppix->ppixGetBounds((*data)->destination, &bounds);
    const int width = bounds.right - bounds.left;
    const int height = bounds.bottom - bounds.top;
    if (width <= 0 || height <= 0 || (*data)->total <= 0) {
        return fsUnsupported;
    }
    const ZoomSpecs specs = readSpecs(data);
    const tfagent::zoom::Timing timing = timingFrom(specs);
    const double position = tfagent::zoom::clampUnit(static_cast<double>((*data)->part) / static_cast<double>((*data)->total));
    const double frameStep = normalizedFrameStep(specs, timing, position);
    const double shutter = std::clamp(static_cast<double>(specs.shutterAngle), 0.0, 360.0);
    const int sampleCount = frameStep > 0.0 ? std::clamp(static_cast<int>(std::ceil(shutter / 45.0)), 1, maximumSamples) : 1;
    std::array<ViewSample, maximumSamples> samples{};
    const double targetScale = std::clamp(static_cast<double>(specs.scalePercent), 100.0, 2000.0) / 100.0;
    for (int sampleIndex = 0; sampleIndex < sampleCount; ++sampleIndex) {
        const double sampleUnit = sampleCount == 1 ? 0.0 : static_cast<double>(sampleIndex) / static_cast<double>(sampleCount - 1) - 0.5;
        const double samplePosition = position + sampleUnit * frameStep * shutter / 360.0;
        const double progress = tfagent::zoom::timelineProgress(timing, samplePosition);
        const double scale = 1.0 + (targetScale - 1.0) * progress;
        const tfagent::zoom::CropRect crop = tfagent::zoom::cropRect(
            width,
            height,
            static_cast<double>(specs.targetXPercent) / 100.0,
            static_cast<double>(specs.targetYPercent) / 100.0,
            scale);
        samples[sampleIndex] = {crop.left, crop.top, 1.0 / scale};
    }
    ppix->ppixLockPixels((*data)->source);
    ppix->ppixLockPixels((*data)->destination);
    const char* source = ppix->ppixGetPixels((*data)->source);
    char* destination = ppix->ppixGetPixels((*data)->destination);
    const int sourceRowBytes = ppix->ppixGetRowbytes((*data)->source);
    const int destinationRowBytes = ppix->ppixGetRowbytes((*data)->destination);
    if (source == nullptr || destination == nullptr) {
        ppix->ppixUnlockPixels((*data)->destination);
        ppix->ppixUnlockPixels((*data)->source);
        return fsUnsupported;
    }
    for (int y = 0; y < height; ++y) {
        auto* destinationRow = reinterpret_cast<std::uint8_t*>(destination + y * destinationRowBytes);
        for (int x = 0; x < width; ++x) {
            std::array<unsigned int, 4> totals{};
            for (int sampleIndex = 0; sampleIndex < sampleCount; ++sampleIndex) {
                const ViewSample& sample = samples[sampleIndex];
                const double sourceX = sample.left + (static_cast<double>(x) + 0.5) * sample.inverseScale - 0.5;
                const double sourceY = sample.top + (static_cast<double>(y) + 0.5) * sample.inverseScale - 0.5;
                for (int channel = 0; channel < 4; ++channel) {
                    totals[channel] += bilinearChannel(source, sourceRowBytes, width, height, sourceX, sourceY, channel);
                }
            }
            for (int channel = 0; channel < 4; ++channel) {
                destinationRow[x * 4 + channel] = static_cast<std::uint8_t>(totals[channel] / static_cast<unsigned int>(sampleCount));
            }
        }
    }
    ppix->ppixUnlockPixels((*data)->destination);
    ppix->ppixUnlockPixels((*data)->source);
    return fsNoErr;
}

}

extern "C" DllExport PRFILTERENTRY xFilter(const short selector, VideoHandle data) {
    switch (selector) {
        case fsInitSpec:
            return initializeSpecs(data);
        case fsExecute:
            return render(data);
        case fsHasSetupDialog:
            return fsHasNoSetupDialog;
        case fsCanHandlePAR:
            return prEffectCanHandlePAR;
        case fsGetPixelFormatsSupported:
            if (data != nullptr && *data != nullptr && (*data)->pixelFormatIndex == 0) {
                (*data)->pixelFormatSupported = PrPixelFormat_BGRA_4444_8u;
                return fsNoErr;
            }
            return fsBadFormatIndex;
        case fsCacheOnLoad:
            return fsNoErr;
        default:
            return fsUnsupported;
    }
}
