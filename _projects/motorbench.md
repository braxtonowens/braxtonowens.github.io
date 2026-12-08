---
layout: page
title: finding flagellar motors
description: A dataset and a Kaggle competition to find bacterial flagellar motors in cryo-ET, and why it was scored with F2.
img: assets/img/projects/motorbench/card.jpg
importance: 3
category: research
related_publications: true
---

{% include demos/style.liquid %}

## The motor

Many bacteria swim by spinning a long helical filament, the flagellum. The engine that turns it is the flagellar
motor, a ring-shaped machine that sits in the cell envelope. Cryo-electron tomography can image the motor inside
an intact cell.

To study the motor's structure, many copies must be found and averaged. Finding them is manual work: a person
scrolls through each 3D tomogram and clicks on every motor. The motor is small, the images are noisy, and most of
a tomogram contains no motor at all.

<div class="row">
  <div class="col-sm mt-3 mt-md-0">
    {% include figure.liquid loading="eager" path="assets/img/projects/motorbench/motors.png" class="img-fluid rounded z-depth-1" zoomable=true %}
  </div>
</div>
<div class="caption">
  Four annotated motors, each seen from the top (xy) and from the side (xz). Orange ticks mark the annotated
  position. Yellow bar: 50 nm. In the first and third example the flagellum leaves the cell at the motor. The side
  views are smeared along the beam by the <a href="{{ '/projects/wedgefill/' | relative_url }}">missing wedge</a>.
</div>

## The dataset and the competition

We collected tomograms with expert motor annotations into a dataset and ran a
[Kaggle competition](https://www.kaggle.com/competitions/byu-locating-bacterial-flagellar-motors-2025) on it
{% cite owensDatasetCompetitionFlagellar2026 %}. The task: given a tomogram, say whether it contains a motor, and
if so, where.

The test set has 843 tomograms of _Vibrio cholerae_, each with at most one motor. 275 of them contain a motor and
568 do not. A prediction counts as a hit when it lies within 1000 Å of the annotated position.

## Why F2 and not F1

A detector makes two kinds of error. It can miss a motor (lower recall), or report one where there is none (lower
precision). The two do not cost the same. A person can discard a false detection in seconds. A missed motor is
never looked at again. The competition was therefore scored with F2, which weights recall above precision.

<div id="fbeta-demo" class="demo-box">
  <div class="demo-controls">
    <label>Precision <strong data-o="p"></strong>
      <input type="range" data-i="p" min="1" max="100" value="60">
    </label>
    <label>Recall <strong data-o="r"></strong>
      <input type="range" data-i="r" min="1" max="100" value="90">
    </label>
  </div>
  <div class="demo-controls" style="font-size: 1.1rem">
    <span>F1 = <strong data-o="f1"></strong></span>
    <span>F2 = <strong data-o="f2"></strong></span>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-b="swap">Swap precision and recall</button>
  </div>
</div>
<script>
  (function () {
    var root = document.getElementById("fbeta-demo");
    var q = function (s) { return root.querySelector(s); };
    function f(p, r, b) { return ((1 + b * b) * p * r) / (b * b * p + r); }
    function update() {
      var p = q("[data-i=p]").value / 100, r = q("[data-i=r]").value / 100;
      q("[data-o=p]").textContent = p.toFixed(2);
      q("[data-o=r]").textContent = r.toFixed(2);
      q("[data-o=f1]").textContent = f(p, r, 1).toFixed(3);
      q("[data-o=f2]").textContent = f(p, r, 2).toFixed(3);
    }
    q("[data-i=p]").addEventListener("input", update);
    q("[data-i=r]").addEventListener("input", update);
    q("[data-b=swap]").addEventListener("click", function () {
      var t = q("[data-i=p]").value;
      q("[data-i=p]").value = q("[data-i=r]").value;
      q("[data-i=r]").value = t;
      update();
    });
    update();
  })();
</script>

<div class="caption">
  Press Swap. F1 stays at 0.720: it treats the two errors alike. F2 drops from 0.818 to 0.643, because the
  detector that misses 40% of the motors is the worse one for this task.
</div>

$$ F_\beta = \frac{(1+\beta^2)\,PR}{\beta^2 P + R} $$

With β = 2, recall is treated as twice as important as precision.
