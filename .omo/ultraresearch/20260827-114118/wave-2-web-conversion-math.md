# Wave 2: Conversion math

## Findings

- Position baseline: reference-frame centroid/anchor translation.
- Scale/rotation baseline: least-squares similarity transform (Procrustes/Kabsch) over tracked points; two-point vector is the minimal case.
- Current-time fixation: apply relative transform `M(t) M(t0)^-1`.
- Reverse stabilization requires full matrix inverse, not simply negating values.
- Perspective/Corner Pin requires four consistently ordered non-collinear corners and homography; reject degenerate/self-crossing quadrilaterals.
- Normalize resolution, crop, pixel aspect and source-time mapping before fitting/export.
- Vendor-specific choices (centroid weighting, bbox vs Procrustes, smoothing/confidence thresholds) remain unknown.

## EXPAND

- Reject/weight occluded points and mark gaps rather than indefinite extrapolation.
- Use residuals to detect nonrigid deformation.
- Handle crop bias, reflection, angle unwrap, corner ordering, homography degeneracy.
- Smooth transform trajectory without independently smoothing projective corners.
- Open questions: exact vendor estimator, weighting, filters, Premiere serialization conventions.

