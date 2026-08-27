# Mask To Motion fixtures

`premiere-26-rectangle.xml` is the smallest redacted XML graph that preserves the
Premiere Pro 26.3.2 sequence, video track, clip, Mask2 component, regular rectangle
mask type, and Position keyframe relationships observed in the diagnostic project.

It contains no media paths, user project names, or full project data. Type `4`
represents the unsupported AI Object Mask; the observed regular rectangle is type
`2` and stores its tracked center in `PointComponentParam` parameter `9`.
