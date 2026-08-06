# Visual recheck report

Fresh Chrome tab at 375x820 reproduced a composited screenshot discrepancy on the direct Effects -> Silence transition: the DOM state was `#effectDetail { display: none; rect 0x0 }`, `#effectTabFrame { display: block; rect 0x0 }`, and `#silenceDetail { display: block; rect 275x820 }`, but the first screenshot still showed the prior Effects iframe pixels. This was not inferred: the PNG was opened and inspected.

After a real adjacent-tab repaint (Multicam -> Silence), the same computed state remained and a second fresh screenshot showed the correct Silence surface. The final `silence-active-375-recheck.png` is the non-stale artifact. The prior `silence-active-375.png` (the stale visual observed by the parent review) and the first direct-transition capture are superseded for visual evidence.

The 768px recheck similarly captured a fresh Effects surface with `#effectDetail` display `flex`, `#silenceDetail` display `none`, and a non-zero Effects iframe rect. The prior `effect-open-768.png` is superseded by `effect-open-768-recheck.png`.
