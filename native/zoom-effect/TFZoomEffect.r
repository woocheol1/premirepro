#define PiPLVerMinor 3
#include "PrSDKPiPLVer.h"
#ifndef PRWIN_ENV
#include "PrSDKPiPL.r"
#endif

#define plugInName "TF Agent Zoom"
#define plugInCategory "TF Agent"
#define plugInMatchName "TF Agent Zoom"

#define FLOAT_SLIDER(index, label, matchId, minLow, minHigh, maxLow, maxHigh) \
ANIM_ParamAtom { \
    index, label, matchId, ANIM_DT_FLOAT_32, ANIM_UI_SLIDER, \
    minLow, minHigh, maxLow, maxHigh, minLow, minHigh, maxLow, maxHigh, \
    dontScaleUIRange, dontAnimateParam, dontRestrictBounds, spaceIsAbsolute, resIndependent, 4 \
}

resource 'PiPL' (16000) {
    {
        Kind {PrEffect},
        Name {plugInName},
        AE_Effect_Match_Name {plugInMatchName},
        Category {plugInCategory},
        AE_PiPL_Version {PiPLVerMajor, PiPLVerMinor},
        ANIM_FilterInfo {
            0,
            notUnityPixelAspectRatio,
            anyPixelAspectRatio,
            reserved4False,
            reserved3False,
            reserved2False,
            reserved1False,
            reserved0False,
            driveMe,
            needsDialog,
            paramsNotPointer,
            paramsNotHandle,
            paramsNotMacHandle,
            dialogNotInRender,
            paramsNotInGlobals,
            bgAnimatable,
            fgAnimatable,
            geometric,
            noRandomness,
            12,
            plugInMatchName
        },
        FLOAT_SLIDER(0, "Mode", 1, 0x0, 0x0, 0x0, 0x3ff00000),
        FLOAT_SLIDER(1, "Curve Mode", 2, 0x0, 0x0, 0x0, 0x40000000),
        FLOAT_SLIDER(2, "Start", 3, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(3, "Zoom In End", 4, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(4, "Hold End", 5, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(5, "Zoom Out End", 6, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(6, "Target X", 7, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(7, "Target Y", 8, 0x0, 0x0, 0x0, 0x40590000),
        FLOAT_SLIDER(8, "Scale", 9, 0x0, 0x40590000, 0x0, 0x409f4000),
        FLOAT_SLIDER(9, "Shutter Angle", 10, 0x0, 0x0, 0x0, 0x40768000),
        FLOAT_SLIDER(10, "Zoom In Frames", 11, 0x0, 0x3ff00000, 0x0, 0x40b00000),
        FLOAT_SLIDER(11, "Zoom Out Frames", 12, 0x0, 0x3ff00000, 0x0, 0x40b00000)
    }
};
