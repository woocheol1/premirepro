# Wave 1: repo cutout bridge

- Current cutout is raster-only: canvas alpha + region metadata -> Python segmentation/matting -> RGBA PNG -> timeline image insertion.
- Region JSON has bounds/points/pixel counts, not vertices/tangents/feather/animated path data. Bridge/schema has no mask or track-matte action.
- Practical branches: keep RGBA, create a raster track-matte bridge, or add lossy contour vectorization plus a host mask API if one becomes available.
- EXPAND: vectorization contract and track-matte host action are architectural leads, not current capabilities.

