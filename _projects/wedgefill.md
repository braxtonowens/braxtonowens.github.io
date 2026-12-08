---
layout: page
title: wedgefill
description: Completing cryo-ET membrane segmentations where the missing wedge hid them.
img: assets/img/wedgefill/sarscov2_virion_a.png
importance: 1
category: research
github: https://github.com/braxtonowens/wedgefill
---

{% include viz/style.html %}

In cryo-electron tomography the sample can only be tilted to about ±60°, so a cone of directions is never
measured: the **missing wedge**. Membranes whose surface faces along the beam are invisible to it, so every
membrane segmentation (MemBrain-seg, for example) comes out as an open "( )" in side views: the tops and bottoms of
vesicles, virions and cells are simply gone. That biases anything measured from them: surface area, curvature,
vesicle size, and the membrane normals used to orient particles.

{% include demos/style.liquid %}

{% include demos/wedge.liquid %}

<div class="caption">Try it: a 2D toy with the beam running vertically (z). Left: the true object, three vesicles seen from the side. Middle: its Fourier transform, with the region no tilt angle measures in red. Right: the image computed from the measured part alone. At ±90° the object is recovered exactly.</div>

[**wedgefill**](https://github.com/braxtonowens/wedgefill) closes those surfaces, and only where the wedge could
have hidden membrane. It fits a closed triangle mesh to each membrane with three ingredients:

<div class="steps">
  <div><b>Data term.</b> Every segmented voxel must lie near the surface.</div>
  <div><b>Visible-direction rule.</b> Any surface facing more than the hidden angle away from the beam must lie on the segmentation. It is never invented.</div>
  <div><b>Bending-energy prior.</b> A Willmore energy shapes the remaining, hidden caps.</div>
</div>

### What it looks like

Yellow is the MemBrain-seg mask. Red is the membrane wedgefill adds. In the side views (XZ, YZ) the mask is open at
the top and bottom; wedgefill adds only those caps. In the top view (XY), where the wedge hides nothing, nothing is
added.

{% include figure.liquid loading="lazy" path="assets/img/wedgefill/sarscov2_virion_a.png" class="img-fluid rounded z-depth-1" zoomable=true %}

<div class="caption">SARS-CoV-2 virion (CZ cryoET Data Portal, dataset 10006). The top and bottom of the envelope are faintly visible in the raw side views but missing from the segmentation. The completion runs along them.</div>

{% include figure.liquid loading="lazy" path="assets/img/wedgefill/sarscov2_overview_xz.png" class="img-fluid rounded z-depth-1" zoomable=true %}

<div class="caption">A slab through the whole SARS-CoV-2 tomogram: MemBrain arcs in yellow, added caps in red on accepted objects.</div>

### Why "wedge-aware" matters

A plain closed fit (left) closes the surface in every direction, and on this curled membrane it bulges across a
concavity that is clearly visible in XY, where there is real data. The wedge-aware fit (right) adds only the caps.

<div class="row">
<div class="col-sm mt-3">
{% include figure.liquid loading="lazy" path="assets/img/wedgefill/salmonella_curled_closedfit.png" class="img-fluid rounded z-depth-1" zoomable=true %}
</div>
<div class="col-sm mt-3">
{% include figure.liquid loading="lazy" path="assets/img/wedgefill/salmonella_curled.png" class="img-fluid rounded z-depth-1" zoomable=true %}
</div>
</div>
<div class="caption">Salmonella minicell membrane (dataset 10235). Left: plain closed fit. Right: wedgefill.</div>

### Does it actually work?

There is no ground truth for membrane that was never measured, so wedgefill grades itself: it hides part of each
visible membrane, completes the object, and measures how close the completed surface comes to the hidden part. The
honest baseline is a least-squares ellipsoid, which is already very good for round vesicles.

<div class="stat-row">
  <div class="stat"><b>15</b><span>public datasets, 30 tomograms</span></div>
  <div class="stat"><b>79</b><span>membrane objects accepted</span></div>
  <div class="stat"><b>72%</b><span>of tests at least as close as the ellipsoid</span></div>
  <div class="stat"><b>56 : 13</b><span>clear wins : clear losses</span></div>
</div>

<div class="viz-wrap">
{% include viz/wedge_split.svg %}
<div class="viz-cap">300 held-out membrane tests. Most are ties, within a quarter of a voxel. Seven of the wins are cases where the ellipsoid fit failed outright.</div>
</div>

On round vesicles wedgefill is an expensive ellipsoid fit. It earns its cost on irregular objects (mitochondria,
multivesicular bodies): on one dataset it beat the ellipsoid there by up to 15 nm and lost by at most 3.2 nm. Almost every
clear loss is on an object that also looks wrong by eye (two touching membranes, or a membrane cut by the edge of
the specimen), so losing to the ellipsoid is itself a useful warning flag.

A side finding: tilt geometry alone predicts how much membrane the wedge should hide, and the segmentation networks
lose noticeably more than that. On one dataset tilted to ±64.5°, geometry predicts a 25.5° hidden cone, but the
measured cone was 50°. wedgefill gives a way to measure that loss for each dataset.

All examples use tomograms and MemBrain-seg predictions as deposited on the
[CZ cryoET Data Portal](https://cryoetdataportal.czscience.com), with no retraining or per-dataset tuning.
